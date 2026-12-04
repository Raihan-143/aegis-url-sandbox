"""
utils/threat_intel.py
External Threat Intelligence enrichment for domains and IPv4 targets:
VirusTotal, AbuseIPDB, and AlienVault OTX.
"""

import os
import ipaddress
import json
from typing import Dict, Any, List
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError


def _is_ipv4(host: str) -> bool:
    try:
        ipaddress.IPv4Address(host)
        return True
    except ValueError:
        return False


def _http_get_json(url: str, headers: Dict[str, str], timeout: float = 5.0) -> Dict[str, Any] | None:
    req = Request(url, headers=headers, method="GET")
    try:
        with urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return json.loads(raw)
    except (HTTPError, URLError, TimeoutError, json.JSONDecodeError, Exception):
        return None


async def enrich_threat_intelligence(domain_or_ip: str) -> Dict[str, Any]:
    """Queries configured external threat intel feeds and returns score delta, IoCs, and summary."""
    target = (domain_or_ip or "").strip().lower()
    is_ip = _is_ipv4(target)

    vt_key = os.getenv("VT_API_KEY", "").strip()
    abuse_key = os.getenv("ABUSEIPDB_API_KEY", "").strip()
    otx_key = os.getenv("OTX_API_KEY", "").strip()

    score_delta = 0
    indicators: List[Dict[str, str]] = []
    sources: Dict[str, Any] = {}

    # 1. VirusTotal (Domain or IP)
    if vt_key:
        vt_url = (
            f"https://www.virustotal.com/api/v3/ip_addresses/{target}"
            if is_ip
            else f"https://www.virustotal.com/api/v3/domains/{target}"
        )
        vt_data = _http_get_json(vt_url, {"x-apikey": vt_key, "Accept": "application/json"})
        if vt_data and "data" in vt_data:
            stats = vt_data["data"].get("attributes", {}).get("last_analysis_stats", {})
            malicious = int(stats.get("malicious", 0))
            suspicious = int(stats.get("suspicious", 0))
            sources["virustotal"] = {
                "status": "LIVE",
                "malicious": malicious,
                "suspicious": suspicious
            }
            if malicious > 0:
                score_delta += min(45, malicious * 10)
                indicators.append({
                    "category": "VirusTotal Intel",
                    "severity": "Critical" if malicious >= 3 else "High",
                    "detail": f"VirusTotal flagged '{target}' as malicious by {malicious} engine(s) and suspicious by {suspicious}."
                })
            elif suspicious > 0:
                score_delta += min(20, suspicious * 5)
                indicators.append({
                    "category": "VirusTotal Intel",
                    "severity": "Medium",
                    "detail": f"VirusTotal reported {suspicious} suspicious engine flag(s) for '{target}'."
                })
        else:
            sources["virustotal"] = {"status": "ERROR_OR_RATE_LIMITED"}
    else:
        sources["virustotal"] = {"status": "NO_API_KEY"}

    # 2. AbuseIPDB (IPv4 only)
    if is_ip:
        if abuse_key:
            abuse_url = f"https://api.abuseipdb.com/api/v2/check?ipAddress={target}&maxAgeInDays=90"
            abuse_data = _http_get_json(abuse_url, {"Key": abuse_key, "Accept": "application/json"})
            if abuse_data and "data" in abuse_data:
                confidence = int(abuse_data["data"].get("abuseConfidenceScore", 0))
                reports = int(abuse_data["data"].get("totalReports", 0))
                sources["abuseipdb"] = {
                    "status": "LIVE",
                    "abuse_confidence_score": confidence,
                    "total_reports": reports
                }
                if confidence >= 50:
                    score_delta += 35
                    indicators.append({
                        "category": "AbuseIPDB Intel",
                        "severity": "Critical",
                        "detail": f"IP '{target}' has {confidence}% abuse confidence across {reports} report(s)."
                    })
                elif confidence >= 15:
                    score_delta += 15
                    indicators.append({
                        "category": "AbuseIPDB Intel",
                        "severity": "Medium",
                        "detail": f"IP '{target}' has {confidence}% abuse confidence ({reports} report(s))."
                    })
            else:
                sources["abuseipdb"] = {"status": "ERROR_OR_RATE_LIMITED"}
        else:
            sources["abuseipdb"] = {"status": "NO_API_KEY"}
    else:
        sources["abuseipdb"] = {"status": "IP_ONLY"}

    # 3. AlienVault OTX (Domain or IP)
    if otx_key:
        section = "IPv4" if is_ip else "domain"
        otx_url = f"https://otx.alienvault.com/api/v1/indicators/{section}/{target}/general"
        otx_data = _http_get_json(otx_url, {"X-OTX-API-KEY": otx_key, "Accept": "application/json"})
        if otx_data:
            pulse_count = int(otx_data.get("pulse_info", {}).get("count", 0))
            sources["alienvault_otx"] = {"status": "LIVE", "pulse_count": pulse_count}
            if pulse_count >= 3:
                score_delta += 25
                indicators.append({
                    "category": "AlienVault OTX",
                    "severity": "High",
                    "detail": f"'{target}' appears in {pulse_count} AlienVault OTX threat pulses."
                })
            elif pulse_count > 0:
                score_delta += 10
                indicators.append({
                    "category": "AlienVault OTX",
                    "severity": "Medium",
                    "detail": f"'{target}' referenced in {pulse_count} AlienVault OTX pulse(s)."
                })
        else:
            sources["alienvault_otx"] = {"status": "ERROR_OR_RATE_LIMITED"}
    else:
        sources["alienvault_otx"] = {"status": "NO_API_KEY"}

    return {
        "score_delta": min(50, score_delta),
        "indicators": indicators,
        "sources": sources
    }