"""
utils/auth.py
SOC Analyst Role & Access Control Guard for AegisURL Command Center.
"""

from fastapi import Header, HTTPException

VALID_ROLES = {"VIEWER", "TIER1_ANALYST", "SOC_ADMIN"}
ELEVATED_ROLES = {"TIER1_ANALYST", "SOC_ADMIN"}


def resolve_analyst_role(x_analyst_role: str | None = Header(default="SOC_ADMIN")) -> str:
    role = (x_analyst_role or "SOC_ADMIN").strip().upper()
    if role not in VALID_ROLES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid analyst role '{role}'. Allowed: VIEWER, TIER1_ANALYST, SOC_ADMIN."
        )
    return role


def require_elevated_role(role: str, action: str) -> None:
    if role not in ELEVATED_ROLES:
        raise HTTPException(
            status_code=403,
            detail=f"Access denied: Role '{role}' cannot perform '{action}'. Requires TIER1_ANALYST or SOC_ADMIN."
        )