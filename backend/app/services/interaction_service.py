import itertools
from typing import List, Dict, Set, Tuple, Optional, Any
from sqlalchemy.orm import Session
from sqlalchemy import or_
from fastapi import HTTPException, status

from app.config import settings
from app.models.medicine import Medicine
from app.models.prescription import Prescription
from app.models.interaction import DrugInteraction, InteractionSeverity
from app.schemas.interaction import (
    PairInteractionResult,
    DuplicateIngredientWarning,
    UnmatchedPairReport,
    InteractionCheckResponse
)

SEVERITY_RANKS = {
    InteractionSeverity.CONTRAINDICATED.value: 4,
    InteractionSeverity.SEVERE.value: 3,
    InteractionSeverity.MODERATE.value: 2,
    InteractionSeverity.MINOR.value: 1,
}


def normalize_salt_components(salt_string: str) -> List[str]:
    """Decompose combined salt strings (e.g. 'pantoprazole + domperidone') into canonical components."""
    cleaned = salt_string.lower().strip()
    components = [c.strip() for c in cleaned.split("+") if c.strip()]
    results = [cleaned]
    for c in components:
        if c not in results:
            results.append(c)
    return results


def check_drug_interactions(
    db: Session,
    medicine_ids: Optional[List[str]] = None,
    salt_names: Optional[List[str]] = None
) -> InteractionCheckResponse:
    """Analyze a list of medicines or active salts for pairwise drug-drug interactions."""
    medicine_ids = medicine_ids or []
    salt_names = salt_names or []

    # Map: Display Name -> List of salt components
    drug_entries: List[Dict[str, Any]] = []

    # 1. Resolve medicine IDs from catalog
    if medicine_ids:
        meds = db.query(Medicine).filter(Medicine.id.in_(medicine_ids)).all()
        for m in meds:
            drug_entries.append({
                "display_name": m.brand_name,
                "salts": normalize_salt_components(m.normalized_salt),
                "primary_salt": m.normalized_salt
            })

    # 2. Resolve explicit salt names
    for s in salt_names:
        clean_s = s.strip()
        if clean_s:
            drug_entries.append({
                "display_name": clean_s.title(),
                "salts": normalize_salt_components(clean_s),
                "primary_salt": clean_s.lower()
            })

    total_drugs = len(drug_entries)
    if total_drugs < 2:
        return InteractionCheckResponse(
            total_drugs_analyzed=total_drugs,
            total_interactions_found=0,
            highest_severity=None,
            safety_status="INSUFFICIENT_DATA",
            interactions=[],
            clinical_advisory=(
                "Interaction check requires at least two medications. "
                "Providing fewer than two medicines does not mean no interactions exist — "
                "it means the check could not be performed. "
                "Always consult your pharmacist or prescribing doctor."
            ),
            dataset_version=settings.INTERACTION_DATASET_VERSION,
            dataset_source=settings.INTERACTION_DATASET_SOURCE,
        )

    # 2B. Duplicate Active Ingredient Detection across N medicines
    salt_to_meds: Dict[str, List[str]] = {}
    for entry in drug_entries:
        # Use individual decomposed components (exclude the combined full string if '+' is present)
        raw_primary = entry["primary_salt"].lower().strip()
        individual_salts = [c.strip() for c in raw_primary.split("+") if c.strip()]
        for s in individual_salts:
            salt_to_meds.setdefault(s, []).append(entry["display_name"])

    duplicate_ingredients: List[DuplicateIngredientWarning] = []
    for salt_name, med_list in salt_to_meds.items():
        if len(med_list) > 1:
            duplicate_ingredients.append(
                DuplicateIngredientWarning(
                    salt_name=salt_name,
                    medicines=med_list,
                    warning=(
                        f"Duplicate active ingredient '{salt_name}' detected across "
                        f"{', '.join(med_list)}. Risk of therapeutic duplication or overdose."
                    ),
                )
            )

    # 3. Generate combinatorial pairs of drugs: N(N-1)/2 unique pairs
    found_interactions: List[PairInteractionResult] = []
    unmatched_pairs: List[UnmatchedPairReport] = []
    seen_pairs: Set[Tuple[str, str]] = set()
    evaluated_pairs_count = 0

    for drug_a, drug_b in itertools.combinations(drug_entries, 2):
        evaluated_pairs_count += 1
        # Symmetrical cross-check of all component salts
        pair_found = False
        for salt_a in drug_a["salts"]:
            for salt_b in drug_b["salts"]:
                if salt_a == salt_b:
                    continue  # Same salt handled by duplicate_ingredients

                # Pair canonical ordering key
                pair_key = tuple(sorted([salt_a, salt_b]))
                if pair_key in seen_pairs:
                    pair_found = True
                    continue

                # Query database for interaction in either direction
                interaction_record = (
                    db.query(DrugInteraction)
                    .filter(
                        or_(
                            (DrugInteraction.drug_a_salt == salt_a) & (DrugInteraction.drug_b_salt == salt_b),
                            (DrugInteraction.drug_a_salt == salt_b) & (DrugInteraction.drug_b_salt == salt_a)
                        )
                    )
                    .first()
                )

                if interaction_record:
                    seen_pairs.add(pair_key)
                    found_interactions.append(
                        PairInteractionResult(
                            drug_a_name=drug_a["display_name"],
                            drug_b_name=drug_b["display_name"],
                            drug_a_salt=salt_a,
                            drug_b_salt=salt_b,
                            severity=interaction_record.severity,
                            description=interaction_record.description,
                            mechanism=interaction_record.mechanism,
                            management_advice=interaction_record.management_advice,
                            dataset_source=settings.INTERACTION_DATASET_SOURCE,
                        )
                    )
                    pair_found = True
                    break
            if pair_found:
                break

        if not pair_found:
            unmatched_pairs.append(
                UnmatchedPairReport(
                    drug_a_name=drug_a["display_name"],
                    drug_b_name=drug_b["display_name"],
                    status="No interaction found in dataset",
                )
            )

    # 4. Sort interactions by severity descending
    found_interactions.sort(
        key=lambda x: SEVERITY_RANKS.get(x.severity, 0),
        reverse=True
    )

    highest_sev = None
    safety_status = "SAFE"
    advisory = (
        "✅ Safety Screening Passed: No interaction found in dataset for the evaluated "
        "medication pairs. Absence of a documented interaction does not guarantee safety; "
        "always consult your pharmacist or prescribing physician."
    )

    if found_interactions:
        highest_sev = found_interactions[0].severity
        if highest_sev == InteractionSeverity.CONTRAINDICATED.value:
            safety_status = "CONTRAINDICATED"
            advisory = "🚨 CONTRAINDICATION ALERT: Combining these medications carries severe clinical risks and is medically contraindicated. Do not take them together."
        elif highest_sev == InteractionSeverity.SEVERE.value:
            safety_status = "HIGH_RISK"
            advisory = "⚠️ HIGH-RISK INTERACTION: A severe interaction was identified that may cause toxic reactions or organ stress. Physician intervention required."
        elif highest_sev in (InteractionSeverity.MODERATE.value, InteractionSeverity.MINOR.value):
            safety_status = "CAUTION"
            advisory = "ℹ️ CLINICAL CAUTION: Moderate or minor interactions detected. Stagger intake times or monitor symptoms as advised by your healthcare provider."
    elif duplicate_ingredients:
        safety_status = "CAUTION"
        advisory = (
            "⚠️ DUPLICATE INGREDIENT WARNING: Multiple medicines share the same active salt "
            "and risk therapeutic duplication. No pairwise interaction found in dataset."
        )

    return InteractionCheckResponse(
        total_drugs_analyzed=total_drugs,
        evaluated_pairs_count=evaluated_pairs_count,
        total_interactions_found=len(found_interactions),
        highest_severity=highest_sev,
        safety_status=safety_status,
        interactions=found_interactions,
        duplicate_ingredients=duplicate_ingredients,
        unmatched_pairs=unmatched_pairs,
        clinical_advisory=advisory,
        dataset_version=settings.INTERACTION_DATASET_VERSION,
        dataset_source=settings.INTERACTION_DATASET_SOURCE,
    )


def check_prescription_interactions(db: Session, prescription_id: str) -> InteractionCheckResponse:
    """Analyze all medications within a single prescription for internal interactions."""
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Prescription '{prescription_id}' not found."
        )

    medicine_ids: List[str] = []
    salt_names: List[str] = []

    for item in prescription.items:
        if item.matched_medicine_id:
            medicine_ids.append(item.matched_medicine_id)
        else:
            salt_names.append(item.medicine_name)

    return check_drug_interactions(db=db, medicine_ids=medicine_ids, salt_names=salt_names)
