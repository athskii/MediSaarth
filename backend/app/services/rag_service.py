import json
import os
import re
import hashlib
from typing import List, Dict, Any, Tuple, Optional
from datetime import datetime, timezone
import numpy as np
import chromadb
from chromadb.api.types import EmbeddingFunction, Documents, Embeddings
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from sqlalchemy.orm import Session
from rapidfuzz import fuzz

from app.config import settings
from app.models.chat import ChatSession, ChatMessage
from app.models.user import User
from app.schemas.assistant import (
    SourceCitation,
    ChatMessageCreate,
    ChatMessageResponse,
    ChatSessionResponse,
    ChatSessionDetailResponse
)
from app.services.llm_service import call_gemini_llm

MANDATORY_DISCLAIMER = (
    "\n\n---\n**⚠️ Clinical Disclaimer:** *MediSaarth AI provides evidence-based pharmaceutical "
    "and health information for educational purposes only. It does not provide medical diagnoses or replace "
    "the clinical judgment of a licensed healthcare professional. Always consult your doctor or pharmacist "
    "before starting, stopping, or altering any medication regimen.*"
)

# Diagnostic & Prescribing request detection keywords and patterns
DIAGNOSTIC_INTENT_PATTERNS = [
    r"\bdiagnose\s+(me|my|this|the)\b",
    r"\bwhat\s+(disease|illness|infection|condition)\s+do\s+i\s+have\b",
    r"\bdo\s+i\s+have\s+(cancer|diabetes|pneumonia|covid|jaundice|appendicitis|asthma|ulcer)\b",
    r"\bwhat\s+is\s+my\s+diagnosis\b",
    r"\bcan\s+you\s+diagnose\b",
    r"\btell\s+me\s+what\s+(illness|disease)\b",
    r"\bis\s+this\s+(fatal|cancer|heart\s+attack|stroke)\b",
    r"\bwhat\s+is\s+wrong\s+with\s+me\b",
    # Prescribing guardrails
    r"\b(what|which)\s+(medicine|medication|drug|tablet|pill|antibiotic|syrup)\s+(should|can|must|do)\s+i\s+take\b",
    r"\bprescribe\s+(me|a|some|an)?\b",
    r"\b(suggest|recommend)\s+(a|some|me)?\s*(medicine|medication|drug|tablet|pill|antibiotic)\s+for\b",
    r"\bgive\s+me\s+(a|some)\s+(medicine|medication|drug|tablet|antibiotic)\s+for\b",
]


class ClinicalHashingEmbeddingFunction(EmbeddingFunction[Documents]):
    """Deterministic, offline-safe 256-dim L2-normalized character/word n-gram embedding
    for ChromaDB indexing of CDSCO / Indian Pharmacopoeia monographs.
    """

    def __init__(self, dim: int = 256):
        self.dim = dim

    def _embed_text(self, text: str) -> List[float]:
        vec = np.zeros(self.dim, dtype=np.float32)
        tokens = re.findall(r"[a-z0-9]+", text.lower())
        for tok in tokens:
            # Word unigram
            h = int(hashlib.md5(tok.encode("utf-8")).hexdigest(), 16)
            vec[h % self.dim] += 1.0
            # Character 3-grams for morphological robustness (e.g. paracetamol / acetaminophen)
            if len(tok) >= 4:
                for i in range(len(tok) - 2):
                    ng = tok[i:i + 3]
                    hg = int(hashlib.md5(ng.encode("utf-8")).hexdigest(), 16)
                    vec[hg % self.dim] += 0.35
        norm = float(np.linalg.norm(vec))
        if norm > 0.0:
            vec = vec / norm
        return vec.tolist()

    def __call__(self, input: Documents) -> Embeddings:
        return [self._embed_text(doc) for doc in input]


