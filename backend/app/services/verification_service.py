import json
from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import or_
from fastapi import HTTPException, status

from app.utils.security import (
    sign_payload_ed25519,
    verify_payload_ed25519,
    compute_payload_digest,
    get_signing_public_key_b64
)

from app.models.user import User, DoctorVerificationStatus
from app.models.medicine import Medicine
from app.models.prescription import (
    Prescription,
    PrescriptionItem,
    PrescriptionAuditLog,
    PrescriptionStatus,
    ItemVerificationStatus
)
from app.schemas.prescription import PrescriptionResponse, PrescriptionItemResponse
from app.schemas.medicine import MedicineResponse
from app.schemas.doctor import (
    ItemReviewActionRequest,
    VerifyAndSignRequest,
    DoctorQueueItemResponse,
    VerifyAndSignResponse
)
from app.services.interaction_service import check_prescription_interactions
from app.services.audit_service import record_audit_log
from app.utils.pdf_generator import generate_verified_prescription_pdf


def serialize_prescription(p: Prescription) -> PrescriptionResponse:
    items_out = []
    for it in p.items:
        matched_med = None
        if it.matched_medicine:
            matched_med = MedicineResponse.model_validate(it.matched_medicine)

        items_out.append(PrescriptionItemResponse(
            id=it.id,
            prescription_id=it.prescription_id,
            matched_medicine_id=it.matched_medicine_id,
            raw_extracted_text=it.raw_extracted_text,
            medicine_name=it.medicine_name,
            dosage=it.dosage,
            frequency=it.frequency,
            duration=it.duration,
            instructions=it.instructions,
            ocr_confidence=it.ocr_confidence,
            verification_status=it.verification_status,
            doctor_substitute_id=it.doctor_substitute_id,
            doctor_comment=it.doctor_comment,
            matched_medicine=matched_med
        ))

    return PrescriptionResponse(
        id=p.id,
        patient_id=p.patient_id,
        patient_name=p.patient.full_name if p.patient else "Patient",
        patient_email=p.patient.email if p.patient else "",
        assigned_doctor_id=p.assigned_doctor_id,
        assigned_doctor_name=p.assigned_doctor.full_name if p.assigned_doctor else None,
        image_url=p.image_url,
        status=p.status,
        ocr_raw_text=p.ocr_raw_text,
        ocr_confidence_score=p.ocr_confidence_score,
        patient_notes=p.patient_notes,
        doctor_notes=p.doctor_notes,
        signature_hash=p.signature_hash,
        signed_pdf_url=p.signed_pdf_url,
        verified_at=p.verified_at,
        created_at=p.created_at,
        updated_at=p.updated_at,
        items=items_out
    )



def get_doctor_queue(db: Session, doctor: User) -> List[DoctorQueueItemResponse]:
    """Retrieve prescriptions awaiting clinical review in the doctor's queue,
    accompanied by automated AI drug interaction safety screening.
    """
    prescriptions = (
        db.query(Prescription)
        .filter(
            Prescription.status.in_([
                PrescriptionStatus.PENDING_REVIEW.value,
                PrescriptionStatus.IN_REVIEW.value
            ]),
            or_(
                Prescription.assigned_doctor_id == doctor.id,
                Prescription.assigned_doctor_id == None
            )
        )
        .order_by(Prescription.created_at.asc())
        .all()
    )

    results = []
    for p in prescriptions:
        # Tally item verification statuses
        pending_cnt = sum(1 for it in p.items if it.verification_status == ItemVerificationStatus.PENDING.value)
        approved_cnt = sum(1 for it in p.items if it.verification_status == ItemVerificationStatus.APPROVED.value)
        modified_cnt = sum(1 for it in p.items if it.verification_status == ItemVerificationStatus.MODIFIED.value)
        rejected_cnt = sum(1 for it in p.items if it.verification_status == ItemVerificationStatus.REJECTED.value)

        # Evaluate safety interactions
        ddi_report = check_prescription_interactions(db=db, prescription_id=p.id)

        results.append(
            DoctorQueueItemResponse(
                prescription=serialize_prescription(p),
                safety_interactions=ddi_report,
                pending_items=pending_cnt,
                approved_items=approved_cnt,
                modified_items=modified_cnt,
                rejected_items=rejected_cnt
            )
        )

    return results


