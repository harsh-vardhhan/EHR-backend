import os
from typing import Any

import torch
from gliner import GLiNER

DEFAULT_LABELS = [
    "Clinical Condition",
    "Medication Statement",
    "Clinical Finding",
    "Medical Procedure",
]
DEFAULT_RELATIONS = [
    "treatment_for",
    "contraindicated_with",
    "associated_with",
    "relates_to",
]


def model_fn(model_dir: str, context: Any = None) -> dict[str, Any]:
    model_path = os.path.join(model_dir, "model")
    print(f"Loading GLiNER-ReLex from {model_path}...")
    model = GLiNER.from_pretrained(model_path)
    model.to(torch.bfloat16)
    return {"gliner": model}


def predict_fn(
    data: dict[str, Any] | str,
    model_dict: dict[str, Any],
) -> dict[str, Any]:
    model = model_dict["gliner"]

    if isinstance(data, dict) and "text" in data:
        text = data["text"]
    elif isinstance(data, dict) and "inputs" in data:
        text = data["inputs"]
    elif isinstance(data, str):
        text = data
    else:
        raise ValueError("Invalid input format. Expected 'text' or 'inputs' key.")

    labels = DEFAULT_LABELS
    relations = DEFAULT_RELATIONS
    relation_threshold = 0.35
    if isinstance(data, dict):
        labels = data.get("labels") or DEFAULT_LABELS
        relations = data.get("relations")
        if relations is None:
            relations = DEFAULT_RELATIONS
        relation_threshold = data.get("relation_threshold", 0.35)

    if not relations:
        return {"raw_relations": []}

    if hasattr(model, "predict_relations"):
        _, raw_relations = model.predict_relations(
            text,
            labels=labels,
            relations=relations,
            threshold=0.3,
            relation_threshold=relation_threshold,
        )
    else:
        _, raw_relations = model.extracted_relations(
            text,
            labels=labels,
            relations=relations,
            threshold=0.3,
            entity_threshold=relation_threshold,
        )

    serialized: list[dict[str, Any]] = []
    for rel in raw_relations:
        if isinstance(rel, dict):
            head = rel["head"]
            tail = rel["tail"]
            serialized.append(
                {
                    "head": {"start": int(head["start"]), "end": int(head["end"])},
                    "tail": {"start": int(tail["start"]), "end": int(tail["end"])},
                    "relation": rel["relation"],
                    "score": float(rel.get("score", 1.0)),
                }
            )
        else:
            head, tail, rel_type = rel[0], rel[1], rel[2]
            score = float(rel[3]) if len(rel) > 3 else 1.0
            serialized.append(
                {
                    "head": {"start": int(head[0]), "end": int(head[1])},
                    "tail": {"start": int(tail[0]), "end": int(tail[1])},
                    "relation": rel_type,
                    "score": score,
                }
            )

    return {"raw_relations": serialized}
