import gc
import os
import re
from typing import Any

import torch
from assertion import classify_assertion_status
from relations import align_relations
from reranker import resolve_concepts
from transformers import AutoModel, AutoModelForSequenceClassification, AutoTokenizer

NEGATION_PREFIXES = ["denies ", "no ", "without ", "negative for ", "ruled out "]


def load_omophub_api_key() -> str:
    env_key = os.getenv("OMOPHUB_API_KEY")
    if env_key:
        return env_key

    param_name = os.getenv("OMOPHUB_API_KEY_PARAM")
    if not param_name:
        return ""

    try:
        import boto3

        ssm = boto3.client("ssm")
        res = ssm.get_parameter(Name=param_name, WithDecryption=True)
        return str(res["Parameter"]["Value"])
    except Exception as e:
        print(f"Warning: failed to load OMOPHub API key from SSM '{param_name}': {e}")
        return ""


def model_fn(model_dir: str, context: Any = None) -> dict[str, Any]:
    assertion_path = os.path.join(model_dir, "model", "assertion")
    assertion_tokenizer = AutoTokenizer.from_pretrained(assertion_path)

    if "fbgemm" in torch.backends.quantized.supported_engines:
        torch.backends.quantized.engine = "fbgemm"
    elif "qnnpack" in torch.backends.quantized.supported_engines:
        torch.backends.quantized.engine = "qnnpack"

    quantized_model_path = os.path.join(assertion_path, "quantized_assertion_model.pt")
    if os.path.exists(quantized_model_path):
        print(f"Loading pre-quantized assertion model from {quantized_model_path}...")
        assertion_model = torch.load(quantized_model_path, weights_only=False)
        for attr, default in (("torchscript", False), ("return_dict", True)):
            if not hasattr(assertion_model.config, attr):
                setattr(assertion_model.config, attr, default)
    else:
        print("Quantizing ClinicalAssertionBERT on-the-fly...")
        standard_model = AutoModelForSequenceClassification.from_pretrained(
            assertion_path
        )
        assertion_model = torch.quantization.quantize_dynamic(
            standard_model, {torch.nn.Linear}, dtype=torch.qint8
        )
        del standard_model
        gc.collect()

    sapbert_path = os.path.join(model_dir, "model", "sapbert")
    sapbert_tokenizer = AutoTokenizer.from_pretrained(sapbert_path)
    sapbert_model = AutoModel.from_pretrained(sapbert_path)
    sapbert_model.eval()

    return {
        "assertion_tokenizer": assertion_tokenizer,
        "assertion_model": assertion_model,
        "sapbert_tokenizer": sapbert_tokenizer,
        "sapbert_model": sapbert_model,
        "omophub_api_key": load_omophub_api_key(),
    }


def split_compound_medications(
    entities: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    split_entities: list[dict[str, Any]] = []
    for ent in entities:
        ent_text = ent["text"]
        ent_label = ent["label"]
        ent_start = int(ent["start"])
        ent_score = float(ent.get("score", ent.get("confidence", 1.0)))

        if ent_label == "Medication Statement" and " and " in ent_text.lower():
            parts = re.split(r"\s+and\s+", ent_text, flags=re.IGNORECASE)
            sub_ents = []
            current_offset = 0
            for part in parts:
                part_stripped = part.strip()
                if not part_stripped:
                    continue
                match = re.search(
                    re.escape(part_stripped),
                    ent_text[current_offset:],
                    re.IGNORECASE,
                )
                if not match:
                    continue
                part_start_in_ent = current_offset + match.start()
                part_start = ent_start + part_start_in_ent
                part_end = part_start + len(part_stripped)
                sub_ents.append(
                    {
                        "text": part_stripped,
                        "label": "Medication Statement",
                        "start": part_start,
                        "end": part_end,
                        "score": ent_score,
                    }
                )
                current_offset = part_start_in_ent + len(part_stripped)
            split_entities.extend(sub_ents if sub_ents else [ent])
        else:
            split_entities.append(ent)
    return split_entities


def predict_fn(
    data: dict[str, Any],
    model_dict: dict[str, Any],
) -> dict[str, Any]:
    if not isinstance(data, dict) or "text" not in data:
        raise ValueError(
            "Invalid input format. Expected dict with 'text', 'entities', "
            "and 'raw_relations'."
        )

    text = data["text"]
    entities_res = split_compound_medications(list(data.get("entities") or []))
    raw_relations = data.get("raw_relations") or []

    negated_spans, possible_spans = classify_assertion_status(
        text,
        entities_res,
        model_dict["assertion_model"],
        model_dict["assertion_tokenizer"],
    )

    formatted_entities: list[dict[str, Any]] = []
    for ent in entities_res:
        start = int(ent["start"])
        end = int(ent["end"])
        label = ent["label"]
        text_val = ent["text"]
        confidence = float(ent.get("score", ent.get("confidence", 1.0)))

        assertion = "positive"
        if (start, end) in negated_spans:
            assertion = "negated"
        elif (start, end) in possible_spans:
            assertion = "possible"

        text_lower = text_val.lower()
        matched_prefix = next(
            (p for p in NEGATION_PREFIXES if text_lower.startswith(p)), None
        )
        if matched_prefix:
            new_text = text_val[len(matched_prefix) :].strip()
            actual_prefix_len = len(text_val) - len(new_text)
            text_val = new_text
            start = start + actual_prefix_len
            assertion = "negated"
            if label == "Medication Statement":
                label = "Clinical Finding"

        formatted_entities.append(
            {
                "text": text_val,
                "label": label,
                "start": start,
                "end": end,
                "confidence": confidence,
                "assertion": assertion,
            }
        )

    api_key = (
        data.get("omophub_api_key")
        or model_dict.get("omophub_api_key")
        or os.getenv("OMOPHUB_API_KEY")
    )
    resolve_concepts(
        formatted_entities,
        model_dict.get("sapbert_model"),
        model_dict.get("sapbert_tokenizer"),
        api_key,
    )

    formatted_relations = align_relations(raw_relations, formatted_entities)

    return {"entities": formatted_entities, "relations": formatted_relations}
