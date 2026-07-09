# backend/services/outbreak_service.py
from datetime import datetime, timedelta

# Single place to control outbreak threshold and window
OUTBREAK_THRESHOLD = 20
OUTBREAK_WINDOW_DAYS = 7


async def check_outbreak(db, district: str, disease: str):
    """
    Returns (is_outbreak: bool, count: int)
    Counts predictions for a disease in a district in the
    last OUTBREAK_WINDOW_DAYS days.
    """

    since = datetime.utcnow() - timedelta(days=OUTBREAK_WINDOW_DAYS)

    query = {
        "input_water.district": district,
        "features.predicted_disease": disease,
        "features.predicted_at": {"$gte": since},
    }

    count = await db.prediction_reports.count_documents(query)

    return count >= OUTBREAK_THRESHOLD, count
