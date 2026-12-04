"""
utils/browser_detonator.py
Optional headless browser detonation using Playwright when explicitly enabled.
"""

import os
import re
from pathlib import Path
from typing import Dict, Any
from utils.logger import IntelLogger

SCREENSHOT_DIR = Path("static/screenshots")


def _safe_slug(text: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]", "_", text)[:48] or "target"


async def detonate_in_headless_browser(url: str, domain: str) -> Dict[str, Any]:
    """Captures page title, final URL, and optional screenshot if ENABLE_HEADLESS_DETONATION=true."""
    enabled = os.getenv("ENABLE_HEADLESS_DETONATION", "false").strip().lower() in {"1", "true", "yes"}
    if not enabled:
        return {
            "status": "STANDBY",
            "detail": "Set ENABLE_HEADLESS_DETONATION=true to run headless browser detonation.",
            "screenshot_url": None,
            "page_title": None
        }

    try:
        from playwright.async_api import async_playwright
    except ImportError:
        IntelLogger.warning("Playwright not installed. Skipping headless browser detonation.")
        return {
            "status": "UNAVAILABLE",
            "detail": "Playwright package is not installed in the active Python environment.",
            "screenshot_url": None,
            "page_title": None
        }

    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{_safe_slug(domain)}.png"
    filepath = SCREENSHOT_DIR / filename

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            context = await browser.new_context(viewport={"width": 1280, "height": 720})
            page = await context.new_page()
            page.set_default_timeout(6000)

            await page.goto(url, wait_until="domcontentloaded")
            title = await page.title()
            final_url = page.url
            await page.screenshot(path=str(filepath), full_page=False)
            await browser.close()

        return {
            "status": "CAPTURED",
            "detail": f"Headless render completed (final URL: {final_url}).",
            "screenshot_url": f"/static/screenshots/{filename}",
            "page_title": title
        }
    except Exception as exc:
        IntelLogger.warning(f"Headless browser detonation error for {domain}: {exc}")
        return {
            "status": "ERROR",
            "detail": str(exc),
            "screenshot_url": None,
            "page_title": None
        }