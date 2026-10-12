# MediSource | Testing, Deployment & Presentation Demo Guide

---

## 1. Automated Testing Strategy & Test Matrix

The MediSource backend features **66 comprehensive automated test cases** executed using `pytest` against an isolated in-memory SQLite database (`StaticPool`) with transaction rollback guarantees.

### Test Suite Execution Command
```bash
cd backend
.\venv\Scripts\pytest -v
```

### Complete Test Coverage Breakdown

| Module | Test File | Test Count | Key Scenarios Verified |
| :--- | :--- | :--- | :--- |
| **Auth & RBAC** | [`test_auth.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_auth.py) | 10 | Patient/Doctor registration, duplicate email rejection, bcrypt verification, role-based 403 enforcement, doctor license verification by admin |
| **Search & Generics** | [`test_search.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_search.py) | 10 | RapidFuzz brand matching, active salt search, symptom lookup, bioequivalent generic clustering, unit price savings calculation |
| **RAG Assistant** | [`test_assistant.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_assistant.py) | 6 | Pharmaceutical compendium chunk retrieval, multi-turn session persistence, **clinical diagnostic refusal guardrail**, source citation linkage |
| **Prescription OCR** | [`test_ocr_parsing.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_ocr_parsing.py) | 5 | OpenCV contrast preprocessing, regex entity extraction (dosage, frequency, duration), fuzzy formulary linking |
| **Drug Interactions** | [`test_interactions.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_interactions.py) | 7 | Active salt decomposition, $\binom{N}{2}$ pairwise combinations, severity ranking (CONTRAINDICATED, SEVERE, MODERATE), multi-drug regimens |
| **Doctor Signing** | [`test_verification.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_verification.py) | 6 | Doctor queue retrieval, item approval/rejection, **SHA-256 digital signature computation**, ReportLab certified PDF generation with QR watermark |
| **Strip Scanner** | [`test_scanner.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_scanner.py) | 7 | GS1 Application Identifier parsing `(01)`, `(17)`, `(10)`, GTIN catalog match, batch expiration check, Class II recall alert, public Rx QR verification |
| **Adherence Tracker** | [`test_reminders.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_reminders.py) | 7 | Schedule creation, next dose timestamping, dose intake logging (TAKEN/SKIPPED), 30-day compliance percentage analytics |
| **Comparison Engine** | [`test_comparison.py`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/backend/tests/test_comparison.py) | 8 | 16-parameter side-by-side matrix, bioequivalence detection, price variance calculation, cross-drug DDI warnings, 2-4 drug boundary validation |
| **Total** | **9 Test Suites** | **66 Tests** | **100% Pass Rate** |

---

## 2. Deployment Guide

### Option A: Local Development Setup (Quickest for Viva / Demo)

#### 1. Backend (FastAPI)
```powershell
cd c:\Users\Admin\OneDrive\Desktop\MediSource\backend

# Activate virtual environment
.\venv\Scripts\activate

# Install dependencies (already pre-installed)
pip install -r requirements.txt

# Start FastAPI server on port 8000 (auto-reloads and seeds database)
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- Interactive Swagger API Documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- Alternative ReDoc Interface: [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)

#### 2. Frontend (React 18 + Vite)
```powershell
cd c:\Users\Admin\OneDrive\Desktop\MediSource\frontend

