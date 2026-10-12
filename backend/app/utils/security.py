import jwt
import bcrypt
import base64
import hashlib
import warnings
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, Tuple
from app.config import settings


def hash_password(password: str) -> str:
    """Hash a plain text password using bcrypt (cost factor 12)."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against the hashed password."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8")
        )
    except Exception:
        return False


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token containing user claims."""
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "iat": now})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except jwt.PyJWTError:
        return None


# ──────────────────────────────────────────────────────────────────────────────
# Ed25519 Asymmetric Digital Signature
# ──────────────────────────────────────────────────────────────────────────────

def _load_or_generate_ed25519_keypair():
    """Load Ed25519 keys from settings or generate ephemeral keys for development.
    
    Returns:
        (private_key, public_key_b64: str)
    """
    try:
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
        from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat, PrivateFormat, NoEncryption

        if settings.ED25519_PRIVATE_KEY_B64:
            raw = base64.b64decode(settings.ED25519_PRIVATE_KEY_B64)
            private_key = Ed25519PrivateKey.from_private_bytes(raw)
        else:
            warnings.warn(
                "[MediSource] ED25519_PRIVATE_KEY_B64 not configured. "
                "Using ephemeral key — signatures will NOT persist across restarts. "
                "Set ED25519_PRIVATE_KEY_B64 in .env for a stable signing key.",
                UserWarning,
                stacklevel=2
            )
            private_key = Ed25519PrivateKey.generate()

        pub_raw = private_key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)
        public_key_b64 = base64.b64encode(pub_raw).decode()
        return private_key, public_key_b64

    except ImportError:
        warnings.warn(
            "[MediSource] 'cryptography' package not installed. "
            "Ed25519 signing unavailable. Install with: pip install cryptography",
            UserWarning,
            stacklevel=2
        )
        return None, None


# Singleton keypair (loaded once at module import)
_ed25519_private_key, _ed25519_public_key_b64 = _load_or_generate_ed25519_keypair()


def compute_payload_digest(payload_str: str) -> str:
    """Compute SHA-256 hex digest of a canonical payload string.
    Used as the content hash (NOT the signature itself)."""
    return hashlib.sha256(payload_str.encode("utf-8")).hexdigest()


def sign_payload_ed25519(payload_str: str) -> Tuple[str, str, str]:
    """Sign a canonical payload string with Ed25519.
    
    Returns:
        (sha256_digest, ed25519_signature_b64, public_key_b64)
    
    Note: SHA-256 is used as a content digest. Ed25519 is the actual
    asymmetric digital signature. The signature proves authenticity and
    detects tampering when verified against the same payload.
    """
    sha256_digest = compute_payload_digest(payload_str)

    if _ed25519_private_key is None:
        # Cryptography package unavailable — return hash only with warning annotation
        warnings.warn(
            "[MediSource] Ed25519 signing unavailable. Falling back to SHA-256 digest only.",
            UserWarning,
            stacklevel=2
        )
        return sha256_digest, "ED25519_UNAVAILABLE", "NO_PUBLIC_KEY"

    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    signature_bytes = _ed25519_private_key.sign(sha256_digest.encode("utf-8"))
    signature_b64 = base64.b64encode(signature_bytes).decode()
    return sha256_digest, signature_b64, _ed25519_public_key_b64 or "NO_PUBLIC_KEY"


def verify_payload_ed25519(payload_str: str, signature_b64: str) -> Tuple[bool, str]:
    """Verify an Ed25519 signature against the original payload.
    
    Returns:
        (is_valid: bool, detail: str)
    """
    if signature_b64 == "ED25519_UNAVAILABLE":
        # Only SHA-256 was used — verify the digest matches
        current_digest = compute_payload_digest(payload_str)
        # In this fallback mode we cannot do asymmetric verification
        return False, "Ed25519 signing was unavailable at sign time; full signature verification not possible."

    if _ed25519_private_key is None or _ed25519_public_key_b64 is None:
        return False, "Ed25519 keys not available for verification."

    try:
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
        from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
        from cryptography.exceptions import InvalidSignature

        sha256_digest = compute_payload_digest(payload_str)
        pub_raw = base64.b64decode(_ed25519_public_key_b64)
        public_key = Ed25519PublicKey.from_public_bytes(pub_raw)
        sig_bytes = base64.b64decode(signature_b64)
        public_key.verify(sig_bytes, sha256_digest.encode("utf-8"))
        return True, "Signature verified successfully."
    except Exception as e:
        return False, f"Signature verification failed: {type(e).__name__}"


def get_signing_public_key_b64() -> Optional[str]:
    """Return the current Ed25519 public key (base64) for out-of-band verification."""
    return _ed25519_public_key_b64

