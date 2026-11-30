# FinCycle — Cash-Flow Credit, TreeSHAP & UN SDG 12 Waste-Efficiency Engine

**10Alytics Global Hackathon 2026 | Finance Track | Anchored to UN SDG 12 & SDG 8**  
Team: **The Third Eye of Agamotto**

FinCycle bridges the formal working-capital gap for small merchants and households in low- and middle-income economies by combining:
1. **Macro Context (`Datasets/findex_imf_macro.csv` -> SQLite `macro_indicators`)**: Verified 2024 figures from *The Global Findex Database 2025* (World Bank) paired with World Bank/IMF CPI inflation and lending rates.
2. **Model A — Calibrated Credit & Resilience Classifier (`XGBoost + 5-fold Isotonic Calibration`)**: Trained on 30,000 leak-free pre-approval records (`Datasets/loan_approval_dataset.csv`, 80/20 stratified split) with native C++ TreeSHAP feature attribution.
3. **Model B — SDG 12 Consumption Waste Regressor (`XGBoost`)**: Trained on 20,000 consumption records (`Datasets/data.csv`, 80/20 split) as a waste-efficiency proxy across 6 recoverable categories.
4. **Waste-Linked Credit Simulator & SQLite Persistence (`backend/db.py`, `backend/main.py`)**: Connects SDG 12 waste cuts directly to monthly cash buffer (`Liquidity_Months`), debt pressure, and calibrated credit readiness, while persisting merchant assessments in SQLite (`backend/fincycle.db`).

---

## Verified 80/20 Model Metrics (`Machine Learning/artifacts/metrics_summary.json`)

| Model | Dataset (80/20 Split) | Key Verified Metrics |
| :--- | :--- | :--- |
| **Model A: Credit & Stress** (`XGBoost` + `Isotonic` 5-fold CV) | `30,000` rows (`24,000` train / `6,000` test) | Accuracy: **`81.58%`** \| ROC-AUC: **`0.8962`** \| PR-AUC: **`0.9158`** \| F1: **`0.8447`** \| Brier: **`0.1274`** \| ECE: **`0.0075`** |
| **Model B: SDG 12 Waste** (`XGBoost` Regressor) | `20,000` rows (`16,000` train / `4,000` test) | $R^2$: **`0.8679`** \| MAE: **`417.61`** \| RMSE: **`941.52`** |
| **Held-Out Fairness Audit** (`fairness_analysis.py`) | `6,000` held-out test rows | **Gender DP:** `0.9807` (EO diff `1.5 pp`) \| **Region DP:** `0.9863` \| **Age 18–30:** `0.7370` (`Monitor` — thin history) |

> **Honest PoC Scope:** This prototype is a **proof-of-concept pipeline**. Macro survey figures (Global Findex 2025, 24 economies) remain strictly decoupled from transaction-level proxy datasets (`loan_approval_dataset.csv` and `data.csv`). Production deployment replaces consumer/household proxies with consent-based merchant cash-flow APIs (UPI RBI Account Aggregator, M-Pesa Daraja G2, CBN Open Banking) and POS/inventory feeds (Zoho Inventory). Waste-to-credit uplift decomposes **Stage 1 Empirical ML Liquidity Counterfactual** from **Stage 2/3 Stated Policy Assumptions** (always labeled `Simulated`).

---

## Running & Deploying the Backend + Database

### Local Development
```bash
pip install -r requirements.txt

# Optional: regenerate macro CSV or retrain/calibrate models
python "Machine Learning/build_macro_dataset.py"
python "Machine Learning/train_fincycle.py"

# Run automated ML + SHAP + SQLite + API tests
python -m unittest tests/test_fincycle.py -v

# Start FastAPI + SQLite backend on port 8000
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```
Interactive Swagger docs will be available at `http://127.0.0.1:8000/docs`.

