from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, Body, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
import jwt
import os
import logging
import uuid
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = os.environ['JWT_ALGORITHM']
JWT_EXP_MINUTES = int(os.environ['JWT_EXP_MINUTES'])

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer()

# Collections
users_col = db["users"]
attendance_col = db["attendance"]
doctors_col = db["doctors"]
chemists_col = db["chemists"]
beat_plans_col = db["beat_plans"]
visits_col = db["visits"]
fuel_expenses_col = db["fuel_expenses"]
gift_distributions_col = db["gift_distributions"]
targets_col = db["targets"]
salary_configs_col = db["salary_configs"]
app_config_col = db["app_config"]
sales_col = db["sales"]

app = FastAPI(title="MedRep Reporting API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ─── MODELS ──────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    email: str
    password: str
    name: str
    employee_id: str = ""
    mobile: str = ""
    designation: str = "Medical Representative"
    territory: str = ""
    joining_date: str = ""

class UserUpdate(BaseModel):
    name: Optional[str] = None
    mobile: Optional[str] = None
    designation: Optional[str] = None
    territory: Optional[str] = None
    is_active: Optional[bool] = None
    employee_id: Optional[str] = None

class LoginRequest(BaseModel):
    email: str
    password: str

class DoctorCreate(BaseModel):
    name: str
    address: str = ""
    area: str = ""
    classification: str = "nurture"
    phone: str = ""
    specialization: str = ""
    linked_chemist_ids: List[str] = []

class DoctorUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    area: Optional[str] = None
    classification: Optional[str] = None
    phone: Optional[str] = None
    specialization: Optional[str] = None
    linked_chemist_ids: Optional[List[str]] = None

class ChemistCreate(BaseModel):
    name: str
    address: str = ""
    area: str = ""
    phone: str = ""
    linked_doctor_ids: List[str] = []

class AttendanceCreate(BaseModel):
    selfie_base64: str = ""
    latitude: float = 0.0
    longitude: float = 0.0

class FuelExpenseCreate(BaseModel):
    reading: float
    photo_base64: str = ""
    reading_type: str  # "start" or "end"

class GiftDistributionCreate(BaseModel):
    doctor_id: str
    gift_name: str
    quantity: str = ""
    photo_proof_base64: str = ""

class VisitCreate(BaseModel):
    doctor_id: str
    beat_plan_id: str = ""
    selfie_base64: str = ""
    latitude: float = 0.0
    longitude: float = 0.0
    notes: str = ""

class TargetCreate(BaseModel):
    mr_id: str
    territory: str = ""
    month: int
    year: int
    target_value: float

class TargetUpdate(BaseModel):
    target_value: Optional[float] = None
    achieved_value: Optional[float] = None

class BeatPlanCreate(BaseModel):
    mr_id: str
    date: str
    cycle_day: int = 1
    area: str = ""
    doctor_ids: List[str] = []
    chemist_ids: List[str] = []

class BeatPlanUpdate(BaseModel):
    area: Optional[str] = None
    date: Optional[str] = None
    cycle_day: Optional[int] = None
    doctor_ids: Optional[List[str]] = None
    chemist_ids: Optional[List[str]] = None
    status: Optional[str] = None

class SalaryConfigCreate(BaseModel):
    user_id: str
    month: int
    year: int
    basic_salary: float = 0.0
    allowances: float = 0.0
    incentives: float = 0.0
    cng_fuel_charges: float = 0.0
    other_payments: float = 0.0
    deductions: float = 0.0
    advance_payments: float = 0.0
    penalties: float = 0.0

class SalaryConfigUpdate(BaseModel):
    basic_salary: Optional[float] = None
    allowances: Optional[float] = None
    incentives: Optional[float] = None
    cng_fuel_charges: Optional[float] = None
    other_payments: Optional[float] = None
    deductions: Optional[float] = None
    advance_payments: Optional[float] = None
    penalties: Optional[float] = None

class ConfigUpdate(BaseModel):
    fuel_rate_per_km: Optional[float] = None

class GiftAssignCreate(BaseModel):
    mr_id: str
    doctor_id: str
    gift_name: str
    quantity: str = ""

class AdvanceRecord(BaseModel):
    user_id: str
    amount: float
    reason: str = ""
    month: int
    year: int

class BeatPlanGenerateRequest(BaseModel):
    mr_id: str
    start_date: str  # YYYY-MM-DD
    areas: List[str] = []  # If empty, auto-detect from doctors in MR's territory

class ChemistUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    area: Optional[str] = None
    phone: Optional[str] = None
    linked_doctor_ids: Optional[List[str]] = None

class DoctorChemistLink(BaseModel):
    doctor_id: str
    chemist_ids: List[str]

class SaleCreate(BaseModel):
    doctor_id: str
    mr_id: str = ""
    amount: float
    product: str = ""
    notes: str = ""
    date: str = ""

# ─── AUTH HELPERS ────────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_token(user_id: str, email: str, role: str, name: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXP_MINUTES)
    payload = {"sub": user_id, "email": email, "role": role, "name": name, "exp": expire, "iat": datetime.now(timezone.utc)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ─── DEPENDENCIES ────────────────────────────────────────────────────────────

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    payload = decode_token(credentials.credentials)
    user = await users_col.find_one({"id": payload["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="User is inactive")
    return user

async def require_admin(user=Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin privileges required")
    return user

async def require_mr(user=Depends(get_current_user)):
    if user["role"] != "mr":
        raise HTTPException(status_code=403, detail="MR privileges required")
    return user

# ─── AUTH ENDPOINTS ──────────────────────────────────────────────────────────

@api_router.post("/auth/login")
async def login(data: LoginRequest):
    user = await users_col.find_one({"email": data.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(data.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is inactive")
    token = create_token(user["id"], user["email"], user["role"], user["name"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"], "email": user["email"], "role": user["role"],
            "name": user["name"], "employee_id": user.get("employee_id", ""),
            "territory": user.get("territory", ""), "designation": user.get("designation", ""),
        }
    }

@api_router.get("/auth/me")
async def get_me(user=Depends(get_current_user)):
    return {
        "id": user["id"], "email": user["email"], "role": user["role"],
        "name": user["name"], "employee_id": user.get("employee_id", ""),
        "territory": user.get("territory", ""), "designation": user.get("designation", ""),
        "mobile": user.get("mobile", ""), "joining_date": user.get("joining_date", ""),
    }

# ─── ADMIN: EMPLOYEE MANAGEMENT ─────────────────────────────────────────────

@api_router.get("/admin/employees")
async def list_employees(admin=Depends(require_admin)):
    employees = await users_col.find({"role": "mr"}, {"_id": 0, "hashed_password": 0}).to_list(1000)
    return employees

@api_router.post("/admin/employees")
async def create_employee(data: UserCreate, admin=Depends(require_admin)):
    existing = await users_col.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already exists")
    user_doc = {
        "id": str(uuid.uuid4()),
        "email": data.email,
        "hashed_password": hash_password(data.password),
        "role": "mr",
        "name": data.name,
        "employee_id": data.employee_id or f"MR-{str(uuid.uuid4())[:6].upper()}",
        "mobile": data.mobile,
        "designation": data.designation,
        "territory": data.territory,
        "joining_date": data.joining_date or datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await users_col.insert_one(user_doc)
    del user_doc["hashed_password"]
    user_doc.pop("_id", None)
    return user_doc

@api_router.put("/admin/employees/{employee_id}")
async def update_employee(employee_id: str, data: UserUpdate, admin=Depends(require_admin)):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = await users_col.update_one({"id": employee_id, "role": "mr"}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    updated = await users_col.find_one({"id": employee_id}, {"_id": 0, "hashed_password": 0})
    return updated

@api_router.delete("/admin/employees/{employee_id}")
async def delete_employee(employee_id: str, admin=Depends(require_admin)):
    result = await users_col.delete_one({"id": employee_id, "role": "mr"})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"message": "Employee deleted"}

# ─── ADMIN: DOCTOR MANAGEMENT ───────────────────────────────────────────────

@api_router.get("/admin/doctors")
async def list_doctors(admin=Depends(require_admin)):
    docs = await doctors_col.find({}, {"_id": 0}).to_list(1000)
    return docs

@api_router.post("/admin/doctors")
async def create_doctor(data: DoctorCreate, admin=Depends(require_admin)):
    doc = {
        "id": str(uuid.uuid4()),
        **data.dict(),
        "visit_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await doctors_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.put("/admin/doctors/{doctor_id}")
async def update_doctor(doctor_id: str, data: DoctorUpdate, admin=Depends(require_admin)):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = await doctors_col.update_one({"id": doctor_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Doctor not found")
    updated = await doctors_col.find_one({"id": doctor_id}, {"_id": 0})
    return updated

@api_router.delete("/admin/doctors/{doctor_id}")
async def delete_doctor(doctor_id: str, admin=Depends(require_admin)):
    result = await doctors_col.delete_one({"id": doctor_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return {"message": "Doctor deleted"}

# ─── ADMIN: CHEMIST MANAGEMENT ──────────────────────────────────────────────

@api_router.get("/admin/chemists")
async def list_chemists(admin=Depends(require_admin)):
    return await chemists_col.find({}, {"_id": 0}).to_list(1000)

@api_router.post("/admin/chemists")
async def create_chemist(data: ChemistCreate, admin=Depends(require_admin)):
    doc = {"id": str(uuid.uuid4()), **data.dict(), "created_at": datetime.now(timezone.utc).isoformat()}
    await chemists_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.put("/admin/chemists/{chemist_id}")
async def update_chemist(chemist_id: str, data: ChemistUpdate, admin=Depends(require_admin)):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = await chemists_col.update_one({"id": chemist_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Chemist not found")
    return await chemists_col.find_one({"id": chemist_id}, {"_id": 0})

@api_router.delete("/admin/chemists/{chemist_id}")
async def delete_chemist(chemist_id: str, admin=Depends(require_admin)):
    result = await chemists_col.delete_one({"id": chemist_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Chemist not found")
    return {"message": "Chemist deleted"}

# ─── ADMIN: DOCTOR-CHEMIST MAPPING ──────────────────────────────────────────

@api_router.post("/admin/doctor-chemist-link")
async def link_doctor_chemist(data: DoctorChemistLink, admin=Depends(require_admin)):
    doctor = await doctors_col.find_one({"id": data.doctor_id})
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    await doctors_col.update_one({"id": data.doctor_id}, {"$set": {"linked_chemist_ids": data.chemist_ids}})
    for cid in data.chemist_ids:
        chemist = await chemists_col.find_one({"id": cid})
        if chemist:
            existing_links = chemist.get("linked_doctor_ids", [])
            if data.doctor_id not in existing_links:
                existing_links.append(data.doctor_id)
                await chemists_col.update_one({"id": cid}, {"$set": {"linked_doctor_ids": existing_links}})
    updated = await doctors_col.find_one({"id": data.doctor_id}, {"_id": 0})
    return updated

# ─── ADMIN: BEAT PLAN ───────────────────────────────────────────────────────

@api_router.get("/admin/beat-plans")
async def list_beat_plans(mr_id: str = Query(None), area: str = Query(None), date_from: str = Query(None), date_to: str = Query(None), admin=Depends(require_admin)):
    query = {}
    if mr_id: query["mr_id"] = mr_id
    if area: query["area"] = {"$regex": area, "$options": "i"}
    if date_from and date_to:
        query["date"] = {"$gte": date_from, "$lte": date_to}
    elif date_from:
        query["date"] = {"$gte": date_from}
    elif date_to:
        query["date"] = {"$lte": date_to}
    plans = await beat_plans_col.find(query, {"_id": 0}).sort("date", 1).to_list(1000)
    # Populate doctor names
    for p in plans:
        doc_names = []
        for did in p.get("doctor_ids", []):
            doc = await doctors_col.find_one({"id": did}, {"_id": 0, "name": 1, "classification": 1, "specialization": 1})
            if doc:
                doc_names.append({"id": did, "name": doc["name"], "classification": doc.get("classification", ""), "specialization": doc.get("specialization", "")})
        p["doctors"] = doc_names
        chem_names = []
        for cid in p.get("chemist_ids", []):
            ch = await chemists_col.find_one({"id": cid}, {"_id": 0, "name": 1})
            if ch: chem_names.append({"id": cid, "name": ch["name"]})
        p["chemists"] = chem_names
        mr = await users_col.find_one({"id": p.get("mr_id")}, {"_id": 0, "name": 1})
        p["mr_name"] = mr["name"] if mr else "Unknown"
    return plans

@api_router.get("/admin/beat-plans/routes-summary")
async def beat_plan_routes_summary(admin=Depends(require_admin)):
    """Get unique areas/routes with doctor counts and MR assignments."""
    plans = await beat_plans_col.find({}, {"_id": 0}).to_list(1000)
    routes = {}
    for p in plans:
        area = p.get("area", "Unknown")
        if area not in routes:
            routes[area] = {"area": area, "doctor_ids": set(), "chemist_ids": set(), "mr_ids": set(), "plan_count": 0, "dates": []}
        routes[area]["doctor_ids"].update(p.get("doctor_ids", []))
        routes[area]["chemist_ids"].update(p.get("chemist_ids", []))
        routes[area]["mr_ids"].add(p.get("mr_id", ""))
        routes[area]["plan_count"] += 1
        routes[area]["dates"].append(p.get("date", ""))
    result = []
    for area, data in routes.items():
        # Get doctor details
        doc_details = []
        for did in data["doctor_ids"]:
            doc = await doctors_col.find_one({"id": did}, {"_id": 0, "name": 1, "classification": 1, "specialization": 1, "phone": 1})
            if doc: doc_details.append({**doc, "id": did})
        mr_names = []
        for mid in data["mr_ids"]:
            mr = await users_col.find_one({"id": mid}, {"_id": 0, "name": 1})
            if mr: mr_names.append(mr["name"])
        result.append({
            "area": area,
            "doctor_count": len(data["doctor_ids"]),
            "chemist_count": len(data["chemist_ids"]),
            "plan_count": data["plan_count"],
            "doctors": doc_details,
            "mr_names": mr_names,
            "next_date": min(d for d in data["dates"] if d >= datetime.now(timezone.utc).strftime("%Y-%m-%d")) if [d for d in data["dates"] if d >= datetime.now(timezone.utc).strftime("%Y-%m-%d")] else "—",
        })
    return sorted(result, key=lambda x: x["area"])

@api_router.post("/admin/beat-plans")
async def create_beat_plan(data: BeatPlanCreate, admin=Depends(require_admin)):
    doc = {
        "id": str(uuid.uuid4()), **data.dict(),
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await beat_plans_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.post("/admin/beat-plans/generate")
async def generate_beat_plans(data: BeatPlanGenerateRequest, admin=Depends(require_admin)):
    mr = await users_col.find_one({"id": data.mr_id}, {"_id": 0})
    if not mr:
        raise HTTPException(status_code=404, detail="MR not found")

    # Delete existing plans for this MR from start_date onwards
    start = datetime.strptime(data.start_date, "%Y-%m-%d")
    end = start + timedelta(days=10)
    await beat_plans_col.delete_many({
        "mr_id": data.mr_id,
        "date": {"$gte": data.start_date, "$lt": end.strftime("%Y-%m-%d")}
    })

    # Get doctors - filter by areas if specified, else use all
    doctor_query = {}
    if data.areas:
        doctor_query["area"] = {"$in": data.areas}
    doctors = await doctors_col.find(doctor_query, {"_id": 0}).to_list(1000)

    if not doctors:
        raise HTTPException(status_code=400, detail="No doctors found for the specified areas")

    # Group doctors by area
    area_groups = {}
    for doc in doctors:
        area = doc.get("area", "General")
        if area not in area_groups:
            area_groups[area] = {"doctors": [], "chemist_ids": set()}
        area_groups[area]["doctors"].append(doc["id"])
        for cid in doc.get("linked_chemist_ids", []):
            area_groups[area]["chemist_ids"].add(cid)

    area_list = list(area_groups.items())
    plans = []

    for day in range(10):
        date = (start + timedelta(days=day)).strftime("%Y-%m-%d")
        if area_list:
            area_idx = day % len(area_list)
            area_name, area_data = area_list[area_idx]
            plan = {
                "id": str(uuid.uuid4()),
                "mr_id": data.mr_id,
                "date": date,
                "cycle_day": day + 1,
                "area": area_name,
                "doctor_ids": area_data["doctors"],
                "chemist_ids": list(area_data["chemist_ids"]),
                "status": "pending",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            plans.append(plan)

    if plans:
        await beat_plans_col.insert_many(plans)
        for p in plans:
            p.pop("_id", None)

    return {"message": f"Generated {len(plans)} beat plans for 10-day cycle", "plans": plans}

@api_router.delete("/admin/beat-plans/{plan_id}")
async def delete_beat_plan(plan_id: str, admin=Depends(require_admin)):
    result = await beat_plans_col.delete_one({"id": plan_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Beat plan not found")
    return {"message": "Beat plan deleted"}

@api_router.put("/admin/beat-plans/{plan_id}")
async def update_beat_plan(plan_id: str, data: BeatPlanUpdate, admin=Depends(require_admin)):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = await beat_plans_col.update_one({"id": plan_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Beat plan not found")
    updated = await beat_plans_col.find_one({"id": plan_id}, {"_id": 0})
    # Populate doctor names
    doc_names = []
    for did in updated.get("doctor_ids", []):
        doc = await doctors_col.find_one({"id": did}, {"_id": 0, "name": 1, "classification": 1})
        if doc: doc_names.append({"id": did, "name": doc["name"], "classification": doc.get("classification", "")})
    updated["doctors"] = doc_names
    return updated

# ─── ADMIN: TARGETS ─────────────────────────────────────────────────────────

@api_router.get("/admin/targets")
async def list_targets(admin=Depends(require_admin)):
    return await targets_col.find({}, {"_id": 0}).to_list(1000)

@api_router.post("/admin/targets")
async def create_target(data: TargetCreate, admin=Depends(require_admin)):
    existing = await targets_col.find_one({
        "mr_id": data.mr_id, "month": data.month, "year": data.year
    })
    if existing:
        await targets_col.update_one(
            {"mr_id": data.mr_id, "month": data.month, "year": data.year},
            {"$set": {"target_value": data.target_value, "territory": data.territory}}
        )
        updated = await targets_col.find_one(
            {"mr_id": data.mr_id, "month": data.month, "year": data.year}, {"_id": 0}
        )
        return updated
    doc = {
        "id": str(uuid.uuid4()), **data.dict(),
        "achieved_value": 0.0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await targets_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.put("/admin/targets/{target_id}")
async def update_target(target_id: str, data: TargetUpdate, admin=Depends(require_admin)):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    result = await targets_col.update_one({"id": target_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Target not found")
    return await targets_col.find_one({"id": target_id}, {"_id": 0})

# ─── ADMIN: CONFIG ──────────────────────────────────────────────────────────

@api_router.get("/admin/config")
async def get_config(admin=Depends(require_admin)):
    config = await app_config_col.find_one({"key": "system"}, {"_id": 0})
    if not config:
        config = {"key": "system", "fuel_rate_per_km": float(os.environ.get("FUEL_RATE_PER_KM", "1.0")), "bike_name": "Bajaj Freedom 125 CNG"}
        await app_config_col.insert_one(config)
        config.pop("_id", None)
    return config

@api_router.put("/admin/config")
async def update_config(data: ConfigUpdate, admin=Depends(require_admin)):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    await app_config_col.update_one({"key": "system"}, {"$set": update_data}, upsert=True)
    config = await app_config_col.find_one({"key": "system"}, {"_id": 0})
    return config

# ─── ADMIN: GIFT DISTRIBUTIONS ──────────────────────────────────────────────

@api_router.get("/admin/gift-distributions")
async def admin_list_gifts(admin=Depends(require_admin)):
    gifts = await gift_distributions_col.find({}, {"_id": 0}).to_list(1000)
    for g in gifts:
        mr = await users_col.find_one({"id": g.get("mr_id")}, {"_id": 0, "name": 1})
        g["mr_name"] = mr["name"] if mr else "Unknown"
        doctor = await doctors_col.find_one({"id": g.get("doctor_id")}, {"_id": 0, "name": 1})
        g["doctor_name"] = doctor["name"] if doctor else "Unknown"
    return gifts

@api_router.put("/admin/gift-distributions/{gift_id}/status")
async def update_gift_status(gift_id: str, status_val: str = Query(..., alias="status"), admin_notes: str = Query(""), admin=Depends(require_admin)):
    if status_val not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="Status must be approved or rejected")
    result = await gift_distributions_col.update_one(
        {"id": gift_id},
        {"$set": {"status": status_val, "admin_notes": admin_notes, "reviewed_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Gift distribution not found")
    return await gift_distributions_col.find_one({"id": gift_id}, {"_id": 0})

@api_router.post("/admin/gift-assignments")
async def assign_gift(data: GiftAssignCreate, admin=Depends(require_admin)):
    doc = {
        "id": str(uuid.uuid4()),
        "mr_id": data.mr_id,
        "doctor_id": data.doctor_id,
        "gift_name": data.gift_name,
        "quantity": data.quantity,
        "photo_proof_base64": "",
        "status": "pending",
        "admin_notes": "",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await gift_distributions_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

# ─── ADMIN: ATTENDANCE ──────────────────────────────────────────────────────

@api_router.get("/admin/attendance")
async def admin_list_attendance(date: str = Query(None), admin=Depends(require_admin)):
    query = {}
    if date:
        query["date"] = date
    records = await attendance_col.find(query, {"_id": 0}).to_list(1000)
    for r in records:
        user = await users_col.find_one({"id": r.get("user_id")}, {"_id": 0, "name": 1, "employee_id": 1})
        r["employee_name"] = user["name"] if user else "Unknown"
        r["employee_code"] = user.get("employee_id", "") if user else ""
    return records

@api_router.get("/admin/attendance/monthly")
async def admin_monthly_attendance(month: int = Query(...), year: int = Query(...), admin=Depends(require_admin)):
    """Get full month attendance grid for all employees."""
    month_str = f"{year}-{month:02d}"
    employees_list = await users_col.find({"role": "mr"}, {"_id": 0, "hashed_password": 0}).to_list(1000)
    records = await attendance_col.find({"date": {"$regex": f"^{month_str}"}}, {"_id": 0}).to_list(10000)

    # Build grid: { user_id: { "01": "present", "02": "absent", ... } }
    grid = {}
    for r in records:
        uid = r.get("user_id", "")
        day = r.get("date", "")[-2:]  # last 2 chars = day
        status = r.get("status", "")
        if uid not in grid:
            grid[uid] = {}
        grid[uid][day] = status

    import calendar
    days_in_month = calendar.monthrange(year, month)[1]

    result = []
    for emp in employees_list:
        uid = emp["id"]
        emp_grid = grid.get(uid, {})
        days = {}
        p_count = 0
        h_count = 0
        a_count = 0
        for d in range(1, days_in_month + 1):
            day_key = f"{d:02d}"
            st = emp_grid.get(day_key, "")
            days[day_key] = st
            if st == "present":
                p_count += 1
            elif st == "halfday":
                h_count += 1
            elif st == "absent":
                a_count += 1
        result.append({
            "user_id": uid,
            "name": emp.get("name", ""),
            "phone": emp.get("mobile", ""),
            "employee_id": emp.get("employee_id", ""),
            "designation": emp.get("designation", ""),
            "days": days,
            "present": p_count,
            "halfday": h_count,
            "absent": a_count,
        })
    return {"employees": result, "days_in_month": days_in_month, "month": month, "year": year}

class AttendanceSetRequest(BaseModel):
    user_id: str
    date: str
    status: str  # "present", "absent", "halfday", ""

@api_router.put("/admin/attendance/set")
async def admin_set_attendance(data: AttendanceSetRequest, admin=Depends(require_admin)):
    """Admin sets/updates attendance for any employee on any date."""
    if data.status == "":
        # Remove attendance record
        await attendance_col.delete_one({"user_id": data.user_id, "date": data.date})
        return {"message": "Attendance cleared", "date": data.date, "status": ""}

    existing = await attendance_col.find_one({"user_id": data.user_id, "date": data.date})
    if existing:
        await attendance_col.update_one(
            {"user_id": data.user_id, "date": data.date},
            {"$set": {"status": data.status, "marked_at": datetime.now(timezone.utc).isoformat()}}
        )
    else:
        doc = {
            "id": str(uuid.uuid4()),
            "user_id": data.user_id,
            "date": data.date,
            "selfie_base64": "",
            "latitude": 0,
            "longitude": 0,
            "marked_at": datetime.now(timezone.utc).isoformat(),
            "status": data.status,
        }
        await attendance_col.insert_one(doc)
    return {"message": "Attendance updated", "date": data.date, "status": data.status}

@api_router.get("/admin/salary-report-all")
async def admin_salary_report_all(month: int = Query(...), year: int = Query(...), admin=Depends(require_admin)):
    """Full salary report for all employees for a given month."""
    month_str = f"{year}-{month:02d}"
    employees_list = await users_col.find({"role": "mr"}, {"_id": 0, "hashed_password": 0}).to_list(1000)

    import calendar
    days_in_month = calendar.monthrange(year, month)[1]

    total_gross = 0
    total_deductions = 0
    total_net = 0
    report = []

    for emp in employees_list:
        uid = emp["id"]
        config = await salary_configs_col.find_one({"user_id": uid, "month": month, "year": year}, {"_id": 0})
        basic = config.get("basic_salary", 0) if config else 0
        allowances = config.get("allowances", 0) if config else 0
        incentives = config.get("incentives", 0) if config else 0
        other_pay = config.get("other_payments", 0) if config else 0
        admin_ded = config.get("deductions", 0) if config else 0
        penalties = config.get("penalties", 0) if config else 0
        fixed_salary = basic + allowances

        daily_wage = round(fixed_salary / days_in_month, 2) if days_in_month > 0 else 0

        # Attendance
        att_recs = await attendance_col.find({"user_id": uid, "date": {"$regex": f"^{month_str}"}}).to_list(1000)
        p_count = len([r for r in att_recs if r.get("status") == "present"])
        h_count = len([r for r in att_recs if r.get("status") == "halfday"])
        a_count = len([r for r in att_recs if r.get("status") == "absent"])

        # Fuel
        fuel_recs = await fuel_expenses_col.find({"mr_id": uid, "date": {"$regex": f"^{month_str}"}}).to_list(1000)
        fuel_total = sum(f.get("expense", 0) for f in fuel_recs)

        # Advances
        advances = await db["advances"].find({"user_id": uid, "month": month, "year": year}, {"_id": 0}).to_list(100)
        advance_total = sum(a.get("amount", 0) for a in advances)

        worked_days = p_count + (h_count * 0.5)
        gross = round(daily_wage * worked_days, 2) + incentives + fuel_total + other_pay
        deductions = admin_ded + advance_total + penalties
        net = round(gross - deductions, 2)

        total_gross += gross
        total_deductions += deductions
        total_net += net

        report.append({
            "user_id": uid,
            "name": emp.get("name", ""),
            "employee_id": emp.get("employee_id", ""),
            "phone": emp.get("mobile", ""),
            "fixed_salary": fixed_salary,
            "daily_wage": daily_wage,
            "present": p_count,
            "halfday": h_count,
            "absent": a_count,
            "gross": gross,
            "deductions": deductions,
            "deduction_count": len(advances),
            "net": net,
            "advances": advances,
            "incentives": incentives,
            "fuel": fuel_total,
        })

    return {
        "month": month, "year": year, "days_in_month": days_in_month,
        "total_gross": round(total_gross, 2),
        "total_deductions": round(total_deductions, 2),
        "total_net": round(total_net, 2),
        "employees": report,
    }

# ─── ADMIN: SALARY ──────────────────────────────────────────────────────────

@api_router.get("/admin/salary-configs")
async def list_salary_configs(admin=Depends(require_admin)):
    configs = await salary_configs_col.find({}, {"_id": 0}).to_list(1000)
    for c in configs:
        user = await users_col.find_one({"id": c.get("user_id")}, {"_id": 0, "name": 1})
        c["employee_name"] = user["name"] if user else "Unknown"
        final = (c.get("basic_salary", 0) + c.get("allowances", 0) + c.get("incentives", 0) +
                 c.get("cng_fuel_charges", 0) + c.get("other_payments", 0) -
                 c.get("deductions", 0) - c.get("advance_payments", 0) - c.get("penalties", 0))
        c["final_salary"] = final
    return configs

@api_router.post("/admin/salary-configs")
async def create_salary_config(data: SalaryConfigCreate, admin=Depends(require_admin)):
    final = (data.basic_salary + data.allowances + data.incentives +
             data.cng_fuel_charges + data.other_payments -
             data.deductions - data.advance_payments - data.penalties)
    doc = {
        "id": str(uuid.uuid4()), **data.dict(),
        "final_salary": final,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await salary_configs_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.put("/admin/salary-configs/{config_id}")
async def update_salary_config(config_id: str, data: SalaryConfigUpdate, admin=Depends(require_admin)):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = await salary_configs_col.update_one({"id": config_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Salary config not found")
    config = await salary_configs_col.find_one({"id": config_id}, {"_id": 0})
    final = (config.get("basic_salary", 0) + config.get("allowances", 0) + config.get("incentives", 0) +
             config.get("cng_fuel_charges", 0) + config.get("other_payments", 0) -
             config.get("deductions", 0) - config.get("advance_payments", 0) - config.get("penalties", 0))
    await salary_configs_col.update_one({"id": config_id}, {"$set": {"final_salary": final}})
    config["final_salary"] = final
    return config

# ─── ADMIN: ADVANCES ────────────────────────────────────────────────────────

@api_router.post("/admin/advances")
async def record_advance(data: AdvanceRecord, admin=Depends(require_admin)):
    user = await users_col.find_one({"id": data.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Employee not found")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": data.user_id,
        "amount": data.amount,
        "reason": data.reason,
        "month": data.month,
        "year": data.year,
        "recorded_by": admin["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db["advances"].insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/admin/advances")
async def list_advances(user_id: str = Query(None), month: int = Query(None), year: int = Query(None), admin=Depends(require_admin)):
    query = {}
    if user_id: query["user_id"] = user_id
    if month: query["month"] = month
    if year: query["year"] = year
    advances = await db["advances"].find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    for a in advances:
        u = await users_col.find_one({"id": a.get("user_id")}, {"_id": 0, "name": 1})
        a["employee_name"] = u["name"] if u else "Unknown"
    return advances

@api_router.delete("/admin/advances/{advance_id}")
async def delete_advance(advance_id: str, admin=Depends(require_admin)):
    result = await db["advances"].delete_one({"id": advance_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Advance not found")
    return {"message": "Advance deleted"}

@api_router.get("/admin/salary-report/{employee_id}")
async def admin_salary_report(employee_id: str, month: int = Query(None), year: int = Query(None), admin=Depends(require_admin)):
    now = datetime.now(timezone.utc)
    if not month: month = now.month
    if not year: year = now.year
    month_str = f"{year}-{month:02d}"
    user = await users_col.find_one({"id": employee_id}, {"_id": 0})
    if not user: raise HTTPException(status_code=404, detail="Employee not found")
    config = await salary_configs_col.find_one({"user_id": employee_id, "month": month, "year": year}, {"_id": 0})
    basic = config.get("basic_salary", 0) if config else 0
    allowances = config.get("allowances", 0) if config else 0
    incentives = config.get("incentives", 0) if config else 0
    other_pay = config.get("other_payments", 0) if config else 0
    penalties = config.get("penalties", 0) if config else 0
    admin_deductions = config.get("deductions", 0) if config else 0
    admin_advance_cfg = config.get("advance_payments", 0) if config else 0
    att_recs = await attendance_col.find({"user_id": employee_id, "date": {"$regex": f"^{month_str}"}}).to_list(1000)
    present_days = len([r for r in att_recs if r.get("status") == "present"])
    fuel_recs = await fuel_expenses_col.find({"mr_id": employee_id, "date": {"$regex": f"^{month_str}"}}).to_list(1000)
    total_fuel = sum(f.get("expense", 0) for f in fuel_recs)
    advances = await db["advances"].find({"user_id": employee_id, "month": month, "year": year}, {"_id": 0}).to_list(100)
    total_advances = sum(a.get("amount", 0) for a in advances)
    total_earnings = basic + allowances + incentives + total_fuel + other_pay
    total_deductions = admin_deductions + total_advances + admin_advance_cfg + penalties
    return {
        "employee_name": user.get("name", ""), "employee_id_code": user.get("employee_id", ""),
        "month": month, "year": year, "present_days": present_days,
        "basic_salary": basic, "allowances": allowances, "incentives": incentives,
        "fuel_reimbursement": total_fuel, "other_payments": other_pay,
        "total_earnings": total_earnings, "admin_deductions": admin_deductions,
        "advance_taken": total_advances, "advance_from_config": admin_advance_cfg,
        "penalties": penalties, "total_deductions": total_deductions,
        "net_salary": total_earnings - total_deductions,
        "advances_detail": advances, "has_salary_config": config is not None,
    }

# ─── ADMIN: DASHBOARD ───────────────────────────────────────────────────────

@api_router.get("/admin/dashboard")
async def admin_dashboard(admin=Depends(require_admin)):
    total_employees = await users_col.count_documents({"role": "mr"})
    active_employees = await users_col.count_documents({"role": "mr", "is_active": True})
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    present_today = await attendance_col.count_documents({"date": today, "status": "present"})
    total_doctors = await doctors_col.count_documents({})
    pending_gifts = await gift_distributions_col.count_documents({"status": "pending"})
    total_visits_today = await visits_col.count_documents({"date": today})

    now = datetime.now(timezone.utc)
    monthly_attendance = []
    for i in range(6):
        m = now.month - i
        y = now.year
        if m <= 0:
            m += 12
            y -= 1
        month_str = f"{y}-{m:02d}"
        present = await attendance_col.count_documents({"date": {"$regex": f"^{month_str}"},"status": "present"})
        monthly_attendance.append({"month": month_str, "present": present})

    return {
        "total_employees": total_employees,
        "active_employees": active_employees,
        "present_today": present_today,
        "absent_today": active_employees - present_today,
        "total_doctors": total_doctors,
        "pending_gift_approvals": pending_gifts,
        "total_visits_today": total_visits_today,
        "monthly_attendance": list(reversed(monthly_attendance)),
    }

# ─── ADMIN: REPORTS ─────────────────────────────────────────────────────────

@api_router.get("/admin/reports/visits")
async def admin_visit_reports(admin=Depends(require_admin)):
    employees = await users_col.find({"role": "mr"}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)
    result = []
    for emp in employees:
        total = await visits_col.count_documents({"mr_id": emp["id"]})
        verified = await visits_col.count_documents({"mr_id": emp["id"], "verification_status": "verified"})
        result.append({"mr_id": emp["id"], "name": emp["name"], "total_visits": total, "verified_visits": verified})
    return result

@api_router.get("/admin/reports/targets")
async def admin_target_reports(admin=Depends(require_admin)):
    targets = await targets_col.find({}, {"_id": 0}).to_list(1000)
    for t in targets:
        mr = await users_col.find_one({"id": t.get("mr_id")}, {"_id": 0, "name": 1})
        t["mr_name"] = mr["name"] if mr else "Unknown"
        pct = (t.get("achieved_value", 0) / t["target_value"] * 100) if t.get("target_value", 0) > 0 else 0
        t["percentage"] = round(pct, 1)
        t["status"] = "achieved" if pct >= 100 else ("progress" if pct >= 60 else "failed")
    return targets

# ─── MR: DASHBOARD ──────────────────────────────────────────────────────────

@api_router.get("/mr/dashboard")
async def mr_dashboard(user=Depends(require_mr)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    attendance_today = await attendance_col.find_one({"user_id": user["id"], "date": today}, {"_id": 0})
    visits_today = await visits_col.count_documents({"mr_id": user["id"], "date": today})
    beat_plan_today = await beat_plans_col.find_one({"mr_id": user["id"], "date": today}, {"_id": 0})
    fuel_today = await fuel_expenses_col.find_one({"mr_id": user["id"], "date": today}, {"_id": 0})
    pending_gifts = await gift_distributions_col.count_documents({"mr_id": user["id"], "status": "pending"})

    now = datetime.now(timezone.utc)
    target = await targets_col.find_one({"mr_id": user["id"], "month": now.month, "year": now.year}, {"_id": 0})

    return {
        "user_name": user["name"],
        "today": today,
        "attendance_marked": attendance_today is not None,
        "attendance_status": attendance_today.get("status") if attendance_today else "not_marked",
        "visits_today": visits_today,
        "beat_plan_today": beat_plan_today,
        "fuel_today": fuel_today,
        "pending_gifts": pending_gifts,
        "current_target": target,
    }

# ─── MR: ATTENDANCE ─────────────────────────────────────────────────────────

@api_router.post("/mr/attendance")
async def mark_attendance(data: AttendanceCreate, user=Depends(require_mr)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    existing = await attendance_col.find_one({"user_id": user["id"], "date": today})
    if existing:
        raise HTTPException(status_code=400, detail="Attendance already marked for today")

    now = datetime.now(timezone.utc)
    hour = now.hour
    if hour >= 12:
        raise HTTPException(status_code=400, detail="Attendance can only be marked before 12:00 PM")

    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "date": today,
        "selfie_base64": data.selfie_base64,
        "latitude": data.latitude,
        "longitude": data.longitude,
        "marked_at": now.isoformat(),
        "status": "present",
    }
    await attendance_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/mr/attendance")
async def get_mr_attendance(month: str = Query(None), user=Depends(require_mr)):
    query = {"user_id": user["id"]}
    if month:
        query["date"] = {"$regex": f"^{month}"}
    records = await attendance_col.find(query, {"_id": 0}).to_list(1000)
    return records

# ─── MR: BEAT PLAN ──────────────────────────────────────────────────────────

@api_router.get("/mr/beat-plan")
async def get_mr_beat_plan(date: str = Query(None), user=Depends(require_mr)):
    if not date:
        date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    plans = await beat_plans_col.find({"mr_id": user["id"], "date": date}, {"_id": 0}).to_list(100)
    for p in plans:
        doctor_details = []
        for did in p.get("doctor_ids", []):
            doc = await doctors_col.find_one({"id": did}, {"_id": 0})
            if doc:
                doctor_details.append(doc)
        p["doctors"] = doctor_details
        chemist_details = []
        for cid in p.get("chemist_ids", []):
            chem = await chemists_col.find_one({"id": cid}, {"_id": 0})
            if chem:
                chemist_details.append(chem)
        p["chemists"] = chemist_details
    return plans

@api_router.get("/mr/beat-plan/weekly")
async def get_mr_beat_plan_weekly(user=Depends(require_mr)):
    today = datetime.now(timezone.utc)
    dates = [(today + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(7)]
    weekly = []
    for d in dates:
        plans = await beat_plans_col.find({"mr_id": user["id"], "date": d}, {"_id": 0}).to_list(100)
        for p in plans:
            doctor_details = []
            for did in p.get("doctor_ids", []):
                doc = await doctors_col.find_one({"id": did}, {"_id": 0})
                if doc:
                    doctor_details.append(doc)
            p["doctors"] = doctor_details
        weekly.append({"date": d, "plans": plans})
    return weekly

# ─── MR: VISITS ─────────────────────────────────────────────────────────────

@api_router.post("/mr/visits")
async def create_visit(data: VisitCreate, user=Depends(require_mr)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    doctor = await doctors_col.find_one({"id": data.doctor_id}, {"_id": 0})
    verification = "verified"  # Default; GPS check would go here

    doc = {
        "id": str(uuid.uuid4()),
        "mr_id": user["id"],
        "doctor_id": data.doctor_id,
        "doctor_name": doctor["name"] if doctor else "Unknown",
        "beat_plan_id": data.beat_plan_id,
        "selfie_base64": data.selfie_base64,
        "latitude": data.latitude,
        "longitude": data.longitude,
        "verification_status": verification,
        "notes": data.notes,
        "date": today,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await visits_col.insert_one(doc)

    if doctor:
        await doctors_col.update_one({"id": data.doctor_id}, {"$inc": {"visit_count": 1}})

    doc.pop("_id", None)
    return doc

@api_router.get("/mr/visits")
async def get_mr_visits(date: str = Query(None), user=Depends(require_mr)):
    query = {"mr_id": user["id"]}
    if date:
        query["date"] = date
    return await visits_col.find(query, {"_id": 0}).to_list(1000)

# ─── MR: FUEL EXPENSES ──────────────────────────────────────────────────────

@api_router.post("/mr/fuel-expenses")
async def create_fuel_expense(data: FuelExpenseCreate, user=Depends(require_mr)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    config = await app_config_col.find_one({"key": "system"}, {"_id": 0})
    fuel_rate = config.get("fuel_rate_per_km", 1.0) if config else 1.0

    existing = await fuel_expenses_col.find_one({"mr_id": user["id"], "date": today}, {"_id": 0})

    if data.reading_type == "start":
        yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")
        prev = await fuel_expenses_col.find_one({"mr_id": user["id"], "date": yesterday}, {"_id": 0})
        if prev and prev.get("end_reading", 0) > 0 and data.reading < prev["end_reading"]:
            raise HTTPException(status_code=400, detail=f"Start reading cannot be less than previous day's closing reading ({prev['end_reading']})")

        if existing:
            await fuel_expenses_col.update_one(
                {"mr_id": user["id"], "date": today},
                {"$set": {"start_reading": data.reading, "start_photo_base64": data.photo_base64}}
            )
        else:
            doc = {
                "id": str(uuid.uuid4()),
                "mr_id": user["id"],
                "date": today,
                "start_reading": data.reading,
                "end_reading": 0,
                "start_photo_base64": data.photo_base64,
                "end_photo_base64": "",
                "distance": 0,
                "expense": 0,
                "fuel_rate": fuel_rate,
                "status": "open",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            await fuel_expenses_col.insert_one(doc)
            doc.pop("_id", None)
            return doc
    elif data.reading_type == "end":
        if not existing:
            raise HTTPException(status_code=400, detail="Please record start reading first")
        if data.reading < existing.get("start_reading", 0):
            raise HTTPException(status_code=400, detail="End reading cannot be less than start reading")
        distance = data.reading - existing["start_reading"]
        expense = distance * fuel_rate
        await fuel_expenses_col.update_one(
            {"mr_id": user["id"], "date": today},
            {"$set": {
                "end_reading": data.reading, "end_photo_base64": data.photo_base64,
                "distance": distance, "expense": expense, "status": "closed"
            }}
        )

    result = await fuel_expenses_col.find_one({"mr_id": user["id"], "date": today}, {"_id": 0})
    return result

@api_router.get("/mr/fuel-expenses")
async def get_mr_fuel_expenses(month: str = Query(None), user=Depends(require_mr)):
    query = {"mr_id": user["id"]}
    if month:
        query["date"] = {"$regex": f"^{month}"}
    return await fuel_expenses_col.find(query, {"_id": 0}).sort("date", -1).to_list(1000)

# ─── MR: GIFT DISTRIBUTIONS ─────────────────────────────────────────────────

@api_router.get("/mr/gift-distributions")
async def get_mr_gifts(user=Depends(require_mr)):
    gifts = await gift_distributions_col.find({"mr_id": user["id"]}, {"_id": 0}).to_list(1000)
    for g in gifts:
        doctor = await doctors_col.find_one({"id": g.get("doctor_id")}, {"_id": 0, "name": 1})
        g["doctor_name"] = doctor["name"] if doctor else "Unknown"
    return gifts

@api_router.post("/mr/gift-distributions/{gift_id}/submit")
async def submit_gift_proof(gift_id: str, photo_base64: str = Body(..., embed=True), user=Depends(require_mr)):
    gift = await gift_distributions_col.find_one({"id": gift_id, "mr_id": user["id"]})
    if not gift:
        raise HTTPException(status_code=404, detail="Gift distribution not found")
    await gift_distributions_col.update_one(
        {"id": gift_id},
        {"$set": {"photo_proof_base64": photo_base64, "submitted_at": datetime.now(timezone.utc).isoformat()}}
    )
    result = await gift_distributions_col.find_one({"id": gift_id}, {"_id": 0})
    return result

# ─── MR: SALARY ─────────────────────────────────────────────────────────────

@api_router.get("/mr/salary")
async def get_mr_salary(month: int = Query(None), year: int = Query(None), user=Depends(require_mr)):
    now = datetime.now(timezone.utc)
    if not month:
        month = now.month
    if not year:
        year = now.year
    config = await salary_configs_col.find_one({"user_id": user["id"], "month": month, "year": year}, {"_id": 0})
    if not config:
        return {"message": "No salary record found for this period", "month": month, "year": year}
    final = (config.get("basic_salary", 0) + config.get("allowances", 0) + config.get("incentives", 0) +
             config.get("cng_fuel_charges", 0) + config.get("other_payments", 0) -
             config.get("deductions", 0) - config.get("advance_payments", 0) - config.get("penalties", 0))
    config["final_salary"] = final
    return config

@api_router.get("/mr/salary-summary")
async def get_mr_salary_summary(user=Depends(require_mr)):
    """Real-time salary summary based on attendance, fuel, advances for current month."""
    now = datetime.now(timezone.utc)
    month = now.month
    year = now.year
    month_str = f"{year}-{month:02d}"

    # Get salary config
    config = await salary_configs_col.find_one({"user_id": user["id"], "month": month, "year": year}, {"_id": 0})
    basic = config.get("basic_salary", 0) if config else 0
    allowances = config.get("allowances", 0) if config else 0
    incentives = config.get("incentives", 0) if config else 0
    other_pay = config.get("other_payments", 0) if config else 0
    penalties = config.get("penalties", 0) if config else 0

    # Calculate attendance-based info
    attendance_records = await attendance_col.find({"user_id": user["id"], "date": {"$regex": f"^{month_str}"}}).to_list(1000)
    present_days = len([r for r in attendance_records if r.get("status") == "present"])
    total_working_days = now.day  # up to today

    # Calculate fuel reimbursement from actual fuel expenses
    fuel_records = await fuel_expenses_col.find({"mr_id": user["id"], "date": {"$regex": f"^{month_str}"}}).to_list(1000)
    total_fuel = sum(f.get("expense", 0) for f in fuel_records)
    total_distance = sum(f.get("distance", 0) for f in fuel_records)

    # Get advances
    advances = await db["advances"].find({"user_id": user["id"], "month": month, "year": year}, {"_id": 0}).to_list(100)
    total_advances = sum(a.get("amount", 0) for a in advances)

    # Admin-set deductions
    admin_deductions = config.get("deductions", 0) if config else 0
    admin_advance = config.get("advance_payments", 0) if config else 0

    total_earnings = basic + allowances + incentives + total_fuel + other_pay
    total_deductions = admin_deductions + total_advances + admin_advance + penalties
    net_salary = total_earnings - total_deductions

    return {
        "month": month,
        "year": year,
        "present_days": present_days,
        "working_days_so_far": total_working_days,
        "basic_salary": basic,
        "allowances": allowances,
        "incentives": incentives,
        "fuel_reimbursement": total_fuel,
        "total_distance_km": total_distance,
        "other_payments": other_pay,
        "total_earnings": total_earnings,
        "admin_deductions": admin_deductions,
        "advance_taken": total_advances,
        "advance_from_config": admin_advance,
        "penalties": penalties,
        "total_deductions": total_deductions,
        "net_salary": net_salary,
        "advances_detail": advances,
        "has_salary_config": config is not None,
    }

# ─── MR: TARGETS ────────────────────────────────────────────────────────────

@api_router.get("/mr/targets")
async def get_mr_targets(user=Depends(require_mr)):
    targets = await targets_col.find({"mr_id": user["id"]}, {"_id": 0}).sort("year", -1).to_list(100)
    for t in targets:
        pct = (t.get("achieved_value", 0) / t["target_value"] * 100) if t.get("target_value", 0) > 0 else 0
        t["percentage"] = round(pct, 1)
        t["status"] = "achieved" if pct >= 100 else ("progress" if pct >= 60 else "failed")
    return targets


# ─── ADMIN: SALES & REPORTS ─────────────────────────────────────────────────

@api_router.post("/admin/sales")
async def create_sale(data: SaleCreate, admin=Depends(require_admin)):
    doc = {
        "id": str(uuid.uuid4()),
        "doctor_id": data.doctor_id,
        "mr_id": data.mr_id,
        "amount": data.amount,
        "product": data.product,
        "notes": data.notes,
        "date": data.date or datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await sales_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/admin/sales")
async def list_sales(month: int = Query(None), year: int = Query(None), admin=Depends(require_admin)):
    now = datetime.now(timezone.utc)
    if not month: month = now.month
    if not year: year = now.year
    month_str = f"{year}-{month:02d}"
    sales = await sales_col.find({"date": {"$regex": f"^{month_str}"}}, {"_id": 0}).sort("date", -1).to_list(10000)
    for s in sales:
        doc = await doctors_col.find_one({"id": s.get("doctor_id")}, {"_id": 0, "name": 1, "area": 1, "classification": 1})
        s["doctor_name"] = doc["name"] if doc else "Unknown"
        s["doctor_area"] = doc.get("area", "") if doc else ""
        s["doctor_classification"] = doc.get("classification", "") if doc else ""
        if s.get("mr_id"):
            mr = await users_col.find_one({"id": s["mr_id"]}, {"_id": 0, "name": 1})
            s["mr_name"] = mr["name"] if mr else ""
        else:
            s["mr_name"] = ""
    return sales

@api_router.delete("/admin/sales/{sale_id}")
async def delete_sale(sale_id: str, admin=Depends(require_admin)):
    result = await sales_col.delete_one({"id": sale_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Sale not found")
    return {"message": "Sale deleted"}

@api_router.get("/admin/reports/sales-summary")
async def sales_summary_report(month: int = Query(None), year: int = Query(None), admin=Depends(require_admin)):
    now = datetime.now(timezone.utc)
    if not month: month = now.month
    if not year: year = now.year
    month_str = f"{year}-{month:02d}"
    sales = await sales_col.find({"date": {"$regex": f"^{month_str}"}}, {"_id": 0}).to_list(10000)

    total_sales = sum(s.get("amount", 0) for s in sales)
    total_count = len(sales)

    # Per-doctor breakdown
    doctor_sales = {}
    for s in sales:
        did = s.get("doctor_id", "")
        if did not in doctor_sales:
            doc = await doctors_col.find_one({"id": did}, {"_id": 0, "name": 1, "area": 1, "classification": 1, "specialization": 1})
            doctor_sales[did] = {
                "doctor_id": did,
                "name": doc["name"] if doc else "Unknown",
                "area": doc.get("area", "") if doc else "",
                "classification": doc.get("classification", "") if doc else "",
                "specialization": doc.get("specialization", "") if doc else "",
                "total_amount": 0,
                "sale_count": 0,
                "products": [],
            }
        doctor_sales[did]["total_amount"] += s.get("amount", 0)
        doctor_sales[did]["sale_count"] += 1
        if s.get("product") and s["product"] not in doctor_sales[did]["products"]:
            doctor_sales[did]["products"].append(s["product"])

    doc_list = sorted(doctor_sales.values(), key=lambda x: x["total_amount"], reverse=True)

    # Daily trend
    daily = {}
    for s in sales:
        d = s.get("date", "")
        daily[d] = daily.get(d, 0) + s.get("amount", 0)
    daily_trend = [{"date": k, "amount": v} for k, v in sorted(daily.items())]

    return {
        "month": month, "year": year,
        "total_sales": round(total_sales, 2),
        "total_transactions": total_count,
        "per_doctor": doc_list,
        "daily_trend": daily_trend,
    }

# ─── INCLUDE ROUTER & MIDDLEWARE ─────────────────────────────────────────────

app.include_router(api_router)

# Mount admin web panel
app.mount("/api/admin-web", StaticFiles(directory=str(ROOT_DIR / "admin_web"), html=True), name="admin-web")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── STARTUP: SEED ADMIN ────────────────────────────────────────────────────

@app.on_event("startup")
async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@medrep.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    existing = await users_col.find_one({"email": admin_email})
    if not existing:
        admin_doc = {
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "hashed_password": hash_password(admin_password),
            "role": "admin",
            "name": "System Admin",
            "employee_id": "ADMIN-001",
            "mobile": "",
            "designation": "Administrator",
            "territory": "All",
            "joining_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await users_col.insert_one(admin_doc)
        logger.info(f"Admin seeded: {admin_email}")

    config = await app_config_col.find_one({"key": "system"})
    if not config:
        await app_config_col.insert_one({
            "key": "system",
            "fuel_rate_per_km": float(os.environ.get("FUEL_RATE_PER_KM", "1.0")),
            "bike_name": "Bajaj Freedom 125 CNG",
        })
        logger.info("System config seeded")

    # Seed demo MR account
    mr_email = "mr1@medrep.com"
    existing_mr = await users_col.find_one({"email": mr_email})
    if not existing_mr:
        mr_doc = {
            "id": str(uuid.uuid4()),
            "email": mr_email,
            "hashed_password": hash_password("MR@123"),
            "role": "mr",
            "name": "Rahul Sharma",
            "employee_id": "MR-001",
            "mobile": "9876543210",
            "designation": "Medical Representative",
            "territory": "North Zone",
            "joining_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await users_col.insert_one(mr_doc)
        logger.info(f"Demo MR seeded: {mr_email}")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
