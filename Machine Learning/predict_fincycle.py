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

# Uniform table parameterizing sector weighting, operational interpretation, and payment-rail observability.
MERCHANT_SECTORS: dict[str, dict[str, Any]] = {
    "auto": {
        "label": "Balanced / General Merchant",
        "inference_basis": "Peer-cohort consumption efficiency (XGBoost R² = 0.87) weighted by actual category spend.",
        "weights": {},
        "meanings": {
            "Groceries & Perishables": "Inventory over-ordering & perishable spoilage exposure",
            "Utilities & Energy": "Cold-chain / shop power & connectivity overhead leakage",
            "Transport & Logistics": "Frequent split-order restock trips & freight surcharges",
            "Eating Out / Discretionary Food": "Unplanned cash-drawer / personal draw leakage",
            "Entertainment": "Non-working-capital discretionary outflows",
            "Miscellaneous Leakage": "Unreconciled fees, shrink & ad-hoc petty cash",
        },
        "rail_signals": {
            "Groceries & Perishables": "Wholesale supplier debits vs. 7-day sales velocity",
            "Utilities & Energy": "Monthly utility / generator bill-pay spikes vs. revenue",
            "Transport & Logistics": "High-frequency micro-transfers to logistics / fuel vendors",
            "Eating Out / Discretionary Food": "Small-ticket off-hours wallet transfers from business till",
            "Entertainment": "Personal lifestyle debits mixed into merchant wallet",
            "Miscellaneous Leakage": "Unclassified cash-out & P2P fee clusters",
        },
    },
    "perishable_food": {
        "label": "Perishable Food & Fresh Grocer",
        "inference_basis": "Weights spoilage risk & cold-chain power from erratic restock bursts vs. steady turnover.",
        "weights": {
            "Groceries & Perishables": 1.35,
            "Utilities & Energy": 1.2,
            "Transport & Logistics": 1.05,
        },
        "meanings": {
            "Groceries & Perishables": "Fresh produce / dairy spoilage & end-of-week markdown loss",
            "Utilities & Energy": "Refrigeration & cold-storage power continuity waste",
            "Transport & Logistics": "Emergency market runs & broken cold-chain spoilage",
            "Eating Out / Discretionary Food": "Owner till draws & unpriced counter spoilage",
            "Entertainment": "Non-operating leisure draws from daily receipts",
            "Miscellaneous Leakage": "Packaging waste & informal middleman fees",
        },
        "rail_signals": {
            "Groceries & Perishables": "Large erratic market settlement bursts without smoothing credit",
            "Utilities & Energy": "Prepaid meter / diesel generator top-up volatility",
            "Transport & Logistics": "Repeated morning wholesale dispatch payments",
            "Eating Out / Discretionary Food": "Daily micro-withdrawals from merchant till",
            "Entertainment": "Non-inventory personal wallet spend",
            "Miscellaneous Leakage": "Crates, ice, & cash-handling fee leakage",
        },
    },
    "non_perishable_retail": {
        "label": "General Retail & Non-Perishable",
        "inference_basis": "Reframes waste from food spoilage into dead-stock working-capital lockup & urgent restock premiums.",
        "weights": {
            "Groceries & Perishables": 1.15,
            "Transport & Logistics": 1.3,
            "Miscellaneous Leakage": 1.25,
            "Utilities & Energy": 1.1,
        },
        "display_labels": {
            "Groceries & Perishables": "Inventory / Dead-Stock Lockup",
            "Utilities & Energy": "Store Power & POS Overhead",
            "Transport & Logistics": "Split-Order Freight & Restock",
            "Eating Out / Discretionary Food": "Co-Mingled Till Draws",
            "Entertainment": "Non-Operating Personal Drain",
            "Miscellaneous Leakage": "Shrinkage & Supplier Fees",
        },
        "meanings": {
            "Groceries & Perishables": "Slow-moving / dead-stock inventory capital lockup",
            "Utilities & Energy": "Shop floor lighting, POS & storage overhead inefficiency",
            "Transport & Logistics": "Urgent split-order courier fees from buying in tiny lots",
            "Eating Out / Discretionary Food": "Personal draws co-mingled with business working capital",
            "Entertainment": "Non-productive discretionary cash drain",
            "Miscellaneous Leakage": "Shrinkage, returns & high-fee cash/informal credit costs",
        },
        "rail_signals": {
            "Groceries & Perishables": "Lumpy distributor invoices with long gaps between sales cycles",
            "Utilities & Energy": "Fixed shop power & telecom cost relative to gross margin",
            "Transport & Logistics": "Fragmented shipping / boda-boda delivery fees per restock",
            "Eating Out / Discretionary Food": "Unseparated owner drawings via merchant QR/wallet",
            "Entertainment": "Discretionary personal spend inside merchant float",
            "Miscellaneous Leakage": "Supplier late-payment surcharges & cash-out commissions",
        },
    },
    "transport_service": {
        "label": "Transport, Artisan & Service",
        "inference_basis": "Prioritizes fuel deadhead, equipment downtime energy & fragmented parts purchasing.",
        "weights": {
            "Transport & Logistics": 1.4,
            "Utilities & Energy": 1.2,
            "Miscellaneous Leakage": 1.2,
            "Groceries & Perishables": 0.7,
        },
        "display_labels": {
            "Groceries & Perishables": "Job-Site Supplies & Spares",
            "Utilities & Energy": "Workshop Power & Idle Draw",
            "Transport & Logistics": "Fuel Deadhead & Dispatch",
            "Eating Out / Discretionary Food": "Shift Float Leakage",
            "Entertainment": "Off-Shift Personal Draw",
            "Miscellaneous Leakage": "Brokerage, Tolls & Penalty Fees",
        },
        "meanings": {
            "Groceries & Perishables": "Consumable supplies & job-site pantry over-purchasing",
            "Utilities & Energy": "Workshop power, charging & compressor idle waste",
            "Transport & Logistics": "Fuel deadhead mileage & unbundled parts pickup trips",
            "Eating Out / Discretionary Food": "Between-shift meals paid out of daily cash float",
            "Entertainment": "Discretionary leisure spend during peak cash weeks",
            "Miscellaneous Leakage": "Brokerage commissions, tolls & emergency repair premiums",
        },
        "rail_signals": {
            "Groceries & Perishables": "Ad-hoc supply purchases vs. scheduled job invoices",
            "Utilities & Energy": "Workshop utility bills relative to active billing days",
            "Transport & Logistics": "Fuel station + spare-parts debit frequency vs. trip receipts",
            "Eating Out / Discretionary Food": "Mid-day mobile-money transfers outside supply hours",
            "Entertainment": "Off-shift discretionary wallet transfers",
            "Miscellaneous Leakage": "Aggregator platform fees & unplanned cash penalties",
        },
    },
}