### Hosting for a Lovable Frontend (Render / Railway / Fly.io)
Lovable builds React/TypeScript frontends and connects to external REST APIs over HTTPS. To connect a Lovable-hosted frontend:
1. Deploy this Python repo (`uvicorn backend.main:app --host 0.0.0.0 --port $PORT`) on **Render**, **Railway**, or **Fly.io** (or expose local port `8000` temporarily via `ngrok http 8000` during demo recording).
2. Set `VITE_API_BASE` in Lovable (or use the in-app API URL settings drawer) to your FastAPI base URL (e.g. `https://fincycle-api.onrender.com`). CORS is already enabled (`allow_origins=["*"]`) in `backend/main.py`.

---

## Instructions for Lovable AI (Frontend Generation Prompt & Spec)

Copy the section below into **Lovable** when creating the FinCycle frontend on top of this repository's backend and SQLite database.

### Prompt & Functional Specification for Lovable

Build a polished, responsive, hackathon-winning React + TypeScript + Tailwind + shadcn/ui + Recharts web application for **FinCycle** (*Closing the cash-flow, formal credit, and UN SDG 12 resource-waste gap for small merchants*).

#### 1. Backend Connection & Strict Data Integrity Rules
- Read all live data, ML predictions, SHAP explanations, simulator KPIs, and saved assessment history from the FinCycle FastAPI backend using `const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000"` (and allow overriding `API_BASE` via a small `"API Settings"` gear popover stored in `localStorage` for easy switching between `localhost:8000`, `ngrok`, and Render).
- Display a live backend health indicator pill in the top header powered by `GET /api/health` (showing `credit_model_family`, `credit_calibration`, and `database` status).
- **Never hardcode or fabricate ML probabilities, SHAP values, or Findex numbers.** Every metric and chart must come from the API responses below.
- Always render an explicit **`SIMULATED`** badge and the returned `assumptions` list wherever simulator KPIs appear.

#### 2. First-Visit Interactive Guided Tour (Onboarding Walkthrough)
Include a clean, non-intrusive **5-step interactive guided tour** that automatically launches on a user's first visit (`localStorage.getItem("fincycle_tour_completed") !== "true"`) and can be replayed anytime via a **"Quick Tour"** button in the header:
1. **Welcome to FinCycle (3-Stage Bridge):** Explains FinCycle's core thesis—turning everyday cash-flow data into dual scores (*Financial Resilience* + *UN SDG 12 Waste Efficiency*) so lower waste unlocks safer formal credit.
2. **Step 1 — Macro Context (`Findex 2025 & IMF Explorer`):** Points to the region/income filters and highlights the 24% formal vs. 59% total borrowing gap in LMICs.
3. **Step 2 — Live Dual-Scorer & TreeSHAP (`Dual Scorer`):** Shows the 3 merchant presets (*Resilient Micro-Merchant*, *Borderline Informal Trader*, *High-Stress Over-Orderer*), editable sliders/inputs, pathway routing banner, and live SHAP drivers.
4. **Step 3 — Waste-Linked Credit Simulator (`Impact Simulator`):** Highlights how cutting consumption/stock waste and stabilizing cash flow raises formal credit readiness and extends emergency runway (labeled `Simulated`).
5. **Step 4 — Assessment History & Model Proof (`Saved Runs & Validation`):** Explains saving merchant profiles to the SQLite database and inspecting verified 80/20 ROC-AUC, PR-AUC, Isotonic Calibration, and $R^2$ charts.
- Tour UX requirements: Clear progress indicator (`1 / 5`), **Skip**, **Back**, **Next**, and **Finish & Explore** controls; clicking outside or pressing `Esc` dismisses cleanly without blocking the UI during a 90-second live demo.

#### 3. Required Views & Navigation (Aligned to Slide 4 & Slide 7 Demo)
Organize the app into 4 clean tabs (or top-nav views) with high-contrast fintech/sustainability styling (deep slate + emerald `#0F766E` + sky `#0284C7`, crisp cards, readable at 720p):

