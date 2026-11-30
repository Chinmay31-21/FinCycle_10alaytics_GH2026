"""Unified inference, SHAP explainability, and waste-linked credit simulator for FinCycle.

Both the FastAPI backend and any Python caller import this module directly so that
UI outputs, SHAP drivers, and simulator KPIs stay 100% synchronized with the saved
`.joblib` champion models.
"""

from __future__ import annotations

import os
import sys
from functools import lru_cache
from typing import Any

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from features import (
    CREDIT_FEATURE_LABELS,
    FIN_EXPENSE_COLS,
    engineer_credit_features,
    engineer_sdg12_features,
)

ARTIFACT_DIR = os.path.join(CURRENT_DIR, "artifacts")
MODEL_DIR = os.path.join(ARTIFACT_DIR, "models")


@lru_cache(maxsize=1)
def load_bundles() -> tuple[dict[str, Any], dict[str, Any]]:
    credit_bundle = joblib.load(os.path.join(MODEL_DIR, "credit_champion.joblib"))
    sdg12_bundle = joblib.load(os.path.join(MODEL_DIR, "sdg12_champion.joblib"))
    return credit_bundle, sdg12_bundle


def get_presets() -> dict[str, dict[str, Any]]:
    """Three realistic merchant/household presets grounded in dataset distributions."""
    return {
        "resilient_merchant": {
            "label": "Resilient Micro-Merchant",
            "description": "Consistent digital merchant inflows, low late payments, disciplined stock ordering.",
            "credit": {
                "Monthly_Income": 8500.0,
                "Credit_Score": 725,
                "Debt_To_Income_Ratio": 16.0,
                "Late_Payments_Last_2_Years": 0,
                "Loan_Amount": 45000.0,
                "Loan_Term_Months": 36,
                "Savings_Balance": 28000.0,
                "Checking_Balance": 9500.0,
                "Employment_Status": "Business Owner",
                "Loan_Purpose": "Business",
                "Collateral": "Yes",
                "Co_Applicant": "No",
                "Previous_Loan_Status": "Paid Off",
                "Existing_Loans": 1,
                "Credit_History_Years": 7.5,
                "Job_Experience_Years": 8,
                "Bank_Account_Age_Years": 6.5,
                "Region": "West",
            },
            "consumption": {
                "Income": 35000.0,
                "Age": 35,
                "Dependents": 2,
                "Occupation": "Self_Employed",
                "City_Tier": "Tier_2",
                "Rent": 7000.0,
                "Loan_Repayment": 2800.0,
                "Insurance": 1400.0,
                "Groceries": 4800.0,
                "Transport": 2000.0,
                "Eating_Out": 1100.0,
                "Entertainment": 900.0,
                "Utilities": 1800.0,
                "Healthcare": 1200.0,
                "Education": 1500.0,
                "Miscellaneous": 900.0,
            },
        },
        "borderline_trader": {
            "label": "Borderline Informal Trader",
            "description": "Growing sales but thin cash buffer and moderate over-ordering waste.",
            "credit": {
                "Monthly_Income": 6200.0,
                "Credit_Score": 675,
                "Debt_To_Income_Ratio": 22.0,
                "Late_Payments_Last_2_Years": 1,
                "Loan_Amount": 48000.0,
                "Loan_Term_Months": 36,
                "Savings_Balance": 12000.0,
                "Checking_Balance": 3500.0,
                "Employment_Status": "Self-Employed",
                "Loan_Purpose": "Business",
                "Collateral": "No",
                "Co_Applicant": "No",
                "Previous_Loan_Status": "Paid Off",
                "Existing_Loans": 1,
                "Credit_History_Years": 4.5,
                "Job_Experience_Years": 5,
                "Bank_Account_Age_Years": 4.0,
                "Region": "South",
            },
            "consumption": {
                "Income": 28000.0,
                "Age": 32,
                "Dependents": 2,
                "Occupation": "Self_Employed",
                "City_Tier": "Tier_2",
                "Rent": 6200.0,
                "Loan_Repayment": 3800.0,
                "Insurance": 900.0,
                "Groceries": 5600.0,
                "Transport": 2700.0,
                "Eating_Out": 2400.0,
                "Entertainment": 1600.0,
                "Utilities": 2400.0,
                "Healthcare": 1000.0,
                "Education": 1400.0,
                "Miscellaneous": 1700.0,
            },
        },
        "high_stress_merchant": {
            "label": "High-Stress Over-Orderer",
            "description": "High debt-to-income pressure, erratic bulk buying, and low emergency runway.",
            "credit": {
                "Monthly_Income": 3200.0,
                "Credit_Score": 545,
                "Debt_To_Income_Ratio": 46.0,
                "Late_Payments_Last_2_Years": 4,
                "Loan_Amount": 90000.0,
                "Loan_Term_Months": 24,
                "Savings_Balance": 1200.0,
                "Checking_Balance": 600.0,
                "Employment_Status": "Self-Employed",
                "Loan_Purpose": "Debt Consolidation",
                "Collateral": "No",
                "Co_Applicant": "No",
                "Previous_Loan_Status": "Defaulted",
                "Existing_Loans": 3,
                "Credit_History_Years": 2.5,
                "Job_Experience_Years": 3,
                "Bank_Account_Age_Years": 2.0,
                "Region": "Central",
            },
            "consumption": {
                "Income": 24000.0,
                "Age": 29,
                "Dependents": 3,
                "Occupation": "Self_Employed",
                "City_Tier": "Tier_3",
                "Rent": 5500.0,
                "Loan_Repayment": 5200.0,
                "Insurance": 600.0,
                "Groceries": 6400.0,
                "Transport": 3100.0,
                "Eating_Out": 2900.0,
                "Entertainment": 2100.0,
                "Utilities": 2900.0,
                "Healthcare": 1100.0,
                "Education": 1200.0,
                "Miscellaneous": 2200.0,
            },
        },
    }


