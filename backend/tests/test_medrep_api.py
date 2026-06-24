"""
Backend API Tests for Medical Rep Reporting App
Tests: Auth, Admin endpoints, MR endpoints
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')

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

# ─── AUTH TESTS ──────────────────────────────────────────────────────────────

class TestAuth:
    """Authentication endpoint tests"""

    def test_admin_login_success(self, api_client):
        """Test admin login with correct credentials"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@medrep.com",
            "password": "Admin@123"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "access_token" in data, "Missing access_token in response"
        assert "user" in data, "Missing user in response"
        assert data["user"]["role"] == "admin", f"Expected role 'admin', got {data['user']['role']}"
        assert data["user"]["email"] == "admin@medrep.com"

    def test_mr_login_success(self, api_client):
        """Test MR login with correct credentials"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "mr1@medrep.com",
            "password": "MR@123"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "access_token" in data
        assert data["user"]["role"] == "mr"
        assert data["user"]["email"] == "mr1@medrep.com"

    def test_login_invalid_credentials(self, api_client):
        """Test login with invalid credentials"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@medrep.com",
            "password": "WrongPassword"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"

    def test_login_nonexistent_user(self, api_client):
        """Test login with non-existent user"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@test.com",
            "password": "password"
        })
        assert response.status_code == 401

    def test_auth_me_with_admin_token(self, api_client, admin_token):
        """Test /auth/me endpoint with admin token"""
        response = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["role"] == "admin"
        assert "email" in data

# ─── ADMIN DASHBOARD TESTS ───────────────────────────────────────────────────

class TestAdminDashboard:
    """Admin dashboard endpoint tests"""

    def test_admin_dashboard_success(self, api_client, admin_token):
        """Test admin dashboard returns stats"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/dashboard",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "total_employees" in data
        assert "active_employees" in data
        assert "present_today" in data
        assert "absent_today" in data
        assert "total_doctors" in data
        assert "pending_gift_approvals" in data
        assert "total_visits_today" in data
        assert "monthly_attendance" in data
        assert isinstance(data["total_employees"], int)

    def test_admin_dashboard_requires_auth(self, api_client):
        """Test admin dashboard requires authentication"""
        response = api_client.get(f"{BASE_URL}/api/admin/dashboard")
        assert response.status_code == 403

    def test_admin_dashboard_mr_forbidden(self, api_client, mr_token):
        """Test MR cannot access admin dashboard"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/dashboard",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 403

# ─── ADMIN EMPLOYEE TESTS ────────────────────────────────────────────────────

class TestAdminEmployees:
    """Admin employee management tests"""

    def test_list_employees(self, api_client, admin_token):
        """Test listing all employees"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/employees",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    def test_create_employee_and_verify(self, api_client, admin_token):
        """Test creating new employee and verify persistence"""
        create_payload = {
            "email": f"TEST_mr_test_{os.urandom(4).hex()}@test.com",
            "password": "TestPass123",
            "name": "TEST MR User",
            "employee_id": f"TEST-MR-{os.urandom(3).hex()}",
            "mobile": "9876543210",
            "territory": "Test Zone",
            "designation": "Medical Representative"
        }
        
        # Create employee
        create_response = api_client.post(
            f"{BASE_URL}/api/admin/employees",
            json=create_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert create_response.status_code == 200, f"Create failed: {create_response.text}"
        
        created = create_response.json()
        assert created["email"] == create_payload["email"]
        assert created["name"] == create_payload["name"]
        assert "id" in created
        employee_id = created["id"]
        
        # Verify by fetching list
        list_response = api_client.get(
            f"{BASE_URL}/api/admin/employees",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert list_response.status_code == 200
        employees = list_response.json()
        assert any(e["id"] == employee_id for e in employees), "Created employee not found in list"
        
        # Cleanup
        api_client.delete(
            f"{BASE_URL}/api/admin/employees/{employee_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )

    def test_create_employee_duplicate_email(self, api_client, admin_token):
        """Test creating employee with duplicate email fails"""
        response = api_client.post(
            f"{BASE_URL}/api/admin/employees",
            json={
                "email": "admin@medrep.com",
                "password": "test",
                "name": "Test"
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 400

# ─── ADMIN DOCTOR TESTS ──────────────────────────────────────────────────────

class TestAdminDoctors:
    """Admin doctor management tests"""

    def test_list_doctors(self, api_client, admin_token):
        """Test listing all doctors"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/doctors",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    def test_create_doctor_and_verify(self, api_client, admin_token):
        """Test creating doctor and verify persistence"""
        create_payload = {
            "name": f"TEST Dr. Test {os.urandom(3).hex()}",
            "address": "Test Address",
            "area": "Test Area",
            "classification": "nurture",
            "phone": "9876543210",
            "specialization": "Cardiologist"
        }
        
        # Create doctor
        create_response = api_client.post(
            f"{BASE_URL}/api/admin/doctors",
            json=create_payload,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert create_response.status_code == 200, f"Create failed: {create_response.text}"
        
        created = create_response.json()
        assert created["name"] == create_payload["name"]
        assert created["classification"] == "nurture"
        assert "id" in created
        doctor_id = created["id"]
        
        # Verify by fetching list
        list_response = api_client.get(
            f"{BASE_URL}/api/admin/doctors",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert list_response.status_code == 200
        doctors = list_response.json()
        assert any(d["id"] == doctor_id for d in doctors), "Created doctor not found in list"
        
        # Cleanup
        api_client.delete(
            f"{BASE_URL}/api/admin/doctors/{doctor_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )

# ─── ADMIN CONFIG TESTS ──────────────────────────────────────────────────────

class TestAdminConfig:
    """Admin configuration tests"""

    def test_get_config(self, api_client, admin_token):
        """Test getting system config"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/config",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "fuel_rate_per_km" in data
        assert "bike_name" in data
        assert data["bike_name"] == "Bajaj Freedom 125 CNG"

    def test_update_fuel_rate(self, api_client, admin_token):
        """Test updating fuel rate"""
        # Get current config
        get_response = api_client.get(
            f"{BASE_URL}/api/admin/config",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        original_rate = get_response.json()["fuel_rate_per_km"]
        
        # Update fuel rate
        new_rate = 2.5
        update_response = api_client.put(
            f"{BASE_URL}/api/admin/config",
            json={"fuel_rate_per_km": new_rate},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert update_response.status_code == 200
        updated = update_response.json()
        assert updated["fuel_rate_per_km"] == new_rate
        
        # Restore original
        api_client.put(
            f"{BASE_URL}/api/admin/config",
            json={"fuel_rate_per_km": original_rate},
            headers={"Authorization": f"Bearer {admin_token}"}
        )

# ─── ADMIN TARGET TESTS ──────────────────────────────────────────────────────

class TestAdminTargets:
    """Admin target management tests"""

    def test_list_targets(self, api_client, admin_token):
        """Test listing all targets"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/targets",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    def test_create_target(self, api_client, admin_token, mr_token):
        """Test creating target for MR"""
        # Get MR user info
        me_response = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        mr_id = me_response.json()["id"]
        
        # Create target
        import datetime
        now = datetime.datetime.now()
        create_response = api_client.post(
            f"{BASE_URL}/api/admin/targets",
            json={
                "mr_id": mr_id,
                "territory": "Test Zone",
                "month": now.month,
                "year": now.year,
                "target_value": 50000.0
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert create_response.status_code == 200
        created = create_response.json()
        assert created["target_value"] == 50000.0
        assert created["mr_id"] == mr_id

# ─── MR DASHBOARD TESTS ──────────────────────────────────────────────────────

class TestMRDashboard:
    """MR dashboard endpoint tests"""

    def test_mr_dashboard_success(self, api_client, mr_token):
        """Test MR dashboard returns data"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/dashboard",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200
        
        data = response.json()
        assert "user_name" in data
        assert "today" in data
        assert "attendance_marked" in data
        assert "visits_today" in data
        assert isinstance(data["attendance_marked"], bool)

    def test_mr_dashboard_requires_mr_role(self, api_client, admin_token):
        """Test admin cannot access MR dashboard"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/dashboard",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 403

# ─── MR ATTENDANCE TESTS ─────────────────────────────────────────────────────

class TestMRAttendance:
    """MR attendance tests"""

    def test_get_attendance_records(self, api_client, mr_token):
        """Test getting attendance records"""
        import datetime
        month = datetime.datetime.now().strftime("%Y-%m")
        response = api_client.get(
            f"{BASE_URL}/api/mr/attendance?month={month}",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

# ─── MR FUEL EXPENSES TESTS ──────────────────────────────────────────────────

class TestMRFuelExpenses:
    """MR fuel expenses tests"""

    def test_get_fuel_expenses(self, api_client, mr_token):
        """Test getting fuel expenses"""
        import datetime
        month = datetime.datetime.now().strftime("%Y-%m")
        response = api_client.get(
            f"{BASE_URL}/api/mr/fuel-expenses?month={month}",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

# ─── MR SALARY TESTS ─────────────────────────────────────────────────────────

class TestMRSalary:
    """MR salary tests"""

    def test_get_salary(self, api_client, mr_token):
        """Test getting salary info"""
        import datetime
        now = datetime.datetime.now()
        response = api_client.get(
            f"{BASE_URL}/api/mr/salary?month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        # May return empty message if no salary config
        assert "message" in data or "basic_salary" in data
