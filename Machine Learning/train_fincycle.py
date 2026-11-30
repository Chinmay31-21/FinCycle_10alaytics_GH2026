"""Train, benchmark (LightGBM vs. XGBoost), probability-calibrate, and export FinCycle models.

Uses strictly the real datasets in `Datasets/`:
  - Datasets/loan_approval_dataset.csv (30,000 rows) -> Model A (Calibrated Credit & Resilience)
  - Datasets/data.csv (20,000 rows)                  -> Model B (SDG 12 Consumption Waste)

Outputs saved to `Machine Learning/artifacts/`:
  - models/credit_champion.joblib
  - models/sdg12_champion.joblib
  - metrics_summary.json
  - graphs/*.png
"""

from __future__ import annotations

import json
import os
import sys
import warnings

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from lightgbm import LGBMClassifier, LGBMRegressor
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    classification_report,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    r2_score,
    roc_auc_score,
    root_mean_squared_error,
)
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler, StandardScaler
from xgboost import XGBClassifier, XGBRegressor

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(CURRENT_DIR)
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from features import (
    WASTE_CATEGORY_MAP,
    WASTE_TARGET_COLS,
    engineer_credit_features,
    engineer_sdg12_features,
)

warnings.filterwarnings("ignore")

ARTIFACT_DIR = os.path.join(CURRENT_DIR, "artifacts")
MODEL_DIR = os.path.join(ARTIFACT_DIR, "models")
GRAPH_DIR = os.path.join(ARTIFACT_DIR, "graphs")
for _d in (MODEL_DIR, GRAPH_DIR):
    os.makedirs(_d, exist_ok=True)


def _build_preprocessor(num_cols: list[str], cat_cols: list[str], scaler) -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", scaler)]), num_cols),
            (
                "cat",
                Pipeline(
                    [
                        ("imp", SimpleImputer(strategy="most_frequent")),
                        ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
                    ]
                ),
                cat_cols,
            ),
        ],
        verbose_feature_names_out=True,
    )


def _extract_metadata(df: pd.DataFrame, num_cols: list[str], cat_cols: list[str]) -> tuple[dict, dict, dict]:
    defaults: dict[str, float | str] = {}
    bounds: dict[str, dict[str, float]] = {}
    for c in num_cols:
        col_s = df[c].astype(float)
        defaults[c] = round(float(col_s.median()), 4)
        bounds[c] = {
            "min": round(float(col_s.min()), 2),
            "p25": round(float(col_s.quantile(0.25)), 2),
            "median": round(float(col_s.median()), 2),
            "p75": round(float(col_s.quantile(0.75)), 2),
            "max": round(float(col_s.max()), 2),
        }
    options: dict[str, list[str]] = {}
    for c in cat_cols:
        vals = sorted(df[c].dropna().astype(str).unique().tolist())
        options[c] = vals
        defaults[c] = str(df[c].mode().iloc[0])
    return defaults, options, bounds


def _expected_calibration_error(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10) -> float:
    """Compute Expected Calibration Error (ECE) across uniform probability bins."""
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    n = len(y_true)
    for lo, hi in zip(bins[:-1], bins[1:]):
        mask = (y_prob >= lo) & (y_prob < hi if hi < 1.0 else y_prob <= hi)
        if np.any(mask):
            ece += (np.sum(mask) / n) * abs(float(np.mean(y_true[mask])) - float(np.mean(y_prob[mask])))
    return round(float(ece), 4)


