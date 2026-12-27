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


def model_fn(model_dir: str, context: Any = None) -> dict[str, Any]:
    biomed_path = os.path.join(model_dir, "model")
    if os.path.exists(biomed_path) and os.listdir(biomed_path):
        print(f"Loading Biomedical GLiNER from {biomed_path}...")
        biomed_model = GLiNER.from_pretrained(biomed_path)
    else:
        print("Biomedical model not found locally. Loading from HF hub...")
        biomed_model = GLiNER.from_pretrained("Ihor/gliner-biomed-base-v1.0")
    biomed_model.to(torch.bfloat16)
    return {"biomed_gliner": biomed_model}


def predict_fn(
    data: dict[str, Any] | str,
    model_dict: dict[str, Any],
) -> dict[str, Any]:
    biomed_model = model_dict["biomed_gliner"]

    if isinstance(data, dict) and "text" in data:
        text = data["text"]
    elif isinstance(data, dict) and "inputs" in data:
        text = data["inputs"]
    elif isinstance(data, str):
        text = data
    else:
        raise ValueError("Invalid input format. Expected 'text' or 'inputs' key.")

    labels = DEFAULT_LABELS
    entity_threshold = 0.5
    if isinstance(data, dict):
        labels = data.get("labels") or DEFAULT_LABELS
        entity_threshold = data.get("entity_threshold", data.get("threshold", 0.5))

    entities = biomed_model.predict_entities(
        text, labels=labels, threshold=entity_threshold
    )

    normalized_entities = [
        {
            "text": ent["text"],
            "label": ent["label"],
            "start": int(ent["start"]),
            "end": int(ent["end"]),
            "score": float(ent.get("score", ent.get("confidence", 1.0))),
        }
        for ent in entities
    ]

    return {"entities": normalized_entities}
