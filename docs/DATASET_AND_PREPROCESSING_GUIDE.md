# MediSource: Dataset Acquisition & Preprocessing Guide

This document outlines the clinical datasets, public data sources, and data engineering pipelines utilized in the **MediSource** platform for semantic search, generic substitution, drug-drug interaction detection, and RAG-based clinical assistant retrieval.

---

## 1. Primary Clinical Datasets & Data Sources

| Domain | Primary Source | Secondary / Validation Source | Data Extracted |
|---|---|---|---|
| **Medicine Catalog & Prices** | **PMBJP (Pradhan Mantri Bhartiya Janaushadhi Pariyojana)** Open Drug Catalog | **National Formulary of India (NFI)** & **openFDA NDC Directory** | Brand names, generic names, active salt compositions, strengths, dosage forms, MRP, manufacturer, packaging |
| **Drug-Drug Interactions (DDI)** | **DrugBank Open Dataset** (Academic / Clinical subset) | **NIH RxNav API** & **openFDA Adverse Events API** | Active salt pairs, clinical severity (`MINOR`, `MODERATE`, `SEVERE`, `CONTRAINDICATED`), mechanism of action, management guidelines |
| **Clinical Monographs & RAG KB** | **DailyMed (NIH/NLM)** Structured Product Labels (SPL) | **WHO Model List of Essential Medicines** & MedlinePlus | Therapeutic indications, contraindications, dosage instructions, adverse reactions, pharmacology |
| **Barcode & Traceability Data** | **GS1 Healthcare General Specifications** | Global Trade Item Number (GTIN) Registry | 14-digit GTINs, batch format conventions, expiration date encoding standards |

---

## 2. Data Engineering & Preprocessing Pipeline

```mermaid
flowchart TD
    RawData[Raw Pharmaceutical Data: JSON / CSV / SPL XML] --> Cleaning[1. Text Sanitization & Lowercasing]
    Cleaning --> SaltNorm[2. Active Salt Normalization & Parsing]
    SaltNorm --> UnitNorm[3. Strength & Unit Normalization]
    UnitNorm --> PriceNorm[4. Unit-Price Calculation MRP / Pack Size]
    PriceNorm --> GS1Gen[5. GTIN & GS1 DataMatrix Tagging]
    GS1Gen --> Split[Output Pipeline]
    Split --> RelationalStore[(Relational Database: SQLite / PostgreSQL)]
    Split --> Chunking[6. Recursive Semantic Chunking: 500 tokens]
    Chunking --> Embeddings[7. Sentence-Transformers Vector Embeddings]
    Embeddings --> VectorStore[(ChromaDB Vector Store)]
```

### 2.1 Active Ingredient (Salt) Normalization
1. **Case & Punctuation Invariance:** All active salt strings are converted to lowercase and stripped of special typographical variations (e.g., `Amoxicillin & Potassium Clavulanate` $\rightarrow$ `amoxicillin + clavulanic acid`).
2. **Salt Equivalence Mapping:**
   - `amoxicillin trihydrate` $\rightarrow$ `amoxicillin`
   - `atorvastatin calcium` $\rightarrow$ `atorvastatin`
   - `metformin hydrochloride` $\rightarrow$ `metformin`
   - `paracetamol` / `acetaminophen` $\rightarrow$ `paracetamol`
3. **Compound Tokenization:** Multi-drug combination therapies (e.g., *Pantoprazole 40mg + Domperidone 30mg*) are tokenized into canonical component sets: `["pantoprazole:40mg", "domperidone:30mg"]` for precise bioequivalent matching.

### 2.2 Strength & Unit Normalization
- Standardizes metrics into milligrams (`mg`), micrograms (`mcg`), grams (`g`), or milliliters (`ml`).
- Resolves inconsistencies (e.g., `0.5g` $\rightarrow$ `500mg`, `625 mg` $\rightarrow$ `625mg`).

### 2.3 Unit-Price Normalization (For Fair Generic Comparison)
$$\text{Unit Price} = \frac{\text{Maximum Retail Price (MRP)}}{\text{Pack Quantity}}$$
- Example:
  - *Augmentin 625 Duo* (GSK): ₹204.00 for 10 tablets $\rightarrow$ **₹20.40 per tablet**
  - *Moxikind-CV 625* (Mankind): ₹120.00 for 10 tablets $\rightarrow$ **₹12.00 per tablet** (41% cheaper)
  - *Generic Jan Aushadhi Amoxy-Clav 625*: ₹60.00 for 10 tablets $\rightarrow$ **₹6.00 per tablet** (**70.6% savings**)

### 2.4 Vector Chunking for RAG Assistant
- Monographs are split using recursive character chunking:
  - Chunk Size: 500 characters / tokens
  - Chunk Overlap: 50 characters
  - Metadata Tags: `drug_name`, `generic_salt`, `section` (`uses`, `contraindications`, `side_effects`, `warnings`).
- Embeddings Model: `all-MiniLM-L6-v2` or `BAAI/bge-small-en-v1.5` generating 384-dimensional dense vectors stored in ChromaDB.
