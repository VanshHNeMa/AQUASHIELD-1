# =============================================================
# AquaShield Backend + Twilio WhatsApp Bot (FULL STABLE VERSION)
# =============================================================

import os
import re
import asyncio
import numbers
from datetime import datetime, date
from typing import Dict, Any, List, Optional

import numpy as np
from bson import ObjectId
from dotenv import load_dotenv

from fastapi import FastAPI, Body, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from twilio.twiml.messaging_response import MessagingResponse

# ------------------------------------------------------
# Load environment (.env in backend folder)
# ------------------------------------------------------
env_path = os.path.join(os.path.dirname(__file__), ".env")
load_dotenv(env_path)
print("Loaded ENV from:", env_path)

# ------------------------------------------------------
# BSON Serializer
# ------------------------------------------------------
def serialize_bson(obj):
    if isinstance(obj, ObjectId): return str(obj)
    if isinstance(obj, datetime): return obj
    if isinstance(obj, date): return obj.isoformat()
    if isinstance(obj, (np.integer, np.int64, np.int32)): return int(obj)
    if isinstance(obj, (np.floating, np.float64, np.float32)): return float(obj)
    if isinstance(obj, np.bool_): return bool(obj)
    if isinstance(obj, (str, bool, type(None), numbers.Number)): return obj
    if isinstance(obj, dict): return {str(k): serialize_bson(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)): return [serialize_bson(v) for v in obj]
    return str(obj)

# ------------------------------------------------------
# MongoDB Collections
# ------------------------------------------------------
from backend.services.mongo_client import (
    symptom_col,
    water_col,
    prediction_col,
    raw_col,
    # NEW COLLECTIONS (Add in mongo_client.py)
    complaint_col,
    emergency_col,
)

# ------------------------------------------------------
# ML + Other Routes
# ------------------------------------------------------
from backend.services.predictor import predict_disease, _model as _ml_model
from backend.services.merger import merge_and_predict_and_store
from backend.auth.routes import router as auth_router
from backend.routes.hotspots import router as hotspots_router
from backend.routes.district_stats import router as district_router
from backend.routes.dashboard import router as dashboard_router

# ------------------------------------------------------
# FastAPI Init
# ------------------------------------------------------
app = FastAPI(title="AquaShield Backend + WhatsApp Bot")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*", "http://localhost:3000", "http://localhost:5173", "http://localhost:8501"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(hotspots_router)
app.include_router(district_router)
app.include_router(dashboard_router)

ML_READY = _ml_model is not None

# ------------------------------------------------------
# Conversation State
# ------------------------------------------------------
user_states: Dict[str, str] = {}

def split_district_and_text(text: str):
    """Parses messages of format: 'Vasai – fever, vomiting'"""
    parts = re.split(r"\s*[–-]\s*", text, maxsplit=1)
    if len(parts) == 2:
        return parts[0].strip().title(), parts[1].strip()
    return None, text.strip()

