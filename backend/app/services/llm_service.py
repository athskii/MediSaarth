import json
import logging
from typing import Optional, List, Dict, Any
import httpx

from app.config import settings

logger = logging.getLogger(__name__)

GEMINI_SYSTEM_INSTRUCTION = """You are MediSaarth AI, an advanced Clinical Pharmacology and Generic Medicine Intelligence Assistant.
Your mission is to provide accurate, evidence-based pharmaceutical information grounded in Indian Pharmacopoeia monographs, CDSCO compendia, and Pradhan Mantri Bhartiya Janaushadhi Pariyojana (PMBJP) generic formulations.

CLINICAL GUIDELINES & SAFETY GUARDRAILS:
1. BIOEQUIVALENCE & GENERIC SUBSTITUTION:
   - Clearly explain whether a brand-name medicine can be safely substituted with its generic counterpart.
   - State the identical active pharmaceutical ingredients (APIs), standard strength, and bioequivalence profile under CDSCO/DCGI regulations.
   - Mention substantial economic savings from Jan Aushadhi generic alternatives when applicable.

2. ADVERSE INTERACTIONS & CONTRAINDICATIONS:
   - Highlight any known drug-drug interactions, severe contraindications, pregnancy warnings, or organ impairment precautions.

3. DIAGNOSTIC REFUSAL GUARDRAIL:
   - NEVER make a definitive clinical diagnosis or declare that a patient has a specific illness.
   - For acute/severe symptoms (chest pain, severe breathlessness, neurological deficits), immediately direct the patient to emergency medical services.
   - Always encourage consulting a Registered Medical Practitioner (RMP) before altering or commencing any treatment.

4. TONE & FORMATTING:
   - Professional, empathetic, objective, and well-structured using markdown headings and bullet points.
"""


def call_gemini_llm(
    prompt: str,
    context: str = "",
    chat_history: Optional[List[Dict[str, str]]] = None,
    api_key_override: Optional[str] = None
) -> Optional[str]:
    """Call Google Gemini Generative AI REST API to synthesize grounded clinical answers.
    Returns None if GEMINI_API_KEY is not configured or if an error occurs.
    """
    api_key = (api_key_override or settings.GEMINI_API_KEY or "").strip()
    if not api_key or api_key in ("", "YOUR_GEMINI_API_KEY_HERE"):
        logger.debug("GEMINI_API_KEY is not configured. Falling back to local clinical synthesis.")
        return None

    primary_model = settings.GEMINI_MODEL or "gemini-flash-latest"
    candidate_models = [primary_model, "gemini-flash-latest", "gemini-3.8-flash", "gemini-3.5-flash"]
    # Deduplicate while preserving order
    models_to_try = []
    for m in candidate_models:
        if m not in models_to_try:
            models_to_try.append(m)

    # Build prompt with retrieved clinical monograph context if available
    augmented_user_content = prompt
    if context and context.strip():
        augmented_user_content = (
            f"CLINICAL KNOWLEDGE BASE & MONOGRAPH CONTEXT:\n{context}\n\n"
            f"PATIENT / USER QUESTION:\n{prompt}\n\n"
            f"Please provide an accurate, clear, and reassuring answer using the provided monograph data."
        )

    contents = []
    # Include recent conversation turns if provided
    if chat_history:
        for turn in chat_history[-6:]:
            role = "user" if turn.get("role") == "user" else "model"
            contents.append({
                "role": role,
                "parts": [{"text": turn.get("content", "")}]
            })

    contents.append({
        "role": "user",
        "parts": [{"text": augmented_user_content}]
    })

    payload = {
        "contents": contents,
        "systemInstruction": {
            "parts": [{"text": GEMINI_SYSTEM_INSTRUCTION}]
        },
        "generationConfig": {
            "temperature": 0.2,
            "topP": 0.8,
            "maxOutputTokens": 1024
        }
    }

    for model in models_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key.strip()}"
        try:
            with httpx.Client(timeout=15.0) as client:
                response = client.post(
                    url,
                    json=payload,
                    headers={"Content-Type": "application/json"}
                )

            if response.status_code == 200:
                data = response.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts:
                        answer = parts[0].get("text", "")
                        if answer:
                            return answer.strip()
            elif response.status_code in (404, 400):
                logger.debug("Model %s returned status %d. Trying next model.", model, response.status_code)
                continue
            else:
                logger.warning(
                    "Gemini API model %s returned status %d: %s",
                    model,
                    response.status_code,
                    response.text[:200]
                )
                break

        except Exception as exc:
            logger.warning("Error communicating with Gemini API model %s: %s", model, str(exc))
            continue

    return None
