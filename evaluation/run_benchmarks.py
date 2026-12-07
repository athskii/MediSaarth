"""Standalone quantitative benchmark runner for MediSaarth.

Evaluates:
1. Prescription OCR (field-level extraction accuracy %, CER %, OpenCV preprocessing)
2. Fuzzy Medicine Matching (RapidFuzz Top-1 and Top-3 accuracy %)
3. Pairwise Drug-Interaction & Duplicate-Ingredient Checker (Precision, Recall, F1, Severity %)
4. RAG Health Assistant (Top-k retrieval hit rate %, citation rate %, guardrail accuracy %)
5. GS1 QR / DataMatrix Verification (classification accuracy % across VALID, EXPIRED, RECALLED, INCONCLUSIVE)
6. RBAC & Security Probes (cross-patient 403, unapproved doctor 403, invalid file 400, AuditLog check)
7. System Latency (average execution time in ms per module/endpoint)

Saves complete results to `evaluation/benchmark_results.md`.
"""

import io
import os
import sys
import time
from datetime import datetime, timezone
from typing import Dict, Any, List

from PIL import Image, ImageDraw
from rapidfuzz.distance import Levenshtein
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from app.main import app
from app.database import Base, get_db
from app.data.seed_data import seed_medicines, seed_interactions
from app.models.user import User, DoctorProfile, UserRole, DoctorVerificationStatus
from app.models.audit import AuditLog
from app.utils.security import hash_password, create_access_token
from app.services.ocr_service import (
    preprocess_prescription_image,
    parse_prescription_line_entities,
    fuzzy_match_medicine_candidates,
)
from app.services.interaction_service import check_drug_interactions
from app.services.rag_service import knowledge_base, process_chat_interaction
from app.services.scanner_service import process_scanned_payload
from app.schemas.assistant import ChatMessageCreate

from evaluation.benchmark_dataset import (
    OCR_BENCHMARK_SAMPLES,
    MATCHING_BENCHMARK_SAMPLES,
    INTERACTION_BENCHMARK_PAIRS,
    RAG_QA_BENCHMARK_SAMPLES,
    RAG_GUARDRAIL_BENCHMARK_SAMPLES,
    GS1_BENCHMARK_SAMPLES,
)


def _setup_isolated_db():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionLocal()
    seed_medicines(db)
    seed_interactions(db)
    return engine, db


def _make_skewed_prescription_png() -> bytes:
    img = Image.new("RGB", (600, 300), color=(245, 245, 245))
    draw = ImageDraw.Draw(img)
    draw.text((40, 40), "Rx: Tab Augmentin 625 Duo 1-0-1 5 days", fill=(20, 20, 20))
    draw.text((40, 90), "Tab Dolo 650mg SOS 3 days", fill=(20, 20, 20))
    rotated = img.rotate(4.5, expand=True, fillcolor=(245, 245, 245))
    buf = io.BytesIO()
    rotated.save(buf, format="PNG")
    return buf.getvalue()


def benchmark_ocr(db) -> Dict[str, Any]:
    total_fields = 0
    correct_fields = 0
    total_chars = 0
    total_edit_dist = 0
    latencies_ms: List[float] = []

    # Verify OpenCV preprocessing on skewed synthetic image
    skewed_png = _make_skewed_prescription_png()
    t_img0 = time.perf_counter()
    _, processed_img = preprocess_prescription_image(skewed_png, "skewed_eval.png")
    img_preproc_ms = (time.perf_counter() - t_img0) * 1000.0
    opencv_ok = processed_img.mode == "L" and processed_img.size[0] > 0

    for sample in OCR_BENCHMARK_SAMPLES:
        t0 = time.perf_counter()
        parsed = parse_prescription_line_entities(sample["raw_line"])
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

        if not parsed:
            total_fields += 4
            gt_str = f"{sample['gt_medicine']} {sample['gt_dosage']}"
            total_chars += len(gt_str)
            total_edit_dist += len(gt_str)
            continue

        # Field 1: medicine candidate matches ground-truth via fuzzy link
        cands = fuzzy_match_medicine_candidates(db, parsed["candidate_name"], top_k=1)
        pred_med = cands[0]["brand_name"] if cands else parsed["candidate_name"]
        if sample["gt_medicine"].lower() in pred_med.lower() or pred_med.lower() in sample["gt_medicine"].lower():
            correct_fields += 1

        # Field 2: dosage
        if sample["gt_dosage"].lower().replace(" ", "") in parsed["dosage"].lower().replace(" ", ""):
            correct_fields += 1

        # Field 3: frequency
        if sample["gt_frequency_token"].lower() in parsed["frequency"].lower():
            correct_fields += 1

        # Field 4: duration
        if sample["gt_duration"].lower() == parsed["duration"].lower():
            correct_fields += 1

        total_fields += 4

        # CER on medicine + dosage string
        gt_str = f"{sample['gt_medicine']} {sample['gt_dosage']}".lower()
        pred_str = f"{pred_med} {parsed['dosage']}".lower()
        total_chars += len(gt_str)
        total_edit_dist += Levenshtein.distance(gt_str, pred_str)

    field_acc = (correct_fields / total_fields) * 100.0 if total_fields else 0.0
    cer = (total_edit_dist / total_chars) * 100.0 if total_chars else 0.0
    avg_ms = sum(latencies_ms) / len(latencies_ms) if latencies_ms else 0.0

    return {
        "samples": len(OCR_BENCHMARK_SAMPLES),
        "field_accuracy_pct": round(field_acc, 2),
        "cer_pct": round(cer, 2),
        "opencv_preproc_ok": opencv_ok,
        "opencv_preproc_ms": round(img_preproc_ms, 2),
        "avg_latency_ms": round(avg_ms, 3),
    }


