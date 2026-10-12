# MediSource: AI-Powered Healthcare Architecture & Database Specification

**Project Title:** MediSource — Intelligent Medicine Procurement, Prescription Verification & Clinical Safety Platform  
**Target Category:** Final-Year Computer Engineering Capstone Major Project  
**Author / Engineering Lead:** Full-Stack AI Engineer & Healthcare Software Architect  
**Version:** 1.0.0-PROPOSAL  

---

## 1. System Architecture

MediSource is structured as a decoupled, multi-tier, micro-modular architecture built around high clinical safety, fault tolerance, strict auditability, and sub-second semantic retrieval.

### 1.1 Architecture Blueprint & Component Diagram

```mermaid
graph TD
    subgraph Client_Tier [Client Presentation Layer - React / SPA / PWA]
        PatientUI[Patient Portal: Search, Compare, Rx Upload, Scanner, Reminders, Chat]
        DoctorUI[Doctor Portal: Prescription Review Queue, Side-by-Side OCR, Diff/Modify, Digital Sign]
        AdminUI[Admin Portal: Doctor Credential Review, Audit Trails, Catalog Ops]
        CameraEngine[Browser Media API: html5-qrcode / BarcodeDetector / Canvas Preprocessing]
    end

    subgraph Gateway_Tier [API Gateway & Middleware Layer - FastAPI / Python 3.13]
        APIGateway[FastAPI Async Gateway: /api/v1]
        AuthGuard[JWT & RBAC Middleware: Patient / Doctor / Admin]
        RateLimiter[Rate Limiter & Input Sanitizer]
        AuditInterceptor[Clinical Action Audit Interceptor]
    end

    subgraph Service_Tier [Application & Intelligent Core Services]
        AuthService[Auth & Doctor Credential Verification Service]
        SearchService[Medicine Search & Generic Substitution Engine]
        RAGAssistant[RAG Clinical Assistant: LangChain + Guardrails]
        OCRPipeline[Prescription OCR & NLP Normalization Pipeline]
        DDIService[Drug-Drug Interaction Detection Engine]
        VerificationService[Doctor Verification State Machine & Digital Signature]
        QRService[GS1-128 / DataMatrix / Barcode Parser & Counterfeit Guard]
        ReminderService[Medication Schedule & Adherence Engine: APScheduler]
    end

    subgraph Data_Tier [Persistence & Vector Knowledge Base]
        RDBMS[(PostgreSQL / SQLite: Users, Doctors, Prescriptions, Audits, Reminders)]
        VectorDB[(ChromaDB: Drug Monographs, Symptoms, Patient Leaflets)]
        BlobStorage[(Secure Storage: Original Prescriptions, Generated Signed Rx PDFs)]
        DrugKB[(Interaction & Drug Knowledge Base: DrugBank / openFDA / RxNorm Mapping)]
    end

    PatientUI -->|HTTPS / JSON / Multipart| APIGateway
    DoctorUI -->|HTTPS / JSON / PDF Stream| APIGateway
    AdminUI -->|HTTPS / JSON| APIGateway
    CameraEngine -->|Decoded Payload or Raw Image| APIGateway

    APIGateway --> AuthGuard
    AuthGuard --> RateLimiter
    RateLimiter --> AuditInterceptor

    AuditInterceptor --> AuthService
    AuditInterceptor --> SearchService
    AuditInterceptor --> RAGAssistant
    AuditInterceptor --> OCRPipeline
    AuditInterceptor --> DDIService
    AuditInterceptor --> VerificationService
    AuditInterceptor --> QRService
    AuditInterceptor --> ReminderService

    AuthService --> RDBMS
    SearchService --> RDBMS
    SearchService --> VectorDB
    RAGAssistant --> VectorDB
    OCRPipeline --> BlobStorage
    OCRPipeline --> SearchService
    DDIService --> DrugKB
    VerificationService --> RDBMS
    VerificationService --> BlobStorage
    QRService --> RDBMS
    ReminderService --> RDBMS
```

---

### 1.2 Data Flow Architecture for Major Features

#### Feature 1: Medicine Search & Price Comparison (Generic Bioequivalent Matching)
1. **Query Ingestion:** User inputs a query (e.g., brand name *"Augmentin 625"*, salt *"Amoxicillin and Clavulanic Acid"*, or symptom *"bacterial throat infection"*).
2. **Hybrid Retrieval:**
   - **Lexical/Fuzzy Match:** PostgreSQL/trigram index searches `brand_name` and `generic_name`.
   - **Dense Semantic Match:** ChromaDB vector embeddings search monographs for symptom-to-salt indications.
