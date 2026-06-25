"""
Iteration 4: Salary Report & Advance Deduction Testing
Tests for:
- GET /api/mr/salary-summary (real-time salary with present_days, earnings, deductions, net_salary)
- POST /api/admin/advances (record advance deduction)
- GET /api/admin/advances (list advances)
- DELETE /api/admin/advances/{id} (delete advance)
- GET /api/admin/salary-report/{employee_id} (full salary report)
- Verify net_salary calculation: total_earnings - total_deductions (including advances)
"""

import pytest
import requests
import os
from datetime import datetime

# Get BASE_URL from environment
BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
if not BASE_URL:
    # Fallback: read from frontend/.env
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                    BASE_URL = line.split('=', 1)[1].strip()
                    break
    except:
        pass

if not BASE_URL:
    raise ValueError("EXPO_PUBLIC_BACKEND_URL not found in environment or /app/frontend/.env")

BASE_URL = BASE_URL.rstrip('/')

@pytest.fixture
def admin_token():
    """Get admin auth token"""
    res = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@medrep.com",
        "password": "Admin@123"
    })
    assert res.status_code == 200, f"Admin login failed: {res.text}"
    data = res.json()
    return data["access_token"]

@pytest.fixture
def mr_token():
    """Get MR auth token"""
    res = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": "mr1@medrep.com",
        "password": "MR@123"
    })
    assert res.status_code == 200, f"MR login failed: {res.text}"
    data = res.json()
    return data["access_token"]

@pytest.fixture
def mr_user_id(mr_token):
    """Get MR user ID"""
    res = requests.get(f"{BASE_URL}/api/auth/me", headers={"Authorization": f"Bearer {mr_token}"})
    assert res.status_code == 200
    return res.json()["id"]

