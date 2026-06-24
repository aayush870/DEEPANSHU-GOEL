"""
Backend API Tests for Iteration 2 New Features
Tests: Beat plan generation, Doctor-chemist mapping, Chemist CRUD
"""
import pytest
import requests
import os
import datetime

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
if not BASE_URL:
    # Fallback to reading from frontend .env
    import pathlib
    env_file = pathlib.Path('/app/frontend/.env')
    if env_file.exists():
        for line in env_file.read_text().splitlines():
            if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                BASE_URL = line.split('=', 1)[1].strip()
                break
if not BASE_URL:
    raise ValueError("EXPO_PUBLIC_BACKEND_URL not found")
BASE_URL = BASE_URL.rstrip('/')

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture
def admin_token(api_client):
    """Get admin auth token"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@medrep.com",
        "password": "Admin@123"
    })
    if response.status_code != 200:
        pytest.skip(f"Admin login failed: {response.status_code}")
    data = response.json()
    return data["access_token"]

@pytest.fixture
def mr_token(api_client):
    """Get MR auth token"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "mr1@medrep.com",
        "password": "MR@123"
    })
    if response.status_code != 200:
        pytest.skip(f"MR login failed: {response.status_code}")
    data = response.json()
    return data["access_token"]

# ─── CHEMIST CRUD TESTS ──────────────────────────────────────────────────────