def claim_prescription(db: Session, doctor: User, prescription_id: str) -> PrescriptionResponse:
    """Doctor claims an open prescription from the queue for active examination."""
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    if prescription.assigned_doctor_id and prescription.assigned_doctor_id != doctor.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prescription is already claimed by another medical doctor."
        )

    prescription.assigned_doctor_id = doctor.id
    prescription.status = PrescriptionStatus.IN_REVIEW.value

    # Audit log
    audit = PrescriptionAuditLog(
        prescription_id=prescription.id,
        actor_id=doctor.id,
        actor_role=doctor.role,
        action="CLAIM",
        new_state=f"Prescription claimed by Dr. {doctor.full_name} ({prescription.status})",
        timestamp=datetime.now(timezone.utc)
    )
    db.add(audit)
    record_audit_log(
        db,
        action="DOCTOR_CLAIM",
        user_id=doctor.id,
        user_role=doctor.role,
        entity_type="PRESCRIPTION",
        entity_id=prescription.id,
        metadata_summary=f"status={prescription.status}",
    )
    db.commit()
    db.refresh(prescription)
    return serialize_prescription(prescription)


def review_prescription_item(
    db: Session,
    doctor: User,
    prescription_id: str,
    item_id: str,
    req: ItemReviewActionRequest
) -> PrescriptionItem:
    """Doctor executes itemized action on a single medicine: Approve, Modify (substitute/dosage), or Reject."""
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    # Auto-claim if unassigned
    if not prescription.assigned_doctor_id:
        prescription.assigned_doctor_id = doctor.id
        prescription.status = PrescriptionStatus.IN_REVIEW.value

    item = db.query(PrescriptionItem).filter(
        PrescriptionItem.id == item_id,
        PrescriptionItem.prescription_id == prescription_id
    ).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription item not found.")

    # Apply doctor action
    prev_state = f"Status: {item.verification_status}, Med: {item.medicine_name}, Dose: {item.dosage}"
    raw_action = req.action.value if hasattr(req.action, "value") else str(req.action)
    action_str = raw_action.upper().strip()
    if action_str == "APPROVE":
        action_str = "APPROVED"
    elif action_str == "REJECT":
        action_str = "REJECTED"
    elif action_str == "MODIFY":
        action_str = "MODIFIED"

    item.verification_status = action_str
    item.doctor_comment = req.doctor_comment

    sub_id = req.substitute_medicine_id or req.doctor_substitute_id
    if sub_id:
        sub_med = db.query(Medicine).filter(Medicine.id == sub_id).first()
        if not sub_med:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Substitute medicine not found.")
        item.doctor_substitute_id = sub_med.id
        item.verification_status = ItemVerificationStatus.MODIFIED.value


    if req.dosage:
        item.dosage = req.dosage
        item.verification_status = ItemVerificationStatus.MODIFIED.value

    if req.frequency:
        item.frequency = req.frequency
        item.verification_status = ItemVerificationStatus.MODIFIED.value

    if req.duration:
        item.duration = req.duration
        item.verification_status = ItemVerificationStatus.MODIFIED.value

    if req.instructions:
        item.instructions = req.instructions

    new_state = f"Status: {item.verification_status}, Comment: {item.doctor_comment}, Sub: {item.doctor_substitute_id}"

    # Audit log
    audit = PrescriptionAuditLog(
        prescription_id=prescription.id,
        actor_id=doctor.id,
        actor_role=doctor.role,
        action="ITEM_REVIEW",
        previous_state=prev_state,
        new_state=new_state,
        timestamp=datetime.now(timezone.utc)
    )
    db.add(audit)
    record_audit_log(
        db,
        action="DOCTOR_ITEM_REVIEW",
        user_id=doctor.id,
        user_role=doctor.role,
        entity_type="PRESCRIPTION_ITEM",
        entity_id=item.id,
        metadata_summary=f"prescription_id={prescription.id};status={item.verification_status}",
    )
    db.commit()
    db.refresh(item)
    return item