3. **Bioequivalent Identification:** The engine isolates the active salt composition (`amoxicillin + clavulanate potassium`), strength (`500mg + 125mg`), and dosage form (`tablet`).
4. **Price Ranking:** Queries all therapeutic equivalents matching the identical salt composition and strength, ranks them by `unit_price`, and flags the cheapest generic alternative alongside potential percentage savings.

#### Feature 2: Conversational Health Assistant (RAG Pipeline with Guardrails)
1. **User Query:** Patient asks a medical query (e.g., *"Can I take Ibuprofen if I have a stomach ulcer?"*).
2. **Context Retrieval:** LangChain performs MMR (Maximal Marginal Relevance) retrieval against ChromaDB containing curated drug monographs, contraindications, and clinical leaflets.
3. **Guardrail & Prompt Injection:**
   - Strict clinical system prompt: *Refuse definitive diagnosis; require consultation with a licensed physician; evaluate contraindications.*
   - Injects top-$k$ retrieved chunks with source monograph metadata.
4. **LLM Generation:** LLM generates a grounded response.
5. **Post-Processing:** Engine verifies source citations, appends mandatory bold medical disclaimer, and logs query/response to session memory.

#### Feature 3: Prescription OCR & Fuzzy Medicine Normalization
1. **Upload & Preprocessing:** Patient uploads camera photo or scanned PDF of prescription. OpenCV handles grayscale conversion, contrast enhancement (CLAHE), deskewing, and adaptive binarization.
2. **Text Extraction:** Optical Character Recognition (Tesseract / EasyOCR fallback) extracts raw line tokens with bounding box confidence scores.
3. **NER & Entity Parsing:** Regular expressions combined with structured parsing isolate drug candidate strings, dosages (e.g., `500mg`), frequencies (e.g., `1-0-1`, `TDS`, `twice daily`), and durations (e.g., `5 days`).
4. **Fuzzy Matching:** RapidFuzz (Levenshtein + Token Sort Ratio) matches extracted candidates against the canonical `medicines` database.
5. **Interactive Review:** Structured items are returned to the patient with match confidence for review before submission.

#### Feature 4: Drug-Drug Interaction (DDI) Detection
1. **Cart / Prescription Input:** Aggregates all salt names/active ingredients across selected medications.
2. **Matrix Combinatorics:** Generates pairwise permutations $\binom{n}{2}$ of active salts.
3. **Interaction Rule Lookup:** Checks pair against pre-compiled interaction dataset (DrugBank / openFDA rules).
4. **Severity Stratification:** Classifies interactions into `MINOR`, `MODERATE`, `SEVERE`, or `CONTRAINDICATED`.
5. **Patient & Doctor Explanation:** Outputs plain-language patient explanations alongside clinical mechanisms of action.

#### Feature 5: Doctor Portal Prescription Verification Workflow
1. **Submission:** Patient submits parsed prescription to doctor queue (state: `PENDING_REVIEW`).
2. **Doctor Workspace:** Verified Doctor opens the review interface:
   - Left Pane: Original prescription high-res image with zoom/pan.
   - Right Pane: AI-extracted medicines list + AI DDI interaction alerts.
3. **Itemized Audit:** Doctor inspects each item and takes explicit action:
   - **Approve:** Confirms AI parsed name, dose, frequency.
   - **Modify:** Corrects salt, alters dose/frequency, or specifies a therapeutic substitution.
   - **Reject:** Marks illegitimate or illegible item with clinical notes.
4. **Verification & Cryptographic Seal:** Doctor clicks "Verify & Sign".
   - System updates prescription status to `VERIFIED` or `MODIFIED`.
   - Generates SHA-256 digital signature hash (`doctor_id`, `prescription_id`, `timestamp`, `item_hashes`).
   - Generates tamper-evident PDF with embedded verification QR code pointing to public authenticity verification endpoint.
   - Unlocks downstream ordering, reminder scheduling, and generic substitution flows.

#### Feature 6: Medicine Strip QR & DataMatrix Scanner
1. **Camera Acquisition:** Browser or mobile camera scans 2D DataMatrix / QR / Barcode printed on the medicine blister pack.
2. **GS1 Application Identifier Parsing:** Parses GS1 standard strings:
   - `(01)` GTIN (Global Trade Item Number - 14 digits)
   - `(17)` Expiry Date (YYMMDD format)
   - `(10)` Batch / Lot Number
   - `(21)` Serial Number
3. **Product Lookup & Safety Verification:**
   - Queries `medicines` database by GTIN / Barcode.
   - Compares parsed expiry date against current server date (flags `EXPIRED` or `EXPIRING_SOON` if $\le 60$ days).
   - Validates batch against known manufacturer recall notices.