# =============================================================
# TWILIO WHATSAPP WEBHOOK
# =============================================================
@app.post("/whatsapp/webhook")
async def twilio_whatsapp_webhook(
    from_number: str = Form(..., alias="From"),
    body: str = Form(..., alias="Body"),
):

    incoming_raw = body or ""
    incoming = incoming_raw.strip().lower()

    resp = MessagingResponse()
    msg = resp.message()
    state = user_states.get(from_number)

    # --------------- Main Menu -------------------------
    if incoming in ["hi", "hello", "hey", "menu"]:
        user_states[from_number] = "menu"
        msg.body(
            "👋 *Welcome to AquaShield WhatsApp Assistant!*\n\n"
            "Choose an option:\n"
            "1️⃣ Report Symptoms\n"
            "2️⃣ Lodge Complaint\n"
            "3️⃣ Report Emergency\n"
            "4️⃣ Ask Query\n\n"
            "Reply with 1–4."
        )
        return PlainTextResponse(str(resp), media_type="application/xml")

    # --------------- Menu Options ----------------------
    if incoming == "1":
        user_states[from_number] = "awaiting_symptoms"
        msg.body(
            "🩺 *Symptom Report*\n"
            "Send: District – symptoms\n\n"
            "Example:\n"
            "Vasai – fever, vomiting, stomach pain"
        )
        return PlainTextResponse(str(resp), media_type="application/xml")

    if incoming == "2":
        user_states[from_number] = "awaiting_complaint"
        msg.body(
            "📝 *Complaint*\n"
            "Send: District – issue\n\n"
            "Example:\n"
            "Virar West – water supply contaminated"
        )
        return PlainTextResponse(str(resp), media_type="application/xml")

    if incoming == "3":
        user_states[from_number] = "awaiting_emergency"
        msg.body(
            "🚨 *Emergency Report*\n"
            "Send: District – emergency details\n\n"
            "Example:\n"
            "Dahisar – multiple vomiting cases, possible outbreak"
        )
        return PlainTextResponse(str(resp), media_type="application/xml")

    if incoming == "4":
        user_states[from_number] = "awaiting_query"
        msg.body("❓ *Ask your query* (e.g., 'Outbreak status of Vasai')")
        return PlainTextResponse(str(resp), media_type="application/xml")

    # =============================================================
    # FOLLOW-UP: STORE DATA IN DATABASE
    # =============================================================

    # ---------- Symptoms ----------
    if state == "awaiting_symptoms":
        now = datetime.utcnow()
        district, details = split_district_and_text(incoming_raw)

        symptoms = [
            s.strip().lower()
            for s in re.split(r"[;,]", details)
            if s.strip()
        ]

        meta = {
            "source": "whatsapp",
            "type": "symptom_report",
            "from_number": from_number,
            "received_at": now,
        }

        doc = {
            "location": district or "Unknown",
            "patientName": None,
            "symptoms": symptoms,
            "meta": meta,
            "created_at": now,
            "processed_by_model": False,
        }

        res = await symptom_col.insert_one(doc)
        symptom_id = str(res.inserted_id)

        await raw_col.insert_one({"payload": incoming_raw, "meta": meta, "created_at": now})
        asyncio.create_task(schedule_immediate_processing(symptom_id))

        user_states[from_number] = "menu"
        msg.body(f"✅ Symptoms stored for *{district}*. ML prediction in progress.\nReply *menu*.")
        return PlainTextResponse(str(resp), media_type="application/xml")

    # ---------- Complaint ----------
    if state == "awaiting_complaint":
        now = datetime.utcnow()
        district, description = split_district_and_text(incoming_raw)

        meta = {
            "source": "whatsapp",
            "type": "complaint_report",
            "from_number": from_number,
            "received_at": now,
        }

        doc = {
            "district": district,
            "description": description,
            "created_at": now,
            "meta": meta,
        }

        await complaint_col.insert_one(doc)
        await raw_col.insert_one({"payload": incoming_raw, "meta": meta, "created_at": now})

        user_states[from_number] = "menu"
        msg.body("📥 Complaint stored. Thank you!\nReply *menu*.")
        return PlainTextResponse(str(resp), media_type="application/xml")

    # ---------- Emergency ----------
    if state == "awaiting_emergency":
        now = datetime.utcnow()
        district, details = split_district_and_text(incoming_raw)

        meta = {
            "source": "whatsapp",
            "type": "emergency_report",
            "priority": "high",
            "from_number": from_number,
            "received_at": now,
        }

        doc = {
            "district": district,
            "details": details,
            "created_at": now,
            "meta": meta,
        }

        await emergency_col.insert_one(doc)
        await raw_col.insert_one({"payload": incoming_raw, "meta": meta, "created_at": now})

        user_states[from_number] = "menu"
        msg.body("🚨 Emergency stored with HIGH PRIORITY.\nReply *menu*.")
        return PlainTextResponse(str(resp), media_type="application/xml")

    # ---------- Query ----------
    if state == "awaiting_query":
        now = datetime.utcnow()
        await raw_col.insert_one(
            {"payload": incoming_raw, "meta": {"type": "query"}, "created_at": now}
        )
        user_states[from_number] = "menu"
        msg.body("🔎 Query received! Outbreak response coming soon.\nReply *menu*.")
        return PlainTextResponse(str(resp), media_type="application/xml")

    # ---------- Unknown ----------
    msg.body("🤖 I didn't understand.\nReply *menu*.")
    return PlainTextResponse(str(resp), media_type="application/xml")


# =============================================================
# ML Prediction & Backend Logic (UNCHANGED)
# =============================================================

class Report(BaseModel):
    location: Optional[str] = None
    district: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    primary_water_source: Optional[str] = None
    water_source: Optional[str] = None
    pH: Optional[float] = None
    ph: Optional[float] = None
    turbidity: Optional[float] = None
    tds: Optional[float] = None
    chlorine: Optional[float] = None
    fluoride: Optional[float] = None
    nitrate: Optional[float] = None
    coliform: Optional[float] = None
    temperature: Optional[float] = None
    symptoms: Optional[List[str]] = []
    severity: Optional[str] = None
    family_members_affected: Optional[int] = None


@app.get("/water_reports")
async def get_water_reports(limit: int = 200):
    cursor = water_col.find().sort("created_at", -1).limit(limit)
    docs = await cursor.to_list(length=limit)
    return serialize_bson(docs)