def _prepare_credit_frame(credit_input: dict[str, Any], credit_bundle: dict[str, Any]) -> pd.DataFrame:
    row = dict(credit_bundle["defaults"])
    for key, val in credit_input.items():
        if val is not None:
            row[key] = val

    m_inc = max(1.0, float(row.get("Monthly_Income", 1.0)))
    if "Annual_Income" not in credit_input or credit_input.get("Annual_Income") is None:
        row["Annual_Income"] = m_inc * 12.0

    dti = float(row.get("Debt_To_Income_Ratio", 20.0))
    if "Monthly_Debt_Payment" not in credit_input or credit_input.get("Monthly_Debt_Payment") is None:
        row["Monthly_Debt_Payment"] = round(m_inc * (dti / 100.0), 2)
    if "Total_Liabilities" not in credit_input or credit_input.get("Total_Liabilities") is None:
        row["Total_Liabilities"] = round(float(row["Monthly_Debt_Payment"]) * 24.0 + float(row.get("Loan_Amount", 0.0)) * 0.35, 2)
    if "Total_Assets" not in credit_input or credit_input.get("Total_Assets") is None:
        row["Total_Assets"] = round(float(row.get("Savings_Balance", 0.0)) + float(row.get("Checking_Balance", 0.0)) + m_inc * 12.0, 2)

    raw_df = pd.DataFrame([row])
    feat_df = engineer_credit_features(raw_df)
    return feat_df[credit_bundle["features"]]


def _prepare_sdg12_frame(consumption_input: dict[str, Any], sdg12_bundle: dict[str, Any]) -> pd.DataFrame:
    row = dict(sdg12_bundle["defaults"])
    for key, val in consumption_input.items():
        if val is not None:
            row[key] = val

    raw_df = pd.DataFrame([row])
    feat_df = engineer_sdg12_features(raw_df)
    return feat_df[sdg12_bundle["features"]]


def _estimator_contribs(estimator: Any, X_trans: np.ndarray) -> np.ndarray:
    """Return 1D SHAP feature contribution vector (excluding bias) for a tree estimator."""
    if hasattr(estimator, "get_booster"):
        dmat = xgb.DMatrix(X_trans)
        contribs = estimator.get_booster().predict(dmat, pred_contribs=True)
        return np.asarray(contribs)[0, :-1]
    if hasattr(estimator, "predict"):
        try:
            contribs = estimator.predict(X_trans, pred_contrib=True)
            return np.asarray(contribs)[0, :-1]
        except TypeError:
            pass
    import shap

    explainer = shap.TreeExplainer(estimator)
    shap_raw = explainer.shap_values(X_trans)
    if isinstance(shap_raw, list):
        return np.asarray(shap_raw[1])[0]
    if getattr(shap_raw, "ndim", 2) == 3:
        return np.asarray(shap_raw)[0, :, 1]
    return np.asarray(shap_raw)[0]