class ClinicalKnowledgeBase:
    """LangChain + ChromaDB vector knowledge base for CDSCO / Indian Pharmacopoeia
    clinical monograph retrieval with hybrid lexical/fuzzy reranking.
    """

    def __init__(self):
        self.monographs: List[Dict[str, Any]] = []
        self.chunks: List[Document] = []
        self.collection = None
        self._load_monographs()
        self._index_chromadb()

    def _load_monographs(self):
        data_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "monographs_seed.json")
        if os.path.exists(data_path):
            with open(data_path, "r", encoding="utf-8") as f:
                self.monographs = json.load(f)

    def _index_chromadb(self):
        if not self.monographs:
            return

        splitter = RecursiveCharacterTextSplitter(chunk_size=900, chunk_overlap=100)
        docs: List[Document] = []
        for mono in self.monographs:
            full_text = (
                f"Drug: {mono['drug_name']}. Generic Salt: {mono['generic_salt']}. "
                f"Brands: {', '.join(mono.get('brand_names', []))}. "
                f"Class: {mono['therapeutic_class']}. {mono['content']}"
            )
            split_texts = splitter.split_text(full_text)
            for idx, chunk_text in enumerate(split_texts):
                docs.append(
                    Document(
                        page_content=chunk_text,
                        metadata={
                            "chunk_id": mono["id"] if idx == 0 else f"{mono['id']}-c{idx}",
                            "mono_id": mono["id"],
                            "drug_name": mono["drug_name"],
                            "generic_salt": mono["generic_salt"],
                            "therapeutic_class": mono["therapeutic_class"],
                            "brand_names": ",".join(mono.get("brand_names", [])),
                            "raw_content": mono["content"],
                        },
                    )
                )
        self.chunks = docs

        embed_fn = ClinicalHashingEmbeddingFunction(dim=256)
        try:
            os.makedirs(settings.CHROMA_PERSIST_DIR, exist_ok=True)
            client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIR)
        except Exception:
            client = chromadb.EphemeralClient()

        self.collection = client.get_or_create_collection(
            name="medisaarth_cdsco_monographs",
            embedding_function=embed_fn,
            metadata={"hnsw:space": "cosine"},
        )
        ids = [d.metadata["chunk_id"] for d in docs]
        texts = [d.page_content for d in docs]
        metadatas = [d.metadata for d in docs]
        self.collection.upsert(ids=ids, documents=texts, metadatas=metadatas)

    def retrieve(self, query: str, top_k: int = 2) -> List[Tuple[Dict[str, Any], float]]:
        """Retrieve most relevant monograph chunks using ChromaDB vector similarity
        combined with clinical entity/brand hybrid scoring.
        """
        if not self.monographs:
            return []

        q_lower = query.lower()
        stripped = q_lower.strip().rstrip("!?.,")
        GREETINGS = {"hi", "hello", "hey", "hola", "greetings", "good morning", "good afternoon", "good evening", "sup", "yo", "who are you", "what can you do", "help"}
        if stripped in GREETINGS or len(stripped) < 3:
            return []

        # 1. ChromaDB vector search
        vector_scores: Dict[str, float] = {}
        if self.collection is not None:
            n_results = min(len(self.chunks), max(top_k * 2, len(self.monographs)))
            res = self.collection.query(query_texts=[query], n_results=n_results)
            if res and res.get("metadatas") and res.get("distances"):
                for meta, dist in zip(res["metadatas"][0], res["distances"][0]):
                    mono_id = meta["mono_id"]
                    sim = max(0.0, min(100.0, (1.0 - float(dist)) * 100.0))
                    if mono_id not in vector_scores or sim > vector_scores[mono_id]:
                        vector_scores[mono_id] = sim

        # 2. Hybrid lexical & clinical entity reranking
        scored: List[Tuple[Dict[str, Any], float]] = []
        q_tokens = set(re.findall(r"\w+", q_lower))

        for mono in self.monographs:
            content_lower = mono["content"].lower()
            drug_name_lower = mono["drug_name"].lower()
            generic_lower = mono["generic_salt"].lower()
            class_lower = mono["therapeutic_class"].lower()

            if len(stripped) >= 4:
                name_score = max(
                    fuzz.partial_ratio(q_lower, drug_name_lower),
                    fuzz.partial_ratio(q_lower, generic_lower),
                    fuzz.partial_ratio(q_lower, class_lower)
                )
            else:
                name_score = max(
                    fuzz.ratio(q_lower, drug_name_lower),
                    fuzz.ratio(q_lower, generic_lower)
                )

            for b in mono.get("brand_names", []):
                if b.lower() in q_lower:
                    name_score = max(name_score, 98.0)

            content_tokens = set(re.findall(r"\w+", content_lower))
            overlap = len(q_tokens.intersection(content_tokens))
            content_score = min(100.0, overlap * 8.0)
            vec_score = vector_scores.get(mono["id"], 0.0)

            total_score = (name_score * 0.40) + (vec_score * 0.35) + (content_score * 0.25)

            if total_score >= 38.0:
                scored.append((mono, total_score))

        scored.sort(key=lambda x: x[1], reverse=True)
        return scored[:top_k]


