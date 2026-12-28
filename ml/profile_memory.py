import argparse
import gc
import json
import os
import resource
import subprocess
import sys
from typing import Any

ML_DIR = os.path.dirname(os.path.abspath(__file__))
CODE_DIR = os.path.join(ML_DIR, "code")
MODEL_DIR = os.path.join(ML_DIR, "model")
NOTES_PATH = os.path.join(
    ML_DIR, "..", "packages", "shared", "src", "constants", "notes.json"
)

MODELS = ["biomed_gliner", "gliner_relex", "assertion_bert", "sapbert"]
SAGEMAKER_TIERS_MB = [1024, 2048, 3072, 4096, 5120, 6144]
CONTAINER_BUFFER_MB = 600


def get_memory_usage_mb() -> float:
    maxrss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    # macOS reports ru_maxrss in bytes; Linux reports it in kilobytes.
    if sys.platform == "darwin":
        return maxrss / 1024 / 1024
    return maxrss / 1024


def recommend_sagemaker_tier(peak_mb: float) -> str:
    needed = peak_mb + CONTAINER_BUFFER_MB
    for tier in SAGEMAKER_TIERS_MB:
        if needed <= tier:
            return f"{tier} MB"
    return f">6144 MB (needs ~{needed:.0f} MB)"


def load_sample_notes(limit: int = 2) -> list[dict[str, Any]]:
    with open(NOTES_PATH) as f:
        notes = json.load(f)
    return notes[:limit]


def profile_single_model(model_key: str) -> dict[str, Any]:
    sys.path.append(CODE_DIR)
    notes = load_sample_notes(limit=2)

    baseline_mb = get_memory_usage_mb()
    note_detail = ""

    if model_key == "biomed_gliner":
        import torch
        from gliner import GLiNER

        after_imports_mb = get_memory_usage_mb()
        biomed_path = os.path.join(MODEL_DIR, "biomed")
        if os.path.exists(biomed_path) and os.listdir(biomed_path):
            model = GLiNER.from_pretrained(biomed_path)
            note_detail = "local bfloat16"
        else:
            model = GLiNER.from_pretrained("Ihor/gliner-biomed-base-v1.0")
            note_detail = "hf-hub bfloat16"
        model.to(torch.bfloat16)
        after_load_mb = get_memory_usage_mb()

        labels = [
            "Clinical Condition",
            "Medication Statement",
            "Clinical Finding",
            "Medical Procedure",
        ]
        for n in notes:
            model.predict_entities(n["text"], labels=labels, threshold=0.5)
        after_inf_mb = get_memory_usage_mb()

    elif model_key == "gliner_relex":
        import torch
        from gliner import GLiNER

        after_imports_mb = get_memory_usage_mb()
        model = GLiNER.from_pretrained(MODEL_DIR)
        model.to(torch.bfloat16)
        note_detail = "local bfloat16"
        after_load_mb = get_memory_usage_mb()

        labels = [
            "Clinical Condition",
            "Medication Statement",
            "Clinical Finding",
            "Medical Procedure",
        ]
        relations = [
            "treatment_for",
            "contraindicated_with",
            "associated_with",
            "relates_to",
        ]
        for n in notes:
            if hasattr(model, "predict_relations"):
                model.predict_relations(
                    n["text"],
                    labels=labels,
                    relations=relations,
                    threshold=0.3,
                    relation_threshold=0.35,
                )
            else:
                model.extracted_relations(
                    n["text"],
                    labels=labels,
                    relations=relations,
                    threshold=0.3,
                    entity_threshold=0.35,
                )
        after_inf_mb = get_memory_usage_mb()

    elif model_key == "assertion_bert":
        import torch
        from assertion import classify_assertion_status
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        after_imports_mb = get_memory_usage_mb()
        assertion_path = os.path.join(MODEL_DIR, "assertion")
        tokenizer = AutoTokenizer.from_pretrained(assertion_path)

        if "fbgemm" in torch.backends.quantized.supported_engines:
            torch.backends.quantized.engine = "fbgemm"
        elif "qnnpack" in torch.backends.quantized.supported_engines:
            torch.backends.quantized.engine = "qnnpack"

        quantized_path = os.path.join(assertion_path, "quantized_assertion_model.pt")
        if os.path.exists(quantized_path):
            model = torch.load(quantized_path, weights_only=False)
            note_detail = "pre-quantized qint8"
        else:
            if os.path.exists(assertion_path) and os.listdir(assertion_path):
                standard_model = AutoModelForSequenceClassification.from_pretrained(
                    assertion_path
                )
            else:
                standard_model = AutoModelForSequenceClassification.from_pretrained(
                    "bvanaken/clinical-assertion-negation-bert"
                )
            model = torch.quantization.quantize_dynamic(
                standard_model, {torch.nn.Linear}, dtype=torch.qint8
            )
            del standard_model
            gc.collect()
            note_detail = "on-the-fly qint8 (spikes FP32 during load)"
        after_load_mb = get_memory_usage_mb()

        sample_text = notes[0]["text"]
        sample_entities = [
            {"text": sample_text[:15], "start": 0, "end": min(15, len(sample_text))}
        ]
        classify_assertion_status(sample_text, sample_entities, model, tokenizer)
        after_inf_mb = get_memory_usage_mb()

    elif model_key == "sapbert":
        import torch
        from transformers import AutoModel, AutoTokenizer

        after_imports_mb = get_memory_usage_mb()
        sapbert_path = os.path.join(MODEL_DIR, "sapbert")
        tokenizer = AutoTokenizer.from_pretrained(sapbert_path)
        model = AutoModel.from_pretrained(sapbert_path)
        model.eval()
        note_detail = "local fp32"
        after_load_mb = get_memory_usage_mb()

        sample_terms = [
            "hypertension",
            "essential hypertension",
            "lisinopril 10 mg oral tablet",
            "type 2 diabetes mellitus",
            "shortness of breath",
        ]
        inputs = tokenizer(
            sample_terms, padding=True, truncation=True, return_tensors="pt"
        )
        with torch.no_grad():
            model(**inputs)
        after_inf_mb = get_memory_usage_mb()

    else:
        raise ValueError(f"Unknown model key: {model_key}")

    gc.collect()
    peak_mb = get_memory_usage_mb()

    return {
        "model": model_key,
        "baseline_mb": round(baseline_mb, 1),
        "after_imports_mb": round(after_imports_mb, 1),
        "after_load_mb": round(after_load_mb, 1),
        "after_inference_mb": round(after_inf_mb, 1),
        "peak_mb": round(peak_mb, 1),
        "recommended_sagemaker": recommend_sagemaker_tier(peak_mb),
        "notes": note_detail,
    }


