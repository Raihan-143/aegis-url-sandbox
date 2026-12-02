"""
core/analyzer/inspector.py
Asynchronous HTTP redirect chain tracer and TLS/SSL certificate age analyzer.
"""

import ssl
import socket
import asyncio
from datetime import datetime, timezone
from urllib.parse import urlparse
from typing import Dict, Any, List, Optional
import httpx


def _sync_get_ssl_info(hostname: str, port: int = 443) -> Dict[str, Any]:
    """Connects via TLS socket to extract certificate issuer and creation age."""
    context = ssl.create_default_context()
    try:
        with socket.create_connection((hostname, port), timeout=4.0) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                not_before_str = cert.get("notBefore")
                issuer_tuple = cert.get("issuer", ())
                issuer_dict = dict(x[0] for x in issuer_tuple if x)
                issuer_name = issuer_dict.get("organizationName", issuer_dict.get("commonName", "Unknown CA"))

                if not_before_str:
                    issued_dt = datetime.strptime(not_before_str, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
                    age_days = (datetime.now(timezone.utc) - issued_dt).days
                else:
                    age_days = None

                return {
                    "valid_ssl": True,
                    "issuer": issuer_name,
                    "age_days": age_days,
                    "error": None
                }
    except Exception as exc:
        return {
            "valid_ssl": False,
            "issuer": None,
            "age_days": None,
            "error": str(exc)
        }


async def inspect_network_telemetry(target_url: str) -> Dict[str, Any]:
    """Traces HTTP redirect hops and inspects live TLS certificate metadata."""
    normalized_url = target_url if "://" in target_url else f"https://{target_url}"
    parsed = urlparse(normalized_url)
    hostname = parsed.hostname or ""

    score = 0
    indicators: List[Dict[str, str]] = []
    redirect_chain: List[str] = [normalized_url]
    final_url = normalized_url

    # 1. Trace HTTP Redirect Chain
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=6.0, verify=False) as client:
            response = await client.get(normalized_url, headers={"User-Agent": "AegisURL-Sandbox/1.0"})
            redirect_chain = [str(r.url) for r in response.history] + [str(response.url)]
            final_url = str(response.url)

            if len(response.history) >= 2:
                score += 15
                indicators.append({
                    "category": "Redirect Chain",
                    "severity": "Medium",
                    "detail": f"URL traverses {len(response.history)} redirect hops before landing."
                })

            final_host = (urlparse(final_url).hostname or "").lower()
            if hostname and final_host and hostname != final_host and not final_host.endswith(hostname):
                score += 20
                indicators.append({
                    "category": "Cross-Domain Redirect",
                    "severity": "High",
                    "detail": f"Redirects across domains from '{hostname}' to '{final_host}'."
                })
    except Exception:
        indicators.append({
            "category": "Unreachable Host",
            "severity": "Info",
            "detail": "Target host did not respond to live HTTP probe; relying on static & TLS telemetry."
        })

    # 2. Inspect TLS/SSL Certificate Age
    target_ssl_host = urlparse(final_url).hostname or hostname
    ssl_info = await asyncio.to_thread(_sync_get_ssl_info, target_ssl_host)

    if not ssl_info["valid_ssl"]:
        score += 20
        indicators.append({
            "category": "SSL/TLS Anomaly",
            "severity": "Medium",
            "detail": "Missing, expired, or untrusted SSL/TLS certificate."
        })
    elif ssl_info["age_days"] is not None and ssl_info["age_days"] < 14:
        score += 25
        indicators.append({
            "category": "Newly Issued SSL",
            "severity": "High",
            "detail": f"SSL certificate was issued only {ssl_info['age_days']} days ago (common in fresh phishing kits)."
        })

    return {
        "final_url": final_url,
        "redirect_chain": redirect_chain,
        "redirects_count": max(0, len(redirect_chain) - 1),
        "ssl_valid": ssl_info["valid_ssl"],
        "ssl_issuer": ssl_info["issuer"],
        "ssl_age_days": ssl_info["age_days"],
        "network_score": score,
        "indicators": indicators
    }