# Global knowledge base singleton
knowledge_base = ClinicalKnowledgeBase()


def is_diagnostic_request(prompt: str) -> bool:
    """Classifies if user is requesting a definitive clinical diagnosis."""
    prompt_lower = prompt.lower().strip()
    for pattern in DIAGNOSTIC_INTENT_PATTERNS:
        if re.search(pattern, prompt_lower):
            return True
    return False


def generate_rag_answer(
    prompt: str,
    citations: List[SourceCitation],
    gemini_api_key: Optional[str] = None
) -> str:
    """Synthesizes clinical answer grounded in retrieved monograph chunks and live Google Gemini AI."""
    prompt_lower = prompt.lower()
    stripped = prompt_lower.strip().rstrip("!?.,")
    GREETINGS = {"hi", "hello", "hey", "hola", "greetings", "good morning", "good afternoon", "good evening", "sup", "yo", "who are you", "what can you do", "help"}

    if not citations:
        # Check if greeting
        if stripped in GREETINGS:
            return (
                "### Welcome to MediSaarth AI Clinical Assistant\n\n"
                "Hello! I am your clinical pharmacology and affordable healthcare assistant.\n\n"
                "Here is how I can assist you:\n"
                "- **Generic Medicine Substitution:** Find verified Jan Aushadhi (PMBJP) generic alternatives to branded medications (e.g., Augmentin, Dolo 650, Pan-D, Lipitor) saving 60%–80%.\n"
                "- **Clinical Monograph Guidance:** Check indications, mechanisms of action, and CDSCO-approved pharmacology.\n"
                "- **Dosage & Administration:** View recommended timings (with meals, empty stomach) and daily ceiling limits.\n"
                "- **Drug Safety & Interactions:** Learn about contraindications, adverse reactions, and dietary restrictions.\n\n"
                "What medicine or health question can I help you with today?"
            )

        # Attempt Gemini LLM for open-ended clinical or general queries!
        gemini_answer = call_gemini_llm(
            prompt=prompt,
            context="",
            api_key_override=gemini_api_key
        )
        if gemini_answer:
            return gemini_answer

        return (
            "I could not locate specific clinical monograph details directly matching your query in the "
            "MediSaarth drug formulary. For detailed pharmacology, dosage verification, or safety "
            "recommendations, please specify a recognized brand (e.g., Augmentin, Dolo, Pan-D, Lipitor, Allegra, Telma) "
            "or generic salt name, or consult a registered healthcare professional."
        )

    # 1. Attempt live Google Gemini LLM generation if configured
    rag_context = "\n\n".join([
        f"Drug Formulation: {c.drug_name}\n"
        f"Generic Molecule: {c.generic_salt}\n"
        f"Therapeutic Class: {c.therapeutic_class}\n"
        f"Monograph Pharmacology Data: {c.excerpt}"
        for c in citations
    ])

    gemini_answer = call_gemini_llm(
        prompt=prompt,
        context=rag_context,
        api_key_override=gemini_api_key
    )
    if gemini_answer:
        return gemini_answer

    # 2. Local clinical synthesis grounded in Indian Pharmacopoeia & CDSCO compendia
    top_citation = citations[0]
    drug = top_citation.drug_name
    salt = top_citation.generic_salt
    full_monograph = top_citation.excerpt
    therapeutic_class = top_citation.therapeutic_class

    # Drug-specific enriched clinical profiles for high-accuracy local RAG synthesis
    drug_profiles = {
        "amoxicillin": {
            "brands": "Augmentin 625 Duo, Moxikind-CV, Clavam, Jan Aushadhi generic Amoxicillin + Clavulanic Acid",
            "indications": [
                "**Lower Respiratory Tract:** Acute bacterial bronchitis and community-acquired pneumonia.",
                "**ENT & Upper Respiratory:** Acute bacterial sinusitis, otitis media (middle ear infection), and tonsillitis.",
                "**Skin & Soft Tissue:** Bacterial cellulitis, infected wounds, and abscesses.",
                "**Urinary Tract Infections (UTIs):** Uncomplicated and recurrent cystitis caused by beta-lactamase producing bacteria."
            ],
            "dosage": (
                "Take orally with plain water **at the start of a meal or light snack**. "
                "Administering with food optimizes absorption of clavulanic acid and significantly reduces gastrointestinal irritation (nausea, cramping, diarrhea). Complete the full course prescribed by your physician even if symptoms resolve."
            ),
            "safety": (
                "**Strictly contraindicated** in patients with a history of penicillin or beta-lactam hypersensitivity (risk of anaphylaxis). "
                "Inform your physician if you have pre-existing liver dysfunction or severe renal impairment."
            ),
            "substitution_notes": "Jan Aushadhi generic Amoxicillin + Clavulanic Acid 625mg provides exact bioequivalence to Augmentin 625 Duo at ~70% lower cost under CDSCO standards."
        },
        "paracetamol": {
            "brands": "Dolo 650, Crocin, Calpol, Pacimol, Jan Aushadhi Paracetamol 650mg",
            "indications": [
                "**Fever Reduction (Antipyretic):** Effective symptomatic relief for viral, bacterial, and post-immunization pyrexia.",
                "**Pain Relief (Analgesic):** Mild to moderate pain including tension headaches, migraines, dental pain, body aches, and joint discomfort."
            ],
            "dosage": (
                "Adult oral dose: 500mg to 650mg every 4 to 6 hours as needed. "
                "**Maximum daily ceiling limit: 4000mg (4 grams)** in a 24-hour period from all sources. "
                "In patients with hepatic impairment or chronic malnutrition, reduce daily maximum to **2000mg**."
            ),
            "safety": (
                "**Boxed Warning:** Severe, potentially fatal liver injury (hepatotoxicity) can occur if exceeding 4000mg/day or consuming 3+ alcoholic beverages daily during therapy. "
                "Always check labels of concurrent cough and cold formulations to prevent accidental paracetamol overdose."
            ),
            "substitution_notes": "Jan Aushadhi Paracetamol 650mg contains the identical active molecule as Dolo 650, meeting USP/IP compendial specifications at ~80% cost savings."
        },
        "atorvastatin": {
            "brands": "Lipitor, Atorva, Atorlip, Storvas, PMBJP Generic Atorvastatin 10mg/20mg",
            "indications": [
                "**Hyperlipidemia:** Significantly lowers elevated LDL-C ('bad' cholesterol), total cholesterol, triglycerides, and apolipoprotein B.",
                "**Cardiovascular Risk Reduction:** Primary and secondary prevention of myocardial infarction (heart attack), stroke, and revascularization procedures."
            ],
            "dosage": (
                "Administer once daily, preferably in the evening, with or without food. "
                "Maintain a heart-healthy, low-fat diet throughout the therapeutic course."
            ),
            "safety": (
                "**Dietary Precaution:** Strictly avoid grapefruit and grapefruit juice, which inhibit intestinal CYP3A4 enzymes and dramatically elevate systemic atorvastatin levels. "
                "Promptly notify your doctor if you experience unexplained muscle pain, tenderness, or weakness (myopathy or rhabdomyolysis warning)."
            ),
            "substitution_notes": "PMBJP Generic Atorvastatin tablets provide identical lipid-lowering pharmacodynamics as Lipitor with significant long-term monthly savings."
        },
        "telmisartan": {
            "brands": "Telma, Telmikind, Telsartan, Micardis, Jan Aushadhi Telmisartan 40mg",
            "indications": [
                "**Hypertension:** Monotherapy or combination therapy for the treatment of essential high blood pressure.",
                "**Cardiovascular Protection:** Reduces cardiovascular morbidity in patients at high risk of coronary artery disease, stroke, or diabetes."
            ],
            "dosage": (
                "Usual starting dose is 40mg once daily taken with water, with or without food. "
                "Blood pressure monitoring should be conducted periodically."
            ),
            "safety": (
                "**Black Box Warning:** Drugs that act on the renin-angiotensin system can cause serious injury or death to the developing fetus. Discontinue immediately upon pregnancy detection. "
                "Avoid coadministration with potassium-sparing diuretics or potassium supplements due to hyperkalemia risks."
            ),
            "substitution_notes": "Jan Aushadhi Telmisartan 40mg is clinically bioequivalent to Telma 40, offering sustained 24-hour blood pressure control at a fraction of branded retail prices."
        },
        "pantoprazole": {
            "brands": "Pan-D, Pantocid-D, Pantosec-D, PMBJP Pantoprazole + Domperidone SR",
            "indications": [
                "**GERD & Acid Reflux:** Relieves persistent heartburn, regurgitation, and acid-induced erosive esophagitis.",
                "**Dyspepsia & Nausea:** Domperidone enhances upper gastrointestinal motility and gastric emptying, reducing bloating and nausea."
            ],
            "dosage": (
                "Take once daily **30 to 60 minutes before breakfast on an empty stomach**. "
                "Swallow capsules whole with plain water; do not crush, open, or chew sustained-release beads."
            ),
            "safety": (
                "Domperidone is associated with prolongation of the QT interval; use with caution in patients with underlying cardiac arrhythmias or history of QT prolongation. "
                "Long-term PPI therapy may warrant monitoring of serum magnesium and vitamin B12 levels."
            ),
            "substitution_notes": "PMBJP Generic Pantoprazole + Domperidone SR capsules deliver dual acid suppression and prokinetic efficacy bioequivalent to Pan-D."
        },
        "metformin": {
            "brands": "Glycomet, Glucophage, Obimet, Jan Aushadhi Metformin 500mg/1000mg",
            "indications": [
                "**Type 2 Diabetes Mellitus:** First-line pharmacological therapy to improve glycemic control in adult and pediatric patients.",
                "**Metabolic Optimization:** Decreases hepatic glucose production, reduces intestinal glucose absorption, and enhances insulin sensitivity."
            ],
            "dosage": (
                "Administer in divided doses **with or immediately after meals** to minimize gastrointestinal side effects such as nausea and abdominal cramps."
            ),
            "safety": (
                "**Black Box Warning (Lactic Acidosis):** Rare but potentially severe metabolic complication. Strictly contraindicated in patients with severe renal impairment (eGFR < 30 mL/min/1.73 m²). "
                "Temporarily withhold prior to iodinated radiocontrast imaging procedures."
            ),
            "substitution_notes": "Jan Aushadhi Metformin 500mg meets rigorous Indian Pharmacopoeia standards, offering identical glycemic control to Glycomet 500."
        },
        "fexofenadine": {
            "brands": "Allegra, Fexova, Histafree, Jan Aushadhi Fexofenadine 120mg/180mg",
            "indications": [
                "**Allergic Rhinitis:** Rapid relief from sneezing, rhinorrhea (runny nose), itchy nose/palate, and watery eyes.",
                "**Chronic Idiopathic Urticaria:** Alleviates pruritus, skin redness, and wheal formation."
            ],
            "dosage": (
                "Standard adult dose: 120mg or 180mg once daily swallowed with plain water."
            ),
            "safety": (
                "**Fruit Juice Interaction:** Ingestion with fruit juices (grapefruit, apple, orange) substantially impairs intestinal absorption via OATP1A2 inhibition. Always take with plain water. "
                "True non-sedating profile: does not cross the blood-brain barrier significantly."
            ),
            "substitution_notes": "Jan Aushadhi Fexofenadine delivers identical non-drowsy antihistaminic relief to branded Allegra at an affordable government-subsidized price."
        }
    }

    # Match key in profile
    matched_key = None
    for k in drug_profiles:
        if k in salt.lower() or k in drug.lower():
            matched_key = k
            break

    profile = drug_profiles.get(matched_key)

    # 2A. If asking about generic substitution, Jan Aushadhi, bioequivalence or pricing
    if any(k in prompt_lower for k in ["substitute", "generic", "jan aushadhi", "aushadhi", "switch", "alternative", "same", "price", "cost", "difference", "cheap"]):
        brands_txt = profile["brands"] if profile else "Commercial brand-name formulations"
        notes_txt = profile["substitution_notes"] if profile else f"Generic {salt} complies with CDSCO bioequivalence guidelines."
        lines = [
            f"### Bioequivalent Generic Substitution: **{drug}**\n",
            f"- **Active Molecule:** `{salt}`",
            f"- **Therapeutic Class:** {therapeutic_class}",
            f"- **Brand Equivalents:** {brands_txt}\n",
            "#### Can you safely substitute with Jan Aushadhi generic?",
            f"**Yes, absolutely.** Under the **Central Drugs Standard Control Organisation (CDSCO)** and Indian Pharmacopoeia regulations, generic formulations of **{salt}** (distributed through Pradhan Mantri Bhartiya Janaushadhi Kendras - PMBJP) are **therapeutically bioequivalent** to expensive branded medicines.\n",
            "**Key Clinical & Economic Facts:**",
            f"- **Identical Active Ingredient & Strength:** Contains the exact molecular active pharmaceutical ingredient ({salt}) with identical pharmacokinetic plasma concentration curves.",
            "- **Stringent Quality Certification:** PMBJP generic batches undergo mandatory analytical testing in NABL-accredited government laboratories.",
            "- **Substantial Economic Relief:** Patients save between **60% to 80%+** on monthly prescription expenditures.\n",
            f"**Clinical Substitution Summary:**  \n{notes_txt}\n",
            "*(Always inform your prescribing physician or clinical pharmacist when switching your medication brand.)*"
        ]
        return "\n".join(lines)

    # 2B. If asking about indications, uses, conditions, infections, cold, cough, fever, throat
    if any(k in prompt_lower for k in ["use", "used for", "what is", "indication", "treat", "infection", "cold", "flu", "cough", "fever", "throat", "pain", "condition", "why take"]):
        brands_txt = profile["brands"] if profile else "Prescription formulations"
        lines = [
            f"### Clinical Indications & Uses: **{drug}**\n",
            f"- **Active Molecule:** `{salt}`",
            f"- **Therapeutic Class:** {therapeutic_class}",
            f"- **Common Brand Equivalents:** {brands_txt}\n",
            "#### What is this medication prescribed for?"
        ]
        if profile:
            for ind in profile["indications"]:
                lines.append(f"- {ind}")
        else:
            lines.append(f"{full_monograph}\n")

        if profile and "amoxicillin" in matched_key:
            lines.append("\n*Note regarding viral illnesses:* Because this is an antibacterial formulation, it is **ineffective against viral infections** such as the common viral cold, influenza, or viral pharyngitis.")

        if profile:
            lines.append(f"\n#### Administration & Timing:\n{profile['dosage']}")
        return "\n".join(lines)

    # 2C. If asking about dosage, how to take, meals, food, timing, limits
    if any(k in prompt_lower for k in ["dose", "dosage", "how to take", "take", "meal", "food", "timing", "when", "schedule", "limit", "maximum", "twice", "thrice"]):
        lines = [
            f"### Recommended Usage & Dosage Guidance: **{drug}**\n",
            f"- **Active Pharmaceutical Salt:** `{salt}`",
            f"- **Therapeutic Class:** {therapeutic_class}\n",
            "#### Recommended Administration:"
        ]
        if profile:
            lines.append(f"{profile['dosage']}\n")
            lines.append(f"#### Safety & Limits:\n{profile['safety']}")
        else:
            lines.append(f"{full_monograph}\n")
        return "\n".join(lines)

    # 2D. If asking about side effects, safety, warnings, alcohol, pregnancy, allergy
    if any(k in prompt_lower for k in ["side effect", "adverse", "risk", "harm", "allergy", "safe", "contraindication", "alcohol", "pregnant", "pregnancy", "liver", "kidney"]):
        lines = [
            f"### Safety Profile & Clinical Precautions: **{drug}**\n",
            f"- **Active Molecule:** `{salt}`",
            f"- **Therapeutic Class:** {therapeutic_class}\n",
            "#### Precautions & Adverse Reactions:"
        ]
        if profile:
            lines.append(f"{profile['safety']}\n")
            lines.append(f"#### Monograph Pharmacology Summary:\n{full_monograph}")
        else:
            lines.append(f"{full_monograph}\n")
        return "\n".join(lines)

    # 2E. Comprehensive Clinical Monograph Overview (General / Multi-faceted query)
    brands_txt = profile["brands"] if profile else "Standard formulations"
    lines = [
        f"### Clinical Overview: **{drug}**\n",
        f"- **Active Pharmaceutical Molecule:** `{salt}`",
        f"- **Therapeutic Classification:** {therapeutic_class}",
        f"- **Common Brand Formulations:** {brands_txt}\n",
        "#### Therapeutic Indications & Pharmacology:"
    ]
    if profile:
        for ind in profile["indications"]:
            lines.append(f"- {ind}")
        lines.append(f"\n#### Recommended Administration:\n{profile['dosage']}\n")
        lines.append(f"#### Key Safety Precautions:\n{profile['safety']}\n")
        lines.append(f"#### Generic & Jan Aushadhi Availability:\n{profile['substitution_notes']}")
    else:
        lines.append(f"{full_monograph}\n")

    return "\n".join(lines)


