# EHR Annotation Platform — Serverless Clinical NLP Backend

Serverless backend for clinical note de-identification, NLP entity/relation extraction, and ontology grounding, built with **Elysia**, **Bun 1.5 (AOT)**, **ElectroDB**, and **AWS SAM** (`template.yaml`).

[![Backend CI](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/ci.yml)
[![Deploy Backend](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/deploy-backend.yml/badge.svg)](https://github.com/harsh-vardhhan/EHR-backend/actions/workflows/deploy-backend.yml)

**Live Demo:** [https://ehr-backend-frontend.vercel.app/](https://ehr-backend-frontend.vercel.app/)

- **Stack:** TypeScript, Bun 1.5 AOT (`EhrBackendFunction`), Elysia, Mastra (`@mastra/core`), ElectroDB, AWS SAM + GitHub Actions OIDC, PyTorch on SageMaker Serverless.
- **Runtime Highlight:** Compiling `EhrBackendFunction` with Bun 1.5 `bun compile` reduced CloudWatch `Max Memory Used` from **99–101 MB → 68–70 MB (~30%)**.
- **Capabilities:** Clinical NER & relation extraction, assertion classification (*Positive* / *Negated* / *Possible*), OMOP/ICD-10/RxNorm/SNOMED-CT grounding, and HIPAA-aligned PII scrubbing.

## Clinical NLP Pipeline

All four models run inside SageMaker Serverless (PyTorch), grounded against [OMOPHub](https://omophub.com):

| Task | Model | Responsibility |
| :--- | :--- | :--- |
| **NER** | [`Ihor/gliner-biomed-base-v1.0`](https://huggingface.co/Ihor/gliner-biomed-base-v1.0) | Conditions, findings, medications, procedures |
| **Relation Extraction** | [`knowledgator/gliner-relex-base-v1.0`](https://huggingface.co/knowledgator/gliner-relex-base-v1.0) | Links entities (e.g. `treatment_for`, `associated_with`) |
| **Assertion** | [`bvanaken/clinical-assertion-negation-bert`](https://huggingface.co/bvanaken/clinical-assertion-negation-bert) | Classifies *Positive*, *Negated*, or *Possible* |
| **Concept Resolution** | [`cambridgeltl/SapBERT-from-PubMedBERT-fulltext`](https://huggingface.co/cambridgeltl/SapBERT-from-PubMedBERT-fulltext) | Reranks candidate SNOMED-CT, RxNorm, ICD-10-CM & CPT codes |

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

- **HIPAA & Privacy:** Raw notes stay encrypted in S3 (`documents/`); the Mastra worker masks PII (names, dates, phone, SSN, MRN) before inference and writes de-identified text to `scrubbed/` and structured offsets to DynamoDB.

## AWS Architecture

Infrastructure is defined in [template.yaml](template.yaml) (AWS SAM) with `DeletionPolicy: Retain` on stateful resources, 14-day CloudWatch log retention, S3 incomplete-multipart lifecycle rules, and OIDC-based CI/CD deployments.

```mermaid
graph TD
    %% Core Application Subgraph (Left Side)
    subgraph Core ["Clinical Ingestion & NLP Inferences"]
        User((Clinician)) -->|API Key + Cognito JWT| LambdaURL(AWS Lambda Function URL)
        Cognito([Amazon Cognito - User Pool]) -.->|Verify JWT / JWKS| LambdaAPI
        LambdaURL -->|Elysia Router & Auth Middleware| LambdaAPI["AWS Lambda - API (Bun 1.5 AOT)"]
        LambdaAPI -->|Read/Write| DynamoDB[(Amazon DynamoDB)]
        LambdaAPI -->|Read Scrubbed Notes| S3["Amazon S3 - Documents (documents/ · scrubbed/ · omop/)"]

        S3 -->|ObjectCreated: documents/| EB([Amazon EventBridge - Bus])
        EB -->|Route Rule| SQS([AWS SQS - Annotation Queue])
        SQS -->|Trigger| LambdaWorker["AWS Lambda - Mastra NLP Worker (Node 20)"]
        SQS -.->|Failures maxReceive=3| DLQ([AWS SQS - Dead Letter Queue])
        
        LambdaWorker -->|1. Mask PII| Scrubber[PII Scrubber Service]
        Scrubber -.->|ML PII Detection| SageMaker
        LambdaWorker -->|2. Save Scrubbed Text| S3
        LambdaWorker -->|"3. Clinical Inference (Scrubbed)"| SageMaker["Amazon SageMaker - Serverless (PyTorch, optional)"]
        SageMaker -->|4. Concept Grounding| OMOPHub{{OMOPHub - Vocabulary API}}
        LambdaWorker -->|5. Save Annotations| DynamoDB
    end

    %% Compliance & Data Streams Subgraph (Middle)
    subgraph Streams ["Compliance & OMOP Streaming Pipelines"]
        DynamoDBStream[DynamoDB Stream]
        
        %% Audit WORM Trail
        LambdaAudit["AWS Lambda - Audit Stream (Node 20)"]
        FirehoseAudit[Kinesis Data Firehose - Audit]
        S3Audit[(Amazon S3 - Audit WORM)]
        
        %% OMOP CDM Data Lake
        LambdaOmop["AWS Lambda - OMOP Pipeline (Node 20)"]
        FirehoseOmop[Kinesis Data Firehose - OMOP]
        
        DynamoDB -->|Detect Writes| DynamoDBStream
        
        DynamoDBStream -.->|If EnableStreamingPipelines| LambdaAudit
        LambdaAudit -->|Stream Log Event| FirehoseAudit
        FirehoseAudit -->|Compressed NDJSON Batch| S3Audit
        
        DynamoDBStream -.->|If EnableStreamingPipelines| LambdaOmop
        LambdaOmop -->|Stream OMOP CDM Record| FirehoseOmop
        FirehoseOmop -->|GZIP NDJSON to omop/| S3
    end

    %% DDoS/DoW Circuit Breaker Subgraph (Right Side)
    subgraph DDoS ["DDoS & DoW Circuit Breaker"]
        CWAlarm{CloudWatch Traffic Alarm}
        SNS[SNS Topic]
        LambdaKillSwitch["AWS Lambda - Kill Switch (Node 20)"]
        
        CWAlarm -->|Trigger if >2000 req/1m| SNS
        SNS -->|Invoke| LambdaKillSwitch
    end

    %% Cross-Subgraph Connections
    LambdaAPI -.->|Invocations & Throttles| CWAlarm
    LambdaKillSwitch -->|Set Reserved Concurrency to 0| LambdaAPI

    %% Legend
    subgraph Legend ["AWS Service Legend"]
        direction LR
        L_Comp[Compute]
        L_Db[(Database)]
        L_Stor[(Storage)]
        L_Int[Integration]
        L_Mon[Monitoring]
    end

    %% Subgraph Styling
    style Core fill:#888888,fill-opacity:0.05,stroke:#D1D5DB,stroke-width:2px,stroke-dasharray: 5 5;
    style Streams fill:#1D8102,fill-opacity:0.05,stroke:#D1D5DB,stroke-width:2px,stroke-dasharray: 5 5;
    style DDoS fill:#FF3333,fill-opacity:0.05,stroke:#FECACA,stroke-width:2px,stroke-dasharray: 5 5;

    %% AWS Styling Classes
    classDef compute fill:#FF9900,fill-opacity:0.15,stroke:#FF9900,stroke-width:2px;
    classDef database fill:#0073BB,fill-opacity:0.15,stroke:#0073BB,stroke-width:2px;
    classDef storage fill:#1D8102,fill-opacity:0.15,stroke:#1D8102,stroke-width:2px;
    classDef integration fill:#8B5CF6,fill-opacity:0.15,stroke:#8B5CF6,stroke-width:2px;
    classDef monitor fill:#C2185B,fill-opacity:0.15,stroke:#C2185B,stroke-width:2px;
    classDef userNode fill:#545F7A,fill-opacity:0.15,stroke:#545F7A,stroke-width:2px;
    classDef external fill:#6B7280,fill-opacity:0.15,stroke:#6B7280,stroke-width:2px;

    %% Apply Classes
    class LambdaURL,LambdaAPI,LambdaWorker,LambdaKillSwitch,LambdaAudit,LambdaOmop,SageMaker compute;
    class DynamoDB,DynamoDBStream database;
    class S3,S3Audit storage;
    class SQS,DLQ,EB,SNS,FirehoseAudit,FirehoseOmop,Cognito integration;
    class CWAlarm monitor;
    class User userNode;
    class OMOPHub external;
    
    %% Apply Classes to Legend
    class L_Comp compute;
    class L_Db database;
    class L_Stor storage;
    class L_Int integration;
    class L_Mon monitor;
```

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
| **Circuit Breaker** | CloudWatch Alarm (`>2000 req/1m`) → SNS → Kill-Switch Lambda sets reserved concurrency to `0`. |
| **Concurrency & Queues** | `ReservedConcurrentExecutions: 2` (API & Worker), SQS `BatchSize: 5`, `VisibilityTimeout: 720s`, `ReportBatchItemFailures`, DLQ (`maxReceiveCount: 3`). |
| **Loop & Timeout Guards** | EventBridge triggers only on `documents/` (scrubbed writes go to `scrubbed/`); SageMaker calls abort after 30s. |
| **Least-Privilege IAM** | `developer-policy.json` restricts dev access to data-plane ops and read-only logs. |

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
bun run test:local-worker   # run Mastra worker locally against :5000 + OMOPHub
```

**Key scripts:** `bun run build` · `bun run lint` · `bun run test` · `bun --filter workers test:kill-switch` · `bun --filter workers test:dlq` · `bun --filter workers verify:sagemaker` · `bun --filter api verify:cloud`

---
*Built for the Modern Clinical Workflow.*
