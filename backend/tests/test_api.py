import os
os.environ["DATABASE_URL"] = "sqlite:///./test_gramseva.db"

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database.session import Base, SessionLocal, engine
from app.models.models import ApplicationCategory, FaqKnowledge, User
from app.core.security import hash_password

client = TestClient(app)


@pytest.fixture(autouse=True, scope="module")
def setup_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    db.add(
        ApplicationCategory(
            slug="residence-certificate",
            name_en="Residence Certificate Request",
            name_mr="निवास प्रमाणपत्र अर्ज",
            name_hi="निवास प्रमाण पत्र आवेदन",
            description="Residence verification letter.",
            required_documents="Aadhaar Card, Electricity Bill",
            processing_days=5,
        )
    )
    db.add(
        User(
            full_name="Test Staff",
            email="staff.test@gramseva.local",
            phone="9999999999",
            password_hash=hash_password("StaffPass123!"),
            role="staff",
            preferred_language="en",
        )
    )
    db.add(
        FaqKnowledge(
            title="Residence Certificate Documents",
            category="Certificates",
            language="en",
            content="Required documents: Aadhaar Card, Electricity Bill, Ration Card.",
            source_document="Charter.txt",
        )
    )
    db.commit()
    db.close()
    yield
    if os.path.exists("./test_gramseva.db"):
        os.remove("./test_gramseva.db")


def test_tc01_citizen_registration():
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Asha Pawar",
            "email": "asha@example.com",
            "phone": "9876543210",
            "password": "StrongPassword123",
            "preferred_language": "mr",
        },
    )
    assert res.status_code == 201
    assert res.json()["user"]["role"] == "citizen"


def test_tc02_login_valid_credentials():
    res = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "StrongPassword123"})
    assert res.status_code == 200
    assert "access_token" in res.json()


def test_tc03_login_invalid_credentials():
    res = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "WrongPassword"})
    assert res.status_code == 401


def test_tc04_unauthorized_protected_endpoint():
    res = client.get("/api/applications")
    assert res.status_code == 401


def test_tc05_submit_application():
    login = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "StrongPassword123"})
    token = login.json()["access_token"]
    res = client.post(
        "/api/applications",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "category_id": 1,
            "applicant_name": "Asha Pawar",
            "applicant_phone": "9876543210",
            "ward_number": "Ward 3",
            "subject": "Residence Certificate for Bank KYC",
            "description": "Need Gram Panchayat residence verification letter.",
        },
    )
    assert res.status_code == 201
    assert res.json()["application"]["tracking_id"].startswith("GS-")


def test_tc06_track_application_by_id():
    login = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "StrongPassword123"})
    token = login.json()["access_token"]
    apps = client.get("/api/applications", headers={"Authorization": f"Bearer {token}"}).json()["applications"]
    tid = apps[0]["tracking_id"]
    track_res = client.get(f"/api/tracking/{tid}")
    assert track_res.status_code == 200
    assert track_res.json()["application"]["tracking_id"] == tid


def test_tc07_staff_update_application_status():
    staff_login = client.post("/api/auth/login", json={"email": "staff.test@gramseva.local", "password": "StaffPass123!"})
    staff_token = staff_login.json()["access_token"]
    res = client.patch(
        "/api/applications/1/status",
        headers={"Authorization": f"Bearer {staff_token}"},
        json={"status": "Under Review", "remarks": "Checking house tax record"},
    )
    assert res.status_code == 200
    assert res.json()["application"]["status"] == "Under Review"


def test_tc08_create_and_retrieve_announcement():
    staff_login = client.post("/api/auth/login", json={"email": "staff.test@gramseva.local", "password": "StaffPass123!"})
    staff_token = staff_login.json()["access_token"]
    post_res = client.post(
        "/api/announcements",
        headers={"Authorization": f"Bearer {staff_token}"},
        json={"title": "Gram Sabha Notice", "content": "Meeting on Sunday at 10 AM.", "category": "Gram Sabha", "priority": "Important"},
    )
    assert post_res.status_code == 201
    get_res = client.get("/api/announcements")
    assert get_res.status_code == 200
    assert any(a["title"] == "Gram Sabha Notice" for a in get_res.json()["announcements"])


def test_tc09_ai_chatbot_knowledge_response():
    res = client.post("/api/ai/chat", json={"question": "What documents are required for residence certificate?", "language": "en"})
    assert res.status_code == 200
    assert len(res.json()["sources"]) >= 1


def test_tc10_submit_and_retrieve_grievance():
    login = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "StrongPassword123"})
    token = login.json()["access_token"]
    create_res = client.post(
        "/api/grievances",
        headers={"Authorization": f"Bearer {token}"},
        json={"category": "Water Supply", "subject": "Pipe leak near school", "description": "Water leaking continuously since morning.", "ward_number": "Ward 3"},
    )
    assert create_res.status_code == 201
    list_res = client.get("/api/grievances", headers={"Authorization": f"Bearer {token}"})
    assert list_res.status_code == 200
    assert len(list_res.json()["grievances"]) >= 1
