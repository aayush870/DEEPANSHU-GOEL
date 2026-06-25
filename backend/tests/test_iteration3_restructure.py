"""
Iteration 3: Admin Web Portal & MR-Only Mobile App Testing
Tests for restructured app where admin panel is a separate web portal
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')
if not BASE_URL:
    raise ValueError("EXPO_PUBLIC_BACKEND_URL environment variable not set")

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
    assert response.status_code == 200, f"Admin login failed: {response.text}"
    data = response.json()
    assert data["user"]["role"] == "admin", "User is not admin"
    return data["access_token"]

@pytest.fixture
def mr_token(api_client):
    """Get MR auth token"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "mr1@medrep.com",
        "password": "MR@123"
    })
    assert response.status_code == 200, f"MR login failed: {response.text}"
    data = response.json()
    assert data["user"]["role"] == "mr", "User is not MR"
    return data["access_token"]

class TestAdminWebPortal:
    """Test admin web portal accessibility"""

    def test_admin_web_portal_loads(self, api_client):
        """Admin web portal should return 200 at /api/admin-web/"""
        response = api_client.get(f"{BASE_URL}/api/admin-web/")
        assert response.status_code == 200, f"Admin web portal not accessible: {response.status_code}"
        assert "text/html" in response.headers.get("content-type", ""), "Response is not HTML"
        content = response.text
        assert "MedRep Admin" in content, "Admin portal HTML doesn't contain expected title"
        assert "Sign in to the administration portal" in content, "Login form not found"
        print("✓ Admin web portal loads successfully at /api/admin-web/")

    def test_admin_web_portal_has_login_form(self, api_client):
        """Admin web portal should have login form elements"""
        response = api_client.get(f"{BASE_URL}/api/admin-web/")
        content = response.text
        assert 'id="l-email"' in content, "Email input not found"
        assert 'id="l-pass"' in content, "Password input not found"
        assert 'id="login-form"' in content, "Login form not found"
        print("✓ Admin web portal has login form elements")

class TestAdminAPIEndpoints:
    """Test all admin API endpoints still work after restructure"""

    def test_admin_login(self, api_client):
        """Admin login should work"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@medrep.com",
            "password": "Admin@123"
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        data = response.json()
        assert "access_token" in data, "No access token in response"
        assert data["user"]["role"] == "admin", "User role is not admin"
        assert data["user"]["email"] == "admin@medrep.com", "Email mismatch"
        print("✓ Admin login API working")

    def test_admin_dashboard(self, api_client, admin_token):
        """Admin dashboard API should return stats"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/dashboard",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Dashboard failed: {response.text}"
        data = response.json()
        assert "total_employees" in data, "Missing total_employees"
        assert "present_today" in data, "Missing present_today"
        assert "total_doctors" in data, "Missing total_doctors"
        assert "pending_gift_approvals" in data, "Missing pending_gift_approvals"
        print(f"✓ Admin dashboard API working (Total MRs: {data['total_employees']}, Doctors: {data['total_doctors']})")

    def test_admin_employees_list(self, api_client, admin_token):
        """Admin employees list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/employees",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Employees list failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ Admin employees API working ({len(data)} employees)")

    def test_admin_doctors_list(self, api_client, admin_token):
        """Admin doctors list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/doctors",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Doctors list failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ Admin doctors API working ({len(data)} doctors)")

    def test_admin_chemists_list(self, api_client, admin_token):
        """Admin chemists list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/chemists",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Chemists list failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ Admin chemists API working ({len(data)} chemists)")

    def test_admin_beat_plans_list(self, api_client, admin_token):
        """Admin beat plans list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/beat-plans",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Beat plans list failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ Admin beat plans API working ({len(data)} plans)")

    def test_admin_targets_list(self, api_client, admin_token):
        """Admin targets list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/targets",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Targets list failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ Admin targets API working ({len(data)} targets)")

    def test_admin_config_get(self, api_client, admin_token):
        """Admin config API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/config",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Config get failed: {response.text}"
        data = response.json()
        assert "fuel_rate_per_km" in data, "Missing fuel_rate_per_km"
        print(f"✓ Admin config API working (Fuel rate: ₹{data['fuel_rate_per_km']}/km)")

    def test_admin_gift_distributions_list(self, api_client, admin_token):
        """Admin gift distributions list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/gift-distributions",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Gift distributions list failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ Admin gift distributions API working ({len(data)} gifts)")

    def test_admin_attendance_list(self, api_client, admin_token):
        """Admin attendance list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/admin/attendance",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Attendance list failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ Admin attendance API working ({len(data)} records)")

class TestMRAPIEndpoints:
    """Test MR API endpoints still work after restructure"""

    def test_mr_login(self, api_client):
        """MR login should work"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "mr1@medrep.com",
            "password": "MR@123"
        })
        assert response.status_code == 200, f"MR login failed: {response.text}"
        data = response.json()
        assert "access_token" in data, "No access token in response"
        assert data["user"]["role"] == "mr", "User role is not mr"
        assert data["user"]["email"] == "mr1@medrep.com", "Email mismatch"
        print("✓ MR login API working")

    def test_mr_dashboard(self, api_client, mr_token):
        """MR dashboard API should return data"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/dashboard",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200, f"MR dashboard failed: {response.text}"
        data = response.json()
        assert "user_name" in data, "Missing user_name"
        assert "attendance_marked" in data, "Missing attendance_marked"
        assert "visits_today" in data, "Missing visits_today"
        print(f"✓ MR dashboard API working (User: {data['user_name']}, Visits today: {data['visits_today']})")

    def test_mr_attendance_get(self, api_client, mr_token):
        """MR attendance list API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/attendance",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200, f"MR attendance failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ MR attendance API working ({len(data)} records)")

    def test_mr_beat_plan_get(self, api_client, mr_token):
        """MR beat plan API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/beat-plan",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200, f"MR beat plan failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ MR beat plan API working ({len(data)} plans)")

    def test_mr_fuel_expenses_get(self, api_client, mr_token):
        """MR fuel expenses API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/fuel-expenses",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200, f"MR fuel expenses failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ MR fuel expenses API working ({len(data)} records)")

    def test_mr_gift_distributions_get(self, api_client, mr_token):
        """MR gift distributions API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/gift-distributions",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200, f"MR gift distributions failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ MR gift distributions API working ({len(data)} gifts)")

    def test_mr_targets_get(self, api_client, mr_token):
        """MR targets API should work"""
        response = api_client.get(
            f"{BASE_URL}/api/mr/targets",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert response.status_code == 200, f"MR targets failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response is not a list"
        print(f"✓ MR targets API working ({len(data)} targets)")