4. **Actionable Context:** Displays complete medicine profile with one-click actions: "Add to Current Medications", "Set Adherence Reminder", "Check Interactions", "Ask AI Assistant".

---

## 2. Database Schema (PostgreSQL / SQLAlchemy)

The database schema is designed with high normalization, strict relational integrity, indexed lookup columns, and clinical auditability.

### 2.1 Entity Relationship Overview
- `users` (1) <---> (0..1) `doctor_profiles`
- `users` (1) <---> (0..N) `prescriptions` (as Patient)
- `users` (1) <---> (0..N) `prescriptions` (as Assigned Doctor)
- `prescriptions` (1) <---> (1..N) `prescription_items`
- `prescriptions` (1) <---> (0..N) `prescription_audit_logs`
- `medicines` (1) <---> (0..N) `prescription_items`
- `medicines` (1) <---> (0..N) `medicine_batches`
- `users` (1) <---> (0..N) `medicine_reminders`
- `medicine_reminders` (1) <---> (0..N) `reminder_logs`
- `users` (1) <---> (0..N) `chat_sessions`
- `chat_sessions` (1) <---> (0..N) `chat_messages`
- `medicines` (N) <---> (N) `drug_interactions` (via normalized salt names)

---

### 2.2 Table Definitions & Specifications

#### 1. `users`
Core identity table supporting Role-Based Access Control (RBAC).

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Unique user identifier |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL, INDEX | Login email address |
| `password_hash` | VARCHAR(255) | NOT NULL | Argon2id / bcrypt password hash |
| `full_name` | VARCHAR(150) | NOT NULL | User's full legal name |
| `phone_number` | VARCHAR(20) | NULL | Contact phone number |
| `role` | VARCHAR(20) | NOT NULL, DEFAULT 'PATIENT' | Enum: `PATIENT`, `DOCTOR`, `ADMIN` |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Account state |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Registration timestamp |
| `updated_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Profile update timestamp |

#### 2. `doctor_profiles`
Stores professional accreditation credentials required for doctor role verification.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Profile identifier |
| `user_id` | VARCHAR(36) | FOREIGN KEY (`users.id`), UNIQUE, NOT NULL | Linked doctor user account |
| `registration_number` | VARCHAR(100) | UNIQUE, NOT NULL, INDEX | Medical Council Reg ID (e.g., MCI/State Council) |
| `medical_council` | VARCHAR(150) | NOT NULL | State / National Medical Council name |
| `specialization` | VARCHAR(150) | NOT NULL | Specialty (e.g., General Medicine, Cardiology) |
| `hospital_affiliation`| VARCHAR(200) | NULL | Current hospital or clinic name |
| `qualification` | VARCHAR(100) | NOT NULL | Degree (e.g., MBBS, MD, MS) |
| `verification_status` | VARCHAR(20) | NOT NULL, DEFAULT 'PENDING' | Enum: `PENDING`, `APPROVED`, `REJECTED` |
| `reviewed_by_admin_id`| VARCHAR(36) | FOREIGN KEY (`users.id`), NULL | Admin who approved/rejected |
| `reviewed_at` | TIMESTAMP WITH TIME ZONE | NULL | Approval timestamp |
| `rejection_reason` | TEXT | NULL | Administrative note if rejected |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Application submission time |

#### 3. `medicines`
Comprehensive pharmaceutical catalog with composition, pricing, and GTIN indexing.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Unique medicine ID |
| `brand_name` | VARCHAR(200) | NOT NULL, INDEX | Commercial brand name (e.g., Augmentin 625) |
| `generic_name` | VARCHAR(255) | NOT NULL, INDEX | Primary active generic description |
| `composition` | VARCHAR(255) | NOT NULL, INDEX | Standardized active salts & strengths (e.g., Amoxicillin 500mg + Clavulanate 125mg) |
| `normalized_salt` | VARCHAR(255) | NOT NULL, INDEX | Lowercased canonical salt string for substitution grouping |
| `dosage_form` | VARCHAR(50) | NOT NULL, INDEX | Form: `Tablet`, `Capsule`, `Syrup`, `Injection`, `Ointment` |
| `strength` | VARCHAR(100) | NOT NULL | Clinical strength metric (e.g., `625 mg`, `500 mg`) |
| `manufacturer` | VARCHAR(200) | NOT NULL | Pharmaceutical company name |
| `mrp` | DECIMAL(10, 2) | NOT NULL | Maximum Retail Price in currency units |
| `pack_size` | VARCHAR(50) | NOT NULL | Packaging info (e.g., `10 Tablets / Strip`) |
| `unit_price` | DECIMAL(10, 2) | NOT NULL, INDEX | Calculated per-tablet / per-ml unit cost for fair comparison |
| `prescription_required`| BOOLEAN | NOT NULL, DEFAULT TRUE | Schedule H / prescription-only requirement flag |
| `schedule_category` | VARCHAR(50) | DEFAULT 'Schedule H' | Regulatory schedule: `OTC`, `Schedule H`, `Schedule H1`, `Schedule X` |
| `gtin` | VARCHAR(14) | UNIQUE, NULL, INDEX | GS1 Global Trade Item Number |
| `barcode` | VARCHAR(50) | INDEX, NULL | EAN-13, UPC, or alternate barcode |
| `uses` | TEXT | NOT NULL | Therapeutic indications |
| `side_effects` | TEXT | NOT NULL | Documented adverse reactions |
| `contraindications` | TEXT | NOT NULL | Health conditions prohibiting use |
| `storage_instructions`| VARCHAR(255)| DEFAULT 'Store below 25°C in a dry place' | Storage temperature and conditions |
| `is_active` | BOOLEAN | DEFAULT TRUE | Catalog visibility status |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Entry creation date |

#### 4. `drug_interactions`
Curated clinical knowledge base of drug-drug interactions with severity classification.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Interaction record ID |
| `drug_a_salt` | VARCHAR(150) | NOT NULL, INDEX | Canonical salt name A (lowercased) |
| `drug_b_salt` | VARCHAR(150) | NOT NULL, INDEX | Canonical salt name B (lowercased) |
| `severity` | VARCHAR(20) | NOT NULL, INDEX | Enum: `MINOR`, `MODERATE`, `SEVERE`, `CONTRAINDICATED` |
| `description` | TEXT | NOT NULL | Clinical summary of the interaction |
| `mechanism` | TEXT | NULL | Pharmacological mechanism (e.g., CYP3A4 inhibition) |
| `management_advice` | TEXT | NOT NULL | Recommended clinical action (e.g., dose space, avoid) |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Record creation date |

#### 5. `prescriptions`
Prescription entity tracking OCR parsing, verification state machine, and doctor signature.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Prescription unique ID |
| `patient_id` | VARCHAR(36) | FOREIGN KEY (`users.id`), NOT NULL, INDEX | Patient owner ID |
| `assigned_doctor_id` | VARCHAR(36) | FOREIGN KEY (`users.id`), NULL, INDEX | Doctor reviewing the prescription |
| `image_url` | VARCHAR(500) | NOT NULL | Local path / URL to uploaded prescription scan |
| `status` | VARCHAR(20) | NOT NULL, DEFAULT 'PENDING_REVIEW' | Enum: `DRAFT`, `PENDING_REVIEW`, `IN_REVIEW`, `VERIFIED`, `MODIFIED`, `REJECTED` |
| `ocr_raw_text` | TEXT | NULL | Unfiltered OCR string from Tesseract / EasyOCR |
| `ocr_confidence_score`| DECIMAL(5, 2)| NULL | Mean OCR confidence percentage |
| `patient_notes` | TEXT | NULL | Symptoms or instructions provided by patient |
| `doctor_notes` | TEXT | NULL | Overall clinical feedback from reviewing doctor |
| `signature_hash` | VARCHAR(255) | NULL | SHA-256 digital signature computed upon doctor sign |
| `signed_pdf_url` | VARCHAR(500) | NULL | Filepath of generated doctor-certified PDF with QR |
| `verified_at` | TIMESTAMP WITH TIME ZONE | NULL | Doctor sign timestamp |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Upload timestamp |
| `updated_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Last state transition timestamp |