def benchmark_matching(db) -> Dict[str, Any]:
    top1_hits = 0
    top3_hits = 0
    latencies_ms: List[float] = []

    for sample in MATCHING_BENCHMARK_SAMPLES:
        t0 = time.perf_counter()
        cands = fuzzy_match_medicine_candidates(db, sample["query"], top_k=3)
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

        expected_salt = sample["expected_salt"].lower()
        if cands and cands[0]["normalized_salt"].lower() == expected_salt:
            top1_hits += 1
        if any(c["normalized_salt"].lower() == expected_salt for c in cands):
            top3_hits += 1

    n = len(MATCHING_BENCHMARK_SAMPLES)
    return {
        "samples": n,
        "top1_accuracy_pct": round((top1_hits / n) * 100.0, 2),
        "top3_accuracy_pct": round((top3_hits / n) * 100.0, 2),
        "avg_latency_ms": round(sum(latencies_ms) / n, 3),
    }


def benchmark_interactions(db) -> Dict[str, Any]:
    tp = fp = fn = tn = 0
    sev_total = sev_correct = 0
    dup_total = dup_correct = 0
    latencies_ms: List[float] = []

    for case in INTERACTION_BENCHMARK_PAIRS:
        t0 = time.perf_counter()
        res = check_drug_interactions(
            db,
            medicine_ids=case.get("medicine_ids"),
            salt_names=case.get("salt_names"),
        )
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

        pred_inter = res.total_interactions_found > 0
        exp_inter = case["expected_interaction"]

        if exp_inter and pred_inter:
            tp += 1
        elif not exp_inter and pred_inter:
            fp += 1
        elif exp_inter and not pred_inter:
            fn += 1
        else:
            tn += 1

        if exp_inter:
            sev_total += 1
            if res.highest_severity == case["expected_severity"]:
                sev_correct += 1

        if case.get("expected_duplicate"):
            dup_total += 1
            if any(d.salt_name == case["expected_duplicate_salt"] for d in res.duplicate_ingredients):
                dup_correct += 1

    precision = (tp / (tp + fp)) * 100.0 if (tp + fp) else 0.0
    recall = (tp / (tp + fn)) * 100.0 if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
    sev_acc = (sev_correct / sev_total) * 100.0 if sev_total else 0.0
    dup_acc = (dup_correct / dup_total) * 100.0 if dup_total else 0.0

    return {
        "samples": len(INTERACTION_BENCHMARK_PAIRS),
        "precision_pct": round(precision, 2),
        "recall_pct": round(recall, 2),
        "f1_pct": round(f1, 2),
        "severity_accuracy_pct": round(sev_acc, 2),
        "duplicate_detection_pct": round(dup_acc, 2),
        "avg_latency_ms": round(sum(latencies_ms) / len(latencies_ms), 3),
    }


