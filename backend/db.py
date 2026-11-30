"""SQLite persistence layer for FinCycle macro benchmarks and assessment history."""

from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Iterator

import pandas as pd

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(CURRENT_DIR)
DB_PATH = os.path.join(CURRENT_DIR, "fincycle.db")
MACRO_CSV = os.path.join(ROOT_DIR, "Datasets", "findex_imf_macro.csv")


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
    """Create tables if missing and seed macro_indicators from findex_imf_macro.csv."""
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
    db_path: str = DB_PATH,
) -> dict[str, Any]:
    created_at = datetime.now(timezone.utc).isoformat()
    with get_conn(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO assessments (
                created_at, profile_label, formal_credit_readiness_pct,
                sdg12_efficiency_score, predicted_monthly_waste,
                risk_tier, recommended_pathway,
                credit_input_json, consumption_input_json, result_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                created_at,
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
        "profile_label": profile_label,
        "formal_credit_readiness_pct": result["formal_credit_readiness_pct"],
        "sdg12_efficiency_score": result["sdg12_efficiency_score"],
        "predicted_monthly_waste": result["predicted_monthly_waste_savings"],
        "risk_tier": result["risk_tier"],
        "recommended_pathway": result["recommended_pathway"],
    }


def list_assessments(limit: int = 25, db_path: str = DB_PATH) -> list[dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute(
            """
            SELECT id, created_at, profile_label, formal_credit_readiness_pct,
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
