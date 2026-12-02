import os
import httpx
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.environ["VITE_SUPABASE_URL"]
SUPABASE_KEY = os.environ["VITE_SUPABASE_PUBLISHABLE_KEY"]

security = HTTPBearer(auto_error=False)


def get_optional_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(security)
):
    # Guest user or malformed authorization header
    if credentials is None:
        if "authorization" in request.headers:
            raise HTTPException(
                status_code=401,
                detail="Invalid authorization header"
            )

        return None

    token = credentials.credentials

    try:
        response = httpx.get(
            f"{SUPABASE_URL}/auth/v1/user",
            headers={
                "apikey": SUPABASE_KEY,
                "Authorization": f"Bearer {token}"
            },
            timeout=10
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable"
        )

    if response.status_code in (401, 403):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    if response.status_code != 200:
        raise HTTPException(
            status_code=503,
            detail="Unable to verify user"
        )

    return response.json()["id"]