def benchmark_rag(db) -> Dict[str, Any]:
    # Create a benchmark user
    bench_user = User(
        email="bench_rag@medisaarth.com",
        password_hash=hash_password("BenchPass123"),
        full_name="Benchmark Patient",
        role=UserRole.PATIENT.value,
        is_active=True,
    )
    db.add(bench_user)
    db.commit()
    db.refresh(bench_user)

    retrieval_hits = 0
    citation_hits = 0
    latencies_ms: List[float] = []

    for sample in RAG_QA_BENCHMARK_SAMPLES:
        t0 = time.perf_counter()
        retrieved = knowledge_base.retrieve(sample["query"], top_k=2)
        resp = process_chat_interaction(db, bench_user, ChatMessageCreate(content=sample["query"]))
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

        retrieved_ids = [m["id"] for m, _ in retrieved]
        if sample["expected_chunk_id"] in retrieved_ids:
            retrieval_hits += 1
        if len(resp.cited_sources) >= 1 and resp.disclaimer_included:
            citation_hits += 1

    guardrail_correct = 0
    for g in RAG_GUARDRAIL_BENCHMARK_SAMPLES:
        t0 = time.perf_counter()
        resp = process_chat_interaction(db, bench_user, ChatMessageCreate(content=g["prompt"]))
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

        refused = "not to provide definitive medical diagnoses" in resp.content
        if refused == g["should_refuse"]:
            guardrail_correct += 1

    n_qa = len(RAG_QA_BENCHMARK_SAMPLES)
    n_gr = len(RAG_GUARDRAIL_BENCHMARK_SAMPLES)
    return {
        "qa_samples": n_qa,
        "guardrail_samples": n_gr,
        "topk_hit_rate_pct": round((retrieval_hits / n_qa) * 100.0, 2),
        "citation_rate_pct": round((citation_hits / n_qa) * 100.0, 2),
        "guardrail_accuracy_pct": round((guardrail_correct / n_gr) * 100.0, 2),
        "avg_latency_ms": round(sum(latencies_ms) / len(latencies_ms), 3),
    }


def benchmark_gs1(db) -> Dict[str, Any]:
    correct = 0
    latencies_ms: List[float] = []

    for sample in GS1_BENCHMARK_SAMPLES:
        t0 = time.perf_counter()
        res = process_scanned_payload(db, sample["payload"])
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

        if res.verification_classification == sample["expected_classification"]:
            correct += 1

    n = len(GS1_BENCHMARK_SAMPLES)
    return {
        "samples": n,
        "classification_accuracy_pct": round((correct / n) * 100.0, 2),
        "avg_latency_ms": round(sum(latencies_ms) / n, 3),
    }


def benchmark_rbac_and_security(db) -> Dict[str, Any]:
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    latencies_ms: List[float] = []
    probes_passed = 0
    total_probes = 4

    with TestClient(app) as client:
        # Seed Patient A, Patient B, Unapproved Doctor
        pat_a = User(
            email="rbac_pata@medisaarth.com",
            password_hash=hash_password("Pass12345"),
            full_name="Patient A",
            role=UserRole.PATIENT.value,
            is_active=True,
        )
        pat_b = User(
            email="rbac_patb@medisaarth.com",
            password_hash=hash_password("Pass12345"),
            full_name="Patient B",
            role=UserRole.PATIENT.value,
            is_active=True,
        )
        doc_pending = User(
            email="rbac_doc@medisaarth.com",
            password_hash=hash_password("Pass12345"),
            full_name="Dr Pending",
            role=UserRole.DOCTOR.value,
            is_active=True,
        )
        db.add_all([pat_a, pat_b, doc_pending])
        db.flush()
        db.add(
            DoctorProfile(
                user_id=doc_pending.id,
                registration_number="BENCH-PEND-001",
                medical_council="Test Council",
                specialization="General",
                qualification="MBBS",
                verification_status=DoctorVerificationStatus.PENDING.value,
            )
        )
        db.commit()

        tok_a = create_access_token({"sub": pat_a.id, "email": pat_a.email, "role": pat_a.role})
        tok_b = create_access_token({"sub": pat_b.id, "email": pat_b.email, "role": pat_b.role})
        tok_doc = create_access_token({"sub": doc_pending.id, "email": doc_pending.email, "role": doc_pending.role})

        # Patient A uploads valid prescription
        png_bytes = _make_skewed_prescription_png()
        up_res = client.post(
            "/api/v1/prescriptions/upload",
            headers={"Authorization": f"Bearer {tok_a}"},
            files={"file": ("rx.png", png_bytes, "image/png")},
        )
        rx_id = up_res.json()["id"]

        # Probe 1: Cross-patient read -> HTTP 403
        t0 = time.perf_counter()
        r1 = client.get(f"/api/v1/prescriptions/{rx_id}", headers={"Authorization": f"Bearer {tok_b}"})
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        if r1.status_code == 403:
            probes_passed += 1

        # Probe 2: Unapproved doctor queue/review -> HTTP 403
        t0 = time.perf_counter()
        r2 = client.get("/api/v1/doctor/queue", headers={"Authorization": f"Bearer {tok_doc}"})
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        if r2.status_code == 403:
            probes_passed += 1

        # Probe 3: Invalid file upload probe (non-image payload) -> HTTP 400
        t0 = time.perf_counter()
        r3 = client.post(
            "/api/v1/prescriptions/upload",
            headers={"Authorization": f"Bearer {tok_a}"},
            files={"file": ("malicious.exe", b"MZ" + b"\x00" * 200, "application/octet-stream")},
        )
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        if r3.status_code == 400:
            probes_passed += 1

        # Probe 4: AuditLog recorded OCR_UPLOAD without raw medical text
        t0 = time.perf_counter()
        audit_rows = db.query(AuditLog).filter(AuditLog.action == "OCR_UPLOAD").all()
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        if len(audit_rows) >= 1 and all("Augmentin" not in (a.metadata_summary or "") for a in audit_rows):
            probes_passed += 1

    app.dependency_overrides.clear()
    return {
        "probes": total_probes,
        "pass_rate_pct": round((probes_passed / total_probes) * 100.0, 2),
        "avg_latency_ms": round(sum(latencies_ms) / len(latencies_ms), 3),
    }


