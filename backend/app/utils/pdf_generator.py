import os
import io
import qrcode
from datetime import datetime, timezone
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image as RLImage, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

from app.config import settings


def generate_verified_prescription_pdf(
    prescription_id: str,
    patient_name: str,
    doctor_name: str,
    doctor_reg_no: str,
    doctor_specialization: str,
    doctor_qualification: str,
    doctor_hospital: str,
    doctor_notes: str,
    signature_hash: str,
    verified_at: datetime,
    items: list,
    ed25519_signature: str = "ED25519_UNAVAILABLE",
    signing_algorithm: str = "SHA-256 digest",
) -> str:
    """Generate tamper-evident, doctor-certified prescription PDF stamped with
    an authenticity verification QR code and Ed25519 digital signature details.
    
    IMPORTANT: This is an academic demonstration. The digital signature does not
    constitute a legally valid e-signature under the IT Act, 2000 without
    appropriate PKI / Certificate Authority infrastructure.
    """
    pdf_filename = f"{prescription_id}_signed.pdf"
    relative_path = f"uploads/signed_rx/{pdf_filename}"
    absolute_path = os.path.join(settings.upload_dir_abs, "signed_rx", pdf_filename)

    # 1. Generate Authenticity Verification QR Code in-memory
    verify_url = f"http://localhost:8000/api/v1/scanner/verify-rx/{prescription_id}"
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=4,
        border=2,
    )
    qr.add_data(verify_url)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#1e3a8a", back_color="white")
    qr_buffer = io.BytesIO()
    qr_img.save(qr_buffer, format="PNG")
    qr_buffer.seek(0)

    # 2. Setup ReportLab PDF Document
    doc = SimpleDocTemplate(
        absolute_path,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#1e3a8a"),
        spaceAfter=2
    )
    subtitle_style = ParagraphStyle(
        "DocSubtitle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#4b5563"),
        spaceAfter=1
    )
    header_style = ParagraphStyle(
        "HeaderCell",
        parent=styles["Normal"],
        fontSize=9,
        fontName="Helvetica-Bold",
        textColor=colors.white
    )
    body_style = ParagraphStyle(
        "BodyCell",
        parent=styles["Normal"],
        fontSize=8,
        textColor=colors.HexColor("#111827")
    )
    notes_style = ParagraphStyle(
        "NotesStyle",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#374151")
    )

    story = []

    # Header: Doctor and Clinic Letterhead
    story.append(Paragraph(f"<b>{doctor_name}</b>, {doctor_qualification}", title_style))
    story.append(Paragraph(f"Specialization: <b>{doctor_specialization}</b> | Medical Reg No: <b>{doctor_reg_no}</b>", subtitle_style))
    if doctor_hospital:
        story.append(Paragraph(f"Hospital / Affiliation: {doctor_hospital}", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#2563eb"), spaceAfter=10))

    # Patient & Metadata Box
    date_str = verified_at.strftime("%d %b %Y, %H:%M UTC")
    patient_info_data = [
        [
            Paragraph(f"<b>Patient:</b> {patient_name}", notes_style),
            Paragraph(f"<b>Prescription ID:</b> {prescription_id[:12]}...", notes_style),
            Paragraph(f"<b>Verified Date:</b> {date_str}", notes_style)
        ]
    ]
    t_patient = Table(patient_info_data, colWidths=[200, 180, 160])
    t_patient.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f3f4f6")),
        ("PADDING", (0, 0), (-1, -1), 6),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.append(t_patient)
    story.append(Spacer(1, 14))

    story.append(Paragraph("<b>DOCTOR-VERIFIED MEDICATIONS (Rx):</b>", subtitle_style))
    story.append(Spacer(1, 4))

    # Table of Verified Medications
    table_data = [
        [
            Paragraph("Medicine", header_style),
            Paragraph("Dosage", header_style),
            Paragraph("Frequency", header_style),
            Paragraph("Duration", header_style),
            Paragraph("Status / Substitute", header_style)
        ]
    ]

    for it in items:
        status_text = f"<b>{it.verification_status}</b>"
        if it.doctor_substitute:
            status_text += f"<br/><font color='#b91c1c'>Sub: {it.doctor_substitute.brand_name}</font>"

        table_data.append([
            Paragraph(f"<b>{it.medicine_name}</b>", body_style),
            Paragraph(it.dosage, body_style),
            Paragraph(it.frequency, body_style),
            Paragraph(it.duration, body_style),
            Paragraph(status_text, body_style)
        ])

    table = Table(table_data, colWidths=[150, 90, 110, 80, 110])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f9fafb")]),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(table)
    story.append(Spacer(1, 14))

    # Doctor Clinical Remarks
    if doctor_notes:
        story.append(Paragraph(f"<b>Reviewing Doctor Clinical Notes:</b> {doctor_notes}", notes_style))
        story.append(Spacer(1, 10))

    # Digital Seal and QR Code Block
    rl_qr = RLImage(qr_buffer, width=70, height=70)
    is_ed25519 = ed25519_signature not in ('ED25519_UNAVAILABLE', 'NO_PUBLIC_KEY', '')
    sig_display = ed25519_signature[:24] + '...' if is_ed25519 and len(ed25519_signature) > 24 else 'Unavailable'
    sig_text = (
        f'DIGITALLY VERIFIED AND CLINICALLY SIGNED'
        f' | Doctor: {doctor_name} (Council Reg: {doctor_reg_no})'
        f' | Algorithm: {signing_algorithm}'
        f' | SHA-256: {signature_hash[:32]}...'
        f' | Ed25519: {sig_display}'
        f' | Academic prototype - scan QR to verify.'
    )

    seal_table = Table([[Paragraph(sig_text, notes_style), rl_qr]], colWidths=[460, 80])
    seal_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#eff6ff')),
        ('BORDER', (0, 0), (-1, -1), 1, colors.HexColor('#bfdbfe')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('PADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(seal_table)

    doc.build(story)
    return relative_path