def train_credit_model(df_loan: pd.DataFrame) -> dict:
    """Train, benchmark LightGBM vs XGBoost, and calibrate Model A on 80/20 stratified split."""
    print("\n=== MODEL A: CREDIT & RESILIENCE CLASSIFIER (80/20 STRATIFIED + CALIBRATION) ===")
    X = engineer_credit_features(df_loan)
    y = (df_loan["Loan_Approved"].astype(str).str.strip() == "Approved").astype(int)

    cat_cols = X.select_dtypes(include=["object"]).columns.tolist()
    num_cols = [c for c in X.columns if c not in cat_cols]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    def make_xgb():
        return XGBClassifier(
            n_estimators=350,
            max_depth=5,
            learning_rate=0.04,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="logloss",
            random_state=42,
        )

    def make_lgbm():
        return LGBMClassifier(
            n_estimators=350,
            max_depth=6,
            learning_rate=0.04,
            num_leaves=31,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            verbose=-1,
        )

    base_benchmarks: dict[str, dict] = {}
    for name, est in (("LightGBM", make_lgbm()), ("XGBoost", make_xgb())):
        pipe = Pipeline([("prep", _build_preprocessor(num_cols, cat_cols, RobustScaler())), ("model", est)])
        pipe.fit(X_train, y_train)
        prob = pipe.predict_proba(X_test)[:, 1]
        pred = (prob >= 0.5).astype(int)
        base_benchmarks[name] = {
            "accuracy": round(float(accuracy_score(y_test, pred)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, prob)), 4),
            "pr_auc": round(float(average_precision_score(y_test, prob)), 4),
            "f1_score": round(float(f1_score(y_test, pred)), 4),
            "brier_score": round(float(brier_score_loss(y_test, prob)), 4),
            "ece": _expected_calibration_error(y_test.to_numpy(), prob),
        }
        print(f"  Raw {name}: {base_benchmarks[name]}")

    champion_family = max(base_benchmarks, key=lambda k: base_benchmarks[k]["roc_auc"])
    est_factory = make_xgb if champion_family == "XGBoost" else make_lgbm

    # Fit raw champion pipeline + 5-fold out-of-fold calibrated variants (sigmoid & isotonic)
    raw_pipe = Pipeline([("prep", _build_preprocessor(num_cols, cat_cols, RobustScaler())), ("model", est_factory())])
    raw_pipe.fit(X_train, y_train)
    raw_prob = raw_pipe.predict_proba(X_test)[:, 1]

    cal_variants: dict[str, tuple[str, Pipeline, np.ndarray]] = {
        "Uncalibrated": ("none", raw_pipe, raw_prob)
    }
    calibration_benchmarks: dict[str, dict] = {
        "Uncalibrated": base_benchmarks[champion_family]
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    for label, method in (("Platt Sigmoid", "sigmoid"), ("Isotonic", "isotonic")):
        cal_est = CalibratedClassifierCV(estimator=est_factory(), method=method, cv=cv, n_jobs=-1)
        cal_pipe = Pipeline([("prep", _build_preprocessor(num_cols, cat_cols, RobustScaler())), ("model", cal_est)])
        cal_pipe.fit(X_train, y_train)
        prob = cal_pipe.predict_proba(X_test)[:, 1]
        pred = (prob >= 0.5).astype(int)
        calibration_benchmarks[label] = {
            "accuracy": round(float(accuracy_score(y_test, pred)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, prob)), 4),
            "pr_auc": round(float(average_precision_score(y_test, prob)), 4),
            "f1_score": round(float(f1_score(y_test, pred)), 4),
            "brier_score": round(float(brier_score_loss(y_test, prob)), 4),
            "ece": _expected_calibration_error(y_test.to_numpy(), prob),
        }
        cal_variants[label] = (method, cal_pipe, prob)
        print(f"  {champion_family} ({label}): {calibration_benchmarks[label]}")

    # Select calibrated variant with lowest Brier score (tie-break: lowest ECE)
    best_cal_label = min(
        calibration_benchmarks,
        key=lambda k: (calibration_benchmarks[k]["brier_score"], calibration_benchmarks[k]["ece"]),
    )
    cal_method, final_pipe, final_prob = cal_variants[best_cal_label]
    final_pred = (final_prob >= 0.5).astype(int)

    champ_metrics = {
        **calibration_benchmarks[best_cal_label],
        "champion_model": champion_family,
        "calibration_method": best_cal_label,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "split": "80/20 Stratified",
        "positive_rate": round(float(y.mean()), 4),
        "benchmarks": base_benchmarks,
        "calibration_comparison": calibration_benchmarks,
    }
    print(
        f"-> Champion Model A: {champion_family} [{best_cal_label}] "
        f"(ROC-AUC={champ_metrics['roc_auc']}, PR-AUC={champ_metrics['pr_auc']}, "
        f"Brier={champ_metrics['brier_score']}, ECE={champ_metrics['ece']})"
    )
    print(classification_report(y_test, final_pred))

    # Plot Confusion Matrix
    plt.figure(figsize=(6, 4.5))
    sns.heatmap(confusion_matrix(y_test, final_pred), annot=True, fmt="d", cmap="Blues")
    plt.title(
        f"Model A ({champion_family} | {best_cal_label})\n"
        f"Acc: {champ_metrics['accuracy']*100:.2f}% | ROC-AUC: {champ_metrics['roc_auc']:.4f} | PR-AUC: {champ_metrics['pr_auc']:.4f}"
    )
    plt.xlabel("Predicted")
    plt.ylabel("Actual")
    plt.tight_layout()
    plt.savefig(os.path.join(GRAPH_DIR, "01_credit_confusion_matrix.png"), dpi=200)
    plt.close()

    # Plot Calibration Curve (Raw vs Selected Calibrated)
    plt.figure(figsize=(6.2, 4.6))
    for lbl, color, ls in (("Uncalibrated", "#94a3b8", ":"), (best_cal_label, "#0f766e", "-")):
        if lbl == "Uncalibrated" and best_cal_label == "Uncalibrated":
            continue
        p_arr = cal_variants[lbl][2]
        pt, pp = calibration_curve(y_test, p_arr, n_bins=10)
        brier = calibration_benchmarks[lbl]["brier_score"]
        ece = calibration_benchmarks[lbl]["ece"]
        plt.plot(pp, pt, marker="o", linestyle=ls, linewidth=2, color=color, label=f"{lbl} (Brier={brier:.4f}, ECE={ece:.4f})")
    if best_cal_label == "Uncalibrated":
        pt, pp = calibration_curve(y_test, final_prob, n_bins=10)
        plt.plot(pp, pt, marker="o", linewidth=2, color="#0f766e", label=f"Uncalibrated (Brier={champ_metrics['brier_score']:.4f})")
    plt.plot([0, 1], [0, 1], "k--", alpha=0.6, label="Perfect Calibration")
    plt.title(f"Model A Probability Calibration ({champion_family})")
    plt.xlabel("Mean Predicted Probability")
    plt.ylabel("Observed Approval Fraction")
    plt.legend(loc="upper left", fontsize=8.5)
    plt.tight_layout()
    plt.savefig(os.path.join(GRAPH_DIR, "01b_credit_calibration_curve.png"), dpi=200)
    plt.close()

    defaults, options, bounds = _extract_metadata(X, num_cols, cat_cols)
    bundle = {
        "model": final_pipe,
        "model_family": champion_family,
        "calibration_method": best_cal_label,
        "features": X.columns.tolist(),
        "num_cols": num_cols,
        "cat_cols": cat_cols,
        "defaults": defaults,
        "category_options": options,
        "numeric_bounds": bounds,
        "metrics": champ_metrics,
    }
    joblib.dump(bundle, os.path.join(MODEL_DIR, "credit_champion.joblib"))
    return champ_metrics