#### 6. `prescription_items`
Individual line items extracted from the prescription, editable by patient and verified by doctor.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Item unique ID |
| `prescription_id` | VARCHAR(36) | FOREIGN KEY (`prescriptions.id`), NOT NULL, INDEX | Linked prescription ID |
| `matched_medicine_id` | VARCHAR(36) | FOREIGN KEY (`medicines.id`), NULL | Matched catalog medicine ID |
| `raw_extracted_text` | VARCHAR(255) | NOT NULL | Raw text line as recognized by OCR |
| `medicine_name` | VARCHAR(200) | NOT NULL | Confirmed or fuzzy-matched medicine name |
| `dosage` | VARCHAR(100) | NOT NULL | Strength / dose (e.g., `500 mg`, `10 ml`) |
| `frequency` | VARCHAR(100) | NOT NULL | Regimen (e.g., `1-0-1`, `Once Daily After Food`) |
| `duration` | VARCHAR(100) | NOT NULL | Treatment length (e.g., `5 days`, `1 month`) |
| `instructions` | VARCHAR(255) | NULL | Specific administration advice |
| `ocr_confidence` | DECIMAL(5, 2)| NULL | Item-level OCR confidence score |
| `verification_status` | VARCHAR(20) | NOT NULL, DEFAULT 'PENDING' | Enum: `PENDING`, `APPROVED`, `MODIFIED`, `REJECTED` |
| `doctor_substitute_id`| VARCHAR(36) | FOREIGN KEY (`medicines.id`), NULL | Alternative medicine assigned by doctor |
| `doctor_comment` | TEXT | NULL | Line-item note from reviewing doctor |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Creation timestamp |

