# backend/routes/hotspots.py 
from fastapi import APIRouter, Query, HTTPException
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any

from backend.services.mongo_client import prediction_col
from backend.app import serialize_bson   # <── IMPORTANT FIX

router = APIRouter(prefix="/api", tags=["hotspots"])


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
        "features.predicted_at": {"$gte": since}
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
                "samples": {"$slice": ["$samples", 10]},
            }
        },
    ]

    try:
        cursor = prediction_col.aggregate(pipeline)
        results = []

        async for doc in cursor:
            count = int(doc.get("count", 0))

            if count >= threshold * 1.5:
                severity = "high"
            else:
                severity = "medium"

            district_name = doc.get("district") or ""
            coords = DISTRICT_COORDS.get(district_name)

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