def train_sdg12_model(df_fin: pd.DataFrame) -> dict:
    """Train and benchmark LightGBM vs XGBoost for Model B on an 80/20 split."""
    print("\n=== MODEL B: SDG 12 CONSUMPTION WASTE REGRESSOR (80/20 SPLIT) ===")
    X = engineer_sdg12_features(df_fin)
    y = df_fin[WASTE_TARGET_COLS].sum(axis=1)

    cat_cols = ["Occupation", "City_Tier"]
    num_cols = [c for c in X.columns if c not in cat_cols]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)

    candidates = {
        "LightGBM": LGBMRegressor(
            n_estimators=350,
            max_depth=6,
            learning_rate=0.04,
            num_leaves=31,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            verbose=-1,
        ),
        "XGBoost": XGBRegressor(
            n_estimators=350,
            max_depth=5,
            learning_rate=0.04,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
        ),
    }

    benchmarks: dict[str, dict] = {}
    fitted_pipes: dict[str, Pipeline] = {}
    preds: dict[str, np.ndarray] = {}

    for name, est in candidates.items():
        pipe = Pipeline(
            [
                ("prep", _build_preprocessor(num_cols, cat_cols, StandardScaler())),
                ("model", est),
            ]
        )
        pipe.fit(X_train, y_train)
        pred = np.clip(pipe.predict(X_test), 0.0, None)

        benchmarks[name] = {
            "r2_score": round(float(r2_score(y_test, pred)), 4),
            "mae": round(float(mean_absolute_error(y_test, pred)), 2),
            "rmse": round(float(root_mean_squared_error(y_test, pred)), 2),
        }
        fitted_pipes[name] = pipe
        preds[name] = pred
        print(f"  {name}: {benchmarks[name]}")

    champion_name = max(benchmarks, key=lambda k: benchmarks[k]["r2_score"])
    champ_pipe = fitted_pipes[champion_name]
    champ_metrics = {
        **benchmarks[champion_name],
        "champion_model": champion_name,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "split": "80/20",
        "median_monthly_waste": round(float(y.median()), 2),
        "mean_waste_to_income_pct": round(float((y / df_fin["Income"].clip(lower=1)).mean() * 100), 2),
        "benchmarks": benchmarks,
    }
    print(f"-> Champion Model B: {champion_name} (R2={champ_metrics['r2_score']}, MAE={champ_metrics['mae']})")

    plt.figure(figsize=(6, 4.5))
    plt.scatter(y_test.iloc[:1500], preds[champion_name][:1500], alpha=0.4, color="#10b981")
    plt.plot([y_test.min(), y_test.max()], [y_test.min(), y_test.max()], "r--", lw=2)
    plt.title(
        f"Model B SDG 12 Waste ({champion_name} | 80/20 Test)\n"
        f"R²: {champ_metrics['r2_score']:.4f} | MAE: {champ_metrics['mae']:.2f}"
    )
    plt.xlabel("Actual Monthly Recoverable Waste")
    plt.ylabel("Predicted Monthly Recoverable Waste")
    plt.tight_layout()
    plt.savefig(os.path.join(GRAPH_DIR, "02_sdg12_actual_vs_pred.png"), dpi=200)
    plt.close()

    cat_means = df_fin[WASTE_TARGET_COLS].mean()
    total_cat_mean = float(cat_means.sum())
    waste_category_shares = {
        WASTE_CATEGORY_MAP[col]: round(float(val / total_cat_mean), 4)
        for col, val in cat_means.items()
    }

    labeled_means = cat_means.rename(index=WASTE_CATEGORY_MAP).sort_values(ascending=True)
    plt.figure(figsize=(7.5, 4.5))
    labeled_means.plot(kind="barh", color="#0ea5e9")
    plt.title("Average Monthly Recoverable Consumption Waste by Category (SDG 12)")
    plt.xlabel("Average Monthly Recoverable Savings (Dataset Currency)")
    plt.tight_layout()
    plt.savefig(os.path.join(GRAPH_DIR, "03_sdg12_waste_categories.png"), dpi=200)
    plt.close()

    defaults, options, bounds = _extract_metadata(X, num_cols, cat_cols)
    bundle = {
        "model": champ_pipe,
        "model_family": champion_name,
        "features": X.columns.tolist(),
        "num_cols": num_cols,
        "cat_cols": cat_cols,
        "defaults": defaults,
        "category_options": options,
        "numeric_bounds": bounds,
        "waste_category_shares": waste_category_shares,
        "metrics": champ_metrics,
    }
    joblib.dump(bundle, os.path.join(MODEL_DIR, "sdg12_champion.joblib"))
    return champ_metrics