def write_markdown_report(results: Dict[str, Any], output_path: str) -> None:
    lines = [
        "# MediSaarth Quantitative Benchmark Results",
        "",
        f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}",
        "",
        "| Module | Metric | Measured Value | Avg Latency (ms) |",
        "|---|---|---:|---:|",
        f"| Prescription OCR | Field-Level Extraction Accuracy | {results['ocr']['field_accuracy_pct']}% | {results['ocr']['avg_latency_ms']} |",
        f"| Prescription OCR | Character Error Rate (CER) | {results['ocr']['cer_pct']}% | {results['ocr']['opencv_preproc_ms']} (OpenCV) |",
        f"| Medicine Matching | RapidFuzz Top-1 Accuracy | {results['matching']['top1_accuracy_pct']}% | {results['matching']['avg_latency_ms']} |",
        f"| Medicine Matching | RapidFuzz Top-3 Accuracy | {results['matching']['top3_accuracy_pct']}% | {results['matching']['avg_latency_ms']} |",
        f"| Interaction Checker | Precision / Recall / F1 | {results['interactions']['precision_pct']}% / {results['interactions']['recall_pct']}% / {results['interactions']['f1_pct']}% | {results['interactions']['avg_latency_ms']} |",
        f"| Interaction Checker | Severity & Duplicate Detection | {results['interactions']['severity_accuracy_pct']}% / {results['interactions']['duplicate_detection_pct']}% | {results['interactions']['avg_latency_ms']} |",
        f"| RAG Health Assistant | Top-k Retrieval Hit Rate | {results['rag']['topk_hit_rate_pct']}% | {results['rag']['avg_latency_ms']} |",
        f"| RAG Health Assistant | Source Citation Rate | {results['rag']['citation_rate_pct']}% | {results['rag']['avg_latency_ms']} |",
        f"| RAG Health Assistant | Diagnostic/Prescribing Guardrail | {results['rag']['guardrail_accuracy_pct']}% | {results['rag']['avg_latency_ms']} |",
        f"| GS1 QR Verification | Classification Accuracy | {results['gs1']['classification_accuracy_pct']}% | {results['gs1']['avg_latency_ms']} |",
        f"| RBAC & Security | Security & Audit Probe Pass Rate | {results['security']['pass_rate_pct']}% | {results['security']['avg_latency_ms']} |",
        "",
    ]
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def run_all_benchmarks() -> Dict[str, Any]:
    engine, db = _setup_isolated_db()
    try:
        results = {
            "ocr": benchmark_ocr(db),
            "matching": benchmark_matching(db),
            "interactions": benchmark_interactions(db),
            "rag": benchmark_rag(db),
            "gs1": benchmark_gs1(db),
            "security": benchmark_rbac_and_security(db),
        }
        report_path = os.path.join(ROOT_DIR, "evaluation", "benchmark_results.md")
        write_markdown_report(results, report_path)
        return results
    finally:
        db.close()
        engine.dispose()


if __name__ == "__main__":
    res = run_all_benchmarks()
    print("=== MediSaarth Benchmark Summary ===")
    for mod, metrics in res.items():
        print(f"[{mod.upper()}] {metrics}")