def _compute_credit_shap(df_c: pd.DataFrame, credit_bundle: dict[str, Any], top_k: int = 8) -> list[dict[str, Any]]:
    """Compute exact TreeSHAP log-odds contributions (averaged over CV folds if calibrated)."""
    pipe = credit_bundle["model"]
    prep = pipe.named_steps["prep"]
    model_step = pipe.named_steps["model"]
    X_trans = prep.transform(df_c)
    feat_names = list(prep.get_feature_names_out())

    if hasattr(model_step, "calibrated_classifiers_") and model_step.calibrated_classifiers_:
        fold_vecs = [_estimator_contribs(cc.estimator, X_trans) for cc in model_step.calibrated_classifiers_]
        shap_vec = np.mean(fold_vecs, axis=0)
    else:
        shap_vec = _estimator_contribs(model_step, X_trans)

    cat_cols = credit_bundle["cat_cols"]
    num_cols = credit_bundle["num_cols"]

    grouped: dict[str, float] = {}
    for fname, sval in zip(feat_names, shap_vec):
        orig = None
        if fname.startswith("num__"):
            candidate = fname[len("num__") :]
            if candidate in num_cols:
                orig = candidate
        elif fname.startswith("cat__"):
            rest = fname[len("cat__") :]
            for ccol in cat_cols:
                if rest.startswith(f"{ccol}_"):
                    orig = ccol
                    break
        if orig is not None:
            grouped[orig] = grouped.get(orig, 0.0) + float(sval)

    drivers = []
    for col, sval in grouped.items():
        raw_val = df_c.iloc[0][col]
        if isinstance(raw_val, (float, np.floating)):
            display_val = round(float(raw_val), 2)
        elif isinstance(raw_val, (int, np.integer)):
            display_val = int(raw_val)
        else:
            display_val = str(raw_val)

        drivers.append(
            {
                "feature": col,
                "label": CREDIT_FEATURE_LABELS.get(col, col),
                "value": display_val,
                "shap_impact": round(float(sval), 4),
                "direction": "positive" if sval >= 0 else "negative",
            }
        )

    drivers.sort(key=lambda d: abs(d["shap_impact"]), reverse=True)
    return drivers[:top_k]


def _classify_pathway(prob: float, dti: float, sdg12_score: float) -> tuple[str, str]:
    if prob >= 0.65 and dti < 35 and sdg12_score >= 60:
        return (
            "Low Risk (Formal Green Ready)",
            "Eligible for Formal Green Working Capital / Lower-APR Credit",
        )
    if prob >= 0.65 and dti < 40:
        return (
            "Low Risk (Formal Ready — Waste Optimization Upside)",
            "Eligible for Formal Working Capital; cut waste to unlock Green APR discount",
        )
    if prob >= 0.40:
        return (
            "Moderate Risk (Bridge Tier)",
            "Borderline — Cash-Flow Stabilization & Waste-Reduction Bridge Recommended",
        )
    return (
        "High Stress (Relief Priority)",
        "High Stress — Route to Structured Debt Relief & Consumption Waste Reduction First",
    )


WASTE_INPUT_COL_BY_LABEL = {
    "Groceries & Perishables": "Groceries",
    "Utilities & Energy": "Utilities",
    "Transport & Logistics": "Transport",
    "Eating Out / Discretionary Food": "Eating_Out",
    "Entertainment": "Entertainment",
    "Miscellaneous Leakage": "Miscellaneous",
}


