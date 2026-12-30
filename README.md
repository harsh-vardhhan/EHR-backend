# EHR Annotation Platform — Serverless Clinical NLP Backend

Serverless backend for clinical note de-identification, NLP entity/relation extraction, and ontology grounding, built with **Elysia**, **Bun 1.5 (AOT)**, **ElectroDB**, and **AWS SAM** (`template.yaml`).

[![Backend CI](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/ci.yml)
[![Deploy Backend](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/deploy-backend.yml/badge.svg)](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/deploy-backend.yml)

**Live Demo:** [https://ehr-backend-frontend.vercel.app/](https://ehr-backend-frontend.vercel.app/)

- **Stack:** TypeScript, Bun 1.5 AOT (`EhrBackendFunction`), Elysia, AWS Step Functions, ElectroDB, AWS SAM + GitHub Actions OIDC, PyTorch on 3 split SageMaker Serverless endpoints.
- **Runtime Highlight:** Compiling `EhrBackendFunction` with Bun 1.5 `bun compile` reduced CloudWatch `Max Memory Used` from **99–101 MB → 68–70 MB (~30%)**.
- **Capabilities:** Clinical NER & relation extraction, assertion classification (*Positive* / *Negated* / *Possible*), OMOP/ICD-10/RxNorm/SNOMED-CT grounding, and HIPAA-aligned PII scrubbing.

## Clinical NLP Pipeline

All four models run across **3 split SageMaker Serverless endpoints** (PyTorch, all `≤ 3072 MB`), orchestrated by **AWS Step Functions** and grounded against [OMOPHub](https://omophub.com):

| Task | Model | Endpoint & Memory | Responsibility |
| :--- | :--- | :--- | :--- |
| **NER** | [`Ihor/gliner-biomed-base-v1.0`](https://huggingface.co/Ihor/gliner-biomed-base-v1.0) | `gliner-biomed-ner-endpoint` (`3072 MB`) | Conditions, findings, medications, procedures |
| **Relation Extraction** | [`knowledgator/gliner-relex-base-v1.0`](https://huggingface.co/knowledgator/gliner-relex-base-v1.0) | `gliner-relex-endpoint` (`3072 MB`) | Links entities (e.g. `treatment_for`, `associated_with`) |
| **Assertion** | [`bvanaken/clinical-assertion-negation-bert`](https://huggingface.co/bvanaken/clinical-assertion-negation-bert) | `clinical-postprocess-endpoint` (`2048 MB`) | Classifies *Positive*, *Negated*, or *Possible* (`qint8`) |
| **Concept Resolution** | [`cambridgeltl/SapBERT-from-PubMedBERT-fulltext`](https://huggingface.co/cambridgeltl/SapBERT-from-PubMedBERT-fulltext) | `clinical-postprocess-endpoint` (`2048 MB`) | Reranks candidate SNOMED-CT, RxNorm, ICD-10-CM & CPT codes |

```mermaid
graph TD
    Raw["Raw Clinical Note"] --> Step1["1. Entity Extraction (NER)"]
    Step1 --> Step2["2. Relation Extraction (RE)"]
    Step2 --> Step3["3. Assertion Classification"]
    Step3 --> Step4["4. Concept Resolution (Grounding)"]
    Step4 --> OMOP["OMOPHub Vocabulary API"]
    OMOP --> Final["Structured EHR Annotations"]

    classDef step fill:#ff9900,fill-opacity:0.1,stroke:#ff9900,stroke-width:2px;
    classDef ext fill:#6b7280,fill-opacity:0.1,stroke:#6b7280,stroke-width:2px;
    class Step1,Step2,Step3,Step4 step;
    class OMOP ext;
```

- **HIPAA & Privacy:** Raw notes stay encrypted in S3 (`documents/`); the Step Functions `ScrubPii` Lambda reads raw text from S3, masks PII (names, dates, phone, SSN, MRN, addresses via regex + ML NER), writes de-identified text to `scrubbed/`, and enforces a 32 KiB inline state limit before passing scrubbed text to SageMaker.

## AWS Architecture

Infrastructure is defined in [template.yaml](template.yaml) (AWS SAM) with `DeletionPolicy: Retain` on stateful resources, DynamoDB Point-in-Time Recovery (PITR), AWS X-Ray distributed tracing (Lambda & Step Functions), 14-day CloudWatch log retention, S3 incomplete-multipart lifecycle rules, and OIDC-based CI/CD deployments.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/aws-architecture-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/aws-architecture-light.svg">
  <img alt="EHR Annotation Platform AWS Serverless Architecture" src="docs/aws-architecture-light.svg">
</picture>

## Compliance Workflow

```mermaid
sequenceDiagram
    actor Clinician as Clinician
    participant System as EHR Platform
    participant Shield as HIPAA PII Shield
    participant AI as Clinical AI
    participant Audit as Compliance Audit Trail

    %% 1. Ingestion & Sanitization
    Note over System, AI: 1. Ingestion & AI Extraction
    System->>Shield: Scan Note for PII (Names, DOB, SSN)
    Shield-->>System: Mask PII (e.g. John Doe -> [NAME____X])
    System->>AI: Send Sanitized Note for Annotation
    AI-->>System: Return Suggested Codes (ICD-10, RxNorm, SNOMED)

    %% 2. Review
    Note over Clinician, System: 2. Clinician Review
    Clinician->>System: Open Document Review Dashboard
    Clinician->>System: Approve or Correct AI suggestions

    %% 3. Immutable Log
    Note over System, Audit: 3. Operations Auditing
    System->>Audit: Record Ingestion, AI parsing, and Clinician approvals
    Note right of Audit: Event saved permanently and immutably
```

## DynamoDB Single-Table Design (`EhrTable` / ElectroDB)

| PK | SK | Index | Entity |
| :--- | :--- | :--- | :--- |
| `DOCUMENT#<id>` | `METADATA` | Primary | Document |
| `DOCUMENT#<documentId>` | `ANNOTATION#<annotationId>` | Primary | Annotation |
| `DOCUMENT#<documentId>` | `RELATIONSHIP#<relationshipId>` | Primary | Relationship |
| `DOCUMENT#<documentId>` | `AUDIT#<logId>` | Primary | Audit Log |
| `SK` | `PK` | `SKIndex` (GSI) | Inverted lookup by `annotationId` |
| `ASSERTION#<assertion>` | `LABEL#<label>` | `GSI1Index` (GSI) | Cohort search by assertion & label |

- Reads fetch Document + Annotations concurrently via `Promise.all`; `SKIndex` avoids scans on single-annotation edits; `GSI1Index` powers cohort queries without table scans.

## Security & Denial-of-Wallet Protection

| Layer | Control |
| :--- | :--- |
| **Auth & Edge** | Cognito clinician auth + `x-api-key`, `ALLOWED_ORIGINS`, `x-origin-verify`, and 60 req/min IP rate limit (`elysia-rate-limit`). |
| **Billing Gateway** | Direct Lambda Function URL (no API Gateway per-request fees). |
| **Circuit Breaker** | CloudWatch Alarm (`>2000 req/1m`) → `EhrKillSwitchTopic` → Kill-Switch Lambda sets API reserved concurrency to `0`. |
| **Concurrency & Orchestration** | `ReservedConcurrentExecutions: 2` (API), AWS Step Functions Standard (`Ingest → ScrubPii → Biomed NER → ReLex → Postprocess → Save`), `MaxConcurrency: 1` per SageMaker endpoint, `Catch` → `EhrAnnotationDLQ` (14d retention) + dedicated `EhrDlqAlertTopic` alarm. |
| **Loop & Size Guards** | EventBridge matches `wildcard: "documents/*.txt"` only (so `scrubbed/*.txt` never re-triggers); `Ingest` passes S3 refs only and `ScrubPii` caps inline state text at 32 KiB. |
| **Least-Privilege IAM & Secrets** | `OMOPHUB_API_KEY` stored in SSM Parameter Store (`SecureString`, fetched once at cold start via scoped `ssm:GetParameter`); `developer-policy.json` restricts dev access to data-plane ops and read-only logs. |

> **Recovery:** after a kill-switch trip, restore the API Lambda's reserved concurrency via AWS Console/CLI or redeploy `template.yaml`.

## Local Development

**Prerequisites:** Bun 1.5+, Python 3.10+ with `uv` (for `ml/`), AWS CLI (`ehr-dev` SSO profile), SAM CLI (optional).

```bash
bun install
# .env: EHR_TABLE_NAME, DOCUMENTS_BUCKET_NAME, AWS_REGION, OMOPHUB_API_KEY, LOCAL_ML_URL=http://localhost:5000/invocations, MOCK_SAGEMAKER=false
bun run dev
```

**Local ML & seeding:**
```bash
cd ml && uv run server.py   # local GLiNER-ReLex, SapBERT & Assertion server (:5000)
bun run cleanup             # purge DynamoDB items & S3 documents/ + scrubbed/
bun run seed                # upload sample notes to S3 documents/
bun run test:local-worker   # run pipeline steps sequentially locally against :5000 + OMOPHub
```

**Key scripts:** `bun run build` · `bun run lint` · `bun run test` · `bun --filter workers test:kill-switch` · `bun --filter workers test:dlq` · `bun --filter workers verify:sagemaker` · `bun --filter api verify:cloud`

---
*Built for the Modern Clinical Workflow.*
