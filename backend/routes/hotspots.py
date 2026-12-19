# backend/routes/hotspots.py 
from fastapi import APIRouter, Query, HTTPException, Depends
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
import re

from backend.services.mongo_client import prediction_col, resolution_col
from backend.app import serialize_bson   # <── IMPORTANT FIX
from backend.auth.deps import get_current_user

router = APIRouter(prefix="/api", tags=["hotspots"])

RESOLUTION_ROLES = {"admin", "government_body", "district_health_official", "healthcare_worker"}


class ResolveHotspotRequest(BaseModel):
    district: str = Field(..., min_length=1, max_length=120)
    location: str = Field(..., min_length=1, max_length=200)
    disease: str = Field(..., min_length=1, max_length=120)
    note: Optional[str] = Field(None, max_length=1000)


# Approx coordinates for your NE districts
DISTRICT_COORDS = {
    "Kamrup Metro": (26.17, 91.75),
    "Dibrugarh": (27.48, 94.91),
    "Jorhat": (26.75, 94.20),
    "Cachar": (24.82, 92.78),
    "Sonitpur": (26.63, 92.78),
}

def _now_utc():
    return datetime.utcnow()


@router.get("/hotspots")
async def get_hotspots(
    disease: Optional[str] = Query(None),
    district: Optional[str] = Query(None),
    days: int = Query(7),
    threshold: int = Query(10),
    limit: int = Query(100),
):
    now = _now_utc()
    since = now - timedelta(days=days)

    match_stage = {
        "features.predicted_at": {"$gte": since},
        "status": {"$ne": "resolved"},
    }

    if disease:
        match_stage["features.predicted_disease"] = {
            "$regex": f"^{disease}$",
            "$options": "i",
        }

    if district:
        match_stage["input_water.district"] = {
            "$regex": district,
            "$options": "i",
        }

    pipeline = [
        {"$match": match_stage},
        {
            "$group": {
                "_id": {
                    "district": "$input_water.district",
                    "location": "$input_water.location",
                    "disease": "$features.predicted_disease",
                },
                "count": {"$sum": 1},
                "center": {"$first": "$features.center"},
                "samples": {
                    "$push": {
                        "prediction_id": "$_id",
                        "patientName": "$patientName",
                        "predicted_at": "$features.predicted_at",
                        "location": {
                            "$ifNull": ["$input_water.location", "$location"]
                        },
                    }
                },
            }
        },
        {"$match": {"count": {"$gte": threshold}}},
        {"$sort": {"count": -1}},
        {"$limit": limit},
        {
            "$project": {
                "_id": 0,
                "district": "$_id.district",
                "location": {"$ifNull": ["$_id.location", "$_id.district"]},
                "disease": "$_id.disease",
                "count": 1,
                "center": 1,
                "samples": {"$slice": ["$samples", 10]},
            }
        },
    ]

    try:
        cursor = prediction_col.aggregate(pipeline)
        results = []

        async for doc in cursor:
            count = int(doc.get("count", 0))

            if count >= 5:
                severity = "high"
            elif count >= 2:
                severity = "medium"
            else:
                severity = "low"

            district_name = doc.get("district") or ""
            coords = doc.get("center") or DISTRICT_COORDS.get(district_name)

            clean_doc = {
                "location": doc.get("location"),
                "district": district_name,
                "disease": doc.get("disease"),
                "count": count,
                "severity": severity,
                "samples": doc.get("samples", []),
                "center": list(coords) if coords else None,
            }

            # 🔥 FIX: convert all ObjectId, datetime, numpy, etc.
            clean_doc = serialize_bson(clean_doc)
            results.append(clean_doc)

        return {
            "hotspots": results,
            "threshold": threshold,
            "window_days": days,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Aggregation failed: {e}")


@router.post("/hotspots/resolve")
async def resolve_hotspot(
    request: ResolveHotspotRequest,
    current_user: dict = Depends(get_current_user),
):
    """Mark the matching prediction cluster resolved and write an audit event."""
    if current_user.get("role") not in RESOLUTION_ROLES:
        raise HTTPException(status_code=403, detail="Your role cannot resolve outbreak alerts")

    group_query = {
        "input_water.district": {"$regex": f"^{re.escape(request.district.strip())}$", "$options": "i"},
        "input_water.location": {"$regex": f"^{re.escape(request.location.strip())}$", "$options": "i"},
        "features.predicted_disease": {"$regex": f"^{re.escape(request.disease.strip())}$", "$options": "i"},
        "features.predicted_at": {"$gte": _now_utc() - timedelta(days=7)},
        "status": {"$ne": "resolved"},
    }
    now = _now_utc()
    result = await prediction_col.update_many(
        group_query,
        {"$set": {
            "status": "resolved",
            "resolved_at": now,
            "resolved_by": str(current_user.get("id", current_user.get("_id", "unknown"))),
        }},
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="No active predictions found for this alert")

    event = {
        "district": request.district.strip(),
        "location": request.location.strip(),
        "disease": request.disease.strip(),
        "resolved_at": now,
        "resolved_by": str(current_user.get("id", current_user.get("_id", "unknown"))),
        "resolved_by_name": current_user.get("full_name") or current_user.get("name") or current_user.get("email") or "Unknown user",
        "resolved_by_role": current_user.get("role", "unknown"),
        "affected_predictions": result.modified_count,
        "note": (request.note or "").strip(),
    }
    inserted = await resolution_col.insert_one(event)
    event["_id"] = inserted.inserted_id
    return {"status": "resolved", "resolved_count": result.modified_count, "resolution": serialize_bson(event)}


@router.post("/hotspots/unresolve")
async def unresolve_hotspot(
    request: ResolveHotspotRequest,
    current_user: dict = Depends(get_current_user),
):
    """Reopen a previously resolved prediction cluster."""
    if current_user.get("role") not in RESOLUTION_ROLES:
        raise HTTPException(status_code=403, detail="Your role cannot reopen outbreak alerts")

    group_query = {
        "input_water.district": {"$regex": f"^{re.escape(request.district.strip())}$", "$options": "i"},
        "input_water.location": {"$regex": f"^{re.escape(request.location.strip())}$", "$options": "i"},
        "features.predicted_disease": {"$regex": f"^{re.escape(request.disease.strip())}$", "$options": "i"},
        "status": "resolved",
    }
    result = await prediction_col.update_many(
        group_query,
        {"$unset": {"status": "", "resolved_at": "", "resolved_by": ""}},
    )
    await resolution_col.delete_many({
        "district": {"$regex": f"^{re.escape(request.district.strip())}$", "$options": "i"},
        "location": {"$regex": f"^{re.escape(request.location.strip())}$", "$options": "i"},
        "disease": {"$regex": f"^{re.escape(request.disease.strip())}$", "$options": "i"},
    })
    return {"status": "unresolved", "reopened_count": result.modified_count}


@router.get("/hotspot-resolutions")
async def get_hotspot_resolutions(
    days: int = Query(90, ge=1, le=3650),
    limit: int = Query(100, ge=1, le=500),
):
    since = _now_utc() - timedelta(days=days)
    cursor = resolution_col.find({"resolved_at": {"$gte": since}}).sort("resolved_at", -1).limit(limit)
    events = [serialize_bson(event) async for event in cursor]
    return {"resolutions": events, "window_days": days}