def _personalized_waste_breakdown(
    df_h: pd.DataFrame,
    monthly_waste: float,
    prior_shares: dict[str, float],
) -> list[dict[str, Any]]:
    """Allocate predicted monthly waste across categories weighted by user spend and dataset priors."""
    row = df_h.iloc[0]
    raw_weights: dict[str, float] = {}
    for cat_label, prior in prior_shares.items():
        input_col = WASTE_INPUT_COL_BY_LABEL.get(cat_label)
        spend = max(0.0, float(row[input_col])) if input_col and input_col in row.index else 0.0
        raw_weights[cat_label] = spend * (0.4 + float(prior))

    total_weight = sum(raw_weights.values())
    if total_weight <= 0.0:
        norm_shares = {k: float(v) for k, v in prior_shares.items()}
        norm_total = sum(norm_shares.values()) or 1.0
        norm_shares = {k: v / norm_total for k, v in norm_shares.items()}
    else:
        norm_shares = {k: w / total_weight for k, w in raw_weights.items()}

    breakdown = [
        {
            "category": cat_label,
            "share_pct": round(share * 100.0, 1),
            "estimated_monthly_waste": round(monthly_waste * share, 2),
        }
        for cat_label, share in norm_shares.items()
    ]
    breakdown.sort(key=lambda x: x["estimated_monthly_waste"], reverse=True)
    return breakdown


_SHAP_ACTION_MAP = {
    "Debt_To_Income_Ratio": "Redirect recovered monthly waste toward paying down high-interest obligations before taking new credit.",
    "Monthly_Debt_Payment": "Lower monthly debt service commitments using freed cash flow from consumption cuts.",
    "Total_Liabilities": "Reduce total outstanding liabilities gradually before scaling working-capital credit.",
    "Late_Payments_Last_2_Years": "Eliminate missed/late repayments by automating weekly digital bill reminders.",
    "Credit_Score": "Build 3–6 months of on-time digital payment history to lift formal credit standing.",
    "Previous_Loan_Status": "Use a smaller supplier or micro-bridge facility to rebuild formal repayment history.",
    "Liquidity_Months": "Channel monthly waste savings directly into liquid emergency reserves.",
    "Savings_Balance": "Top up savings reserves monthly to extend emergency cash runway.",
    "Checking_Balance": "Maintain a steadier operating checking balance across ordering cycles.",
    "Loan_To_Annual_Income": "Right-size your initial loan request closer to 3–4× monthly income to improve approval odds.",
    "Loan_Amount": "Start with a smaller working-capital tranche and graduate upward after on-time repayment.",
}


def _build_action_plan(
    df_c: pd.DataFrame,
    shap_drivers: list[dict[str, Any]],
    category_breakdown: list[dict[str, Any]],
    approval_prob: float,
    sdg12_score: float,
    monthly_waste: float,
) -> list[dict[str, str]]:
    """Translate SHAP drivers, personalized waste categories, and runway into plain-language steps."""
    plan: list[dict[str, str]] = []

    top_cat = category_breakdown[0] if category_breakdown else None
    if top_cat and top_cat["estimated_monthly_waste"] > 0:
        half_cut = round(top_cat["estimated_monthly_waste"] * 0.5, 0)
        plan.append(
            {
                "tag": "SDG 12 Waste Target",
                "tone": "green",
                "title": f"Trim {top_cat['category']} ({top_cat['share_pct']}% of leakage)",
                "detail": (
                    f"Cutting just 50% of recoverable waste in {top_cat['category']} frees ~{half_cut:,.0f}/mo "
                    f"({half_cut * 12:,.0f}/yr) out of {monthly_waste:,.0f}/mo total estimated leakage."
                ),
            }
        )

    neg_drivers = [d for d in shap_drivers if d.get("direction") == "negative"]
    if neg_drivers:
        top_neg = neg_drivers[0]
        advice = _SHAP_ACTION_MAP.get(
            top_neg["feature"],
            "Stabilize cash-flow consistency and lower debt pressure before applying.",
        )
        plan.append(
            {
                "tag": "Primary Credit Bottleneck",
                "tone": "red" if approval_prob < 0.40 else "orange",
                "title": f"Address {top_neg['label']} ({top_neg['value']})",
                "detail": advice,
            }
        )
    else:
        plan.append(
            {
                "tag": "Credit Strength",
                "tone": "blue",
                "title": "Maintain clean repayment & low leverage",
                "detail": "Your credit drivers are net positive; keep on-time digital repayments to preserve low-APR eligibility.",
            }
        )

    runway = float(df_c.iloc[0]["Liquidity_Months"])
    if runway < 2.0:
        plan.append(
            {
                "tag": "Resilience Buffer",
                "tone": "orange",
                "title": f"Build emergency runway from {runway:.1f} to 2.0+ months",
                "detail": "Reaching a 2-month cash buffer aligns with Global Findex resilience benchmarks and strengthens formal lender confidence.",
            }
        )
    elif approval_prob < 0.65 or sdg12_score < 60:
        plan.append(
            {
                "tag": "Green APR Unlock",
                "tone": "blue",
                "title": "Target 65%+ Credit Readiness & 60+ SDG 12 Score",
                "detail": "Use the Impact Simulator tab to test how a 50% waste cut over 6 months transitions your profile into Low Risk (Formal Green Ready).",
            }
        )
    else:
        plan.append(
            {
                "tag": "Formal Ready",
                "tone": "green",
                "title": f"Strong {runway:.1f}-month cash buffer",
                "detail": "Profile qualifies for Formal Green Working Capital; continue tracking monthly waste recovery in SQLite.",
            }
        )

    return plan