def get_merchant_sectors() -> list[dict[str, str]]:
    """Return supported merchant sector lenses for UI selectors."""
    return [
        {"key": k, "label": v["label"], "inference_basis": v["inference_basis"]}
        for k, v in MERCHANT_SECTORS.items()
    ]


def _resolve_sector(merchant_sector: str | None) -> tuple[str, dict[str, Any]]:
    key = merchant_sector if merchant_sector in MERCHANT_SECTORS else "auto"
    return key, MERCHANT_SECTORS[key]


def _personalized_waste_breakdown(
    df_h: pd.DataFrame,
    monthly_waste: float,
    prior_shares: dict[str, float],
    sector_meta: dict[str, Any],
) -> list[dict[str, Any]]:
    """Allocate predicted monthly waste across categories weighted by spend, priors, and merchant sector."""
    row = df_h.iloc[0]
    sector_weights = sector_meta.get("weights", {})
    raw_weights: dict[str, float] = {}
    for cat_label, prior in prior_shares.items():
        input_col = WASTE_INPUT_COL_BY_LABEL.get(cat_label)
        spend = max(0.0, float(row[input_col])) if input_col and input_col in row.index else 0.0
        sector_mult = float(sector_weights.get(cat_label, 1.0))
        raw_weights[cat_label] = spend * (0.4 + float(prior)) * sector_mult

    total_weight = sum(raw_weights.values())
    if total_weight <= 0.0:
        norm_shares = {k: float(v) for k, v in prior_shares.items()}
        norm_total = sum(norm_shares.values()) or 1.0
        norm_shares = {k: v / norm_total for k, v in norm_shares.items()}
    else:
        norm_shares = {k: w / total_weight for k, w in raw_weights.items()}

    meanings = sector_meta.get("meanings", {})
    rail_signals = sector_meta.get("rail_signals", {})
    display_labels = sector_meta.get("display_labels", {})
    breakdown = [
        {
            "category": cat_label,
            "display_category": display_labels.get(cat_label, cat_label),
            "share_pct": round(share * 100.0, 1),
            "estimated_monthly_waste": round(monthly_waste * share, 2),
            "operational_meaning": meanings.get(cat_label, ""),
            "payment_rail_signal": rail_signals.get(cat_label, ""),
        }
        for cat_label, share in norm_shares.items()
    ]
    breakdown.sort(key=lambda x: x["estimated_monthly_waste"], reverse=True)
    return breakdown


