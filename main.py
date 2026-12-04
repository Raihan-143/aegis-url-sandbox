"""
main.py
AegisURL FastAPI Backend: URL Sandbox API, Domain Quarantine Manager, and 3D Threat Intel HUD.
"""

from pathlib import Path
import os

env_path = Path(__file__).resolve().parent / ".env"
if env_path.exists():
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())
        
import json
from datetime import datetime, timezone
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException, Header
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel

from db.models import initialize_database, get_db_connection
from core.analyzer.sandbox import execute_url_sandbox
from utils.logger import IntelLogger
from utils.auth import resolve_analyst_role, require_elevated_role


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    IntelLogger.success("AegisURL Threat Intel Database initialized and armed.")
    yield


app = FastAPI(title="AegisURL // Threat Intel Sandbox", lifespan=lifespan)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


class ScanRequest(BaseModel):
    url: str


class QuarantineRequest(BaseModel):
    domain: str
    risk_score: int = 100
    reason: str = "SOC Analyst Manual Quarantine"


class QuarantineReleaseRequest(BaseModel):
    domain: str
    reason: str = "Released by SOC Analyst"


@app.get("/", response_class=HTMLResponse)
async def serve_hud(request: Request):
    """Renders the 3D Threat Intelligence Command HUD."""
    return templates.TemplateResponse(request=request, name="index.html", context={})


@app.post("/api/v1/scan")
async def scan_target_url(payload: ScanRequest):
    """Detonates a URL inside the heuristic & network sandbox."""
    if not payload.url or not payload.url.strip():
        raise HTTPException(status_code=400, detail="Target URL cannot be empty.")
    result = await execute_url_sandbox(payload.url)
    return result


@app.post("/api/v1/quarantine")
async def quarantine_domain(
    payload: QuarantineRequest,
    x_analyst_role: str | None = Header(default="SOC_ADMIN")
):
    """Adds a malicious domain to the active quarantine list."""
    role = resolve_analyst_role(x_analyst_role)
    require_elevated_role(role, "QUARANTINE_DOMAIN")

    domain = payload.domain.strip().lower()
    if not domain:
        raise HTTPException(status_code=400, detail="Invalid domain.")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT OR REPLACE INTO quarantined_domains (domain, risk_score, reason)
        VALUES (?, ?, ?)
    """, (domain, payload.risk_score, f"{payload.reason} [{role}]"))
    conn.commit()
    conn.close()

    IntelLogger.threat(f"[QUARANTINED] Domain isolated by {role}: {domain}")
    return {"status": "QUARANTINED", "domain": domain, "by_role": role}


@app.post("/api/v1/quarantine/release")
async def release_quarantined_domain(
    payload: QuarantineReleaseRequest,
    x_analyst_role: str | None = Header(default="SOC_ADMIN")
):
    """Releases a domain from the active quarantine vault."""
    role = resolve_analyst_role(x_analyst_role)
    require_elevated_role(role, "RELEASE_QUARANTINE")

    domain = payload.domain.strip().lower()
    if not domain:
        raise HTTPException(status_code=400, detail="Invalid domain.")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM quarantined_domains WHERE domain = ?", (domain,))
    deleted = cursor.rowcount
    conn.commit()
    conn.close()

    if deleted == 0:
        raise HTTPException(status_code=404, detail=f"Domain '{domain}' is not currently in quarantine.")

    IntelLogger.warning(f"[RELEASED] Domain unblocked by {role}: {domain} ({payload.reason})")
    return {"status": "RELEASED", "domain": domain, "by_role": role}

@app.delete("/api/v1/telemetry/clear")
async def clear_scan_telemetry(x_analyst_role: str | None = Header(default="SOC_ADMIN")):
    """Clears historical URL analysis records (SOC_ADMIN only)."""
    role = resolve_analyst_role(x_analyst_role)
    if role != "SOC_ADMIN":
        raise HTTPException(
            status_code=403,
            detail=f"Access denied: Role '{role}' cannot purge telemetry logs. Requires SOC_ADMIN."
        )

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM url_analyses")
    deleted = cursor.rowcount
    conn.commit()
    conn.close()

    IntelLogger.warning(f"[PURGED] {deleted} scan telemetry records cleared by {role}.")
    return {"status": "CLEARED", "deleted_count": deleted, "by_role": role}

@app.get("/api/v1/telemetry")
async def get_sandbox_telemetry(x_analyst_role: str | None = Header(default="SOC_ADMIN")):
    """Returns recent sandbox scans, quarantined domains, and aggregate threat stats."""
    role = resolve_analyst_role(x_analyst_role)

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) as total FROM url_analyses")
    total_scans = cursor.fetchone()["total"]

    cursor.execute("SELECT COUNT(*) as malicious FROM url_analyses WHERE verdict = 'MALICIOUS'")
    malicious_count = cursor.fetchone()["malicious"]

    cursor.execute("SELECT COUNT(*) as quarantined FROM quarantined_domains")
    quarantined_count = cursor.fetchone()["quarantined"]

    cursor.execute("""
        SELECT id, timestamp, submitted_url, domain, risk_score, verdict, entropy, ssl_age_days, redirects_count
        FROM url_analyses
        ORDER BY id DESC LIMIT 50
    """)
    recent_scans = [dict(row) for row in cursor.fetchall()]

    cursor.execute("SELECT domain, risk_score, reason, quarantined_at FROM quarantined_domains ORDER BY id DESC")
    quarantined_list = [dict(row) for row in cursor.fetchall()]

    conn.close()

    return {
        "auth": {
            "active_role": role,
            "can_manage_quarantine": role in {"TIER1_ANALYST", "SOC_ADMIN"}
        },
        "stats": {
            "total_scans": total_scans,
            "malicious_detected": malicious_count,
            "quarantined_domains": quarantined_count
        },
        "recent_scans": recent_scans,
        "quarantined_list": quarantined_list
    }


@app.get("/api/v1/report/{scan_id}")
async def export_threat_report(scan_id: int):
    """Generates a structured JSON Threat Intelligence Incident Report for a specific scan."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM url_analyses WHERE id = ?", (scan_id,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Scan record not found.")

    record = dict(row)
    report = {
        "report_metadata": {
            "platform": "AegisURL Threat Intelligence Sandbox",
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
            "incident_id": f"AEGIS-{record['id']:05d}"
        },
        "target_profile": {
            "submitted_url": record["submitted_url"],
            "final_landing_url": record["final_url"],
            "domain": record["domain"]
        },
        "threat_assessment": {
            "risk_score": record["risk_score"],
            "verdict": record["verdict"],
            "shannon_entropy": record["entropy"],
            "ssl_certificate_age_days": record["ssl_age_days"],
            "redirect_hops": record["redirects_count"]
        },
        "detected_iocs": json.loads(record["indicators_json"])
    }
    return JSONResponse(content=report)