1. **Tab 1 — Global Findex 2025 & IMF Explorer** (`GET /api/macro`)
   - **4 Top KPI Cards** from `benchmarks` (`iso3 === "LMY"`):
     - Formal vs. Any Borrowing (`24% vs 59%`)
     - Digital Payment Trail (`62%` LMIC; 82% of account owners)
     - Emergency Resilience (`56%`; ~51% cover 2+ months)
     - Mobile Phone Reach (`84%` LMIC / `86%` World)
   - **Filters:** Region dropdown (`regions`) & Income Group dropdown (`income_groups`) querying `GET /api/macro?region=...&income_group=...`.
   - **Charts & Table:** Grouped bar chart comparing `borrowed_formal_pct` vs. `borrowed_any_pct` and `digital_payment_pct`, plus a searchable economy table showing `inflation_cpi_pct`, `lending_rate_pct`, `informal_credit_gap_pct`, and `cash_flow_credit_readiness_index`, with a clear note that macro survey data is kept separate from micro ML models.

2. **Tab 2 — Live Merchant Dual-Scorer & SHAP Explainability** (`GET /api/presets`, `POST /api/score`)
   - **Preset Selector:** Render buttons for each preset from `GET /api/presets` (`resilient_merchant`, `borderline_trader`, `high_stress_merchant`), defaulting to `borderline_trader` on initial load.
   - **Validated Inputs:** Build inputs using `credit_options`, `sdg12_options`, `credit_bounds` (min/max/median hints), and `sdg12_bounds`. Include a **"Save to History"** toggle (`save_history: true`) and profile name field.
   - **Output Dashboard:**
     - Two prominent radial/semi-circle gauges: **Formal Credit Readiness (`formal_credit_readiness_pct`%)** and **SDG 12 Waste Efficiency (`sdg12_efficiency_score` / 100)**.
     - **Pathway Routing Banner** color-coded by `risk_tier` (*Low Risk* = emerald, *Moderate Risk* = amber, *High Stress* = crimson) displaying `recommended_pathway`.
     - **TreeSHAP Feature Attribution Chart:** Horizontal diverging bar chart from `shap_drivers` (green for positive `shap_impact`, red for negative), showing `label (value)` and exact log-odds impact.
     - **SDG 12 Waste Breakdown Chart:** Horizontal bar/donut chart from `category_waste_breakdown` (`Groceries & Perishables`, `Utilities & Energy`, `Transport & Logistics`, etc.).

3. **Tab 3 — SDG 12 Impact Simulator** (`POST /api/simulate`)
   - **Interactive Sliders:**
     - `SDG 12 Waste Reduction %` (`0–90%`, default `50%`)
     - `Cash-Flow Stabilization %` (`0–100%`, default `50%`)
     - `Savings Horizon (Months)` (`1–12`, default `6`)
   - **Before vs. After Delta Cards (tagged `SIMULATED`):**
     - Credit Readiness (`baseline` $\rightarrow$ `simulated_outcome.credit_readiness_pct` + `credit_uplift_pts` pts)
     - Emergency Runway (`baseline.emergency_runway_months` $\rightarrow$ `simulated_outcome.emergency_runway_months` mos, `+runway_gain_months`)
     - SDG 12 Efficiency Score (before $\rightarrow$ after)
     - Annual Waste Avoided (`annual_waste_avoided`)
   - **Low / Base / High Scenario KPI Table:** Render `kpi_ranges.low` (25% / 3m), `kpi_ranges.base` (50% / 6m), and `kpi_ranges.high` (75% / 12m) clearly tagged `Simulated`, plus the `assumptions` callout box.

4. **Tab 4 — Saved Assessments (SQLite) & Model Validation Proof** (`GET /api/assessments`, `DELETE /api/assessments/{id}`, `GET /api/metrics`)
   - **Saved Merchant History Table:** Lists persisted runs from SQLite (`GET /api/assessments`), lets the user click **"Load into Scorer"** to inspect/simulate a saved merchant, or **Delete** (`DELETE /api/assessments/{id}`).
   - **Verified 80/20 Model Proof:** Displays Model A (`accuracy`, `roc_auc`, `pr_auc`, `f1_score`, `brier_score`, `ece`, `calibration_method`, plus `benchmarks` & `calibration_comparison` tables) and Model B (`r2_score`, `mae`, `rmse`), along with the rendered diagnostic images from `${API_BASE}${url}` in `metrics.graph_urls` and `transparency_notes`.

