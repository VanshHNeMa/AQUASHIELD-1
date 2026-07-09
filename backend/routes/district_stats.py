# backend/routes/district_stats.py
from datetime import datetime, timedelta
from fastapi import APIRouter, Query, HTTPException
from backend.services.mongo_client import prediction_col

router = APIRouter(prefix="/api", tags=["district-stats"])

OUTBREAK_THRESHOLD = 20        # 20+ cases => outbreak
WINDOW_DAYS = 7                # last 7 days only


@router.get("/district-disease-stats")
async def district_disease_stats(
    district: str = Query(..., description="District name e.g. 'Dibrugarh'")
):
    """
    Returns district-wise disease counts and outbreak flags, based on
    prediction_reports in the last WINDOW_DAYS days.
    """

    try:
        since = datetime.utcnow() - timedelta(days=WINDOW_DAYS)

        pipeline = [
            {
                "$match": {
                    "input_water.district": district,
                    "features.predicted_at": {"$gte": since},
                }
            },
            {
                "$group": {
                    "_id": "$features.predicted_disease",
                    "count": {"$sum": 1},
                }
            },
        ]

        docs = await prediction_col.aggregate(pipeline).to_list(length=None)

        diseases = []
        total = 0

        for row in docs:
            name = row.get("_id") or "Unknown"
            count = int(row.get("count", 0))
            total += count

            diseases.append(
                {
                    "name": name,
                    "count": count,
                    "outbreak": count >= OUTBREAK_THRESHOLD,
                }
            )

        return {
            "district": district,
            "total_reports": total,
            "diseases": diseases,
            "threshold": OUTBREAK_THRESHOLD,
            "window_days": WINDOW_DAYS,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to compute stats: {e}")