#### 7. `prescription_audit_logs`
Immutable audit ledger satisfying healthcare compliance and legal non-repudiation.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Audit log entry ID |
| `prescription_id` | VARCHAR(36) | FOREIGN KEY (`prescriptions.id`), NOT NULL, INDEX | Target prescription |
| `actor_id` | VARCHAR(36) | FOREIGN KEY (`users.id`), NOT NULL | User performing the action |
| `actor_role` | VARCHAR(20) | NOT NULL | Role at time of action (`PATIENT`, `DOCTOR`, `ADMIN`) |
| `action` | VARCHAR(100) | NOT NULL | Action identifier: `UPLOAD`, `SUBMIT`, `MODIFY_ITEM`, `SIGN_VERIFY`, `REJECT` |
| `previous_state` | JSONB / TEXT | NULL | Snapshot of state prior to action |
| `new_state` | JSONB / TEXT | NULL | Snapshot of state after action |
| `ip_address` | VARCHAR(50) | NULL | Request IP address |
| `user_agent` | VARCHAR(255) | NULL | Client user agent string |
| `timestamp` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW(), INDEX | Exact UTC timestamp |

#### 8. `medicine_reminders`
Medication adherence scheduling table.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Reminder schedule ID |
| `user_id` | VARCHAR(36) | FOREIGN KEY (`users.id`), NOT NULL, INDEX | Target patient |
| `prescription_id` | VARCHAR(36) | FOREIGN KEY (`prescriptions.id`), NULL | Originating prescription (if derived) |
| `medicine_name` | VARCHAR(200) | NOT NULL | Name of medicine |
| `dosage` | VARCHAR(100) | NOT NULL | Dose per intake (e.g., `1 Tablet (500mg)`) |
| `reminder_times` | JSONB / TEXT | NOT NULL | Array of 24h times, e.g. `["08:00", "14:00", "20:00"]` |
| `meal_relation` | VARCHAR(50) | DEFAULT 'AFTER_FOOD' | Enum: `BEFORE_FOOD`, `AFTER_FOOD`, `WITH_FOOD`, `EMPTY_STOMACH` |
| `start_date` | DATE | NOT NULL | Therapy start date |
| `end_date` | DATE | NULL | Therapy conclusion date |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Reminder schedule active toggle |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Record creation date |

#### 9. `reminder_logs`
Historical compliance logs tracking individual dose intakes.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Adherence log ID |
| `reminder_id` | VARCHAR(36) | FOREIGN KEY (`medicine_reminders.id`), NOT NULL, INDEX | Parent reminder schedule |
| `scheduled_time` | TIMESTAMP WITH TIME ZONE | NOT NULL, INDEX | Exact time dose was due |
| `status` | VARCHAR(20) | NOT NULL, DEFAULT 'PENDING' | Enum: `PENDING`, `NOTIFIED`, `TAKEN`, `SKIPPED`, `MISSED` |
| `responded_at` | TIMESTAMP WITH TIME ZONE | NULL | When user marked dose |
| `notes` | VARCHAR(255) | NULL | User note (e.g., "Felt nauseous, skipped") |

#### 10. `medicine_batches`
Physical batch tracking for blister strip GS1 QR verification.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Batch record ID |
| `medicine_id` | VARCHAR(36) | FOREIGN KEY (`medicines.id`), NOT NULL, INDEX | Linked catalog product |
| `batch_number` | VARCHAR(50) | NOT NULL, INDEX | Batch / Lot number (GS1 AI 10) |
| `gtin` | VARCHAR(14) | NOT NULL, INDEX | Global Trade Item Number (GS1 AI 01) |
| `expiry_date` | DATE | NOT NULL, INDEX | Official batch expiry date |
| `manufacturing_date` | DATE | NOT NULL | Manufacturing date |
| `is_recalled` | BOOLEAN | NOT NULL, DEFAULT FALSE | Counterfeit / recall flag |
| `recall_reason` | TEXT | NULL | Reason published by health regulator |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Batch record creation date |