---

## Complete Backend API Contract

### `GET /api/health`
```json
{
  "status": "ok",
  "models_loaded": true,
  "database": "sqlite (fincycle.db)",
  "credit_model_family": "XGBoost",
  "credit_calibration": "Isotonic",
  "sdg12_model_family": "XGBoost"
}
```

### `GET /api/macro?region={optional}&income_group={optional}`
Returns `{ count, regions, income_groups, benchmarks, rows }`. Each row contains:
`iso3, economy, region, income_group, year, has_account_pct, digital_payment_pct, saved_formally_pct, borrowed_formal_pct, borrowed_any_pct, owns_mobile_phone_pct, internet_use_pct, digital_merchant_payment_pct, emergency_resilience_pct, two_month_buffer_pct, phone_password_pct, inflation_cpi_pct, lending_rate_pct, informal_credit_gap_pct, formal_share_of_borrowers_pct, cash_flow_credit_readiness_index, source_note`.

### `GET /api/presets`
Returns `{ presets, credit_options, sdg12_options, credit_defaults, sdg12_defaults, credit_bounds, sdg12_bounds }`.

### `POST /api/score`
Request body:
```json
{
  "profile_label": "Borderline Informal Trader",
  "save_history": true,
  "credit": {
    "Monthly_Income": 6200,
    "Credit_Score": 675,
    "Debt_To_Income_Ratio": 22.0,
    "Late_Payments_Last_2_Years": 1,
    "Loan_Amount": 48000,
    "Loan_Term_Months": 36,
    "Savings_Balance": 12000,
    "Checking_Balance": 3500,
    "Employment_Status": "Self-Employed",
    "Loan_Purpose": "Business",
    "Collateral": "No",
    "Co_Applicant": "No",
    "Previous_Loan_Status": "Paid Off"
  },
  "consumption": {
    "Income": 28000,
    "Age": 32,
    "Dependents": 2,
    "Occupation": "Self_Employed",
    "City_Tier": "Tier_2",
    "Rent": 6200,
    "Loan_Repayment": 3800,
    "Insurance": 900,
    "Groceries": 5600,
    "Transport": 2700,
    "Eating_Out": 2400,
    "Entertainment": 1600,
    "Utilities": 2400,
    "Healthcare": 1000,
    "Education": 1400,
    "Miscellaneous": 1700
  }
}
```
Response includes: `formal_credit_readiness_pct`, `risk_tier`, `recommended_pathway`, `sdg12_efficiency_score`, `predicted_monthly_waste_savings`, `predicted_annual_waste_savings`, `waste_pct_of_income`, `emergency_runway_months`, `expense_to_income_pct`, `merchant_sector`, `waste_observability` (payment-rail proxy map + empirical peer-cohort anti-gaming audit), `category_waste_breakdown`, `shap_drivers`, `action_plan`, `model_families`, and `saved_assessment_id` (when `save_history: true`).

### `POST /api/simulate`
Request body:
```json
{
  "credit": { "...": "..." },
  "consumption": { "...": "..." },
  "waste_cut_pct": 50.0,
  "cashflow_stabilization_pct": 50.0,
  "horizon_months": 6,
  "merchant_sector": "auto"
}
```
Response includes: `simulated: true`, `assumptions`, `baseline`, `simulated_outcome` (with `sdg12_score_gain` and 3-stage `uplift_decomposition`), and `kpi_ranges: { low, base, high }`.

### `GET /api/assessments` & `DELETE /api/assessments/{id}`
Lists persisted merchant assessments from SQLite (`{ count, items }`) and deletes an entry by ID (`{ deleted: true, id }`).

### `GET /api/metrics`, `GET /api/fairness` & `GET /api/graphs/{filename}`
Returns `metrics_summary.json`, `fairness_summary.json` (6,000-row held-out demographic parity & equal-opportunity audit), and `graph_urls` pointing to the 4 generated PNG diagnostic plots (`01_credit_confusion_matrix.png`, `01b_credit_calibration_curve.png`, `02_sdg12_actual_vs_pred.png`, `03_sdg12_waste_categories.png`).
