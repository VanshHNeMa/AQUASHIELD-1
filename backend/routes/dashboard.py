from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException, Query

from backend.services.mongo_client import prediction_col, water_col

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard/summary")
async def get_dashboard_summary(days: int = Query(7, ge=1, le=90)):
    """Return dashboard chart inputs aggregated from saved prediction/water documents."""
    now = datetime.utcnow()
    since = now - timedelta(days=days)
    prediction_match = {"features.predicted_at": {"$gte": since}}
    active_match = {
        **prediction_match,
        "status": {"$ne": "resolved"},
    }

    try:
        total_predictions = await prediction_col.count_documents(prediction_match)
        resolved_predictions = await prediction_col.count_documents({**prediction_match, "status": "resolved"})

        disease_rows = await prediction_col.aggregate([
            {"$match": prediction_match},
            {"$group": {"_id": {"$ifNull": ["$features.predicted_disease", "Unknown"]}, "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
        ]).to_list(length=100)

        daily_rows = await prediction_col.aggregate([
            {"$match": prediction_match},
            {"$group": {
                "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$features.predicted_at"}},
                "predictions": {"$sum": 1},
                "resolved": {"$sum": {"$cond": [{"$eq": ["$status", "resolved"]}, 1, 0]}},
            }},
            {"$sort": {"_id": 1}},
        ]).to_list(length=100)

        cluster_rows = await prediction_col.aggregate([
            {"$match": active_match},
            {"$group": {
                "_id": {
                    "district": "$input_water.district",
                    "location": "$input_water.location",
                    "disease": "$features.predicted_disease",
                },
                "count": {"$sum": 1},
                "last_seen": {"$max": "$features.predicted_at"},
                "center": {"$first": "$features.center"},
            }},
            {"$sort": {"count": -1}},
            {"$limit": 100},
        ]).to_list(length=100)

        water_count = await water_col.count_documents({"created_at": {"$gte": since}})
        water_rows = await water_col.find(
            {"created_at": {"$gte": since}}
        ).sort("created_at", -1).limit(200).to_list(length=200)

        daily_by_date = {row.get("_id"): row for row in daily_rows if row.get("_id")}
        weekly_trend = []
        for offset in range(days - 1, -1, -1):
            date_key = (now - timedelta(days=offset)).strftime("%Y-%m-%d")
            row = daily_by_date.get(date_key, {})
            weekly_trend.append({
                "date": date_key,
                "day": datetime.strptime(date_key, "%Y-%m-%d").strftime("%a"),
                "predictions": int(row.get("predictions", 0)),
                "resolved": int(row.get("resolved", 0)),
                "active": max(0, int(row.get("predictions", 0)) - int(row.get("resolved", 0))),
            })

        disease_distribution = [
            {"name": row.get("_id") or "Unknown", "value": int(row.get("count", 0))}
            for row in disease_rows
        ]
        active_clusters = []
        district_totals = {}
        for row in cluster_rows:
            group = row.get("_id") or {}
            count = int(row.get("count", 0))
            district_name = group.get("district") or "Unspecified"
            disease_name = group.get("disease") or "Unknown"
            district_totals[(district_name, disease_name)] = district_totals.get((district_name, disease_name), 0) + count
            center = row.get("center")
            active_clusters.append({
                "district": district_name,
                "location": group.get("location") or district_name,
                "disease": disease_name,
                "count": count,
                "last_seen": row.get("last_seen"),
                "center": center,
                "severity": "high" if count >= 5 else "medium" if count >= 2 else "low",
            })

        district_outbreaks = {
            district_name
            for (district_name, _disease_name), count in district_totals.items()
            if count >= 20
        }
        water_reports = []
        for row in water_rows:
            water_reports.append({
                "location": row.get("location") or "Unspecified",
                "district": row.get("district") or "Unspecified",
                "created_at": row.get("created_at"),
                "ph": row.get("ph", row.get("pH")),
                "turbidity": row.get("turbidity"),
                "tds": row.get("tds"),
                "chlorine": row.get("chlorine"),
                "fluoride": row.get("fluoride"),
                "nitrate": row.get("nitrate"),
                "coliform": row.get("coliform"),
                "temperature": row.get("temperature"),
                "primary_water_source": row.get("primary_water_source") or row.get("primaryWaterSource"),
            })

        return {
            "window_days": days,
            "generated_at": now,
            "metrics": {
                "total_predictions": total_predictions,
                "active_alert_clusters": sum(1 for row in active_clusters if row["count"] >= 5),
                "resolved_predictions": resolved_predictions,
                "water_reports": water_count,
                "districts_at_outbreak_threshold": len(district_outbreaks),
            },
            "weekly_trend": weekly_trend,
            "disease_distribution": disease_distribution,
            "active_clusters": active_clusters,
            "water_reports_data": water_reports,
            "resource_tracking_available": False,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not build dashboard summary: {exc}")