class TestChemistCRUD:
    """Chemist CRUD operations tests"""

    def test_list_chemists(self, api_client, admin_token):
        """Test listing all chemists"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/chemists",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"✓ List chemists: Found {len(data)} chemists")

    def test_create_chemist_and_verify(self, api_client, admin_token):
        """Test creating chemist and verify persistence"""
        create_payload = {
            "name": f"TEST Chemist {os.urandom(3).hex()}",
            "address": "Test Address",
            "area": "Test Zone",
            "phone": "9876543210"
        }
        
        # Create chemist
        create_response = api_client.post(
            f"{BASE_URL}/api/admin/chemists",
            json=create_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert create_response.status_code == 200, f"Create failed: {create_response.text}"
        
        created = create_response.json()
        assert created["name"] == create_payload["name"], "Name mismatch"
        assert created["area"] == create_payload["area"], "Area mismatch"
        assert "id" in created, "Missing id in response"
        chemist_id = created["id"]
        print(f"✓ Created chemist: {created['name']} (ID: {chemist_id})")
        
        # Verify by fetching list
        list_response = api_client.get(
            f"{BASE_URL}/api/admin/chemists",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert list_response.status_code == 200
        chemists = list_response.json()
        assert any(c["id"] == chemist_id for c in chemists), "Created chemist not found in list"
        print(f"✓ Verified chemist persistence in list")
        
        # Cleanup
        delete_response = api_client.delete(
            f"{BASE_URL}/api/admin/chemists/{chemist_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert delete_response.status_code == 200, "Cleanup failed"
        print(f"✓ Cleaned up test chemist")

    def test_update_chemist(self, api_client, admin_token):
        """Test updating chemist details"""
        # Create test chemist
        create_payload = {
            "name": f"TEST Chemist Update {os.urandom(3).hex()}",
            "address": "Original Address",
            "area": "Original Zone",
            "phone": "1111111111"
        }
        create_response = api_client.post(
            f"{BASE_URL}/api/admin/chemists",
            json=create_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        chemist_id = create_response.json()["id"]
        
        # Update chemist
        update_payload = {
            "name": "Updated Chemist Name",
            "area": "Updated Zone"
        }
        update_response = api_client.put(
            f"{BASE_URL}/api/admin/chemists/{chemist_id}",
            json=update_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert update_response.status_code == 200, f"Update failed: {update_response.text}"
        
        updated = update_response.json()
        assert updated["name"] == update_payload["name"], "Name not updated"
        assert updated["area"] == update_payload["area"], "Area not updated"
        print(f"✓ Updated chemist: {updated['name']}")
        
        # Cleanup
        api_client.delete(
            f"{BASE_URL}/api/admin/chemists/{chemist_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )

    def test_delete_chemist(self, api_client, admin_token):
        """Test deleting chemist"""
        # Create test chemist
        create_payload = {
            "name": f"TEST Chemist Delete {os.urandom(3).hex()}",
            "address": "Test Address",
            "area": "Test Zone",
            "phone": "2222222222"
        }
        create_response = api_client.post(
            f"{BASE_URL}/api/admin/chemists",
            json=create_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        chemist_id = create_response.json()["id"]
        
        # Delete chemist
        delete_response = api_client.delete(
            f"{BASE_URL}/api/admin/chemists/{chemist_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert delete_response.status_code == 200, f"Delete failed: {delete_response.text}"
        print(f"✓ Deleted chemist: {chemist_id}")
        
        # Verify deletion
        list_response = api_client.get(
            f"{BASE_URL}/api/admin/chemists",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        chemists = list_response.json()
        assert not any(c["id"] == chemist_id for c in chemists), "Chemist still exists after deletion"
        print(f"✓ Verified chemist deletion")

# ─── DOCTOR-CHEMIST MAPPING TESTS ───────────────────────────────────────────

class TestDoctorChemistMapping:
    """Doctor-chemist bidirectional linking tests"""

    def test_link_chemist_to_doctor(self, api_client, admin_token):
        """Test linking chemists to doctor bidirectionally"""
        # Create test doctor
        doctor_payload = {
            "name": f"TEST Dr. Link {os.urandom(3).hex()}",
            "area": "Test Zone",
            "classification": "nurture"
        }
        doctor_response = api_client.post(
            f"{BASE_URL}/api/admin/doctors",
            json=doctor_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        doctor_id = doctor_response.json()["id"]
        
        # Create test chemist
        chemist_payload = {
            "name": f"TEST Chemist Link {os.urandom(3).hex()}",
            "area": "Test Zone"
        }
        chemist_response = api_client.post(
            f"{BASE_URL}/api/admin/chemists",
            json=chemist_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        chemist_id = chemist_response.json()["id"]
        
        # Link chemist to doctor
        link_payload = {
            "doctor_id": doctor_id,
            "chemist_ids": [chemist_id]
        }
        link_response = api_client.post(
            f"{BASE_URL}/api/admin/doctor-chemist-link",
            json=link_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert link_response.status_code == 200, f"Link failed: {link_response.text}"
        
        linked_doctor = link_response.json()
        assert chemist_id in linked_doctor["linked_chemist_ids"], "Chemist not linked to doctor"
        print(f"✓ Linked chemist {chemist_id} to doctor {doctor_id}")
        
        # Verify bidirectional link - check chemist has doctor linked
        chemist_list = api_client.get(
            f"{BASE_URL}/api/admin/chemists",
            headers={"Authorization": f"Bearer {admin_token}"}
        ).json()
        linked_chemist = next((c for c in chemist_list if c["id"] == chemist_id), None)
        assert linked_chemist is not None, "Chemist not found"
        assert doctor_id in linked_chemist.get("linked_doctor_ids", []), "Doctor not linked back to chemist (bidirectional link failed)"
        print(f"✓ Verified bidirectional link: chemist has doctor linked")
        
        # Cleanup
        api_client.delete(f"{BASE_URL}/api/admin/doctors/{doctor_id}", headers={"Authorization": f"Bearer {admin_token}"})
        api_client.delete(f"{BASE_URL}/api/admin/chemists/{chemist_id}", headers={"Authorization": f"Bearer {admin_token}"})

    def test_link_multiple_chemists_to_doctor(self, api_client, admin_token):
        """Test linking multiple chemists to one doctor"""
        # Create test doctor
        doctor_payload = {
            "name": f"TEST Dr. MultiLink {os.urandom(3).hex()}",
            "area": "Test Zone",
            "classification": "intent"
        }
        doctor_response = api_client.post(
            f"{BASE_URL}/api/admin/doctors",
            json=doctor_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        doctor_id = doctor_response.json()["id"]
        
        # Create two test chemists
        chemist_ids = []
        for i in range(2):
            chemist_payload = {
                "name": f"TEST Chemist Multi {i} {os.urandom(2).hex()}",
                "area": "Test Zone"
            }
            chemist_response = api_client.post(
                f"{BASE_URL}/api/admin/chemists",
                json=chemist_payload,
                headers={"Authorization": f"Bearer {admin_token}"}
            )
            chemist_ids.append(chemist_response.json()["id"])
        
        # Link both chemists to doctor
        link_payload = {
            "doctor_id": doctor_id,
            "chemist_ids": chemist_ids
        }
        link_response = api_client.post(
            f"{BASE_URL}/api/admin/doctor-chemist-link",
            json=link_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert link_response.status_code == 200, f"Link failed: {link_response.text}"
        
        linked_doctor = link_response.json()
        assert len(linked_doctor["linked_chemist_ids"]) == 2, "Not all chemists linked"
        assert all(cid in linked_doctor["linked_chemist_ids"] for cid in chemist_ids), "Some chemists not linked"
        print(f"✓ Linked {len(chemist_ids)} chemists to doctor")
        
        # Cleanup
        api_client.delete(f"{BASE_URL}/api/admin/doctors/{doctor_id}", headers={"Authorization": f"Bearer {admin_token}"})
        for cid in chemist_ids:
            api_client.delete(f"{BASE_URL}/api/admin/chemists/{cid}", headers={"Authorization": f"Bearer {admin_token}"})

# ─── BEAT PLAN GENERATION TESTS ─────────────────────────────────────────────

class TestBeatPlanGeneration:
    """Beat plan auto-generation tests"""

    def test_generate_beat_plans_for_mr(self, api_client, admin_token, mr_token):
        """Test generating 10-day beat plan for MR"""
        # Get MR user info
        me_response = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        mr_id = me_response.json()["id"]
        
        # Generate beat plans
        start_date = (datetime.datetime.now() + datetime.timedelta(days=30)).strftime("%Y-%m-%d")
        generate_payload = {
            "mr_id": mr_id,
            "start_date": start_date,
            "areas": []  # Empty means all areas
        }
        
        generate_response = api_client.post(
            f"{BASE_URL}/api/admin/beat-plans/generate",
            json=generate_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert generate_response.status_code == 200, f"Generate failed: {generate_response.text}"
        
        data = generate_response.json()
        assert "plans" in data, "Missing plans in response"
        assert "message" in data, "Missing message in response"
        assert len(data["plans"]) == 10, f"Expected 10 plans, got {len(data['plans'])}"
        print(f"✓ Generated {len(data['plans'])} beat plans for MR")
        
        # Verify plans have required fields
        for plan in data["plans"]:
            assert "id" in plan, "Plan missing id"
            assert "mr_id" in plan, "Plan missing mr_id"
            assert "date" in plan, "Plan missing date"
            assert "cycle_day" in plan, "Plan missing cycle_day"
            assert "area" in plan, "Plan missing area"
            assert "doctor_ids" in plan, "Plan missing doctor_ids"
            assert plan["mr_id"] == mr_id, "Plan mr_id mismatch"
        print(f"✓ All plans have required fields")
        
        # Verify cycle days are 1-10
        cycle_days = [p["cycle_day"] for p in data["plans"]]
        assert cycle_days == list(range(1, 11)), f"Cycle days incorrect: {cycle_days}"
        print(f"✓ Cycle days are sequential 1-10")
        
        # Cleanup - delete generated plans
        for plan in data["plans"]:
            api_client.delete(
                f"{BASE_URL}/api/admin/beat-plans/{plan['id']}",
                headers={"Authorization": f"Bearer {admin_token}"}
            )
        print(f"✓ Cleaned up generated beat plans")

    def test_delete_beat_plan(self, api_client, admin_token, mr_token):
        """Test deleting a beat plan"""
        # Get MR user info
        me_response = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        mr_id = me_response.json()["id"]
        
        # Create a test beat plan
        create_payload = {
            "mr_id": mr_id,
            "date": (datetime.datetime.now() + datetime.timedelta(days=60)).strftime("%Y-%m-%d"),
            "cycle_day": 1,
            "area": "Test Zone",
            "doctor_ids": [],
            "chemist_ids": []
        }
        create_response = api_client.post(
            f"{BASE_URL}/api/admin/beat-plans",
            json=create_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        plan_id = create_response.json()["id"]
        print(f"✓ Created test beat plan: {plan_id}")
        
        # Delete beat plan
        delete_response = api_client.delete(
            f"{BASE_URL}/api/admin/beat-plans/{plan_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert delete_response.status_code == 200, f"Delete failed: {delete_response.text}"
        print(f"✓ Deleted beat plan: {plan_id}")
        
        # Verify deletion
        list_response = api_client.get(
            f"{BASE_URL}/api/admin/beat-plans",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        plans = list_response.json()
        assert not any(p["id"] == plan_id for p in plans), "Beat plan still exists after deletion"
        print(f"✓ Verified beat plan deletion")

    def test_mr_can_view_beat_plans(self, api_client, mr_token):
        """Test MR can view their beat plans"""
        # Get beat plans for today
        response = api_client.get(
            f"{BASE_URL}/api/mr/beat-plan",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"✓ MR can view beat plans: Found {len(data)} plans for today")
        
        # Check if plans have doctor details populated
        if len(data) > 0:
            plan = data[0]
            assert "doctors" in plan, "Plan missing doctors field"
            assert isinstance(plan["doctors"], list), "Doctors should be a list"
            print(f"✓ Beat plan includes doctor details: {len(plan['doctors'])} doctors")
