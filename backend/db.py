"""SQLite persistence layer for FinCycle users, sessions, macro benchmarks, and assessment history."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Iterator

import pandas as pd

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(CURRENT_DIR)
DB_PATH = os.environ.get("FINCYCLE_DB_PATH", os.path.join(CURRENT_DIR, "fincycle.db"))
MACRO_CSV = os.path.join(ROOT_DIR, "Datasets", "findex_imf_macro.csv")

DEMO_SEED_ACCOUNTS = [
    {
        "email": "trader@fincycle.ai",
        "password": "fincycle2026",
        "full_name": "Aarav Mehta",
        "business_name": "Mehta Kirana & Fresh Supply",
        "role": "Small Merchant",
        "city_tier": "Tier_2",
        "default_preset": "borderline_trader",
        "waste_reduction_goal_pct": 50,
        "avatar_color": "#f97316",
    },
    {
        "email": "resilient@fincycle.ai",
        "password": "fincycle2026",
        "full_name": "Nadia Okafor",
        "business_name": "Okafor Green Provision Hub",
        "role": "Small Merchant",
        "city_tier": "Tier_1",
        "default_preset": "resilient_merchant",
        "waste_reduction_goal_pct": 65,
        "avatar_color": "#10b981",
    },
    {
        "email": "analyst@fincycle.ai",
        "password": "fincycle2026",
        "full_name": "Rohan Kulkarni",
        "business_name": "FinCycle Microfinance Underwriting",
        "role": "Credit Analyst",
        "city_tier": "Tier_1",
        "default_preset": "high_stress_merchant",
        "waste_reduction_goal_pct": 55,
        "avatar_color": "#3b82f6",
    },
]


def _hash_password(password: str, salt: str | None = None) -> str:
    salt_val = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_val.encode("utf-8"), 120000).hex()
    return f"{salt_val}${digest}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        salt_val, expected_hex = stored.split("$", 1)
    except ValueError:
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_val.encode("utf-8"), 120000).hex()
    return hmac.compare_digest(candidate, expected_hex)


def _public_user(row: sqlite3.Row | dict[str, Any]) -> dict[str, Any]:
    d = dict(row)
    d.pop("password_hash", None)
    return d


@contextmanager
def get_conn(db_path: str = DB_PATH) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db(db_path: str = DB_PATH, macro_csv: str = MACRO_CSV) -> None:
    """Create tables if missing, run lightweight migrations, and seed benchmarks & demo users."""
    with get_conn(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS macro_indicators (
                iso3 TEXT PRIMARY KEY,
                economy TEXT NOT NULL,
                region TEXT NOT NULL,
                income_group TEXT NOT NULL,
                year INTEGER NOT NULL,
                has_account_pct REAL NOT NULL,
                digital_payment_pct REAL NOT NULL,
                saved_formally_pct REAL NOT NULL,
                borrowed_formal_pct REAL NOT NULL,
                borrowed_any_pct REAL NOT NULL,
                owns_mobile_phone_pct REAL NOT NULL,
                internet_use_pct REAL NOT NULL,
                digital_merchant_payment_pct REAL NOT NULL,
                emergency_resilience_pct REAL NOT NULL,
                two_month_buffer_pct REAL NOT NULL,
                phone_password_pct REAL NOT NULL,
                inflation_cpi_pct REAL NOT NULL,
                lending_rate_pct REAL NOT NULL,
                informal_credit_gap_pct REAL NOT NULL,
                formal_share_of_borrowers_pct REAL NOT NULL,
                cash_flow_credit_readiness_index REAL NOT NULL,
                source_note TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS assessments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                user_email TEXT NOT NULL DEFAULT 'demo@fincycle.ai',
                profile_label TEXT NOT NULL,
                formal_credit_readiness_pct REAL NOT NULL,
                sdg12_efficiency_score REAL NOT NULL,
                predicted_monthly_waste REAL NOT NULL,
                risk_tier TEXT NOT NULL,
                recommended_pathway TEXT NOT NULL,
                credit_input_json TEXT NOT NULL,
                consumption_input_json TEXT NOT NULL,
                result_json TEXT NOT NULL
            )
            """
        )
        # Lightweight column migration if an existing DB was created before user_email existed
        cols_info = [r["name"] for r in conn.execute("PRAGMA table_info(assessments)").fetchall()]
        if "user_email" not in cols_info:
            conn.execute("ALTER TABLE assessments ADD COLUMN user_email TEXT NOT NULL DEFAULT 'demo@fincycle.ai'")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                full_name TEXT NOT NULL,
                business_name TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'Small Merchant',
                city_tier TEXT NOT NULL DEFAULT 'Tier_2',
                default_preset TEXT NOT NULL DEFAULT 'borderline_trader',
                waste_reduction_goal_pct INTEGER NOT NULL DEFAULT 50,
                avatar_color TEXT NOT NULL DEFAULT '#f97316',
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_email TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )

        now_iso = datetime.now(timezone.utc).isoformat()
        for acc in DEMO_SEED_ACCOUNTS:
            conn.execute(
                """
                INSERT OR IGNORE INTO users (
                    email, full_name, business_name, role, city_tier,
                    default_preset, waste_reduction_goal_pct, avatar_color,
                    password_hash, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    acc["email"],
                    acc["full_name"],
                    acc["business_name"],
                    acc["role"],
                    acc["city_tier"],
                    acc["default_preset"],
                    acc["waste_reduction_goal_pct"],
                    acc["avatar_color"],
                    _hash_password(acc["password"]),
                    now_iso,
                ),
            )

        if os.path.exists(macro_csv):
            df = pd.read_csv(macro_csv)
            cols = list(df.columns)
            placeholders = ", ".join("?" for _ in cols)
            col_names = ", ".join(cols)
            conn.execute("DELETE FROM macro_indicators")
            conn.executemany(
                f"INSERT INTO macro_indicators ({col_names}) VALUES ({placeholders})",
                [tuple(row) for row in df.itertuples(index=False, name=None)],
            )


def get_demo_accounts(db_path: str = DB_PATH) -> list[dict[str, Any]]:
    emails = [a["email"] for a in DEMO_SEED_ACCOUNTS]
    placeholders = ", ".join("?" for _ in emails)
    with get_conn(db_path) as conn:
        rows = conn.execute(
            f"SELECT email, full_name, business_name, role, city_tier, default_preset, waste_reduction_goal_pct, avatar_color FROM users WHERE email IN ({placeholders}) ORDER BY id",
            emails,
        ).fetchall()
    return [dict(r) for r in rows]


def _create_session(conn: sqlite3.Connection, email: str) -> str:
    token = secrets.token_urlsafe(32)
    conn.execute(
        "INSERT INTO sessions (token, user_email, created_at) VALUES (?, ?, ?)",
        (token, email, datetime.now(timezone.utc).isoformat()),
    )
    return token


def register_user(
    email: str,
    password: str,
    full_name: str,
    business_name: str,
    role: str = "Small Merchant",
    city_tier: str = "Tier_2",
    default_preset: str = "borderline_trader",
    waste_reduction_goal_pct: int = 50,
    db_path: str = DB_PATH,
) -> dict[str, Any]:
    norm_email = email.strip().lower()
    if not norm_email or "@" not in norm_email:
        raise ValueError("Please enter a valid email address.")
    if len(password) < 4:
        raise ValueError("Password must be at least 4 characters.")

    created_at = datetime.now(timezone.utc).isoformat()
    with get_conn(db_path) as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (norm_email,)).fetchone()
        if existing:
            raise ValueError("An account with that email already exists.")
        conn.execute(
            """
            INSERT INTO users (
                email, full_name, business_name, role, city_tier,
                default_preset, waste_reduction_goal_pct, avatar_color,
                password_hash, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                norm_email,
                full_name.strip() or "FinCycle Merchant",
                business_name.strip() or "Independent Enterprise",
                role,
                city_tier,
                default_preset,
                int(waste_reduction_goal_pct),
                "#f97316",
                _hash_password(password),
                created_at,
            ),
        )
        user_row = conn.execute("SELECT * FROM users WHERE email = ?", (norm_email,)).fetchone()
        token = _create_session(conn, norm_email)
    return {"token": token, "user": _public_user(user_row)}