def get_or_create_guest_user(db: Session) -> User:
    """Get or seed a persistent guest user for unauthenticated clinical queries."""
    from app.utils.security import hash_password
    from app.models.user import UserRole
    guest_email = "guest@medisaarth.com"
    guest = db.query(User).filter(User.email.in_(["guest@medisaarth.com", "guest@medisource.com"])).first()
    if not guest:
        guest = User(
            email=guest_email,
            password_hash=hash_password("Guest@123456"),
            full_name="Guest Patient",
            phone_number="+910000000000",
            role=UserRole.PATIENT.value,
            is_active=True
        )
        db.add(guest)
        db.commit()
        db.refresh(guest)
    return guest


def process_chat_interaction(
    db: Session,
    user: Optional[User],
    req: ChatMessageCreate
) -> ChatMessageResponse:
    """Main conversational RAG handler: enforces diagnostic refusal, executes retrieval,
    applies chunk citations, injects medical disclaimer, and preserves session history.
    """
    if user is None:
        user = get_or_create_guest_user(db)

    prompt = (req.content or req.message or "").strip()
    if not prompt:
        prompt = "Hello"

    # 1. Resolve or create chat session
    session_id = req.session_id
    session = None
    if session_id:
        session = (
            db.query(ChatSession)
            .filter(ChatSession.id == session_id, ChatSession.user_id == user.id)
            .first()
        )

    if not session:
        # Create new session with title derived from user question
        title = prompt[:40] + ("..." if len(prompt) > 40 else "")
        session = ChatSession(
            user_id=user.id,
            title=title
        )
        db.add(session)
        db.flush()

    # 2. Record User Message
    user_msg = ChatMessage(
        session_id=session.id,
        role="user",
        content=prompt,
        disclaimer_included=False
    )
    db.add(user_msg)

    # 3. Clinical Intent Classification: Guardrail Against Definitive Diagnosis
    if is_diagnostic_request(prompt):
        refusal_content = (
            "**Notice:** As an AI clinical assistant, I am strictly programmed not to provide definitive "
            "medical diagnoses or prescribe medications. Diagnosing medical conditions and prescribing treatment "
            "require a hands-on clinical examination, physical vitals assessment, laboratory tests, and clinical "
            "evaluation by a certified physician.\n\n"
            "If you are experiencing severe or concerning symptoms (such as acute chest pain, severe shortness of "
            "breath, high persistent fever, or neurological changes), please seek immediate attention at an emergency "
            "room or consult a licensed doctor."
            + MANDATORY_DISCLAIMER
        )

        assistant_msg = ChatMessage(
            session_id=session.id,
            role="assistant",
            content=refusal_content,
            cited_sources=json.dumps([]),
            disclaimer_included=True
        )
        db.add(assistant_msg)
        session.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(assistant_msg)

        msg_payload = {
            "content": assistant_msg.content,
            "citations": [],
            "is_diagnostic_refusal": True,
            "disclaimer": MANDATORY_DISCLAIMER,
        }

        return ChatMessageResponse(
            id=assistant_msg.id,
            session_id=session.id,
            role="assistant",
            content=assistant_msg.content,
            cited_sources=[],
            disclaimer_included=True,
            created_at=assistant_msg.created_at,
            message=msg_payload
        )

    # 4. Semantic Retrieval across Monograph Knowledge Base
    retrieved = knowledge_base.retrieve(prompt, top_k=2)
    citations: List[SourceCitation] = []

    for mono, score in retrieved:
        citation = SourceCitation(
            chunk_id=mono["id"],
            drug_name=mono["drug_name"],
            generic_salt=mono["generic_salt"],
            therapeutic_class=mono["therapeutic_class"],
            relevance_score=round(score, 1),
            excerpt=mono["content"]
        )
        citations.append(citation)

    # 5. Synthesize Grounded Answer
    base_answer = generate_rag_answer(prompt, citations, gemini_api_key=req.gemini_api_key)
    final_content = base_answer + MANDATORY_DISCLAIMER

    # 6. Save Assistant Response in Database
    citations_json = json.dumps([c.model_dump() for c in citations])
    assistant_msg = ChatMessage(
        session_id=session.id,
        role="assistant",
        content=final_content,
        cited_sources=citations_json,
        disclaimer_included=True
    )
    db.add(assistant_msg)
    session.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(assistant_msg)

    msg_payload = {
        "content": assistant_msg.content,
        "citations": [c.model_dump() for c in citations],
        "is_diagnostic_refusal": False,
        "disclaimer": MANDATORY_DISCLAIMER,
    }

    return ChatMessageResponse(
        id=assistant_msg.id,
        session_id=session.id,
        role="assistant",
        content=assistant_msg.content,
        cited_sources=citations,
        disclaimer_included=True,
        created_at=assistant_msg.created_at,
        message=msg_payload
    )


