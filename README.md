# MediSaarth | AI-Powered Healthcare & Generic Medicine Intelligence

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://react.dev/)
[![Tests Passing](https://img.shields.io/badge/tests-85%20passed-success.svg)](https://pytest.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**MediSaarth** is a full-stack, safety-first AI healthcare platform designed to democratize affordable generic medicine procurement (PMBJP Jan Aushadhi), prevent adverse drug-drug interactions and therapeutic duplication, verify medicine strip authenticity via GS1 DataMatrix/QR, and enforce clinician-in-the-loop prescription verification.

---

## Architecture Overview

```mermaid
flowchart LR
    A["Prescription Image"] --> B["OpenCV Preprocessing<br/>(CLAHE + Deskew + Adaptive Threshold)"]
    B --> C["OCR & Regex Entity Parser<br/>(Preserves Low-Confidence Tokens)"]
    C --> D["RapidFuzz Multi-Field Matcher<br/>(Top-1 / Top-3 Candidates)"]
    D --> E["Pairwise DDI & Duplicate-Salt Checker<br/>(N(N-1)/2 Pairs)"]
    E --> F["Doctor Verification Portal<br/>(Approve / Modify / Reject)"]
    F --> G["SHA-256 + Ed25519 Seal & QR PDF"]
```

---

## Core Modules & Capabilities

1. **Prescription OCR & Multi-Field Fuzzy Matching** (`backend/app/services/ocr_service.py`)
   - OpenCV preprocessing pipeline: grayscale conversion, CLAHE contrast normalization, `minAreaRect` deskewing, and Gaussian adaptive thresholding.
   - Regex extraction for medicine names, strengths, durations, and dosing regimens (`1-0-1`, `BD`, `TDS`, `QDS`, `OD`, `HS`, `SOS`), preserving low-confidence tokens (`PENDING`) for clinician review rather than dropping them.
   - RapidFuzz matching across `brand_name`, `normalized_salt`, `generic_name`, `composition`, and `uses`, returning Top-1 and Top-3 candidates with confidence scores.

2. **Pairwise Drug-Interaction & Duplicate-Ingredient Checker** (`backend/app/services/interaction_service.py`)
   - Decomposes combination formulations into canonical active salts and flags **duplicate active ingredients** across different brand names.
   - Evaluates all $\binom{N}{2}$ unique drug pairs against a severity-ranked clinical interaction matrix (`CONTRAINDICATED`, `SEVERE`, `MODERATE`, `MINOR`) with dataset source attribution, explicitly reporting unmatched pairs as `"No interaction found in dataset"`.

3. **Guardrailed RAG Health Assistant** (`backend/app/services/rag_service.py`)
   - Indexes CDSCO / Indian Pharmacopoeia monographs using LangChain `RecursiveCharacterTextSplitter` and ChromaDB (`medisaarth_cdsco_monographs`) with hybrid lexical/fuzzy reranking.
   - Enforces input guardrails that refuse both **diagnostic** and **prescribing** requests, appending a mandatory clinical disclaimer and explicit source citations to valid responses.

4. **GS1 DataMatrix / QR Verification** (`backend/app/services/scanner_service.py`, `backend/app/utils/gs1_parser.py`)
   - Parses GS1 Application Identifiers `(01)` GTIN, `(17)` expiry date, `(10)` batch number, and `(21)` serial number.
   - Classifies scanned packs into `VALID`, `EXPIRED`, `RECALLED`, or `INCONCLUSIVE` (for unknown/missing GTINs and malformed payloads).

5. **Doctor Portal Verification & Cryptographic Seal** (`backend/app/services/verification_service.py`, `backend/app/utils/pdf_generator.py`)
   - Allows verified doctors to approve, modify/substitute, or reject extracted prescription items.
   - Computes a **SHA-256** content digest and **Ed25519** asymmetric signature over the canonical prescription payload, generating a downloadable ReportLab PDF stamped with a public verification QR code.

6. **RBAC Security & Privacy-Preserving Audit Logging** (`backend/app/services/auth_service.py`, `backend/app/services/audit_service.py`)
   - JWT authentication and Role-Based Access Control (`PATIENT`, `DOCTOR`, `ADMIN`) blocking cross-patient prescription reads (`HTTP 403`) and unapproved doctors (`HTTP 403`).
   - `AuditLog` (`audit_logs`) records `user_id`, `action`, `entity_id`, and `timestamp` across login, OCR upload, QR scan, and doctor review actions without logging raw sensitive medical text.

---

## Quantitative Benchmark Results

Reproducible benchmarks are implemented in `evaluation/benchmark_dataset.py` and `evaluation/run_benchmarks.py` (full report in `evaluation/benchmark_results.md`):

| Module | Metric | Measured Value | Avg Latency (ms) |
|---|---|---:|---:|
| Prescription OCR | Field-Level Extraction Accuracy | 95.0% | 0.437 |
| Prescription OCR | Character Error Rate (CER) | 12.65% | 27.76 (OpenCV) |
| Medicine Matching | RapidFuzz Top-1 / Top-3 Accuracy | 100.0% / 100.0% | 26.67 |
| Interaction Checker | Precision / Recall / F1 | 100.0% / 100.0% / 100.0% | 0.83 |
| Interaction Checker | Severity & Duplicate Detection | 100.0% / 100.0% | 0.83 |
| RAG Health Assistant | Top-k Retrieval Hit Rate | 100.0% | 19.064 |
| RAG Health Assistant | Source Citation Rate | 100.0% | 19.064 |
| RAG Health Assistant | Diagnostic/Prescribing Guardrail | 100.0% | 19.064 |
| GS1 QR Verification | Classification Accuracy | 100.0% | 2.8 |
| RBAC & Security | Security & Audit Probe Pass Rate | 100.0% | 7.517 |

---

## Quickstart Guide

### 1. Run Backend (FastAPI)
```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- API Documentation: `http://127.0.0.1:8000/docs`

### 2. Run Frontend (React 18 + Vite)
```powershell
cd frontend
npm install
npm run dev
```
- Web Application: `http://localhost:3000`

### 3. Run Automated Tests & Benchmarks
```powershell
# Run full pytest suite (85 tests)
python -m pytest -q

# Run quantitative benchmark suite and regenerate evaluation/benchmark_results.md
python evaluation/run_benchmarks.py
```

### 4. Docker Deployment
```bash
docker-compose up --build -d
```

---

## Academic Prototype Disclaimer

MediSaarth is an academic research and engineering prototype. It is **not** a certified medical device, and its SHA-256/Ed25519 prescription seals are tamper-evidence demonstrations rather than legally binding e-signatures under the IT Act, 2000. Always consult a licensed physician or pharmacist for clinical decisions.
