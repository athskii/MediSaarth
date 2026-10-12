from app.services.auth_service import (
    register_patient,
    register_doctor,
    authenticate_user,
    get_current_user,
    require_roles,
    get_current_verified_doctor
)
from app.services.search_service import (
    get_generic_alternatives,
    search_medicines
)
from app.services.rag_service import (
    process_chat_interaction,
    get_user_chat_sessions,
    get_session_details
)
from app.services.ocr_service import (
    process_prescription_ocr,
    parse_prescription_line_entities,
    fuzzy_match_medicine
)
from app.services.interaction_service import (
    check_drug_interactions,
    check_prescription_interactions
)
from app.services.verification_service import (
    get_doctor_queue,
    claim_prescription,
    review_prescription_item,
    verify_and_sign_prescription,
    reject_entire_prescription
)
from app.services.scanner_service import (
    process_scanned_payload,
    verify_prescription_publicly
)
from app.services.reminder_service import (
    create_reminder,
    get_user_reminders,
    update_reminder,
    delete_reminder,
    log_dose_action,
    get_user_adherence_stats
)

__all__ = [
    "register_patient",
    "register_doctor",
    "authenticate_user",
    "get_current_user",
    "require_roles",
    "get_current_verified_doctor",
    "get_generic_alternatives",
    "search_medicines",
    "process_chat_interaction",
    "get_user_chat_sessions",
    "get_session_details",
    "process_prescription_ocr",
    "parse_prescription_line_entities",
    "fuzzy_match_medicine",
    "check_drug_interactions",
    "check_prescription_interactions",
    "get_doctor_queue",
    "claim_prescription",
    "review_prescription_item",
    "verify_and_sign_prescription",
    "reject_entire_prescription",
    "process_scanned_payload",
    "verify_prescription_publicly",
    "create_reminder",
    "get_user_reminders",
    "update_reminder",
    "delete_reminder",
    "log_dose_action",
    "get_user_adherence_stats"
]