def authenticate_user(email: str, password: str, db_path: str = DB_PATH) -> dict[str, Any] | None:
    norm_email = email.strip().lower()
    with get_conn(db_path) as conn:
        user_row = conn.execute("SELECT * FROM users WHERE email = ?", (norm_email,)).fetchone()
        if not user_row or not _verify_password(password, user_row["password_hash"]):
            return None
        token = _create_session(conn, norm_email)
    return {"token": token, "user": _public_user(user_row)}


def get_user_by_token(token: str | None, db_path: str = DB_PATH) -> dict[str, Any] | None:
    if not token:
        return None
    with get_conn(db_path) as conn:
        row = conn.execute(
            """
            SELECT u.* FROM sessions s
            JOIN users u ON u.email = s.user_email
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
    return _public_user(row) if row else None


def update_user_profile(
    email: str,
    updates: dict[str, Any],
    db_path: str = DB_PATH,
) -> dict[str, Any] | None:
    allowed = {"full_name", "business_name", "role", "city_tier", "default_preset", "waste_reduction_goal_pct", "avatar_color"}
    clean = {k: v for k, v in updates.items() if k in allowed and v is not None}
    if not clean:
        with get_conn(db_path) as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        return _public_user(row) if row else None

    assignments = ", ".join(f"{k} = ?" for k in clean)
    params = list(clean.values()) + [email]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE users SET {assignments} WHERE email = ?", params)
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    return _public_user(row) if row else None


def logout_session(token: str, db_path: str = DB_PATH) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
        return cur.rowcount > 0


def query_macro(
    region: str | None = None,
    income_group: str | None = None,
    db_path: str = DB_PATH,
) -> dict[str, Any]:
    """Query filtered macro rows plus all distinct regions, income groups, and benchmarks."""
    with get_conn(db_path) as conn:
        regions = [
            r[0]
            for r in conn.execute("SELECT DISTINCT region FROM macro_indicators ORDER BY region").fetchall()
        ]
        income_groups = [
            r[0]
            for r in conn.execute(
                "SELECT DISTINCT income_group FROM macro_indicators ORDER BY income_group"
            ).fetchall()
        ]
        benchmarks = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM macro_indicators WHERE iso3 IN ('LMY', 'WLD') ORDER BY iso3"
            ).fetchall()
        ]

        clauses: list[str] = []
        params: list[Any] = []
        if region and region != "All":
            clauses.append("region = ?")
            params.append(region)
        if income_group and income_group != "All":
            clauses.append("income_group = ?")
            params.append(income_group)

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        rows = [
            dict(r)
            for r in conn.execute(
                f"SELECT * FROM macro_indicators {where_sql} ORDER BY cash_flow_credit_readiness_index DESC",
                params,
            ).fetchall()
        ]

    return {
        "count": len(rows),
        "regions": regions,
        "income_groups": income_groups,
        "benchmarks": benchmarks,
        "rows": rows,
    }


def save_assessment(
    profile_label: str,
    credit_input: dict[str, Any],
    consumption_input: dict[str, Any],
    result: dict[str, Any],
    user_email: str = "demo@fincycle.ai",
    db_path: str = DB_PATH,
) -> dict[str, Any]:
    created_at = datetime.now(timezone.utc).isoformat()
    with get_conn(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO assessments (
                created_at, user_email, profile_label, formal_credit_readiness_pct,
                sdg12_efficiency_score, predicted_monthly_waste,
                risk_tier, recommended_pathway,
                credit_input_json, consumption_input_json, result_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                created_at,
                user_email,
                profile_label,
                float(result["formal_credit_readiness_pct"]),
                float(result["sdg12_efficiency_score"]),
                float(result["predicted_monthly_waste_savings"]),
                str(result["risk_tier"]),
                str(result["recommended_pathway"]),
                json.dumps(credit_input),
                json.dumps(consumption_input),
                json.dumps(result),
            ),
        )
        new_id = int(cur.lastrowid)

    return {
        "id": new_id,
        "created_at": created_at,
        "user_email": user_email,
        "profile_label": profile_label,
        "formal_credit_readiness_pct": result["formal_credit_readiness_pct"],
        "sdg12_efficiency_score": result["sdg12_efficiency_score"],
        "predicted_monthly_waste": result["predicted_monthly_waste_savings"],
        "risk_tier": result["risk_tier"],
        "recommended_pathway": result["recommended_pathway"],
    }


def list_assessments(
    limit: int = 25,
    user_email: str | None = None,
    db_path: str = DB_PATH,
) -> list[dict[str, Any]]:
    with get_conn(db_path) as conn:
        if user_email:
            rows = conn.execute(
                """
                SELECT id, created_at, user_email, profile_label, formal_credit_readiness_pct,
                       sdg12_efficiency_score, predicted_monthly_waste,
                       risk_tier, recommended_pathway,
                       credit_input_json, consumption_input_json, result_json
                FROM assessments
                WHERE user_email = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (user_email, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, created_at, user_email, profile_label, formal_credit_readiness_pct,
                       sdg12_efficiency_score, predicted_monthly_waste,
                       risk_tier, recommended_pathway,
                       credit_input_json, consumption_input_json, result_json
                FROM assessments
                ORDER BY id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

    items: list[dict[str, Any]] = []
    for r in rows:
        items.append(
            {
                "id": r["id"],
                "created_at": r["created_at"],
                "user_email": r["user_email"],
                "profile_label": r["profile_label"],
                "formal_credit_readiness_pct": r["formal_credit_readiness_pct"],
                "sdg12_efficiency_score": r["sdg12_efficiency_score"],
                "predicted_monthly_waste": r["predicted_monthly_waste"],
                "risk_tier": r["risk_tier"],
                "recommended_pathway": r["recommended_pathway"],
                "credit": json.loads(r["credit_input_json"]),
                "consumption": json.loads(r["consumption_input_json"]),
                "result": json.loads(r["result_json"]),
            }
        )
    return items


def delete_assessment(assessment_id: int, db_path: str = DB_PATH) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM assessments WHERE id = ?", (assessment_id,))
        return cur.rowcount > 0
