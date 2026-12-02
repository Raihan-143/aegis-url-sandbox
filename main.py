"""
main.py
AegisURL FastAPI Backend: URL Sandbox API, Domain Quarantine Manager, and 3D Threat Intel HUD.
"""

import json
from datetime import datetime, timezone
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel

from db.models import initialize_database, get_db_connection
from core.analyzer.sandbox import execute_url_sandbox
from utils.logger import IntelLogger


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
async def quarantine_domain(payload: QuarantineRequest):
    """Adds a malicious domain to the active quarantine list."""
    domain = payload.domain.strip().lower()
    if not domain:
        raise HTTPException(status_code=400, detail="Invalid domain.")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT OR REPLACE INTO quarantined_domains (domain, risk_score, reason)
        VALUES (?, ?, ?)
    """, (domain, payload.risk_score, payload.reason))
    conn.commit()
    conn.close()

    IntelLogger.threat(f"[QUARANTINED] Domain isolated: {domain}")
    return {"status": "QUARANTINED", "domain": domain}


@app.get("/api/v1/telemetry")
async def get_sandbox_telemetry():
    """Returns recent sandbox scans, quarantined domains, and aggregate threat stats."""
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
        ORDER BY id DESC LIMIT 15
    """)
    recent_scans = [dict(row) for row in cursor.fetchall()]

    cursor.execute("SELECT domain, risk_score, reason, quarantined_at FROM quarantined_domains ORDER BY id DESC")
    quarantined_list = [dict(row) for row in cursor.fetchall()]

    conn.close()

    return {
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