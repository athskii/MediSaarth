from typing import List, Dict, Any
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.medicine import Medicine
from app.schemas.medicine import MedicineResponse
from app.schemas.comparison import (
    ComparisonMetric,
    MedicineComparisonSummary,
    MedicineCompareResponse
)
from app.services.interaction_service import check_drug_interactions


DISCLAIMER_TEXT = (
    "MediSaarth Medical Disclaimer: This comparison matrix is generated for clinical informational "
    "and pricing transparency purposes. Bioequivalent generic substitution should always be confirmed "
    "with a registered medical practitioner or licensed pharmacist. Never alter prescription regimens "
    "without professional medical guidance."
)


def compare_medicines(db: Session, medicine_ids: List[str]) -> MedicineCompareResponse:
    """Side-by-side comparative analysis of 2 to 4 medicines across pharmacology, economics, and interactions."""
    # 1. Deduplicate while preserving order
    unique_ids = list(dict.fromkeys(medicine_ids))

    if len(unique_ids) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Comparison requires at least 2 distinct medicine IDs."
        )

    if len(unique_ids) > 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Comparison engine supports a maximum of 4 medicines simultaneously."
        )

    # 2. Retrieve catalog medicines
    catalog_meds = db.query(Medicine).filter(Medicine.id.in_(unique_ids)).all()
    med_map = {m.id: m for m in catalog_meds}

    missing_ids = [mid for mid in unique_ids if mid not in med_map]
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine IDs not found in catalog: {', '.join(missing_ids)}"
        )

    meds: List[Medicine] = [med_map[mid] for mid in unique_ids]

    # 3. Build comparative matrix across all functional dimensions
    attributes = [
        # Basic Details
        ("Brand Name", "Basic Details", lambda m: m.brand_name),
        ("Generic / Salt Name", "Basic Details", lambda m: m.generic_name),
        ("Active Composition", "Basic Details", lambda m: m.composition),
        ("Manufacturer", "Basic Details", lambda m: m.manufacturer),
        # Dosage & Bioequivalence
        ("Strength", "Dosage & Bioequivalence", lambda m: m.strength),
        ("Dosage Form", "Dosage & Bioequivalence", lambda m: m.dosage_form),
        ("Pack Size", "Dosage & Bioequivalence", lambda m: m.pack_size),
        # Economics & Pricing
        ("Unit Price (₹)", "Economics & Pricing", lambda m: f"₹{m.unit_price:.2f}"),
        ("Maximum Retail Price (₹)", "Economics & Pricing", lambda m: f"₹{m.mrp:.2f}"),
        # Clinical Profile
        ("Therapeutic Uses", "Clinical Profile", lambda m: m.uses),
        ("Known Side Effects", "Clinical Profile", lambda m: m.side_effects),
        ("Contraindications", "Clinical Profile", lambda m: m.contraindications),
        ("Storage Instructions", "Clinical Profile", lambda m: m.storage_instructions),
        # Regulatory & Safety
        ("Prescription Required", "Regulatory & Safety", lambda m: "Yes (Rx)" if m.prescription_required else "No (OTC)"),
        ("Schedule Category", "Regulatory & Safety", lambda m: m.schedule_category),
        ("GTIN Barcode", "Regulatory & Safety", lambda m: m.gtin or "N/A"),
    ]

    matrix: List[ComparisonMetric] = []
    for metric_name, category, extractor in attributes:
        values: Dict[str, Any] = {m.id: extractor(m) for m in meds}
        distinct_vals = {str(v).strip().lower() for v in values.values()}
        has_diff = len(distinct_vals) > 1
        matrix.append(
            ComparisonMetric(
                metric_name=metric_name,
                category=category,
                values=values,
                has_difference=has_diff
            )
        )

    # 4. Bioequivalence & Equivalence evaluation
    salts = {m.normalized_salt for m in meds}
    is_same_salt = len(salts) == 1

    strengths = {m.strength.strip().lower() for m in meds}
    is_same_strength = len(strengths) == 1

    forms = {m.dosage_form.strip().lower() for m in meds}
    is_same_form = len(forms) == 1

    is_bioequivalent = is_same_salt and is_same_strength and is_same_form

    # 5. Pricing & Economic Savings
    cheapest_med = min(meds, key=lambda m: m.unit_price)
    highest_med = max(meds, key=lambda m: m.unit_price)

    savings_per_unit = round(highest_med.unit_price - cheapest_med.unit_price, 2)
    max_savings_pct = (
        round(((highest_med.unit_price - cheapest_med.unit_price) / highest_med.unit_price) * 100, 1)
        if highest_med.unit_price > 0
        else 0.0
    )

    # 6. Key Differences formulation
    key_diffs: List[str] = []
    if not is_same_salt:
        key_diffs.append(
            f"Different Active Pharmaceutical Ingredients (APIs): {', '.join(f'{m.brand_name} ({m.generic_name})' for m in meds)}."
        )
    else:
        key_diffs.append(
            f"Identical Active Pharmaceutical Ingredient: {meds[0].generic_name}."
        )

    if not is_same_strength:
        key_diffs.append(
            f"Dosage Strength difference: {', '.join(f'{m.brand_name}: {m.strength}' for m in meds)}."
        )

    if not is_same_form:
        key_diffs.append(
            f"Dosage Form difference: {', '.join(f'{m.brand_name}: {m.dosage_form}' for m in meds)}."
        )

    if max_savings_pct > 0:
        key_diffs.append(
            f"Pricing Variance: {cheapest_med.brand_name} offers up to {max_savings_pct}% savings (₹{savings_per_unit:.2f}/unit) compared to {highest_med.brand_name}."
        )

    # 7. Clinical Verdict
    if is_bioequivalent:
        clinical_verdict = (
            f"All {len(meds)} compared medications share identical active salt ({meds[0].generic_name}), "
            f"strength ({meds[0].strength}), and dosage form ({meds[0].dosage_form}). They are bioequivalent generic substitutes. "
            f"Switching to {cheapest_med.brand_name} provides {max_savings_pct}% economic savings with identical therapeutic efficacy."
        )
    elif is_same_salt:
        clinical_verdict = (
            f"These medications share the same active API ({meds[0].generic_name}), but vary in strength or dosage form. "
            f"They cannot be interchanged directly without dosage titration by a physician."
        )
    else:
        clinical_verdict = (
            "These medications contain distinct active pharmacological agents with different modes of action and indications. "
            "They are not therapeutically interchangeable substitutes. Consult a physician for therapeutic selection."
        )

    # 8. Multi-drug pairwise Drug-Drug Interaction check across the compared set
    interaction_report = check_drug_interactions(db=db, medicine_ids=unique_ids)

    summary = MedicineComparisonSummary(
        is_same_active_ingredient=is_same_salt,
        is_same_strength=is_same_strength,
        is_same_dosage_form=is_same_form,
        is_bioequivalent_substitutable=is_bioequivalent,
        cheapest_medicine_id=cheapest_med.id,
        cheapest_brand_name=cheapest_med.brand_name,
        cheapest_unit_price=cheapest_med.unit_price,
        highest_price_medicine_id=highest_med.id,
        highest_price_brand_name=highest_med.brand_name,
        highest_unit_price=highest_med.unit_price,
        max_savings_percentage=max_savings_pct,
        savings_per_unit=savings_per_unit,
        key_differences=key_diffs,
        clinical_verdict=clinical_verdict
    )

    return MedicineCompareResponse(
        medicines=[MedicineResponse.model_validate(m) for m in meds],
        matrix=matrix,
        summary=summary,
        interactions=interaction_report,
        disclaimer=DISCLAIMER_TEXT
    )
