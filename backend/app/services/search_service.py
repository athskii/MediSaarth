from typing import List, Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from rapidfuzz import fuzz
from fastapi import HTTPException, status

from app.models.medicine import Medicine
from app.schemas.medicine import (
    MedicineResponse,
    GenericAlternativeItem,
    GenericAlternativesResponse,
    SearchItem,
    SearchResponse
)


def get_generic_alternatives(db: Session, medicine_id: str) -> GenericAlternativesResponse:
    """Find all bioequivalent generic alternatives with identical salt, strength, and dosage form,
    ranked by unit price with percentage savings calculated.
    """
    reference_med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not reference_med:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine with ID '{medicine_id}' not found in catalog."
        )

    # Query all bioequivalent equivalents: same normalized salt, strength, and dosage form
    equivalents = (
        db.query(Medicine)
        .filter(
            Medicine.is_active == True,
            Medicine.normalized_salt == reference_med.normalized_salt,
            Medicine.strength == reference_med.strength,
            Medicine.dosage_form == reference_med.dosage_form,
            Medicine.id != reference_med.id
        )
        .order_by(Medicine.unit_price.asc())
        .all()
    )

    alt_items: List[GenericAlternativeItem] = []
    cheapest_item: Optional[GenericAlternativeItem] = None
    max_savings_pct = 0.0

    for alt in equivalents:
        is_cheaper = alt.unit_price < reference_med.unit_price
        savings_diff = max(0.0, reference_med.unit_price - alt.unit_price)
        savings_pct = (
            round((savings_diff / reference_med.unit_price) * 100, 1)
            if reference_med.unit_price > 0 and is_cheaper
            else 0.0
        )

        item = GenericAlternativeItem(
            id=alt.id,
            brand_name=alt.brand_name,
            generic_name=alt.generic_name,
            manufacturer=alt.manufacturer,
            mrp=alt.mrp,
            pack_size=alt.pack_size,
            unit_price=alt.unit_price,
            is_cheaper=is_cheaper,
            savings_percentage=savings_pct,
            savings_amount_per_unit=round(savings_diff, 2),
            prescription_required=alt.prescription_required,
            schedule_category=alt.schedule_category
        )
        alt_items.append(item)

        if is_cheaper and savings_pct > max_savings_pct:
            max_savings_pct = savings_pct
            cheapest_item = item

    # If first item is cheaper but max_savings_pct didn't set cheapest_item
    if not cheapest_item and alt_items and alt_items[0].is_cheaper:
        cheapest_item = alt_items[0]
        max_savings_pct = alt_items[0].savings_percentage

    advisory_msg = (
        f"Bioequivalent generic alternatives for {reference_med.brand_name} contain the identical active "
        f"pharmaceutical ingredient ({reference_med.normalized_salt}), strength ({reference_med.strength}), "
        f"and dosage form ({reference_med.dosage_form}). Always consult your prescribing physician or a licensed "
        f"pharmacist before switching medication brands."
    )

    return GenericAlternativesResponse(
        reference_medicine=MedicineResponse.model_validate(reference_med),
        normalized_salt=reference_med.normalized_salt,
        strength=reference_med.strength,
        dosage_form=reference_med.dosage_form,
        total_alternatives_found=len(alt_items),
        cheapest_alternative=cheapest_item,
        max_savings_percentage=max_savings_pct,
        alternatives=alt_items,
        clinical_advisory=advisory_msg
    )


def search_medicines(
    db: Session,
    query: str,
    search_type: str = "all",
    limit: int = 20
) -> SearchResponse:
    """Multi-modal search by brand name, generic salt composition, or symptom/indication.
    Incorporates exact matching, SQL substring search, and fuzzy ratio scoring.
    """
    clean_query = query.strip()
    if not clean_query:
        all_meds = db.query(Medicine).filter(Medicine.is_active == True).limit(limit).all()
        results = [
            SearchItem(
                medicine=MedicineResponse.model_validate(m),
                match_type="all",
                match_score=100.0,
                has_cheaper_generic=False
            )
            for m in all_meds
        ]
        return SearchResponse(
            query="",
            search_type=search_type,
            total_results=len(results),
            results=results
        )

    all_active_meds = db.query(Medicine).filter(Medicine.is_active == True).all()
    scored_items: List[Tuple[Medicine, str, float]] = []

    q_lower = clean_query.lower()

    for med in all_active_meds:
        best_score = 0.0
        match_type = ""

        brand_lower = med.brand_name.lower()
        salt_lower = med.normalized_salt.lower()
        comp_lower = med.composition.lower()
        uses_lower = med.uses.lower()

        # Check Brand Match
        if search_type in ("all", "brand"):
            if q_lower == brand_lower:
                score = 100.0
                if score > best_score:
                    best_score = score
                    match_type = "brand_exact"
            elif q_lower in brand_lower:
                score = 85.0
                if score > best_score:
                    best_score = score
                    match_type = "brand_substring"
            else:
                fuzzy_ratio = fuzz.partial_ratio(q_lower, brand_lower)
                if fuzzy_ratio >= 75.0:
                    score = fuzzy_ratio * 0.9
                    if score > best_score:
                        best_score = score
                        match_type = "brand_fuzzy"

        # Check Salt / Generic Match
        if search_type in ("all", "salt"):
            if q_lower in salt_lower or q_lower in comp_lower:
                score = 90.0
                if score > best_score:
                    best_score = score
                    match_type = "salt_match"
            else:
                fuzzy_salt = max(fuzz.partial_ratio(q_lower, salt_lower), fuzz.partial_ratio(q_lower, comp_lower))
                if fuzzy_salt >= 75.0:
                    score = fuzzy_salt * 0.85
                    if score > best_score:
                        best_score = score
                        match_type = "salt_fuzzy"

        # Check Symptom / Indication Match
        if search_type in ("all", "symptom"):
            # Check individual query terms against uses
            words = q_lower.split()
            matched_words = sum(1 for w in words if w in uses_lower)
            if matched_words > 0:
                symptom_score = 70.0 + (matched_words / len(words)) * 20.0
                if symptom_score > best_score:
                    best_score = symptom_score
                    match_type = "symptom_match"

        if best_score >= 60.0:
            scored_items.append((med, match_type, best_score))

    # Sort descending by match score
    scored_items.sort(key=lambda x: x[2], reverse=True)
    top_items = scored_items[:limit]

    results: List[SearchItem] = []
    for med, m_type, score in top_items:
        # Check if cheaper generic equivalent exists
        cheaper_alt = (
            db.query(Medicine)
            .filter(
                Medicine.is_active == True,
                Medicine.normalized_salt == med.normalized_salt,
                Medicine.strength == med.strength,
                Medicine.dosage_form == med.dosage_form,
                Medicine.unit_price < med.unit_price,
                Medicine.id != med.id
            )
            .order_by(Medicine.unit_price.asc())
            .first()
        )

        has_cheaper = cheaper_alt is not None
        cheapest_price = cheaper_alt.unit_price if cheaper_alt else None
        max_savings = (
            round(((med.unit_price - cheaper_alt.unit_price) / med.unit_price) * 100, 1)
            if cheaper_alt and med.unit_price > 0
            else None
        )

        results.append(
            SearchItem(
                medicine=MedicineResponse.model_validate(med),
                match_type=m_type,
                match_score=round(score, 1),
                has_cheaper_generic=has_cheaper,
                cheapest_unit_price=cheapest_price,
                max_savings_percentage=max_savings
            )
        )

    return SearchResponse(
        query=query,
        search_type=search_type,
        total_results=len(results),
        results=results
    )
