import re
from datetime import date, datetime
from typing import Dict, Any, Optional


def parse_gs1_date(yy_mm_dd: str) -> Optional[date]:
    """Parse GS1 YYMMDD date format (AI 17) into a Python date."""
    try:
        if len(yy_mm_dd) != 6:
            return None
        yy = int(yy_mm_dd[0:2])
        mm = int(yy_mm_dd[2:4])
        dd = int(yy_mm_dd[4:6])

        # If day is '00', GS1 standard implies the last day of that month
        if dd == 0:
            import calendar
            year_full = 2000 + yy if yy < 80 else 1900 + yy
            _, last_day = calendar.monthrange(year_full, mm)
            dd = last_day

        year_full = 2000 + yy if yy < 80 else 1900 + yy
        return date(year_full, mm, dd)
    except Exception:
        return None


def parse_gs1_payload(raw_string: str) -> Dict[str, Any]:
    """Parse GS1 DataMatrix string, GS1 Digital Link, or standard barcode payload.
    Extracts Application Identifiers:
    - (01) GTIN (Global Trade Item Number - 14 digits)
    - (17) Expiration Date (YYMMDD)
    - (10) Batch / Lot Number
    - (21) Serial Number
    """
    clean_str = raw_string.strip()
    result: Dict[str, Any] = {
        "raw_payload": clean_str,
        "payload_type": "UNKNOWN",
        "gtin": None,
        "expiry_date": None,
        "batch_number": None,
        "serial_number": None,
        "is_prescription_qr": False,
        "prescription_id": None
    }

    # 1. Check if payload is a Prescription Verification QR code / URL
    rx_match = re.search(r"verify-rx/([a-f0-9\-]{36})", clean_str, flags=re.IGNORECASE)
    if rx_match:
        result["payload_type"] = "PRESCRIPTION_VERIFY_QR"
        result["is_prescription_qr"] = True
        result["prescription_id"] = rx_match.group(1)
        return result

    # 2. Check for bracketed GS1 Application Identifiers: e.g. (01)08901030010014(17)280430(10)BT-001(21)SN123
    if "(" in clean_str and ")" in clean_str:
        result["payload_type"] = "GS1_DATAMATRIX_BRACKETED"
        gtin_m = re.search(r"\(01\)(\d{14})", clean_str)
        if gtin_m:
            result["gtin"] = gtin_m.group(1)

        exp_m = re.search(r"\(17\)(\d{6})", clean_str)
        if exp_m:
            result["expiry_date"] = parse_gs1_date(exp_m.group(1))

        batch_m = re.search(r"\(10\)([^\(\)]+)", clean_str)
        if batch_m:
            result["batch_number"] = batch_m.group(1).strip()

        sn_m = re.search(r"\(21\)([^\(\)]+)", clean_str)
        if sn_m:
            result["serial_number"] = sn_m.group(1).strip()

        return result

    # 3. Check for GS1 Digital Link URL: e.g. https://id.gs1.org/01/08901030010014/10/LOT123?17=280430
    if "01/" in clean_str or "gtin" in clean_str.lower():
        result["payload_type"] = "GS1_DIGITAL_LINK"
        link_gtin = re.search(r"01/(\d{14})", clean_str)
        if link_gtin:
            result["gtin"] = link_gtin.group(1)

        link_batch = re.search(r"10/([^/\?\&]+)", clean_str)
        if link_batch:
            result["batch_number"] = link_batch.group(1)

        link_exp = re.search(r"17=(\d{6})", clean_str)
        if link_exp:
            result["expiry_date"] = parse_gs1_date(link_exp.group(1))

        return result

    # 4. Check for standard 13 or 14-digit GTIN / EAN barcode numbers
    clean_digits = re.sub(r"[^\d]", "", clean_str)
    if len(clean_digits) in (13, 14):
        result["payload_type"] = "BARCODE_GTIN"
        # Pad 13-digit EAN-13 to 14-digit GTIN-14
        result["gtin"] = clean_digits.zfill(14)
        return result

    # 5. Check for concatenated AI string (01 followed by 14 digits, 17 followed by 6 digits, 10 followed by batch)
    concat_match = re.search(r"01(\d{14})17(\d{6})10([A-Za-z0-9\-]+)", clean_str)
    if concat_match:
        result["payload_type"] = "GS1_DATAMATRIX_PLAIN"
        result["gtin"] = concat_match.group(1)
        result["expiry_date"] = parse_gs1_date(concat_match.group(2))
        result["batch_number"] = concat_match.group(3)
        return result

    # Fallback raw query
    result["payload_type"] = "RAW_CODE"
    result["gtin"] = clean_str if clean_str.isalnum() else None
    return result
