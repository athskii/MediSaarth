# MediSaarth | AI-Powered Healthcare & Generic Medicine Intelligence

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://react.dev/)
[![Tests Passing](https://img.shields.io/badge/tests-66%20passed-success.svg)](https://pytest.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**MediSaarth** is a final-year Computer Engineering major project delivering a full-stack, AI-powered healthcare platform designed to democratize affordable medicine procurement, eliminate adverse drug interactions, and enforce clinical prescription safety across India.

---

## 🌟 Core Modules & Architecture

1. **Authentication & RBAC:** Secure JWT authentication with role-based access control for Patients, Registered Doctors, and Platform Administrators.
2. **Medicine Search & Generic Substitution:** Multi-modal RapidFuzz matching across brand names, generic salts, compositions, and symptoms, with automated bioequivalence grouping and unit price savings calculations (up to 75% savings via PMBJP Jan Aushadhi).
3. **Conversational RAG Clinical Assistant:** LangChain/Chroma retrieval-augmented generation grounded in verified CDSCO and Indian Pharmacopoeia monographs, featuring source chunk citations and strict diagnostic refusal safety guardrails.
4. **Prescription OCR & Extraction Pipeline:** Computer vision image pre-processing (OpenCV deskew, contrast normalization, thresholding), regex regimen extraction (`1-0-1`, `SOS`), and fuzzy formulary linking.
5. **Combinatorial Drug-Drug Interaction Detection:** Automated $\binom{N}{2}$ pairwise cross-checks evaluating active chemical salts against a severity-ranked clinical interaction matrix.
6. **Doctor Verification Portal & Digital Signing:** Doctor review worklist for approving/substituting extracted items, calculating cryptographic SHA-256 digital seals, and generating certified ReportLab PDFs with verification QR watermarks.
7. **Blister Strip GS1 Scanner:** GS1 DataMatrix 2D barcode inspection parsing Application Identifiers (`01`, `17`, `10`), performing real-time GTIN catalog checks, expiration checks, and Class II recall alerts.
8. **Medication Adherence & Smart Reminders:** Schedule management, postprandial/preprandial meal tracking, intake logging, and 30-day compliance analytics.
9. **Medicine Comparison Engine:** Side-by-side comparative analysis of 2 to 4 medicines across 16 parameters with bioequivalence verdicts and cross-drug safety screening.
10. **Modern Single-Page Web Application:** Modern React 18 + Vite SPA styled with a medical design system, glassmorphic surfaces, and 1-click evaluation shortcuts.

---

## 🚀 Quickstart Guide

### 1. Run Backend (FastAPI)
```powershell
cd backend
.\venv\Scripts\activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- API Documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### 2. Run Frontend (React 18 + Vite)
```powershell
cd frontend
npm run dev
```
- Web Application: [http://localhost:3000](http://localhost:3000)

### 3. Run Automated Test Suite (66 Tests)
```powershell
cd backend
.\venv\Scripts\pytest -v
```

---

## 🐳 Docker Deployment
```bash
docker-compose up --build -d
```
- Web App: `http://localhost:3000`
- Backend API: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5432`

---

## 👥 Demo Credentials

| Role | Email | Password | Display Name |
| :--- | :--- | :--- | :--- |
| **Doctor** | `doctor@medisaarth.com` | `Doctor@123456` | Dr. Ananya Sen, MD (MCI-2018-789456) |
| **Patient** | `patient@medisaarth.com` | `Patient@123456` | Rahul Sharma |
| **Admin** | `admin@medisaarth.com` | `Admin@123456` | MediSaarth Administrator |

---

## 📚 Comprehensive Documentation Links

- [System Architecture & Database Schema Specification](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/docs/ARCHITECTURE_AND_SCHEMA.md)
- [Dataset Preprocessing & Clinical Compendia Guide](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/docs/DATASET_AND_PREPROCESSING_GUIDE.md)
- [Testing Matrix, Deployment & 7-Minute Viva Presentation Script](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/docs/TESTING_DEPLOYMENT_AND_DEMO_GUIDE.md)
- [Project Report: Limitations, Legal Frameworks & Future Scope](file:///c:/Users/Admin/OneDrive/Desktop/MediSource/docs/LIMITATIONS_ETHICAL_LEGAL_AND_FUTURE_SCOPE.md)