#### 11. `chat_sessions` & `chat_messages`
Conversational RAG assistant session memory.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) / UUID | PRIMARY KEY | Session / Message ID |
| `user_id` / `session_id` | VARCHAR(36) | FOREIGN KEY, INDEX | User or Session relationship |
| `role` | VARCHAR(20) | NOT NULL | `user`, `assistant`, `system` |
| `content` | TEXT | NOT NULL | Chat message text content |
| `cited_sources` | JSONB / TEXT | NULL | List of cited monograph chunks and titles |
| `disclaimer_included` | BOOLEAN | DEFAULT TRUE | Verification that disclaimer was attached |
| `created_at` | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() | Timestamp |

---

## 3. Comprehensive API Endpoint Specification

All endpoints are versioned under `/api/v1` and utilize standard HTTP status codes, structured JSON error responses, and JWT Bearer authorization.

### 3.1 Authentication & User Management (`/api/v1/auth`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register patient or doctor (with registration details) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and return JWT bearer token + user object |
| `GET` | `/api/v1/auth/me` | Authenticated | Retrieve authenticated user profile and permissions |
| `PUT` | `/api/v1/auth/profile` | Authenticated | Update personal profile details |
| `POST` | `/api/v1/auth/refresh` | Authenticated | Refresh expired access token |

### 3.2 Admin Portal Management (`/api/v1/admin`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/doctors/pending` | Admin Only | List unapproved doctor accounts awaiting credential review |
| `POST` | `/api/v1/admin/doctors/{doctor_id}/verify` | Admin Only | Approve or reject doctor medical registration license |
| `GET` | `/api/v1/admin/audit-logs` | Admin Only | System-wide clinical and security audit ledger |
| `GET` | `/api/v1/admin/stats` | Admin Only | Metrics on prescriptions, verifications, and active users |

### 3.3 Medicine Catalog & Generic Substitution (`/api/v1/medicines`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `GET` | `/api/v1/medicines/search` | Public | Multi-modal search: brand name, generic salt, composition, symptom |
| `GET` | `/api/v1/medicines/{id}` | Public | Detailed monograph: uses, dosage, side effects, contraindications |
| `GET` | `/api/v1/medicines/{id}/alternatives` | Public | Fetch bioequivalent generics ranked by unit cost with % savings |
| `POST` | `/api/v1/medicines/compare` | Public | Side-by-side comparison of 2 to 4 medicines across price, salt, uses |
| `POST` | `/api/v1/medicines` | Admin Only | Add new pharmaceutical product to catalog |
| `PUT` | `/api/v1/medicines/{id}` | Admin Only | Update catalog medicine information |

### 3.4 Conversational RAG Health Assistant (`/api/v1/assistant`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `POST` | `/api/v1/assistant/chat` | Authenticated | Send prompt to RAG assistant; receives answer, cited chunks & disclaimer |
| `GET` | `/api/v1/assistant/sessions` | Authenticated | Retrieve user conversation history sessions |
| `GET` | `/api/v1/assistant/sessions/{id}` | Authenticated | Retrieve full message thread for a chat session |
| `DELETE`| `/api/v1/assistant/sessions/{id}` | Authenticated | Delete a conversation session |

### 3.5 Prescription OCR & Patient Pipeline (`/api/v1/prescriptions`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `POST` | `/api/v1/prescriptions/upload` | Patient | Upload image/PDF; triggers OCR, NLP parsing & fuzzy database match |
| `GET` | `/api/v1/prescriptions` | Patient | List patient's uploaded prescriptions and verification statuses |
| `GET` | `/api/v1/prescriptions/{id}` | Patient / Doctor / Admin | Retrieve full prescription detail, items, and verification state |
| `PUT` | `/api/v1/prescriptions/{id}/items` | Patient (Draft) | Update or correct OCR items prior to doctor submission |
| `POST` | `/api/v1/prescriptions/{id}/submit`| Patient | Submit prescription into doctor verification queue |
| `GET` | `/api/v1/prescriptions/{id}/audit` | Authenticated | View immutable verification audit trail |
| `GET` | `/api/v1/prescriptions/{id}/pdf` | Authenticated | Download doctor-verified PDF prescription with authenticity QR |

### 3.6 Doctor Verification Portal (`/api/v1/doctor`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `GET` | `/api/v1/doctor/queue` | Verified Doctor | Retrieve pending prescriptions queue (unverified or assigned) |
| `POST` | `/api/v1/doctor/prescriptions/{id}/claim` | Verified Doctor | Assign prescription to current doctor for review |
| `PUT` | `/api/v1/doctor/prescriptions/{id}/item/{item_id}`| Verified Doctor | Approve, modify (dose/frequency/substitute), or reject line item |
| `POST` | `/api/v1/doctor/prescriptions/{id}/verify-and-sign`| Verified Doctor | Cryptographically sign and seal prescription; generate stamped PDF |
| `POST` | `/api/v1/doctor/prescriptions/{id}/reject` | Verified Doctor | Reject entire prescription with clinical justification |