def run_all_together() -> None:
    sys.path.append(CODE_DIR)
    print("==========================================")
    print("Memory Profiling: ALL 4 Models Together")
    print("==========================================")
    print(f"1. Baseline memory usage: {get_memory_usage_mb():.2f} MB")

    from inference import model_fn, predict_fn

    print(f"2. Memory after imports: {get_memory_usage_mb():.2f} MB")
    model_dict = model_fn(ML_DIR)
    print(f"3. Memory after model loading: {get_memory_usage_mb():.2f} MB")

    for i, note in enumerate(load_sample_notes(limit=2)):
        print(f"\nRunning inference on Note {i + 1}: {note['title']}...")
        result = predict_fn(note["text"], model_dict)
        print(
            f"Entities: {len(result['entities'])}, "
            f"Relations: {len(result['relations'])}"
        )
        print(f"Memory after Note {i + 1}: {get_memory_usage_mb():.2f} MB")

    gc.collect()
    peak = get_memory_usage_mb()
    print(f"\n4. Peak / after GC: {peak:.2f} MB")
    print(
        f"   Estimated SageMaker tier (+{CONTAINER_BUFFER_MB} MB buffer): "
        f"{recommend_sagemaker_tier(peak)}"
    )
    print("==========================================")


def run_per_model_suite() -> None:
    print("=" * 88)
    print(
        "Per-Model Isolated Memory Profile "
        "(each model runs in its own fresh subprocess)"
    )
    print(
        f"Platform: {sys.platform} | "
        f"SageMaker container buffer heuristic: +{CONTAINER_BUFFER_MB} MB"
    )
    print("=" * 88)

    results: list[dict[str, Any]] = []
    for key in MODELS:
        print(f"\n-> Profiling {key}...", flush=True)
        proc = subprocess.run(
            [sys.executable, os.path.abspath(__file__), "--model", key, "--json"],
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            print(f"   FAILED ({proc.returncode}):")
            print(proc.stderr[-1000:])
            continue

        json_line = proc.stdout.strip().splitlines()[-1]
        data = json.loads(json_line)
        results.append(data)
        print(
            f"   load={data['after_load_mb']:.1f} MB | "
            f"inference={data['after_inference_mb']:.1f} MB | "
            f"peak={data['peak_mb']:.1f} MB | "
            f"suggested={data['recommended_sagemaker']} ({data['notes']})"
        )

    print("\n" + "=" * 88)
    header = (
        f"{'Model':<16} {'Imports':>9} {'Loaded':>9} "
        f"{'Infer':>9} {'Peak':>9}  {'Suggested SM Tier':<18} Notes"
    )
    print(header)
    print("-" * 88)
    for r in results:
        print(
            f"{r['model']:<16} "
            f"{r['after_imports_mb']:>7.1f}MB "
            f"{r['after_load_mb']:>7.1f}MB "
            f"{r['after_inference_mb']:>7.1f}MB "
            f"{r['peak_mb']:>7.1f}MB  "
            f"{r['recommended_sagemaker']:<18} "
            f"{r['notes']}"
        )
    print("========================================================================================")


def main() -> None:
    parser = argparse.ArgumentParser(description="Profile ML model memory usage")
    parser.add_argument("--model", choices=MODELS, help="Profile a single model")
    parser.add_argument(
        "--json", action="store_true", help="Output JSON (with --model)"
    )
    parser.add_argument(
        "--all-together",
        action="store_true",
        help="Run the original cumulative 4-models-together profile",
    )
    args = parser.parse_args()

    if args.model:
        res = profile_single_model(args.model)
        if args.json:
            print(json.dumps(res))
        else:
            print(json.dumps(res, indent=2))
    elif args.all_together:
        run_all_together()
    else:
        run_per_model_suite()


if __name__ == "__main__":
    main()