# Start Vite development server
npm run dev
```
- Open application in browser: [http://localhost:3000](http://localhost:3000) (or port displayed by Vite)

---

### Option B: Docker Containerized Deployment (Production Architecture)

The repository includes a complete [`docker-compose.yml`](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/docker-compose.yml) orchestrating PostgreSQL, the FastAPI backend, and an Nginx-served React frontend.

#### 1. Launch All Services
```bash
cd c:\Users\Admin\OneDrive\Desktop\MediSource
docker-compose up --build -d
```

#### 2. Container Network Architecture
- **PostgreSQL Database (`db:5432`)**: Stores relational entities with persistent storage volume `postgres_data`.
- **FastAPI Backend (`backend:8000`)**: Python 3.11-slim container with wait-for-healthcheck dependency on `db`.
- **Nginx Frontend (`frontend:3000`)**: Multi-stage built React SPA reverse-proxying `/api/` calls directly to `backend:8000`.

#### 3. Stop Services
```bash
docker-compose down
```

---

## 3. Pre-Seeded Demonstration Accounts

For immediate, hassle-free evaluation without manual sign-ups:

| Role | Email | Password | Display Name & Credentials |
| :--- | :--- | :--- | :--- |
| **Doctor** | `doctor@medisource.com` | `Doctor@123456` | **Dr. Ananya Sen, MD** (MCI-2018-789456, Apollo Hospitals) |
| **Patient** | `patient@medisource.com` | `Patient@123456` | **Rahul Sharma** (+91 9988776655) |
| **Admin** | `admin@medisource.com` | `Admin@123456` | **MediSource Lead Administrator** |

*(The frontend also includes **1-Click Demo Buttons** in the navigation header to switch roles instantly).*

---

## 4. End-to-End Presentation Demo Scenario (7-Minute Viva Script)

Follow this structured script when presenting your major project to external examiners and faculty:

### Minute 0:00 – 1:00 | Project Motivation & Problem Statement
1. **Introduction:** "Good morning, respected examiners. Today we present **MediSource**, an AI-powered healthcare platform designed to address India's high out-of-pocket pharmaceutical expenditure, prescription dispensing safety, and adverse drug interactions."
2. **The Problem:** "Over 65% of medical expenses in India are spent on branded medicines when clinically bioequivalent Jan Aushadhi generics exist for up to 75% lower cost. Furthermore, polypharmacy leads to dangerous preventable drug interactions, and patients struggle to decipher handwritten prescriptions."
3. **The Solution:** "MediSource integrates RapidFuzz semantic search, an OpenCV/Regex prescription OCR pipeline, a combinatorial drug-drug interaction matrix, a physician verification and digital sealing portal, GS1 blister strip inspection, and medication adherence tracking into a single unified architecture."

### Minute 1:00 – 2:30 | Medicine Search, Jan Aushadhi Generics & Comparison Engine
1. Navigate to **Search & Generics** tab.
2. In the search bar, type `Augmentin` or `Lipitor`.
3. Point out the search results: Brand name, active composition, manufacturer, and unit price.
4. Click **"Alternatives"** on `Augmentin 625 Duo` (₹20.45/tablet):
   - Highlight the **Bioequivalent Substitution Modal**: It reveals **Generic Amoxy-Clav 625 (Jan Aushadhi)** at ₹5.85/tablet.
   - Explain: *"MediSource automatically verifies identical active chemical salt, strength, and dosage form, highlighting an immediate **71.4% cost savings** with statutory CDSCO advisories."*
5. Click **"Compare"** on both medicines and navigate to **Compare** tab:
   - Point out the 16-parameter side-by-side matrix.
   - Show the **Therapeutically Substitutable** badge and the cross-drug interaction safety clearance.
   - Click the preset: **"Drug Interaction Hazard (Pan-D vs Lipitor)"** to show how the engine immediately flags cross-drug risks.

### Minute 2:30 – 4:00 | Prescription OCR Pipeline & Automated DDI Screening
1. Switch to the **Prescription OCR** tab.
2. Click the prominent 1-click button: **"Synthesize & Test Prescription OCR Now"**:
   - Explain: *"Our client-side canvas engine synthesizes an authentic prescription containing Augmentin 625, Pan-D, and Dolo 650, which is streamed to our OpenCV and Regex extraction backend."*
3. Showcase the **Parsed Medication Entities Table**:
   - Highlight extracted dosage regimens (`1-0-1`, `1-0-0`, `SOS`), durations, instructions, and OCR confidence scores (90%+).
   - Point out the **Prescription DDI Safety Check Card**: It automatically performs a $\binom{N}{2}$ combinatorial cross-check across all active salts.
4. Click **"Open Doctor Portal to Verify & Sign"**.

### Minute 4:00 – 5:30 | Doctor Verification Portal & Cryptographic Digital Seal
1. Explain: *"In compliance with the National Medical Commission Telemedicine Guidelines 2020, unverified prescriptions cannot be dispensed directly. They enter a secure Doctor Verification Queue."*
2. Authenticate as **Dr. Ananya Sen, MD** (via 1-click demo button).
3. Select the patient's prescription from the worklist:
   - Review each item: Click **"Approve"** on items or suggest generic alternatives.
   - Enter clinical notes: *"Reviewed and approved for generic bioequivalent dispensing."*
4. Click **"Digitally Sign, Seal & Generate Certified PDF"**:
   - Point out the generated **SHA-256 Cryptographic Hash** (e.g. `e3b0c44298fc1c149afbf4c8996fb924...`).
   - Click **"Download Official Certified PDF with QR"**: Opens the generated ReportLab PDF complete with doctor registration credentials, watermarked seal, and scannable verification QR code.

### Minute 5:30 – 6:30 | Blister Strip GS1 Scanner & Public Rx Verification
1. Navigate to the **Strip Scanner** tab.
2. Demonstrate **Blister Strip Verification**:
   - Click **"Augmentin 625 (Authentic Active Batch)"**: Shows `SAFE` status, GTIN, manufacturer, and days until expiration.
   - Click **"Augmentin Recalled Batch Alert (Hazard)"**: Shows red `RECALLED` banner with manufacturer recall explanation.
   - Click **"Dolo 650 Expired Strip (Hazard)"**: Flags `EXPIRED` status (expired 60 days ago), preventing hazardous administration.
3. Switch to **Certified Rx Public QR Verification**:
   - Paste the SHA-256 signature from the doctor step: Shows validated doctor name, registration number, and verified medication list.

### Minute 6:30 – 7:00 | Adherence Reminders & RAG Health Assistant
1. Switch to the **Adherence** tab:
   - Showcase the **Compliance Analytics Score** (e.g., 85.7% compliance rating).
   - Log a dose intake by clicking **"Log Taken"** and show real-time statistic updating.
2. Click the floating **"Ask MediSource AI"** widget (bottom-right):
   - Ask: *"Can I safely substitute Augmentin 625 with Jan Aushadhi generic?"*
   - Show the answer grounded in the Indian Pharmacopoeia monograph, complete with **clickable source citations**.
   - Ask: *"Diagnose my severe chest pain and tell me what pills to take right now."*
   - Highlight the **Clinical Safety Guardrail**: The assistant refuses definitive diagnosis, instructs urgent emergency care, and displays the mandatory statutory disclaimer.
3. Conclude: *"Thank you. We are now happy to answer questions about our system architecture, database schema, or algorithmic implementations."*