def predict_dual_score(
    credit_input: dict[str, Any],
    consumption_input: dict[str, Any],
) -> dict[str, Any]:
    """Run Model A + Model B + SHAP attribution on a single user profile."""
    credit_bundle, sdg12_bundle = load_bundles()

    df_c = _prepare_credit_frame(credit_input, credit_bundle)
    df_h = _prepare_sdg12_frame(consumption_input, sdg12_bundle)

    approval_prob = float(credit_bundle["model"].predict_proba(df_c)[0][1])
    monthly_waste = max(0.0, float(sdg12_bundle["model"].predict(df_h)[0]))

    h_inc = max(1.0, float(df_h.iloc[0]["Income"]))
    waste_pct_of_income = (monthly_waste / h_inc) * 100.0
    sdg12_score = round(max(0.0, min(100.0, 100.0 - waste_pct_of_income * 4.5)), 1)

    dti = float(df_c.iloc[0]["Debt_To_Income_Ratio"])
    liquidity_months = float(df_c.iloc[0]["Liquidity_Months"])
    risk_tier, pathway = _classify_pathway(approval_prob, dti, sdg12_score)

    category_breakdown = _personalized_waste_breakdown(
        df_h, monthly_waste, sdg12_bundle["waste_category_shares"]
    )

    shap_drivers = _compute_credit_shap(df_c, credit_bundle, top_k=8)
    action_plan = _build_action_plan(
        df_c, shap_drivers, category_breakdown, approval_prob, sdg12_score, monthly_waste
    )

    return {
        "formal_credit_readiness_pct": round(approval_prob * 100.0, 2),
        "risk_tier": risk_tier,
        "recommended_pathway": pathway,
        "sdg12_efficiency_score": sdg12_score,
        "predicted_monthly_waste_savings": round(monthly_waste, 2),
        "predicted_annual_waste_savings": round(monthly_waste * 12.0, 2),
        "waste_pct_of_income": round(waste_pct_of_income, 2),
        "emergency_runway_months": round(liquidity_months, 2),
        "expense_to_income_pct": round(float(df_h.iloc[0]["Expense_Ratio"]) * 100.0, 2),
        "category_waste_breakdown": category_breakdown,
        "shap_drivers": shap_drivers,
        "action_plan": action_plan,
        "model_families": {
            "credit": credit_bundle["model_family"],
            "credit_calibration": credit_bundle.get("calibration_method", "Uncalibrated"),
            "sdg12": sdg12_bundle["model_family"],
        },
    }