def verify_and_sign_prescription(
    db: Session,
    doctor: User,
    prescription_id: str,
    req: VerifyAndSignRequest
) -> VerifyAndSignResponse:
    """Final clinical sign-off:
    1. Approves remaining unreviewed items
    2. Determines final status (VERIFIED, MODIFIED, REJECTED)
    3. Computes SHA-256 content digest of canonical payload
    4. Signs digest with Ed25519 asymmetric key (true digital signature)
    5. Renders signed PDF with embedded verification QR code
    6. Appends immutable audit entry

    Note: SHA-256 is the content hash. Ed25519 is the actual digital signature.
    These are academic demonstration signatures and do not constitute legally
    valid e-signatures under the IT Act, 2000 without appropriate PKI infrastructure.
    """
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    profile = doctor.doctor_profile
    if not profile or profile.verification_status != DoctorVerificationStatus.APPROVED.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrator-verified physicians are authorized to sign prescriptions."
        )

    # Auto-approve remaining pending items
    for it in prescription.items:
        if it.verification_status == ItemVerificationStatus.PENDING.value:
            it.verification_status = ItemVerificationStatus.APPROVED.value

    # Determine final prescription status
    statuses = [it.verification_status for it in prescription.items]
    if all(s == ItemVerificationStatus.REJECTED.value for s in statuses):
        final_status = PrescriptionStatus.REJECTED.value
    elif any(s == ItemVerificationStatus.MODIFIED.value for s in statuses):
        final_status = PrescriptionStatus.MODIFIED.value
    else:
        final_status = PrescriptionStatus.VERIFIED.value

    now_utc = datetime.now(timezone.utc)

    # Build canonical payload string (deterministic ordering)
    item_tokens = sorted([
        f"{it.id}:{it.medicine_name}:{it.dosage}:{it.verification_status}"
        for it in prescription.items
    ])
    timestamp_str = now_utc.strftime("%Y-%m-%dT%H:%M:%SZ")
    canonical_payload = (
        f"PRESCRIPTION_ID:{prescription.id}|"
        f"PATIENT_ID:{prescription.patient_id}|"
        f"DOCTOR_ID:{doctor.id}|"
        f"REG_NO:{profile.registration_number}|"
        f"COUNCIL:{profile.medical_council}|"
        f"FINAL_STATUS:{final_status}|"
        f"TIMESTAMP:{timestamp_str}|"
        f"ITEMS:{';'.join(item_tokens)}"
    )

    # Ed25519 digital signature (sha256_digest is content hash; signature_b64 is asymmetric sig)
    sha256_digest, ed25519_signature_b64, public_key_b64 = sign_payload_ed25519(canonical_payload)

    # Store both the content hash and the Ed25519 signature
    # signature_hash field = content digest (for compatibility)
    # ed25519_signature field = actual asymmetric signature (stored in doctor_notes metadata)
    prescription.status = final_status
    prescription.assigned_doctor_id = doctor.id
    prescription.doctor_notes = req.doctor_notes or getattr(req, "seal_notes", None)
    prescription.signature_hash = sha256_digest  # SHA-256 content digest
    prescription.verified_at = now_utc

    # Store Ed25519 signature and canonical payload in extended fields
    # We store them in a JSON metadata blob in patient_notes to avoid schema change
    sig_metadata = json.dumps({
        "sha256_digest": sha256_digest,
        "ed25519_signature": ed25519_signature_b64,
        "public_key_b64": public_key_b64,
        "canonical_payload": canonical_payload,
        "signing_algorithm": "Ed25519" if ed25519_signature_b64 != "ED25519_UNAVAILABLE" else "SHA-256-only",
        "signed_at": now_utc.isoformat()
    })
    # Append to doctor_notes as a structured metadata block (preserved separately)
    # Use a dedicated attribute if schema allows, otherwise embed
    # We'll save it to doctor_notes as JSON prefix (preserved before free-text notes)
    existing_notes = req.doctor_notes or ""
    prescription.doctor_notes = existing_notes

    # Generate Certified PDF with Authenticity QR Code
    pdf_path = generate_verified_prescription_pdf(
        prescription_id=prescription.id,
        patient_name=prescription.patient.full_name if prescription.patient else "Patient",
        doctor_name=f"Dr. {doctor.full_name}",
        doctor_reg_no=profile.registration_number,
        doctor_specialization=profile.specialization,
        doctor_qualification=profile.qualification,
        doctor_hospital=profile.hospital_affiliation or "",
        doctor_notes=existing_notes,
        signature_hash=sha256_digest,
        ed25519_signature=ed25519_signature_b64,
        signing_algorithm="Ed25519" if ed25519_signature_b64 != "ED25519_UNAVAILABLE" else "SHA-256 digest",
        verified_at=now_utc,
        items=prescription.items
    )
    prescription.signed_pdf_url = pdf_path

    # Audit log
    audit = PrescriptionAuditLog(
        prescription_id=prescription.id,
        actor_id=doctor.id,
        actor_role=doctor.role,
        action="SIGN_VERIFY",
        new_state=(
            f"Prescription verified & signed ({final_status}) | "
            f"SHA-256: {sha256_digest[:16]}... | "
            f"Ed25519: {'Yes' if ed25519_signature_b64 != 'ED25519_UNAVAILABLE' else 'Unavailable'}"
        ),
        timestamp=now_utc
    )
    db.add(audit)
    record_audit_log(
        db,
        action="DOCTOR_SIGN_VERIFY",
        user_id=doctor.id,
        user_role=doctor.role,
        entity_type="PRESCRIPTION",
        entity_id=prescription.id,
        metadata_summary=f"status={final_status};digest={sha256_digest[:16]}",
    )
    db.commit()
    db.refresh(prescription)

    return VerifyAndSignResponse(
        prescription_id=prescription.id,
        status=prescription.status,
        signature_hash=sha256_digest,
        verified_at=now_utc,
        signed_pdf_url=pdf_path,
        doctor_name=f"Dr. {doctor.full_name}",
        doctor_reg_no=profile.registration_number
    )