def main() -> dict:
    loan_path = os.path.join(ROOT_DIR, "Datasets", "loan_approval_dataset.csv")
    fin_path = os.path.join(ROOT_DIR, "Datasets", "data.csv")

    df_loan = pd.read_csv(loan_path)
    df_fin = pd.read_csv(fin_path)
    print(f"Loaded Credit Dataset: {df_loan.shape} | Consumption Dataset: {df_fin.shape}")

    credit_metrics = train_credit_model(df_loan)
    sdg12_metrics = train_sdg12_model(df_fin)

    summary = {
        "datasets": {
            "credit_dataset": "Datasets/loan_approval_dataset.csv (30,000 rows, 0 nulls)",
            "consumption_dataset": "Datasets/data.csv (20,000 rows, 0 nulls)",
            "macro_dataset": "Datasets/findex_imf_macro.csv (World Bank Global Findex 2025 + IMF context)",
        },
        "transparency_notes": [
            "Model A trained strictly on leak-free pre-approval features from loan_approval_dataset.csv and calibrated via 5-fold CV.",
            "Model B trained on personal consumption & potential-savings categories from data.csv as an SDG 12 waste-efficiency proxy.",
            "Waste-to-credit uplift in the Impact Simulator uses stated-assumption liquidity & debt-pressure pass-through (tagged Simulated).",
        ],
        "credit_model": credit_metrics,
        "sdg12_model": sdg12_metrics,
    }
    summary_path = os.path.join(ARTIFACT_DIR, "metrics_summary.json")
    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    from fairness_analysis import compute_fairness_metrics

    fairness_summary = compute_fairness_metrics(save=True)
    print(f"-> Held-out Fairness Audit: {fairness_summary['overall_assessment']}")

    print(f"\n[DONE] Models, charts, fairness audit, and metrics saved to {ARTIFACT_DIR}")
    return summary


if __name__ == "__main__":
    main()
