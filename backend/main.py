"""FastAPI backend serving FinCycle calibrated ML models, SHAP explanations, simulator, and SQLite DB + Auth."""

from __future__ import annotations

import json
import os
import sys
from contextlib import asynccontextmanager
from typing import Any, Optional

from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(CURRENT_DIR)
ML_DIR = os.path.join(ROOT_DIR, "Machine Learning")
for _p in (CURRENT_DIR, ML_DIR):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from db import (
    authenticate_user,
    delete_assessment,
    get_demo_accounts,
    get_user_by_token,
    init_db,
    list_assessments,
    logout_session,
    query_macro,
    register_user,
    save_assessment,
    update_user_profile,
)
from predict_fincycle import (
    ARTIFACT_DIR,
    get_merchant_sectors,
    get_presets,
    load_bundles,
    predict_dual_score,
    simulate_waste_linked_impact,
)

METRICS_JSON = os.path.join(ARTIFACT_DIR, "metrics_summary.json")
FAIRNESS_JSON = os.path.join(ARTIFACT_DIR, "fairness_summary.json")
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
    version="1.2.0",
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


def _extract_bearer(authorization: str | None) -> str | None:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return authorization.strip()


class RegisterRequest(BaseModel):
    email: str
    password: str = Field(min_length=4)
    full_name: str = Field(default="FinCycle Merchant")
    business_name: str = Field(default="Independent Enterprise")
    role: str = Field(default="Small Merchant")
    city_tier: str = Field(default="Tier_2")
    default_preset: str = Field(default="borderline_trader")
    waste_reduction_goal_pct: int = Field(default=50, ge=5, le=95)


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    business_name: Optional[str] = None
    role: Optional[str] = None
    city_tier: Optional[str] = None
    default_preset: Optional[str] = None
    waste_reduction_goal_pct: Optional[int] = Field(default=None, ge=5, le=95)
    avatar_color: Optional[str] = None


class ScoreRequest(BaseModel):
    credit: dict[str, Any] = Field(default_factory=dict)
    consumption: dict[str, Any] = Field(default_factory=dict)
    profile_label: str = Field(default="Custom Merchant Profile")
    save_history: bool = Field(default=False)
    merchant_sector: str = Field(default="auto")


class SimulateRequest(BaseModel):
    credit: dict[str, Any] = Field(default_factory=dict)
    consumption: dict[str, Any] = Field(default_factory=dict)
    waste_cut_pct: float = Field(default=50.0, ge=0.0, le=100.0)
    cashflow_stabilization_pct: float = Field(default=50.0, ge=0.0, le=100.0)
    horizon_months: int = Field(default=6, ge=1, le=24)
    merchant_sector: str = Field(default="auto")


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


@app.get("/api/auth/demo-accounts")
def auth_demo_accounts() -> dict[str, Any]:
    init_db()
    return {"accounts": get_demo_accounts()}


@app.post("/api/auth/register")
def auth_register(req: RegisterRequest) -> dict[str, Any]:
    init_db()
    try:
        return register_user(
            email=req.email,
            password=req.password,
            full_name=req.full_name,
            business_name=req.business_name,
            role=req.role,
            city_tier=req.city_tier,
            default_preset=req.default_preset,
            waste_reduction_goal_pct=req.waste_reduction_goal_pct,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/auth/login")
def auth_login(req: LoginRequest) -> dict[str, Any]:
    init_db()
    session = authenticate_user(req.email, req.password)
    if not session:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return session


@app.post("/api/auth/logout")
def auth_logout(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    token = _extract_bearer(authorization)
    if token:
        logout_session(token)
    return {"logged_out": True}


@app.get("/api/auth/me")
def auth_me(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    init_db()
    token = _extract_bearer(authorization)
    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Session expired or unauthenticated.")
    user_runs = list_assessments(limit=50, user_email=user["email"])
    return {"user": user, "assessments_count": len(user_runs), "recent_assessments": user_runs[:10]}


@app.put("/api/auth/profile")
def auth_update_profile(
    req: ProfileUpdateRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    init_db()
    token = _extract_bearer(authorization)
    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Sign in to update your profile.")
    updated = update_user_profile(user["email"], req.model_dump())
    return {"user": updated}


@app.get("/api/metrics")
def get_metrics() -> dict[str, Any]:
    if not os.path.exists(METRICS_JSON):
        raise HTTPException(status_code=404, detail="metrics_summary.json not found; run train_fincycle.py first.")
    with open(METRICS_JSON, "r", encoding="utf-8") as f:
        data = json.load(f)
    graph_files = sorted(os.listdir(GRAPH_DIR)) if os.path.isdir(GRAPH_DIR) else []
    data["graph_urls"] = [f"/api/graphs/{name}" for name in graph_files if name.endswith(".png")]
    return data


@app.get("/api/fairness")
def get_fairness() -> dict[str, Any]:
    if not os.path.exists(FAIRNESS_JSON):
        from fairness_analysis import compute_fairness_metrics

        return compute_fairness_metrics(save=True)
    with open(FAIRNESS_JSON, "r", encoding="utf-8") as f:
        return json.load(f)


@app.get("/api/presets")
def presets_and_options() -> dict[str, Any]:
    credit_b, sdg12_b = load_bundles()
    return {
        "presets": get_presets(),
        "merchant_sectors": get_merchant_sectors(),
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
def score_profile(
    req: ScoreRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    try:
        result = predict_dual_score(req.credit, req.consumption, merchant_sector=req.merchant_sector)
        if req.save_history:
            init_db()
            token = _extract_bearer(authorization)
            user = get_user_by_token(token)
            owner_email = user["email"] if user else "demo@fincycle.ai"
            saved = save_assessment(req.profile_label, req.credit, req.consumption, result, user_email=owner_email)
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
            merchant_sector=req.merchant_sector,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Simulation failed: {exc}") from exc


@app.get("/api/assessments")
def get_assessments(
    limit: int = Query(default=25, ge=1, le=100),
    mine_only: bool = Query(default=False),
    authorization: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    init_db()
    user_email: str | None = None
    if mine_only:
        user = get_user_by_token(_extract_bearer(authorization))
        if user:
            user_email = user["email"]
    items = list_assessments(limit=limit, user_email=user_email)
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
