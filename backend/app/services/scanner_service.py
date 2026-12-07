from datetime import date, datetime
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.medicine import Medicine, MedicineBatch
from app.models.prescription import Prescription, PrescriptionStatus
from app.schemas.medicine import MedicineResponse, MedicineBatchResponse
from app.schemas.scanner import ScanLookupResponse, RxPublicVerificationResponse
from app.utils.gs1_parser import parse_gs1_payload


def process_scanned_payload(db: Session, raw_payload: str) -> ScanLookupResponse:
    """Analyze scanned blister strip QR / DataMatrix / Barcode payload, perform GTIN lookup,
    evaluate expiration dates, and check for official recalls or counterfeit warnings.
    """
    parsed = parse_gs1_payload(raw_payload)
    today = date.today()

    # 1. Product Database Lookup by GTIN / Barcode
    gtin = parsed.get("gtin")
    batch_num = parsed.get("batch_number")
    medicine = None
    batch = None

    if gtin:
        medicine = db.query(Medicine).filter(
            (Medicine.gtin == gtin) | (Medicine.barcode == gtin)
        ).first()

    # Fallback to direct barcode match
    if not medicine:
        medicine = db.query(Medicine).filter(Medicine.barcode == raw_payload.strip()).first()

    # Look up specific physical batch
    if medicine:
        if batch_num and gtin:
            batch = db.query(MedicineBatch).filter(
                MedicineBatch.gtin == gtin,
                MedicineBatch.batch_number == batch_num
            ).first()

        # If no specific batch found yet, try lookup by batch number under this medicine
        if not batch and batch_num:
            batch = db.query(MedicineBatch).filter(
                MedicineBatch.medicine_id == medicine.id,
                MedicineBatch.batch_number == batch_num
            ).first()

        # If still no batch but medicine has batches, grab the first for reference
        if not batch and medicine.batches:
            batch = medicine.batches[0]

    # 2. Expiration Date Resolution
    exp_date = parsed.get("expiry_date")
    if not exp_date and batch:
        exp_date = batch.expiry_date

    is_expired = False
    days_left: Optional[int] = None
    safety_status = "VALID"
    safety_alert = "✅ Pharmaceutical product verified in official registry."
    counterfeit_risk = "LOW_AUTHENTIC"

    # Evaluate Expiry
    if exp_date:
        days_left = (exp_date - today).days
        if days_left < 0:
            is_expired = True
            safety_status = "EXPIRED"
            safety_alert = f"⛔ EXPIRED MEDICATION: This medication expired on {exp_date.strftime('%d %b %Y')} ({abs(days_left)} days ago). Do not consume."
        elif days_left <= 60:
            safety_status = "EXPIRING_SOON"
            safety_alert = f"⚠️ EXPIRING SOON: This medication will expire in {days_left} days ({exp_date.strftime('%d %b %Y')}). Consume promptly or check with pharmacist."

    # Evaluate Counterfeit / Recall Status
    if not medicine:
        safety_status = "UNREGISTERED"
        counterfeit_risk = "HIGH_UNKNOWN_CODE"
        safety_alert = (
            "⚠️ UNREGISTERED PRODUCT: This barcode / GTIN is not cataloged in the authorized pharmaceutical formulary. "
            "Potential counterfeit or unregistered medication warning. Do not consume without pharmacist inspection."
        )
    elif batch and batch.is_recalled:
        safety_status = "RECALLED"
        counterfeit_risk = "OFFICIAL_RECALL"
        recall_note = batch.recall_reason or "Class II voluntary recall by health authorities."
        safety_alert = f"🚨 REGULATORY RECALL ALERT: This batch has been officially recalled by the manufacturer or drug regulator. Reason: {recall_note}"

    # 3. Action Shortcuts for Frontend Integration
    if not medicine:
        verification_classification = "INCONCLUSIVE"
    elif safety_status == "RECALLED":
        verification_classification = "RECALLED"
    elif safety_status == "EXPIRED":
        verification_classification = "EXPIRED"
    else:
        verification_classification = "VALID"

    shortcuts: Dict[str, Any] = {}
    if medicine:
        shortcuts = {
            "add_to_medicines": {
                "medicine_id": medicine.id,
                "brand_name": medicine.brand_name
            },
            "set_reminder": {
                "medicine_name": medicine.brand_name,
                "dosage": medicine.strength,
                "form": medicine.dosage_form
            },
            "check_interactions": {
                "medicine_id": medicine.id,
                "salt": medicine.normalized_salt
            },
            "ask_ai": {
                "prompt": f"Can you give me important clinical guidance, uses, and precautions for {medicine.brand_name} ({medicine.normalized_salt})?"
            }
        }

    return ScanLookupResponse(
        payload_type=parsed["payload_type"],
        raw_payload=parsed["raw_payload"],
        gtin=gtin,
        batch_number=batch_num,
        expiry_date=exp_date,
        serial_number=parsed.get("serial_number"),
        medicine=MedicineResponse.model_validate(medicine) if medicine else None,
        batch=MedicineBatchResponse.model_validate(batch) if batch else None,
        safety_status=safety_status,
        verification_classification=verification_classification,
        counterfeit_risk=counterfeit_risk,
        safety_alert=safety_alert,
        is_expired=is_expired,
        days_until_expiry=days_left,
        action_shortcuts=shortcuts
    )


def verify_prescription_publicly(db: Session, prescription_id: str) -> RxPublicVerificationResponse:
    """Public verification service: confirms authenticity and digital seal of signed prescriptions.
    Returns minimal information only — does NOT expose patient or medicine details.
    """
    p = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not p:
        return RxPublicVerificationResponse(
            prescription_id=prescription_id,
            is_valid=False,
            status="NOT_FOUND",
            patient_name="[REDACTED]",
            doctor_name="Unknown",
            doctor_reg_no="Unknown",
            doctor_specialization="Unknown",
            verification_message="Prescription record not found in MediSaarth registry."
        )

    is_verified = p.status in [PrescriptionStatus.VERIFIED.value, PrescriptionStatus.MODIFIED.value]
    doc = p.assigned_doctor
    profile = doc.doctor_profile if doc else None

    # Do NOT expose patient name or medicines list to public endpoint (PII protection)
    if is_verified and profile and p.signature_hash:
        verified_date = p.verified_at.strftime('%d %b %Y, %H:%M UTC') if p.verified_at else "Unknown"
        msg = (
            f"Authentic Doctor-Certified Prescription: Verified and signed by "
            f"Dr. {doc.full_name} "
            f"(Medical Council Reg No: {profile.registration_number}) on {verified_date}. "
            f"Content digest on record. For full details, the patient must present the signed PDF."
        )
    else:
        msg = (
            f"Unverified Prescription: Current status is {p.status}. "
            f"This prescription does not have an authorized doctor digital signature on record."
        )

    return RxPublicVerificationResponse(
        prescription_id=p.id,
        is_valid=is_verified,
        status=p.status,
        patient_name="[REDACTED — contact prescribing doctor]",  # PII protected
        doctor_name=f"Dr. {doc.full_name}" if doc else "Unassigned",
        doctor_reg_no=profile.registration_number if profile else "N/A",
        doctor_specialization=profile.specialization if profile else "N/A",
        doctor_hospital=profile.hospital_affiliation if profile else None,
        verified_at=p.verified_at,
        signature_hash=p.signature_hash,
        medicines=[],  # Not exposed on public endpoint — PII protection
        verification_message=msg
    )