def _compute_waste_observability(
    df_h: pd.DataFrame,
    sector_key: str,
    sector_meta: dict[str, Any],
    category_breakdown: list[dict[str, Any]],
) -> dict[str, Any]:
    """Build payment-rail waste observability explanation and empirical peer-cohort anti-gaming audit."""
    disc_share_pct = round(float(df_h.iloc[0]["Discretionary_Share"]) * 100.0, 1)
    # Empirical quantiles from Datasets/data.csv (20,000 profiles): p05=30.0%, p25=32.3%, p50=34.0%, p75=35.8%
    if disc_share_pct < 20.0:
        anti_status = "Audit Flag: Under-Reported Outflows"
        anti_tone = "red"
        anti_detail = (
            f"Reported variable spend ({disc_share_pct}% of income) sits far below the 20,000-profile 5th percentile "
            "(30.0%). Lender must verify against actual bank/mobile-money settlement debits before unlocking Green APR."
        )
    elif disc_share_pct > 48.0:
        anti_status = "Elevated Spend Intensity (Leakage Risk)"
        anti_tone = "orange"
        anti_detail = (
            f"Variable spend ({disc_share_pct}% of income) exceeds the empirical cohort upper quartile (35.8%), "
            "signaling erratic bulk-buying or fee leakage that rewards structured stabilization."
        )
    else:
        anti_status = "Normal (Matches Peer Cohort Band)"
        anti_tone = "green"
        anti_detail = (
            f"Reported variable spend ({disc_share_pct}% of income) sits plausibly near the empirical cohort "
            "band (30.0% p05 – 35.8% p75); low suspicion of self-report suppression."
        )

    return {
        "sector_key": sector_key,
        "sector_label": sector_meta["label"],
        "inference_basis": sector_meta["inference_basis"],
        "reported_discretionary_pct": disc_share_pct,
        "cohort_expected_band_pct": [32.3, 35.8],
        "cohort_p05_floor_pct": 30.0,
        "anti_gaming_status": anti_status,
        "anti_gaming_tone": anti_tone,
        "anti_gaming_detail": anti_detail,
        "payment_rail_proxies": [
            {
                "category": item.get("display_category", item["category"]),
                "operational_meaning": item["operational_meaning"],
                "payment_rail_signal": item["payment_rail_signal"],
            }
            for item in category_breakdown[:4]
        ],
    }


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
    waste_observability: dict[str, Any] | None = None,
) -> list[dict[str, str]]:
    """Translate SHAP drivers, personalized waste categories, and runway into plain-language steps."""
    plan: list[dict[str, str]] = []

    top_cat = category_breakdown[0] if category_breakdown else None
    if top_cat and top_cat["estimated_monthly_waste"] > 0:
        half_cut = round(top_cat["estimated_monthly_waste"] * 0.5, 0)
        cat_name = top_cat.get("display_category", top_cat["category"])
        meaning_hint = top_cat.get("operational_meaning") or "recoverable consumption leakage"
        plan.append(
            {
                "tag": "SDG 12 Waste Target",
                "tone": "green",
                "title": f"Trim {cat_name} ({top_cat['share_pct']}% of leakage)",
                "detail": (
                    f"Targets {meaning_hint.lower()}. Cutting 50% of recoverable waste frees ~{half_cut:,.0f}/mo "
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

    if waste_observability and waste_observability.get("anti_gaming_tone") == "red":
        plan.append(
            {
                "tag": "Anti-Gaming Verification",
                "tone": "red",
                "title": "Reconcile low self-reported outflows via payment rails",
                "detail": waste_observability["anti_gaming_detail"],
            }
        )
    else:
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


def _predict_credit_prob_pct(credit_input: dict[str, Any], credit_bundle: dict[str, Any]) -> float:
    df_c = _prepare_credit_frame(credit_input, credit_bundle)
    return float(credit_bundle["model"].predict_proba(df_c)[0][1]) * 100.0


def predict_dual_score(
    credit_input: dict[str, Any],
    consumption_input: dict[str, Any],
    merchant_sector: str = "auto",
) -> dict[str, Any]:
    """Run Model A + Model B + SHAP attribution + observability audit on a single user profile."""
    credit_bundle, sdg12_bundle = load_bundles()
    sector_key, sector_meta = _resolve_sector(merchant_sector)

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
        df_h, monthly_waste, sdg12_bundle["waste_category_shares"], sector_meta
    )
    waste_observability = _compute_waste_observability(
        df_h, sector_key, sector_meta, category_breakdown
    )

    shap_drivers = _compute_credit_shap(df_c, credit_bundle, top_k=8)
    action_plan = _build_action_plan(
        df_c,
        shap_drivers,
        category_breakdown,
        approval_prob,
        sdg12_score,
        monthly_waste,
        waste_observability=waste_observability,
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
        "merchant_sector": sector_key,
        "merchant_sector_label": sector_meta["label"],
        "waste_observability": waste_observability,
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
    merchant_sector: str = "auto",
) -> dict[str, Any]:
    credit_bundle, sdg12_bundle = load_bundles()
    base_c = _prepare_credit_frame(credit_input, credit_bundle).iloc[0].to_dict()
    df_h_base = _prepare_sdg12_frame(consumption_input, sdg12_bundle)
    h_inc = max(1.0, float(df_h_base.iloc[0]["Income"]))

    # Scale-consistent monthly cash recovered in credit model currency
    waste_rate = baseline["waste_pct_of_income"] / 100.0
    credit_m_inc = max(1.0, float(base_c["Monthly_Income"]))
    recovered_monthly_credit = credit_m_inc * waste_rate * (waste_cut_pct / 100.0)
    added_savings = recovered_monthly_credit * float(horizon_months)

    # Stage 1 (Empirical ML Counterfactual): cash buffer accumulates from avoided waste only
    sim_liq = dict(credit_input)
    sim_liq["Savings_Balance"] = float(base_c["Savings_Balance"]) + added_savings
    liq_prob = _predict_credit_prob_pct(sim_liq, credit_bundle)

    # Stage 2 (+ Stated DTI Relief Pass-Through)
    sim_dti = dict(sim_liq)
    dti_relief_pts = min(
        float(base_c["Debt_To_Income_Ratio"]) * 0.35,
        (recovered_monthly_credit / credit_m_inc) * 100.0 * 1.5,
    )
    sim_dti["Debt_To_Income_Ratio"] = max(2.0, float(base_c["Debt_To_Income_Ratio"]) - dti_relief_pts)
    sim_dti["Monthly_Debt_Payment"] = round(credit_m_inc * (sim_dti["Debt_To_Income_Ratio"] / 100.0), 2)
    dti_prob = _predict_credit_prob_pct(sim_dti, credit_bundle)

    # Stage 3 (+ Behavioral Late-Payment Stabilization Pass-Through)
    sim_full = dict(sim_dti)
    orig_late = int(round(float(base_c["Late_Payments_Last_2_Years"])))
    if cashflow_stabilization_pct >= 60 and orig_late > 0:
        sim_full["Late_Payments_Last_2_Years"] = max(
            0, int(round(orig_late * (1.0 - cashflow_stabilization_pct / 100.0)))
        )
    elif cashflow_stabilization_pct >= 25 and orig_late > 1:
        sim_full["Late_Payments_Last_2_Years"] = max(0, orig_late - 1)
    full_prob = _predict_credit_prob_pct(sim_full, credit_bundle)

    sim_credit_df = _prepare_credit_frame(sim_full, credit_bundle)
    sim_runway = round(float(sim_credit_df.iloc[0]["Liquidity_Months"]), 2)
    sim_dti_val = float(sim_credit_df.iloc[0]["Debt_To_Income_Ratio"])

    # Compute post-intervention SDG 12 efficiency consistently from remaining uncaptured waste
    monthly_waste_avoided = round(baseline["predicted_monthly_waste_savings"] * (waste_cut_pct / 100.0), 2)
    remaining_waste = round(max(0.0, baseline["predicted_monthly_waste_savings"] - monthly_waste_avoided), 2)
    post_cut_waste_pct = (remaining_waste / h_inc) * 100.0
    sim_sdg12_score = round(max(0.0, min(100.0, 100.0 - post_cut_waste_pct * 4.5)), 1)
    sdg12_score_gain = round(sim_sdg12_score - baseline["sdg12_efficiency_score"], 1)

    # Also compute Model B residual reference on trimmed spend for full model auditability
    base_h = dict(consumption_input)
    cut_factor = 1.0 - (waste_cut_pct / 100.0) * 0.35
    for col in ["Groceries", "Transport", "Eating_Out", "Entertainment", "Utilities", "Miscellaneous"]:
        if col in base_h and base_h[col] is not None:
            base_h[col] = round(float(base_h[col]) * cut_factor, 2)
    df_h_after = _prepare_sdg12_frame(base_h, sdg12_bundle)
    model_b_residual_waste = round(max(0.0, float(sdg12_bundle["model"].predict(df_h_after)[0])), 2)

    risk_tier, pathway = _classify_pathway(full_prob / 100.0, sim_dti_val, sim_sdg12_score)
    base_prob = float(baseline["formal_credit_readiness_pct"])

    return {
        "waste_cut_pct": waste_cut_pct,
        "cashflow_stabilization_pct": cashflow_stabilization_pct,
        "horizon_months": horizon_months,
        "credit_readiness_pct": round(full_prob, 2),
        "credit_uplift_pts": round(full_prob - base_prob, 2),
        "sdg12_efficiency_score": sim_sdg12_score,
        "sdg12_score_gain": sdg12_score_gain,
        "emergency_runway_months": sim_runway,
        "runway_gain_months": round(sim_runway - baseline["emergency_runway_months"], 2),
        "monthly_waste_avoided": monthly_waste_avoided,
        "annual_waste_avoided": round(monthly_waste_avoided * 12.0, 2),
        "projected_remaining_monthly_waste": remaining_waste,
        "model_b_residual_waste": model_b_residual_waste,
        "uplift_decomposition": {
            "baseline_credit_pct": round(base_prob, 2),
            "liquidity_only_credit_pct": round(liq_prob, 2),
            "liquidity_plus_dti_pct": round(dti_prob, 2),
            "full_simulated_credit_pct": round(full_prob, 2),
            "liquidity_gain_pts": round(liq_prob - base_prob, 2),
            "dti_relief_gain_pts": round(dti_prob - liq_prob, 2),
            "stabilization_gain_pts": round(full_prob - dti_prob, 2),
        },
        "recommended_pathway": pathway,
        "risk_tier": risk_tier,
        "merchant_sector": merchant_sector,
    }


def simulate_waste_linked_impact(
    credit_input: dict[str, Any],
    consumption_input: dict[str, Any],
    waste_cut_pct: float = 50.0,
    cashflow_stabilization_pct: float = 50.0,
    horizon_months: int = 6,
    merchant_sector: str = "auto",
) -> dict[str, Any]:
    """Simulate before/after dual scores plus Low/Base/High scenarios (tagged Simulated)."""
    baseline = predict_dual_score(credit_input, consumption_input, merchant_sector=merchant_sector)
    selected = _run_single_simulation(
        credit_input,
        consumption_input,
        baseline,
        waste_cut_pct=waste_cut_pct,
        cashflow_stabilization_pct=cashflow_stabilization_pct,
        horizon_months=horizon_months,
        merchant_sector=merchant_sector,
    )

    scenarios = {
        "low": _run_single_simulation(credit_input, consumption_input, baseline, 25.0, 25.0, 3, merchant_sector),
        "base": _run_single_simulation(credit_input, consumption_input, baseline, 50.0, 50.0, 6, merchant_sector),
        "high": _run_single_simulation(credit_input, consumption_input, baseline, 75.0, 75.0, 12, merchant_sector),
    }

    return {
        "simulated": True,
        "assumptions": [
            "Stage 1 (Empirical ML Counterfactual): Recovered waste accumulates directly into liquid cash savings (Model A response with DTI & late payments fixed).",
            "Stage 2 (Policy Pass-Through): Freed monthly cash lowers effective DTI pressure (capped at 35% relative DTI relief).",
            "Stage 3 (Behavioral Assumption): Stabilized supplier cycles eliminate erratic missed/late payments when stabilization >= 25% / 60%.",
            "SDG 12 Score reflects post-cut remaining uncaptured waste as % of monthly income.",
        ],
        "baseline": baseline,
        "simulated_outcome": selected,
        "kpi_ranges": scenarios,
    }