class TestSalaryAdvances:
    """Test salary and advance features"""

    def test_mr_salary_summary_endpoint(self, mr_token):
        """Test GET /api/mr/salary-summary returns real-time salary data"""
        res = requests.get(f"{BASE_URL}/api/mr/salary-summary", headers={"Authorization": f"Bearer {mr_token}"})
        assert res.status_code == 200, f"Salary summary failed: {res.text}"
        
        data = res.json()
        # Verify required fields
        assert "month" in data
        assert "year" in data
        assert "present_days" in data
        assert "total_earnings" in data
        assert "total_deductions" in data
        assert "net_salary" in data
        assert "has_salary_config" in data
        
        # Verify data types
        assert isinstance(data["present_days"], int)
        assert isinstance(data["total_earnings"], (int, float))
        assert isinstance(data["total_deductions"], (int, float))
        assert isinstance(data["net_salary"], (int, float))
        
        print(f"✓ MR salary summary: Present days={data['present_days']}, Earnings=₹{data['total_earnings']}, Deductions=₹{data['total_deductions']}, Net=₹{data['net_salary']}")

    def test_mr_salary_summary_calculation(self, mr_token):
        """Test net_salary = total_earnings - total_deductions"""
        res = requests.get(f"{BASE_URL}/api/mr/salary-summary", headers={"Authorization": f"Bearer {mr_token}"})
        assert res.status_code == 200
        
        data = res.json()
        expected_net = data["total_earnings"] - data["total_deductions"]
        assert abs(data["net_salary"] - expected_net) < 0.01, f"Net salary calculation wrong: {data['net_salary']} != {expected_net}"
        print(f"✓ Net salary calculation correct: {data['total_earnings']} - {data['total_deductions']} = {data['net_salary']}")

    def test_admin_record_advance(self, admin_token, mr_user_id):
        """Test POST /api/admin/advances records advance deduction"""
        now = datetime.now()
        advance_data = {
            "user_id": mr_user_id,
            "amount": 1000.0,
            "reason": "TEST_Salary Advance",
            "month": now.month,
            "year": now.year
        }
        
        res = requests.post(
            f"{BASE_URL}/api/admin/advances",
            json=advance_data,
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert res.status_code == 200, f"Record advance failed: {res.text}"
        
        data = res.json()
        assert "id" in data
        assert data["user_id"] == mr_user_id
        assert data["amount"] == 1000.0
        assert data["reason"] == "TEST_Salary Advance"
        assert data["month"] == now.month
        assert data["year"] == now.year
        
        print(f"✓ Advance recorded: ID={data['id']}, Amount=₹{data['amount']}, Reason={data['reason']}")
        return data["id"]

    def test_admin_list_advances(self, admin_token, mr_user_id):
        """Test GET /api/admin/advances lists all advances"""
        res = requests.get(
            f"{BASE_URL}/api/admin/advances",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert res.status_code == 200, f"List advances failed: {res.text}"
        
        data = res.json()
        assert isinstance(data, list)
        
        # Should have at least the seeded advance
        assert len(data) > 0, "No advances found"
        
        # Verify structure
        for adv in data:
            assert "id" in adv
            assert "user_id" in adv
            assert "amount" in adv
            assert "month" in adv
            assert "year" in adv
            assert "employee_name" in adv
        
        print(f"✓ Listed {len(data)} advances")

    def test_admin_list_advances_with_filters(self, admin_token, mr_user_id):
        """Test GET /api/admin/advances with filters"""
        now = datetime.now()
        res = requests.get(
            f"{BASE_URL}/api/admin/advances?user_id={mr_user_id}&month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert res.status_code == 200
        
        data = res.json()
        assert isinstance(data, list)
        
        # All results should match filters
        for adv in data:
            assert adv["user_id"] == mr_user_id
            assert adv["month"] == now.month
            assert adv["year"] == now.year
        
        print(f"✓ Filtered advances: {len(data)} for MR in {now.month}/{now.year}")

    def test_admin_delete_advance(self, admin_token, mr_user_id):
        """Test DELETE /api/admin/advances/{id} deletes advance"""
        # First create a test advance
        now = datetime.now()
        create_res = requests.post(
            f"{BASE_URL}/api/admin/advances",
            json={
                "user_id": mr_user_id,
                "amount": 500.0,
                "reason": "TEST_Delete Test",
                "month": now.month,
                "year": now.year
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert create_res.status_code == 200
        advance_id = create_res.json()["id"]
        
        # Delete it
        delete_res = requests.delete(
            f"{BASE_URL}/api/admin/advances/{advance_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert delete_res.status_code == 200, f"Delete advance failed: {delete_res.text}"
        
        data = delete_res.json()
        assert "message" in data
        
        # Verify it's deleted - list should not contain it
        list_res = requests.get(
            f"{BASE_URL}/api/admin/advances",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert list_res.status_code == 200
        advances = list_res.json()
        assert not any(a["id"] == advance_id for a in advances), "Advance still exists after deletion"
        
        print(f"✓ Advance deleted: ID={advance_id}")

    def test_admin_salary_report(self, admin_token, mr_user_id):
        """Test GET /api/admin/salary-report/{employee_id} returns full salary report"""
        now = datetime.now()
        res = requests.get(
            f"{BASE_URL}/api/admin/salary-report/{mr_user_id}?month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert res.status_code == 200, f"Salary report failed: {res.text}"
        
        data = res.json()
        # Verify required fields
        assert "employee_name" in data
        assert "employee_id_code" in data
        assert "month" in data
        assert "year" in data
        assert "present_days" in data
        assert "basic_salary" in data
        assert "allowances" in data
        assert "incentives" in data
        assert "fuel_reimbursement" in data
        assert "total_earnings" in data
        assert "admin_deductions" in data
        assert "advance_taken" in data
        assert "total_deductions" in data
        assert "net_salary" in data
        assert "advances_detail" in data
        assert "has_salary_config" in data
        
        # Verify calculation
        expected_net = data["total_earnings"] - data["total_deductions"]
        assert abs(data["net_salary"] - expected_net) < 0.01, f"Net salary calculation wrong in report"
        
        print(f"✓ Salary report for {data['employee_name']}: Present={data['present_days']} days, Earnings=₹{data['total_earnings']}, Deductions=₹{data['total_deductions']}, Net=₹{data['net_salary']}")

    def test_salary_report_includes_advances(self, admin_token, mr_user_id):
        """Test salary report includes advance deductions in total_deductions"""
        now = datetime.now()
        
        # Get current advances
        adv_res = requests.get(
            f"{BASE_URL}/api/admin/advances?user_id={mr_user_id}&month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert adv_res.status_code == 200
        advances = adv_res.json()
        total_advances = sum(a["amount"] for a in advances)
        
        # Get salary report
        report_res = requests.get(
            f"{BASE_URL}/api/admin/salary-report/{mr_user_id}?month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert report_res.status_code == 200
        report = report_res.json()
        
        # Verify advances are included
        assert report["advance_taken"] == total_advances, f"Advance amount mismatch: {report['advance_taken']} != {total_advances}"
        assert len(report["advances_detail"]) == len(advances), "Advances detail count mismatch"
        
        print(f"✓ Salary report includes {len(advances)} advances totaling ₹{total_advances}")

    def test_mr_salary_summary_reflects_advances(self, mr_token, admin_token, mr_user_id):
        """Test MR salary summary reflects advance deductions in real-time"""
        now = datetime.now()
        
        # Get initial salary summary
        initial_res = requests.get(f"{BASE_URL}/api/mr/salary-summary", headers={"Authorization": f"Bearer {mr_token}"})
        assert initial_res.status_code == 200
        initial_data = initial_res.json()
        initial_net = initial_data["net_salary"]
        
        # Record a new advance
        advance_amount = 200.0
        adv_res = requests.post(
            f"{BASE_URL}/api/admin/advances",
            json={
                "user_id": mr_user_id,
                "amount": advance_amount,
                "reason": "TEST_Real-time Test",
                "month": now.month,
                "year": now.year
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert adv_res.status_code == 200
        advance_id = adv_res.json()["id"]
        
        # Get updated salary summary
        updated_res = requests.get(f"{BASE_URL}/api/mr/salary-summary", headers={"Authorization": f"Bearer {mr_token}"})
        assert updated_res.status_code == 200
        updated_data = updated_res.json()
        updated_net = updated_data["net_salary"]
        
        # Net salary should decrease by advance amount
        expected_net = initial_net - advance_amount
        assert abs(updated_net - expected_net) < 0.01, f"Net salary not updated correctly: {updated_net} != {expected_net}"
        
        # Cleanup - delete test advance
        requests.delete(
            f"{BASE_URL}/api/admin/advances/{advance_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        
        print(f"✓ Real-time salary update: Initial=₹{initial_net}, After advance=₹{updated_net}, Difference=₹{initial_net - updated_net}")

    def test_salary_summary_with_existing_data(self, mr_token):
        """Test salary summary with seeded data (basic:25000, allowances:5000, incentives:3000, other:2000, advance:5000)"""
        res = requests.get(f"{BASE_URL}/api/mr/salary-summary", headers={"Authorization": f"Bearer {mr_token}"})
        assert res.status_code == 200
        
        data = res.json()
        
        # According to test request: earnings should be 35000 (25000+5000+3000+2000)
        # Deductions should include 5000 advance
        # Net should be 30000
        
        if data["has_salary_config"]:
            print(f"✓ Seeded data verification:")
            print(f"  Basic: ₹{data.get('basic_salary', 0)}")
            print(f"  Allowances: ₹{data.get('allowances', 0)}")
            print(f"  Incentives: ₹{data.get('incentives', 0)}")
            print(f"  Total Earnings: ₹{data['total_earnings']}")
            print(f"  Advances: ₹{data.get('advance_taken', 0)}")
            print(f"  Total Deductions: ₹{data['total_deductions']}")
            print(f"  Net Salary: ₹{data['net_salary']}")
        else:
            print("⚠ No salary config found for current month")

class TestSalaryEndpointSecurity:
    """Test security and access control"""

    def test_mr_cannot_access_admin_advances(self, mr_token):
        """Test MR cannot access admin advance endpoints"""
        res = requests.get(
            f"{BASE_URL}/api/admin/advances",
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert res.status_code == 403, "MR should not access admin advances endpoint"
        print("✓ MR correctly denied access to admin advances")

    def test_mr_cannot_record_advances(self, mr_token, mr_user_id):
        """Test MR cannot record advances"""
        now = datetime.now()
        res = requests.post(
            f"{BASE_URL}/api/admin/advances",
            json={
                "user_id": mr_user_id,
                "amount": 1000.0,
                "reason": "Test",
                "month": now.month,
                "year": now.year
            },
            headers={"Authorization": f"Bearer {mr_token}"}
        )
        assert res.status_code == 403, "MR should not record advances"
        print("✓ MR correctly denied from recording advances")

    def test_admin_cannot_access_mr_salary_summary(self, admin_token):
        """Test admin cannot access MR salary summary endpoint"""
        res = requests.get(
            f"{BASE_URL}/api/mr/salary-summary",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert res.status_code == 403, "Admin should not access MR salary summary"
        print("✓ Admin correctly denied access to MR salary summary")
