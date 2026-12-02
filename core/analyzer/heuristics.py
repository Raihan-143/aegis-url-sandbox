"""
core/analyzer/heuristics.py
Lexical URL inspection, Shannon Entropy calculation, and Typosquatting detection.
"""

import math
import re
from urllib.parse import urlparse
from typing import Dict, List, Any

SUSPICIOUS_TLDS = {
    ".xyz", ".top", ".tk", ".ml", ".ga", ".cf", ".gq",
    ".pw", ".cc", ".club", ".online", ".site", ".zip", ".mov"
}

PHISHING_KEYWORDS = [
    "login", "signin", "verify", "secure", "account", "update",
    "banking", "wallet", "confirm", "suspend", "paypal", "microsoft",
    "apple", "google", "amazon", "netflix", "support", "auth"
]

PROTECTED_BRANDS = {
    "paypal": ["paypa1", "paypai", "pay-pal", "peypal"],
    "google": ["g00gle", "googie", "go0gle", "g0ogle"],
    "microsoft": ["micr0soft", "microsft", "mircosoft"],
    "apple": ["app1e", "appie", "aple"],
    "amazon": ["amaz0n", "arnazon", "amazn"],
    "facebook": ["faceb00k", "facebok", "fb-security"]
}


def calculate_shannon_entropy(text: str) -> float:
    """Computes Shannon Entropy to detect algorithmically generated (DGA) or obfuscated domains."""
    if not text:
        return 0.0
    freq = {}
    for char in text:
        freq[char] = freq.get(char, 0) + 1
    length = len(text)
    entropy = -sum((count / length) * math.log2(count / length) for count in freq.values())
    return round(entropy, 3)


def analyze_url_heuristics(raw_url: str) -> Dict[str, Any]:
    """Performs static lexical analysis and returns threat score contributions and indicators."""
    parsed = urlparse(raw_url if "://" in raw_url else f"http://{raw_url}")
    hostname = (parsed.hostname or "").lower()
    full_path = f"{parsed.path}?{parsed.query}".lower()

    score = 0
    indicators: List[Dict[str, str]] = []

    # 1. Raw IP Address instead of Domain
    if re.match(r"^\d{1,3}(\.\d{1,3}){3}$", hostname):
        score += 35
        indicators.append({
            "category": "Host Anomaly",
            "severity": "High",
            "detail": f"Direct IP host usage ({hostname}) instead of registered domain."
        })

    # 2. Domain Shannon Entropy (DGA / Obfuscation check)
    domain_body = hostname.split(".")[0] if "." in hostname else hostname
    entropy = calculate_shannon_entropy(domain_body)
    if entropy > 3.8:
        score += 20
        indicators.append({
            "category": "High Entropy",
            "severity": "Medium",
            "detail": f"Abnormal domain randomness detected (Entropy: {entropy})."
        })

    # 3. Excessive Subdomain Depth (e.g., login.secure.verify.example.com)
    subdomains = hostname.split(".")
    if len(subdomains) >= 4:
        score += 15
        indicators.append({
            "category": "Subdomain Nesting",
            "severity": "Medium",
            "detail": f"Deep subdomain chaining detected ({len(subdomains)} levels)."
        })

    # 4. High-Risk TLD Detection
    for tld in SUSPICIOUS_TLDS:
        if hostname.endswith(tld):
            score += 20
            indicators.append({
                "category": "Abused TLD",
                "severity": "Medium",
                "detail": f"Domain uses high-abuse Top-Level Domain ({tld})."
            })
            break

    # 5. Typosquatting / Brand Homoglyph Impersonation
    for brand, variants in PROTECTED_BRANDS.items():
        if any(variant in hostname for variant in variants):
            score += 40
            indicators.append({
                "category": "Typosquatting",
                "severity": "Critical",
                "detail": f"Suspected brand impersonation targeting '{brand}'."
            })
            break
        elif brand in hostname and not hostname.endswith(f"{brand}.com"):
            score += 25
            indicators.append({
                "category": "Brand Spoofing",
                "severity": "High",
                "detail": f"Unauthorized use of '{brand}' keyword inside third-party domain."
            })
            break

    # 6. Phishing Lure Keywords & Obfuscation Characters (@ or excessive hyphens)
    if "@" in raw_url:
        score += 30
        indicators.append({
            "category": "URL Obfuscation",
            "severity": "High",
            "detail": "Contains '@' symbol used to mask actual destination host."
        })

    if hostname.count("-") >= 3:
        score += 15
        indicators.append({
            "category": "Hyphenation Abuse",
            "severity": "Low",
            "detail": f"Excessive hyphens ({hostname.count('-')}) in domain name."
        })

    matched_keywords = [kw for kw in PHISHING_KEYWORDS if kw in full_path or kw in hostname]
    if len(matched_keywords) >= 2:
        score += 15
        indicators.append({
            "category": "Credential Lure",
            "severity": "Medium",
            "detail": f"Multiple credential-harvesting keywords detected: {', '.join(matched_keywords[:4])}."
        })

    return {
        "domain": hostname,
        "entropy": entropy,
        "heuristic_score": score,
        "indicators": indicators
    }