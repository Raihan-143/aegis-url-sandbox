"""
db/models.py
SQLite persistence layer for URL sandbox analyses and quarantined domains.
"""

import sqlite3
from pathlib import Path

DB_PATH = Path("db/threat_intel.db").resolve()


def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def initialize_database() -> None:
    """Creates normalized tables for URL sandbox scans and quarantined indicators."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS url_analyses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            submitted_url TEXT NOT NULL,
            final_url TEXT NOT NULL,
            domain TEXT NOT NULL,
            risk_score INTEGER NOT NULL,
            verdict TEXT NOT NULL,
            entropy REAL NOT NULL,
            ssl_age_days INTEGER,
            redirects_count INTEGER NOT NULL,
            indicators_json TEXT NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS quarantined_domains (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            domain TEXT UNIQUE NOT NULL,
            risk_score INTEGER NOT NULL,
            reason TEXT,
            quarantined_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.commit()
    conn.close()