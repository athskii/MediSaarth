import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.models.user import User, DoctorProfile, UserRole, DoctorVerificationStatus
from app.utils.security import hash_password, create_access_token

# In-memory SQLite engine for tests
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def db_session():
    connection = test_engine.connect()
    transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)

    # Seed catalog medicines and interaction matrix into test session
    from app.data.seed_data import seed_medicines, seed_interactions
    seed_medicines(session)
    seed_interactions(session)

    yield session

    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def admin_token(db_session):
    admin = User(
        email="testadmin@medisource.com",
        password_hash=hash_password("AdminPass123"),
        full_name="Test Administrator",
        role=UserRole.ADMIN.value,
        is_active=True
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)

    token = create_access_token({"sub": admin.id, "email": admin.email, "role": admin.role})
    return token, admin


@pytest.fixture
def patient_token(db_session):
    patient = User(
        email="testpatient@medisource.com",
        password_hash=hash_password("PatientPass123"),
        full_name="Rahul Sharma",
        phone_number="+919988776655",
        role=UserRole.PATIENT.value,
        is_active=True
    )
    db_session.add(patient)
    db_session.commit()
    db_session.refresh(patient)

    token = create_access_token({"sub": patient.id, "email": patient.email, "role": patient.role})
    return token, patient
