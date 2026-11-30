"""FastAPI backend serving FinCycle calibrated ML models, SHAP explanations, simulator, and SQLite DB."""

from __future__ import annotations

import json
import os
import sys
from contextlib import asynccontextmanager
from typing import Any, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(CURRENT_DIR)
ML_DIR = os.path.join(ROOT_DIR, "Machine Learning")
for _p in (CURRENT_DIR, ML_DIR):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from db import delete_assessment, init_db, list_assessments, query_macro, save_assessment
from predict_fincycle import (
    ARTIFACT_DIR,
    get_presets,
    load_bundles,
    predict_dual_score,
    simulate_waste_linked_impact,
)

METRICS_JSON = os.path.join(ARTIFACT_DIR, "metrics_summary.json")
GRAPH_DIR = os.path.join(ARTIFACT_DIR, "graphs")
FRONTEND_DIST = os.path.join(ROOT_DIR, "frontend", "dist")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    load_bundles()
    yield


app = FastAPI(
    title="FinCycle API",
    description="Calibrated Cash-Flow Credit Readiness, TreeSHAP Explainability & UN SDG 12 Waste-Efficiency Engine",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if os.path.isdir(GRAPH_DIR):
    app.mount("/api/graphs", StaticFiles(directory=GRAPH_DIR), name="graphs")


class ScoreRequest(BaseModel):
    credit: dict[str, Any] = Field(default_factory=dict)
    consumption: dict[str, Any] = Field(default_factory=dict)
    profile_label: str = Field(default="Custom Merchant Profile")
    save_history: bool = Field(default=False)


class SimulateRequest(BaseModel):
    credit: dict[str, Any] = Field(default_factory=dict)
    consumption: dict[str, Any] = Field(default_factory=dict)
    waste_cut_pct: float = Field(default=50.0, ge=0.0, le=100.0)
    cashflow_stabilization_pct: float = Field(default=50.0, ge=0.0, le=100.0)
    horizon_months: int = Field(default=6, ge=1, le=24)


@app.get("/api/health")
def health() -> dict[str, Any]:
    credit_b, sdg12_b = load_bundles()
    return {
        "status": "ok",
        "models_loaded": True,
        "database": "sqlite (fincycle.db)",
        "credit_model_family": credit_b["model_family"],
        "credit_calibration": credit_b.get("calibration_method", "Uncalibrated"),
        "sdg12_model_family": sdg12_b["model_family"],
    }


@app.get("/api/metrics")
def get_metrics() -> dict[str, Any]:
    if not os.path.exists(METRICS_JSON):
        raise HTTPException(status_code=404, detail="metrics_summary.json not found; run train_fincycle.py first.")
    with open(METRICS_JSON, "r", encoding="utf-8") as f:
        data = json.load(f)
    graph_files = sorted(os.listdir(GRAPH_DIR)) if os.path.isdir(GRAPH_DIR) else []
    data["graph_urls"] = [f"/api/graphs/{name}" for name in graph_files if name.endswith(".png")]
    return data


@app.get("/api/presets")
def presets_and_options() -> dict[str, Any]:
    credit_b, sdg12_b = load_bundles()
    return {
        "presets": get_presets(),
        "credit_options": credit_b["category_options"],
        "sdg12_options": sdg12_b["category_options"],
        "credit_defaults": credit_b["defaults"],
        "sdg12_defaults": sdg12_b["defaults"],
        "credit_bounds": credit_b.get("numeric_bounds", {}),
        "sdg12_bounds": sdg12_b.get("numeric_bounds", {}),
    }


@app.get("/api/macro")
def get_macro(
    region: Optional[str] = Query(default=None),
    income_group: Optional[str] = Query(default=None),
) -> dict[str, Any]:
    init_db()
    return query_macro(region=region, income_group=income_group)


@app.post("/api/score")
def score_profile(req: ScoreRequest) -> dict[str, Any]:
    try:
        result = predict_dual_score(req.credit, req.consumption)
        if req.save_history:
            init_db()
            saved = save_assessment(req.profile_label, req.credit, req.consumption, result)
            result["saved_assessment_id"] = saved["id"]
        return result
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Scoring failed: {exc}") from exc


@app.post("/api/simulate")
def simulate_profile(req: SimulateRequest) -> dict[str, Any]:
    try:
        return simulate_waste_linked_impact(
            req.credit,
            req.consumption,
            waste_cut_pct=req.waste_cut_pct,
            cashflow_stabilization_pct=req.cashflow_stabilization_pct,
            horizon_months=req.horizon_months,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Simulation failed: {exc}") from exc


@app.get("/api/assessments")
def get_assessments(limit: int = Query(default=25, ge=1, le=100)) -> dict[str, Any]:
    init_db()
    items = list_assessments(limit=limit)
    return {"count": len(items), "items": items}


@app.delete("/api/assessments/{assessment_id}")
def remove_assessment(assessment_id: int) -> dict[str, Any]:
    init_db()
    deleted = delete_assessment(assessment_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Assessment {assessment_id} not found.")
    return {"deleted": True, "id": assessment_id}


if os.path.isdir(FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
