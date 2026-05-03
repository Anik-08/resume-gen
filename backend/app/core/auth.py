from typing import Any, Dict

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


def _err(*, error: str, code: str) -> Dict[str, str]:
    return {"error": error, "code": code}


def _decode_token(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, settings.ai_service_jwt_secret, algorithms=["HS256"])
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=_err(error="Invalid token", code="AUTH_INVALID_TOKEN"),
        ) from exc


def get_token_payload(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> Dict[str, Any]:
    if not creds or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=_err(error="Missing token", code="AUTH_MISSING_TOKEN"),
        )

    return _decode_token(creds.credentials)


def require_scope(expected_scope: str):
    def _dep(payload: Dict[str, Any] = Depends(get_token_payload)):
        scope = payload.get("scope")
        if scope != expected_scope:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=_err(error="Invalid scope", code="AUTH_INVALID_SCOPE"),
            )
        return payload

    return _dep