@app.post("/predict")
async def predict_endpoint(payload: Report):
    if not ML_READY:
        raise HTTPException(status_code=503, detail="Model not loaded")

    raw_doc = payload.dict()
    raw_doc["timestamp"] = datetime.utcnow()
    await raw_col.insert_one(raw_doc)

    water_doc = {
        "location": payload.location or payload.district,
        "district": payload.district,
        "coordinates": [payload.latitude, payload.longitude]
        if payload.latitude is not None and payload.longitude is not None
        else None,
        "primary_water_source": payload.primary_water_source or payload.water_source,
        "ph": payload.pH if payload.pH is not None else payload.ph,
        "turbidity": payload.turbidity,
        "tds": payload.tds,
        "chlorine": payload.chlorine,
        "fluoride": payload.fluoride,
        "nitrate": payload.nitrate,
        "coliform": payload.coliform,
        "temperature": payload.temperature,
    }

    sym_doc = {
        "symptoms": payload.symptoms or [],
        "severity": payload.severity,
        "family_members_affected": payload.family_members_affected,
        "location": payload.location,
    }

    loop = asyncio.get_running_loop()
    result = await loop.run_in_executor(None, predict_disease, water_doc, sym_doc)

    pred_doc = {
        "patientName": None,
        "symptoms": sym_doc["symptoms"],
        "input_water": water_doc,
        "features": {
            "predicted_disease": result["predicted_disease"],
            "predicted_at": datetime.utcnow(),
            "feature_vector": result["features_used"],
            "center": water_doc["coordinates"],
        },
    }

    await prediction_col.insert_one(pred_doc)
    return {"prediction": pred_doc["features"]}

# =============================================================
# REPORT PIPELINE + BACKGROUND POLLER (UNCHANGED)
# =============================================================
@app.post("/report")
async def save_report(payload: Dict[str, Any] = Body(...)):
    now = datetime.utcnow()
    meta = payload.get("meta", {}) or {}
    meta.setdefault("source", "asha")
    meta.setdefault("received_at", now)

    patient = payload.get("patient")
    water = payload.get("water")

    if not patient and any(k in payload for k in ["symptoms", "patientName"]):
        patient = {
            "patientName": payload.get("patientName"),
            "location": payload.get("location"),
            "symptoms": payload.get("symptoms"),
        }

    if not water and any(k in payload for k in ["pH", "ph"]):
        water = {
            "location": payload.get("location"),
            "ph": payload.get("pH") or payload.get("ph"),
        }

    if patient:
        doc = {**patient, "meta": meta, "created_at": now, "processed_by_model": False}
        res = await symptom_col.insert_one(doc)
        asyncio.create_task(schedule_immediate_processing(str(res.inserted_id)))

    if water:
        doc2 = {**water, "meta": meta, "created_at": now}
        await water_col.insert_one(doc2)
        asyncio.create_task(schedule_processing_by_location(doc2["location"]))

    await raw_col.insert_one({"payload": payload, "meta": meta, "created_at": now})
    return {"status": "ok"}

# ---------------- Poller ----------------

async def schedule_immediate_processing(symptom_id: str):
    try:
        sym = await symptom_col.find_one({"_id": ObjectId(symptom_id)})
        if sym:
            await try_match_and_predict(sym)
    except Exception as e:
        print("poller error:", e)

async def schedule_processing_by_location(location: str):
    loc_clean = (location or "").strip()
    if not loc_clean:
        return
    cursor = (
        symptom_col.find({
            "location": {"$regex": f"^\\s*{re.escape(loc_clean)}\\s*$", "$options": "i"},
            "processed_by_model": {"$ne": True}
        })
        .sort("created_at", -1)
        .limit(20)
    )
    async for sym in cursor:
        await try_match_and_predict(sym)

async def try_match_and_predict(sym_doc):
    if not ML_READY: return None
    loc = (sym_doc.get("location") or "").strip()
    if not loc: return None

    water_doc = await water_col.find_one(
        {"location": {"$regex": f"^\\s*{re.escape(loc)}\\s*$", "$options": "i"}},
        sort=[("created_at", -1)]
    )
    if not water_doc: return None

    try:
        return await merge_and_predict_and_store(sym_doc, water_doc)
    except Exception as e:
        print("merge error:", e)

async def poller_loop():
    seen = set()
    while True:
        cursor = symptom_col.find({"processed_by_model": {"$ne": True}}).limit(200)
        async for sym in cursor:
            sid = str(sym["_id"])
            if sid not in seen:
                await try_match_and_predict(sym)
                seen.add(sid)
        if len(seen) > 10000: seen.clear()
        await asyncio.sleep(5)

@app.on_event("startup")
async def startup():
    asyncio.create_task(poller_loop())
    print("Background poller started...")
