from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.interaction import (
    InteractionCheckRequest,
    InteractionCheckResponse
)
from app.services.interaction_service import (
    check_drug_interactions,
    check_prescription_interactions
)

router = APIRouter(prefix="/interactions", tags=["Drug-Drug Interactions (DDI)"])


@router.post("/check", response_model=InteractionCheckResponse)
def check_interactions_endpoint(
    req: InteractionCheckRequest,
    db: Session = Depends(get_db)
):
    """Evaluate a cart or prescription medication list for pairwise drug-drug interactions.
    Returns:
    - Combinatorial cross-check matrix
    - Severity stratification: CONTRAINDICATED, SEVERE, MODERATE, MINOR
    - Pharmacological mechanism for physicians
    - Plain-language clinical advisory and management guidance for patients
    """
    return check_drug_interactions(
        db=db,
        medicine_ids=req.medicine_ids,
        salt_names=req.salt_names
    )


@router.get("/pair", response_model=InteractionCheckResponse)
def check_pair_endpoint(
    drug_a: str = Query(..., description="First active ingredient / salt name"),
    drug_b: str = Query(..., description="Second active ingredient / salt name"),
    db: Session = Depends(get_db)
):
    """Direct lookup between two specific active pharmaceutical ingredients."""
    return check_drug_interactions(
        db=db,
        salt_names=[drug_a, drug_b]
    )


@router.get("/prescription/{prescription_id}", response_model=InteractionCheckResponse)
def check_prescription_ddi_endpoint(
    prescription_id: str,
    db: Session = Depends(get_db)
):
    """Evaluate all medicines contained in a specific prescription for internal safety interactions."""
    return check_prescription_interactions(db=db, prescription_id=prescription_id)