### 3.7 Drug-Drug Interaction Checker (`/api/v1/interactions`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `POST` | `/api/v1/interactions/check` | Public / Auth | Input array of medicine IDs or active salt strings; returns DDI matrix |
| `GET` | `/api/v1/interactions/pair` | Public / Auth | Direct interaction lookup between two active ingredients |

### 3.8 Medicine Strip QR / Barcode Scanner (`/api/v1/scanner`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `POST` | `/api/v1/scanner/decode-image` | Public / Auth | Upload image of blister strip for server-side OpenCV/pyzbar decoding |
| `POST` | `/api/v1/scanner/lookup` | Public / Auth | Parse GS1 string / GTIN / Barcode; returns product, expiry & recall status |
| `GET` | `/api/v1/scanner/verify-rx/{rx_id}` | Public | Public QR verification endpoint to confirm doctor-signed prescription authenticity |

### 3.9 Medication Adherence Reminders (`/api/v1/reminders`)

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `POST` | `/api/v1/reminders` | Patient | Create medication adherence reminder schedule |
| `GET` | `/api/v1/reminders` | Patient | List active and historical reminders for patient |
| `PUT` | `/api/v1/reminders/{id}` | Patient | Update schedule, dosage, or reminder times |
| `DELETE`| `/api/v1/reminders/{id}` | Patient | Cancel reminder schedule |
| `POST` | `/api/v1/reminders/{id}/log` | Patient | Record adherence response (`TAKEN`, `SKIPPED`, `MISSED`) |
| `GET` | `/api/v1/reminders/adherence-stats`| Patient | Retrieve adherence compliance percentage metrics |

---

## 4. Proposed Modular Project Structure

