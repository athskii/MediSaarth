"""Pytest suite verifying all quantitative benchmark thresholds and upgraded capabilities."""

import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from evaluation.run_benchmarks import run_all_benchmarks


def test_quantitative_benchmark_thresholds():
    """Verify all MediSaarth modules meet quantitative research-grade benchmark thresholds."""
    results = run_all_benchmarks()

    # 1. Prescription OCR
    assert results["ocr"]["opencv_preproc_ok"] is True
    assert results["ocr"]["field_accuracy_pct"] >= 90.0
    assert results["ocr"]["cer_pct"] <= 15.0

    # 2. Fuzzy Medicine Matching (Top-1 and Top-3)
    assert results["matching"]["top1_accuracy_pct"] >= 85.0
    assert results["matching"]["top3_accuracy_pct"] >= 95.0

    # 3. Pairwise Drug-Interaction & Duplicate-Ingredient Checker
    assert results["interactions"]["precision_pct"] >= 95.0
    assert results["interactions"]["recall_pct"] >= 95.0
    assert results["interactions"]["f1_pct"] >= 95.0
    assert results["interactions"]["severity_accuracy_pct"] >= 95.0
    assert results["interactions"]["duplicate_detection_pct"] == 100.0

    # 4. RAG Health Assistant & Guardrails
    assert results["rag"]["topk_hit_rate_pct"] >= 90.0
    assert results["rag"]["citation_rate_pct"] == 100.0
    assert results["rag"]["guardrail_accuracy_pct"] == 100.0

    # 5. GS1 QR / DataMatrix Verification
    assert results["gs1"]["classification_accuracy_pct"] == 100.0

    # 6. RBAC & Security Probes
    assert results["security"]["pass_rate_pct"] == 100.0

    # 7. Report file generated
    report_path = os.path.join(ROOT_DIR, "evaluation", "benchmark_results.md")
    assert os.path.exists(report_path)
