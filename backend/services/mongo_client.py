# backend/services/mongo_client.py
import os
from pathlib import Path
from dotenv import load_dotenv

_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(_ENV_PATH)

import motor.motor_asyncio
from datetime import datetime
from bson import ObjectId

MONGO_URI = os.getenv("MONGODB_URI") or os.getenv("MONGO_URI") or "mongodb://localhost:27017"
DB_NAME = os.getenv("MONGO_DB") or os.getenv("DB_NAME") or "nirogya_db"

_client = motor.motor_asyncio.AsyncIOMotorClient(MONGO_URI)
db = _client[DB_NAME]

# existing collections
symptom_col = db["symptom_reports"]
water_col = db["water_reports"]
prediction_col = db["prediction_reports"]
raw_col = db["raw_reports"]
users_col = db["users"]
complaint_col = db["complaint_reports"]
emergency_col = db["emergency_reports"]
resolution_col = db["hotspot_resolutions"]

# NEW: ASHA workers collection
asha_col = db["asha_workers"]

def get_db():
    return db


# ============================================================
# NEW FUNCTIONS FOR ASHA WORKER SUPPORT
# ============================================================

async def create_or_update_asha_on_register(user_doc: dict):
    """
    Called when a user registers with role ASHA.
    Creates an ASHA worker record if not already present.
    """

    user_id = user_doc["_id"]

    doc = {
        "user_id": user_id,
        "full_name": user_doc.get("full_name"),
        "email": user_doc.get("email"),
        "location": user_doc.get("location"),
        "phone": user_doc.get("phone"),

        "created_at": datetime.utcnow(),
        "last_submission_at": None,

        # reporting counters
        "symptom_report_count": 0,
        "water_report_count": 0,

        # report lists
        "symptom_report_ids": [],
        "water_report_ids": [],
    }

    # Ensure unique index
    await asha_col.create_index("user_id", unique=True)

    # Upsert: create if not exist
    await asha_col.update_one(
        {"user_id": user_id},
        {"$setOnInsert": doc},
        upsert=True
    )


async def record_asha_submission(user_id: ObjectId, report_type: str, report_id: ObjectId):
    """
    Called whenever an ASHA submits any report.
    """

    field_count = "symptom_report_count" if report_type == "symptom" else "water_report_count"
    field_ids = "symptom_report_ids" if report_type == "symptom" else "water_report_ids"

    await asha_col.update_one(
        {"user_id": user_id},
        {
            "$inc": {field_count: 1},
            "$push": {field_ids: str(report_id)},
            "$set": {"last_submission_at": datetime.utcnow()},
        },
        upsert=True
    )