```text
MediSource/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                    # FastAPI application initialization & middleware
│   │   ├── config.py                  # Pydantic BaseSettings (env configs)
│   │   ├── database.py                # SQLAlchemy engine, session maker, base model
│   │   ├── models/                    # Declarative ORM models
│   │   │   ├── __init__.py
│   │   │   ├── user.py                # User & DoctorProfile models
│   │   │   ├── medicine.py            # Medicine & MedicineBatch models
│   │   │   ├── prescription.py        # Prescription, PrescriptionItem, AuditLog models
│   │   │   ├── interaction.py         # DrugInteraction model
│   │   │   ├── reminder.py            # MedicineReminder & ReminderLog models
│   │   │   └── chat.py                # ChatSession & ChatMessage models
│   │   ├── schemas/                   # Pydantic v2 validation schemas
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── medicine.py
│   │   │   ├── prescription.py
│   │   │   ├── interaction.py
│   │   │   ├── assistant.py
│   │   │   ├── scanner.py
│   │   │   └── reminder.py
│   │   ├── api/v1/                    # Version 1 API routers
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── admin.py
│   │   │   ├── medicines.py
│   │   │   ├── assistant.py
│   │   │   ├── prescriptions.py
│   │   │   ├── doctor.py
│   │   │   ├── interactions.py
│   │   │   ├── scanner.py
│   │   │   └── reminders.py
│   │   ├── services/                  # Business logic & AI algorithms
│   │   │   ├── __init__.py
│   │   │   ├── auth_service.py        # Token generation, password hashing, RBAC
│   │   │   ├── search_service.py      # Trigram search + generic bioequivalent ranking
│   │   │   ├── rag_service.py         # ChromaDB retrieval + LangChain assistant
│   │   │   ├── ocr_service.py         # OpenCV image prep + OCR + fuzzy matcher
│   │   │   ├── interaction_service.py # Pairwise interaction detection & explanations
│   │   │   ├── verification_service.py# State machine, SHA-256 seal, PDF certifier
│   │   │   ├── scanner_service.py     # GS1-128 parser, expiry & counterfeit checker
│   │   │   └── reminder_service.py    # Adherence scheduler & notification dispatcher
│   │   ├── utils/                     # Utility helpers
│   │   │   ├── __init__.py
│   │   │   ├── security.py            # JWT and cryptography utilities
│   │   │   ├── gs1_parser.py          # Application Identifier (AI) regex engine
│   │   │   ├── pdf_generator.py       # ReportLab certified PDF with QR watermark
│   │   │   └── audit_logger.py        # Non-repudiation audit logging helper
│   │   └── data/                      # Initial seed datasets
│   │       ├── seed_data.py           # Database seeder script
│   │       ├── medicines_seed.json    # Canonical medicine dataset with prices & GTIN
│   │       ├── interactions_seed.json # Clinically verified drug-drug interactions
│   │       └── monographs_seed.json   # Knowledge chunks for vector DB RAG
│   ├── tests/                         # Pytest test suite
│   │   ├── __init__.py
│   │   ├── conftest.py                # Test DB fixtures and mock clients
│   │   ├── test_auth.py               # Auth & RBAC access tests
│   │   ├── test_search.py             # Semantic search & price comparison tests
│   │   ├── test_ocr_parsing.py        # OCR cleaning & fuzzy matching unit tests
│   │   ├── test_interactions.py       # DDI detection matrix tests
│   │   ├── test_verification.py       # Doctor workflow & signature tests
│   │   ├── test_scanner.py            # GS1 QR parser & expiry validation tests
│   │   └── test_reminders.py          # Adherence scheduling tests
│   ├── uploads/                       # Secure local storage (Rx scans, signed PDFs)
│   ├── chroma_db/                     # Persistent ChromaDB vector files
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/
│   │   ├── components/                # Modular reusable UI components
│   │   │   ├── Navbar.jsx
│   │   │   ├── Footer.jsx
│   │   │   ├── DisclaimerBanner.jsx   # Prominent medical disclaimer banner
│   │   │   ├── ProtectedRoute.jsx     # Role-based route guard
│   │   │   ├── MedicineCard.jsx       # Medicine display with generic alternative badge
│   │   │   ├── ComparisonTable.jsx    # Side-by-side comparison matrix
│   │   │   ├── InteractionAlertBadge.jsx
│   │   │   ├── QRScannerModal.jsx     # Live camera scanner with html5-qrcode
│   │   │   └── AuditTimeline.jsx      # Prescription verification history
│   │   ├── pages/                     # Full page views
│   │   │   ├── Home.jsx               # Landing page & feature showcase
│   │   │   ├── SearchPage.jsx         # Search, filter, cheapest generic highlights
│   │   │   ├── MedicineDetails.jsx    # Full monograph & generic alternatives
│   │   │   ├── ComparePage.jsx        # Multi-drug comparative analysis
│   │   │   ├── AssistantChat.jsx      # Conversational RAG assistant with sources
│   │   │   ├── PrescriptionUpload.jsx # Patient OCR upload, preview & submit
│   │   │   ├── DoctorDashboard.jsx    # Doctor verification worklist & review pane
│   │   │   ├── QRScannerPage.jsx      # Medicine strip scan & safety breakdown
│   │   │   ├── RemindersPage.jsx      # Adherence tracker & reminder manager
│   │   │   ├── AdminDashboard.jsx     # Doctor approvals & system metrics
│   │   │   ├── Login.jsx              # Unified login
│   │   │   └── Register.jsx           # Patient & Doctor registration
│   │   ├── services/                  # Axios API services
│   │   │   ├── api.js                 # Central Axios instance with JWT interceptor
│   │   │   ├── authApi.js
│   │   │   ├── medicineApi.js
│   │   │   ├── prescriptionApi.js
│   │   │   └── scannerApi.js
│   │   ├── context/
│   │   │   └── AuthContext.jsx        # User state, token, role authorization
│   │   ├── App.jsx                    # Routing configuration
│   │   ├── index.css                  # Custom styling, dark mode, glassmorphism
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── index.html
├── docs/                              # Project documentation & report materials
│   ├── ARCHITECTURE_AND_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   └── TESTING_AND_DEMO_GUIDE.md
├── docker-compose.yml
└── README.md
```

---

## 5. Architectural Quality Attributes & Non-Functional Guarantees

1. **Healthcare Data Privacy & Security:**
   - Password hashing via secure algorithms (`Argon2id` / `bcrypt`).
   - JWT tokens with role claims and short expirations (15–60 min), protected with cryptographic signing keys in `.env`.
   - Access to prescription documents strictly isolated by patient ownership or verified doctor assignment.
2. **Clinical Safety & Legal Compliance:**
   - Every AI response embeds a permanent medical disclaimer: *"MediSource AI is an informational tool and does not provide clinical diagnosis. Always consult a certified healthcare professional."*
   - Unverified prescriptions explicitly restrict automatic ordering and highlight a bold warning badge.
   - Doctor verification requires atomic item review, digital signature hashing, and audit log generation.
3. **High-Performance Semantic Retrieval:**
   - Vector database (ChromaDB) initialized locally with sentence-transformers for sub-100ms similarity scoring.
   - Database indexes placed on all frequently queried columns (`generic_name`, `normalized_salt`, `gtin`, `status`).
4. **Resilience & Graceful Degradation:**
   - OCR pipeline supports fuzzy matching tolerances so slight optical misspellings (e.g., "Augmentn" -> "Augmentin") are corrected.
   - QR scanner gracefully falls back from GS1 parsing to raw barcode lookup or manual search entry if a strip barcode is damaged.