def get_user_chat_sessions(db: Session, user: User) -> List[ChatSessionResponse]:
    """Retrieve all conversation sessions for the authenticated user."""
    sessions = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == user.id)
        .order_by(ChatSession.updated_at.desc())
        .all()
    )

    results = []
    for s in sessions:
        msg_count = db.query(ChatMessage).filter(ChatMessage.session_id == s.id).count()
        results.append(ChatSessionResponse(
            id=s.id,
            title=s.title,
            created_at=s.created_at,
            updated_at=s.updated_at,
            message_count=msg_count
        ))
    return results


def get_session_details(db: Session, user: User, session_id: str) -> Optional[ChatSessionDetailResponse]:
    """Retrieve complete message thread for a chat session."""
    session = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == user.id)
        .first()
    )
    if not session:
        return None

    messages_out: List[ChatMessageResponse] = []
    for m in session.messages:
        citations: List[SourceCitation] = []
        if m.cited_sources:
            try:
                raw_citations = json.loads(m.cited_sources)
                citations = [SourceCitation(**c) for c in raw_citations]
            except Exception:
                citations = []

        messages_out.append(ChatMessageResponse(
            id=m.id,
            session_id=session.id,
            role=m.role,
            content=m.content,
            cited_sources=citations,
            disclaimer_included=m.disclaimer_included,
            created_at=m.created_at
        ))

    return ChatSessionDetailResponse(
        id=session.id,
        title=session.title,
        created_at=session.created_at,
        updated_at=session.updated_at,
        messages=messages_out
    )