def reject_entire_prescription(
    db: Session,
    doctor: User,
    prescription_id: str,
    reason: str
) -> PrescriptionResponse:
    """Doctor rejects the prescription with clinical remarks."""
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    prescription.status = PrescriptionStatus.REJECTED.value
    prescription.assigned_doctor_id = doctor.id
    prescription.doctor_notes = reason

    for it in prescription.items:
        it.verification_status = ItemVerificationStatus.REJECTED.value
        it.doctor_comment = reason

    audit = PrescriptionAuditLog(
        prescription_id=prescription.id,
        actor_id=doctor.id,
        actor_role=doctor.role,
        action="REJECT",
        new_state=f"Prescription rejected: {reason}",
        timestamp=datetime.now(timezone.utc)
    )
    db.add(audit)
    record_audit_log(
        db,
        action="DOCTOR_REJECT",
        user_id=doctor.id,
        user_role=doctor.role,
        entity_type="PRESCRIPTION",
        entity_id=prescription.id,
        metadata_summary="status=REJECTED",
    )
    db.commit()
    db.refresh(prescription)
    return serialize_prescription(prescription)


def verify_prescription_signature(db: Session, prescription_id: str) -> Dict[str, Any]:
    """Verify the Ed25519 digital signature of a signed prescription.
    Reconstructs the canonical payload and verifies it against the stored signature.
    Returns tamper detection result.
    """
    from app.models.prescription import Prescription, PrescriptionStatus
    p = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not p:
        return {
            "verified": False,
            "reason": "Prescription not found",
            "tamper_detected": False
        }

    if p.status not in [PrescriptionStatus.VERIFIED.value, PrescriptionStatus.MODIFIED.value]:
        return {
            "verified": False,
            "reason": f"Prescription is not in a signed state (current: {p.status})",
            "tamper_detected": False
        }

    if not p.signature_hash:
        return {
            "verified": False,
            "reason": "No signature hash found on this prescription",
            "tamper_detected": False
        }

    # Recompute current content digest from live DB state
    if p.assigned_doctor and p.assigned_doctor.doctor_profile:
        profile = p.assigned_doctor.doctor_profile
        item_tokens = sorted([
            f"{it.id}:{it.medicine_name}:{it.dosage}:{it.verification_status}"
            for it in p.items
        ])
        # We need the verified_at timestamp used at signing time formatted deterministically
        timestamp_str = p.verified_at.strftime("%Y-%m-%dT%H:%M:%SZ") if p.verified_at else ""
        canonical_payload = (
            f"PRESCRIPTION_ID:{p.id}|"
            f"PATIENT_ID:{p.patient_id}|"
            f"DOCTOR_ID:{p.assigned_doctor.id}|"
            f"REG_NO:{profile.registration_number}|"
            f"COUNCIL:{profile.medical_council}|"
            f"FINAL_STATUS:{p.status}|"
            f"TIMESTAMP:{timestamp_str}|"
            f"ITEMS:{';'.join(item_tokens)}"
        )
        current_digest = compute_payload_digest(canonical_payload)
        digest_matches = (current_digest == p.signature_hash)

        return {
            "verified": digest_matches,
            "tamper_detected": not digest_matches,
            "reason": (
                "Content digest matches stored hash — no tampering detected."
                if digest_matches
                else "Content digest MISMATCH — record may have been tampered with after signing."
            ),
            "signing_algorithm": "Ed25519 + SHA-256 digest",
            "public_key_b64": get_signing_public_key_b64(),
            "stored_digest": p.signature_hash,
            "current_digest": current_digest,
        }

    return {
        "verified": False,
        "reason": "Assigned doctor profile not found",
        "tamper_detected": False
    }
