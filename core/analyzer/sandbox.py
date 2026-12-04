"""
core/analyzer/sandbox.py
Aggregates lexical heuristics, network redirect traces, SSL telemetry,
external threat intelligence feeds, and optional headless detonation into a unified threat score.
"""

import json
from typing import Dict, Any
from core.analyzer.heuristics import analyze_url_heuristics
from core.analyzer.inspector import inspect_network_telemetry
from utils.threat_intel import enrich_threat_intelligence
from utils.browser_detonator import detonate_in_headless_browser
from db.models import get_db_connection
from utils.logger import IntelLogger


async def execute_url_sandbox(target_url: str) -> Dict[str, Any]:
    """Runs full multi-vector URL analysis and persists telemetry to SQLite."""
    clean_url = target_url.strip()
    IntelLogger.info(f"Initiating sandbox detonation for: {clean_url}")

    # 1. Run Lexical & Entropy Heuristics
    heuristic_res = analyze_url_heuristics(clean_url)
    domain = heuristic_res["domain"]

    # 2. Check if domain is already in Quarantine Blacklist
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT domain, reason FROM quarantined_domains WHERE domain = ?", (domain,))
    quarantined_row = cursor.fetchone()
    conn.close()

    # 3. Run Async Network & SSL Inspection
    network_res = await inspect_network_telemetry(clean_url)

    # 4. Run External Threat Intelligence Enrichment (VT / AbuseIPDB / OTX)
    intel_res = await enrich_threat_intelligence(domain)

    # 5. Optional Headless Browser Detonation (Playwright)
    browser_res = await detonate_in_headless_browser(clean_url, domain)

    # 6. Aggregate Risk Score (Capped at 100)
    total_score = min(
        100,
        heuristic_res["heuristic_score"] + network_res["network_score"] + intel_res["score_delta"]
    )
    combined_indicators = (
        heuristic_res["indicators"] + network_res["indicators"] + intel_res["indicators"]
    )

    if quarantined_row:
        total_score = 100
        combined_indicators.insert(0, {
            "category": "Quarantine Match",
            "severity": "Critical",
            "detail": f"Domain '{domain}' is actively quarantined ({quarantined_row['reason']})."
        })

    # Determine Verdict
    if total_score >= 60:
        verdict = "MALICIOUS"
        IntelLogger.threat(f"[{verdict}] Score: {total_score}/100 | Domain: {domain}")
    elif total_score >= 25:
        verdict = "SUSPICIOUS"
        IntelLogger.warning(f"[{verdict}] Score: {total_score}/100 | Domain: {domain}")
    else:
        verdict = "CLEAN"
        IntelLogger.success(f"[{verdict}] Score: {total_score}/100 | Domain: {domain}")

    # 7. Persist Analysis Telemetry to SQLite
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO url_analyses (
            submitted_url, final_url, domain, risk_score, verdict,
            entropy, ssl_age_days, redirects_count, indicators_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        clean_url,
        network_res["final_url"],
        domain,
        total_score,
        verdict,
        heuristic_res["entropy"],
        network_res["ssl_age_days"],
        network_res["redirects_count"],
        json.dumps(combined_indicators)
    ))
    conn.commit()
    conn.close()

    return {
        "submitted_url": clean_url,
        "final_url": network_res["final_url"],
        "domain": domain,
        "risk_score": total_score,
        "verdict": verdict,
        "is_quarantined": bool(quarantined_row),
        "telemetry": {
            "entropy": heuristic_res["entropy"],
            "ssl_valid": network_res["ssl_valid"],
            "ssl_issuer": network_res["ssl_issuer"],
            "ssl_age_days": network_res["ssl_age_days"],
            "redirects_count": network_res["redirects_count"],
            "redirect_chain": network_res["redirect_chain"]
        },
        "threat_intel": intel_res["sources"],
        "browser_detonation": browser_res,
        "indicators": combined_indicators
    }