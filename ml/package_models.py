"""Package the 3 split SageMaker Serverless tarballs and optionally upload to S3."""

import argparse
import os
import tarfile

ML_DIR = os.path.dirname(os.path.abspath(__file__))
CODE_DIR = os.path.join(ML_DIR, "code")
MODEL_DIR = os.path.join(ML_DIR, "model")
ENDPOINTS_DIR = os.path.join(ML_DIR, "endpoints")
DIST_DIR = os.path.join(ML_DIR, "dist")


def build_biomed_ner() -> str:
    out_path = os.path.join(DIST_DIR, "gliner-biomed-ner.tar.gz")
    with tarfile.open(out_path, "w:gz") as tar:
        tar.add(
            os.path.join(ENDPOINTS_DIR, "biomed_ner", "inference.py"),
            arcname="code/inference.py",
        )
        tar.add(
            os.path.join(CODE_DIR, "requirements.txt"),
            arcname="code/requirements.txt",
        )
        tar.add(os.path.join(MODEL_DIR, "biomed"), arcname="model")
    return out_path


def build_relex() -> str:
    out_path = os.path.join(DIST_DIR, "gliner-relex.tar.gz")
    root_files = [
        "added_tokens.json",
        "config.json",
        "gliner_config.json",
        "special_tokens_map.json",
        "spm.model",
        "tokenizer.json",
        "tokenizer_config.json",
    ]

    bin_path = os.path.join(MODEL_DIR, "pytorch_model.bin")
    safetensors_path = os.path.join(MODEL_DIR, "model.safetensors")
    temp_bin_path = os.path.join(DIST_DIR, "relex_pytorch_model.bin")

    if os.path.exists(bin_path):
        weight_file = bin_path
    elif os.path.exists(safetensors_path):
        import torch
        from safetensors.torch import load_file

        print("  Converting model.safetensors -> pytorch_model.bin (gliner 0.2.8)...")
        state_dict = load_file(safetensors_path)
        torch.save(state_dict, temp_bin_path)
        weight_file = temp_bin_path
    else:
        raise FileNotFoundError(
            "Neither pytorch_model.bin nor model.safetensors found in ml/model/"
        )

    with tarfile.open(out_path, "w:gz") as tar:
        tar.add(
            os.path.join(ENDPOINTS_DIR, "relex", "inference.py"),
            arcname="code/inference.py",
        )
        tar.add(
            os.path.join(CODE_DIR, "requirements.txt"),
            arcname="code/requirements.txt",
        )
        tar.add(weight_file, arcname="model/pytorch_model.bin")
        for fname in root_files:
            fpath = os.path.join(MODEL_DIR, fname)
            if os.path.exists(fpath):
                tar.add(fpath, arcname=f"model/{fname}")

    if os.path.exists(temp_bin_path):
        os.remove(temp_bin_path)

    return out_path


def build_postprocess() -> str:
    out_path = os.path.join(DIST_DIR, "clinical-postprocess.tar.gz")
    assertion_dir = os.path.join(MODEL_DIR, "assertion")
    assertion_keep = ["config.json", "vocab.txt", "pytorch_model.bin"]
    weights_path = os.path.join(assertion_dir, "pytorch_model.bin")
    if not os.path.exists(weights_path):
        raise FileNotFoundError(
            f"Missing required assertion model weights: {weights_path}"
        )

    with tarfile.open(out_path, "w:gz") as tar:
        tar.add(
            os.path.join(ENDPOINTS_DIR, "postprocess", "inference.py"),
            arcname="code/inference.py",
        )
        for helper in [
            "assertion.py",
            "relations.py",
            "reranker.py",
        ]:
            tar.add(os.path.join(CODE_DIR, helper), arcname=f"code/{helper}")
        for fname in assertion_keep:
            fpath = os.path.join(assertion_dir, fname)
            if os.path.exists(fpath):
                tar.add(fpath, arcname=f"model/assertion/{fname}")
        tar.add(os.path.join(MODEL_DIR, "sapbert"), arcname="model/sapbert")
    return out_path


BUILDERS = {
    "gliner-biomed-ner": build_biomed_ner,
    "gliner-relex": build_relex,
    "clinical-postprocess": build_postprocess,
}


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Package split SageMaker model tarballs"
    )
    parser.add_argument(
        "--endpoint",
        choices=[*BUILDERS.keys(), "all"],
        default="all",
        help="Which endpoint artifact to package",
    )
    parser.add_argument(
        "--upload",
        action="store_true",
        help="Upload packaged tarball(s) to S3",
    )
    parser.add_argument(
        "--bucket",
        default=os.getenv("MODELS_BUCKET_NAME", ""),
        help="Target S3 bucket for model artifacts",
    )
    parser.add_argument(
        "--profile",
        default=os.getenv("AWS_PROFILE", "ehr-dev"),
        help="AWS CLI profile for S3 upload",
    )
    args = parser.parse_args()

    os.makedirs(DIST_DIR, exist_ok=True)
    targets = list(BUILDERS.keys()) if args.endpoint == "all" else [args.endpoint]

    built: dict[str, str] = {}
    for name in targets:
        print(f"Packaging {name}...")
        tar_path = BUILDERS[name]()
        size_mb = os.path.getsize(tar_path) / (1024 * 1024)
        print(f"  -> {tar_path} ({size_mb:.1f} MB)")
        built[name] = tar_path

    if args.upload:
        if not args.bucket:
            raise SystemExit("--bucket or MODELS_BUCKET_NAME is required with --upload")
        import boto3

        session = boto3.Session(profile_name=args.profile)
        s3 = session.client("s3")
        for name, tar_path in built.items():
            key = f"models/{name}/model.tar.gz"
            print(f"Uploading {name} -> s3://{args.bucket}/{key}...")
            s3.upload_file(tar_path, args.bucket, key)
            print("  -> done")


if __name__ == "__main__":
    main()
