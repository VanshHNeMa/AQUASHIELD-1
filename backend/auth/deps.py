# backend/auth/deps.py
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .utils import decode_token
from backend.services.mongo_client import users_col   # FIXED import
from bson import ObjectId

security = HTTPBearer()

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    token = credentials.credentials
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing token")

    try:
        payload = decode_token(token)
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    sub = payload.get("sub")
    if not sub:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

    user = None
    if sub.startswith("demo-"):
        email = payload.get("email", "")
        role = payload.get("role", "community_user")
        return {
            "id": sub,
            "email": email,
            "role": role,
            "full_name": f"Demo {role.replace('_', ' ').title()}",
            "organization": "AquaShield Demo",
            "location": "Guwahati, Assam",
            "phone": None,
        }

    try:
        user = await users_col.find_one({"_id": ObjectId(sub)})
    except Exception:
        user = None

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    user["id"] = str(user["_id"])
    user.pop("password", None)
    return user