def _run_single_simulation(
    credit_input: dict[str, Any],
    consumption_input: dict[str, Any],
    baseline: dict[str, Any],
    waste_cut_pct: float,
    cashflow_stabilization_pct: float,
    horizon_months: int,
) -> dict[str, Any]:
    credit_bundle, _ = load_bundles()
    base_c = _prepare_credit_frame(credit_input, credit_bundle).iloc[0].to_dict()
    base_h = dict(consumption_input)

    # Scale-consistent monthly cash recovered in credit model currency
    waste_rate = baseline["waste_pct_of_income"] / 100.0
    credit_m_inc = max(1.0, float(base_c["Monthly_Income"]))
    recovered_monthly_credit = credit_m_inc * waste_rate * (waste_cut_pct / 100.0)
    added_savings = recovered_monthly_credit * float(horizon_months)

    # Apply waste-linked liquidity boost + debt-pressure relief
    sim_c = dict(credit_input)
    sim_c["Savings_Balance"] = float(base_c["Savings_Balance"]) + added_savings
    dti_relief_pts = min(float(base_c["Debt_To_Income_Ratio"]) * 0.35, (recovered_monthly_credit / credit_m_inc) * 100.0 * 1.5)
    sim_c["Debt_To_Income_Ratio"] = max(2.0, float(base_c["Debt_To_Income_Ratio"]) - dti_relief_pts)
    sim_c["Monthly_Debt_Payment"] = round(credit_m_inc * (sim_c["Debt_To_Income_Ratio"] / 100.0), 2)

    # Cash-flow stabilization reduces erratic late payments
    orig_late = int(round(float(base_c["Late_Payments_Last_2_Years"])))
    if cashflow_stabilization_pct >= 60 and orig_late > 0:
        sim_c["Late_Payments_Last_2_Years"] = max(0, int(round(orig_late * (1.0 - cashflow_stabilization_pct / 100.0))))
    elif cashflow_stabilization_pct >= 25 and orig_late > 1:
        sim_c["Late_Payments_Last_2_Years"] = max(0, orig_late - 1)

    # Also apply proportional reduction in discretionary spending for Model B re-score
    cut_factor = 1.0 - (waste_cut_pct / 100.0) * 0.35
    for col in ["Groceries", "Transport", "Eating_Out", "Entertainment", "Utilities", "Miscellaneous"]:
        if col in base_h and base_h[col] is not None:
            base_h[col] = round(float(base_h[col]) * cut_factor, 2)

    after = predict_dual_score(sim_c, base_h)
    monthly_waste_avoided = round(baseline["predicted_monthly_waste_savings"] * (waste_cut_pct / 100.0), 2)

    return {
        "waste_cut_pct": waste_cut_pct,
        "cashflow_stabilization_pct": cashflow_stabilization_pct,
        "horizon_months": horizon_months,
        "credit_readiness_pct": after["formal_credit_readiness_pct"],
        "credit_uplift_pts": round(after["formal_credit_readiness_pct"] - baseline["formal_credit_readiness_pct"], 2),
        "sdg12_efficiency_score": after["sdg12_efficiency_score"],
        "emergency_runway_months": after["emergency_runway_months"],
        "runway_gain_months": round(after["emergency_runway_months"] - baseline["emergency_runway_months"], 2),
        "monthly_waste_avoided": monthly_waste_avoided,
        "annual_waste_avoided": round(monthly_waste_avoided * 12.0, 2),
        "projected_remaining_monthly_waste": round(max(0.0, baseline["predicted_monthly_waste_savings"] - monthly_waste_avoided), 2),
        "recommended_pathway": after["recommended_pathway"],
        "risk_tier": after["risk_tier"],
    }


def simulate_waste_linked_impact(
    credit_input: dict[str, Any],
    consumption_input: dict[str, Any],
    waste_cut_pct: float = 50.0,
    cashflow_stabilization_pct: float = 50.0,
    horizon_months: int = 6,
) -> dict[str, Any]:
    """Simulate before/after dual scores plus Low/Base/High scenarios (tagged Simulated)."""
    baseline = predict_dual_score(credit_input, consumption_input)
    selected = _run_single_simulation(
        credit_input,
        consumption_input,
        baseline,
        waste_cut_pct=waste_cut_pct,
        cashflow_stabilization_pct=cashflow_stabilization_pct,
        horizon_months=horizon_months,
    )

    scenarios = {
        "low": _run_single_simulation(credit_input, consumption_input, baseline, 25.0, 25.0, 3),
        "base": _run_single_simulation(credit_input, consumption_input, baseline, 50.0, 50.0, 6),
        "high": _run_single_simulation(credit_input, consumption_input, baseline, 75.0, 75.0, 12),
    }

    return {
        "simulated": True,
        "assumptions": [
            "Recovered consumption waste accumulates into cash savings over the selected horizon.",
            "Freed monthly cash reduces effective debt-to-income pressure (capped at 35% relative DTI relief).",
            "Cash-flow stabilization reduces missed/late payment incidents from erratic ordering cycles.",
        ],
        "baseline": baseline,
        "simulated_outcome": selected,
        "kpi_ranges": scenarios,
    }
