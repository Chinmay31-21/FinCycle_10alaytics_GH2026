"""Automated tests for FinCycle inference, SHAP explainability, simulator, and FastAPI API."""

from __future__ import annotations

import os
import sys
import unittest

from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML_DIR = os.path.join(ROOT_DIR, "Machine Learning")
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
for p in (ML_DIR, BACKEND_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from main import app
from predict_fincycle import get_presets, predict_dual_score, simulate_waste_linked_impact


class FinCycleEndToEndTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_presets_score_and_shap(self):
        presets = get_presets()
        for key, profile in presets.items():
            res = predict_dual_score(profile["credit"], profile["consumption"])
            self.assertGreaterEqual(res["formal_credit_readiness_pct"], 0.0, key)
            self.assertLessEqual(res["formal_credit_readiness_pct"], 100.0, key)
            self.assertGreaterEqual(res["sdg12_efficiency_score"], 0.0, key)
            self.assertLessEqual(res["sdg12_efficiency_score"], 100.0, key)
            self.assertGreaterEqual(res["predicted_monthly_waste_savings"], 0.0, key)
            self.assertGreaterEqual(len(res["shap_drivers"]), 5, key)
            self.assertEqual(len(res["category_waste_breakdown"]), 6, key)
            self.assertGreaterEqual(len(res["action_plan"]), 2, key)

        resilient = predict_dual_score(
            presets["resilient_merchant"]["credit"],
            presets["resilient_merchant"]["consumption"],
        )
        stressed = predict_dual_score(
            presets["high_stress_merchant"]["credit"],
            presets["high_stress_merchant"]["consumption"],
        )
        self.assertGreater(
            resilient["formal_credit_readiness_pct"],
            stressed["formal_credit_readiness_pct"],
        )

        # Personalized waste breakdown responds to user's actual category spend
        transport_heavy = dict(presets["borderline_trader"]["consumption"])
        transport_heavy["Transport"] = 12000.0
        transport_heavy["Groceries"] = 800.0
        transport_heavy["Entertainment"] = 0.0
        res_t = predict_dual_score(presets["borderline_trader"]["credit"], transport_heavy)
        self.assertEqual(res_t["category_waste_breakdown"][0]["category"], "Transport & Logistics")
        ent = next(c for c in res_t["category_waste_breakdown"] if c["category"] == "Entertainment")
        self.assertEqual(ent["estimated_monthly_waste"], 0.0)

        # Non-perishable sector lens reframes waste into dead-stock & freight lockup
        res_np = predict_dual_score(
            presets["borderline_trader"]["credit"],
            presets["borderline_trader"]["consumption"],
            merchant_sector="non_perishable_retail",
        )
        self.assertEqual(
            res_np["category_waste_breakdown"][0]["display_category"],
            "Inventory / Dead-Stock Lockup",
        )
        self.assertGreaterEqual(len(res_np["waste_observability"]["payment_rail_proxies"]), 3)

        # Anti-gaming guardrail triggers when user reports near-zero outflows
        under_reported = dict(presets["resilient_merchant"]["consumption"])
        for k in ("Groceries", "Transport", "Eating_Out", "Entertainment", "Utilities", "Miscellaneous"):
            under_reported[k] = 5.0
        res_gaming = predict_dual_score(presets["resilient_merchant"]["credit"], under_reported)
        self.assertEqual(
            res_gaming["waste_observability"]["anti_gaming_status"],
            "Audit Flag: Under-Reported Outflows",
        )
        self.assertTrue(any(step["tag"] == "Anti-Gaming Verification" for step in res_gaming["action_plan"]))

    def test_simulator_links_waste_to_credit(self):
        presets = get_presets()
        trader = presets["borderline_trader"]
        sim_0 = simulate_waste_linked_impact(
            trader["credit"], trader["consumption"], waste_cut_pct=0.0, cashflow_stabilization_pct=0.0, horizon_months=6
        )
        sim_75 = simulate_waste_linked_impact(
            trader["credit"], trader["consumption"], waste_cut_pct=75.0, cashflow_stabilization_pct=75.0, horizon_months=6
        )

        self.assertTrue(sim_75["simulated"])
        self.assertGreater(
            sim_75["simulated_outcome"]["annual_waste_avoided"],
            sim_0["simulated_outcome"]["annual_waste_avoided"],
        )
        self.assertGreater(
            sim_75["simulated_outcome"]["emergency_runway_months"],
            sim_0["simulated_outcome"]["emergency_runway_months"],
        )
        self.assertGreaterEqual(
            sim_75["simulated_outcome"]["credit_readiness_pct"],
            sim_0["simulated_outcome"]["credit_readiness_pct"],
        )
        self.assertGreater(
            sim_75["simulated_outcome"]["sdg12_efficiency_score"],
            sim_0["simulated_outcome"]["sdg12_efficiency_score"],
        )
        self.assertGreater(sim_75["simulated_outcome"]["sdg12_score_gain"], 15.0)
        decomp = sim_75["simulated_outcome"]["uplift_decomposition"]
        self.assertAlmostEqual(
            decomp["liquidity_gain_pts"] + decomp["dti_relief_gain_pts"] + decomp["stabilization_gain_pts"],
            sim_75["simulated_outcome"]["credit_uplift_pts"],
            delta=0.03,
        )
        self.assertEqual(set(sim_75["kpi_ranges"].keys()), {"low", "base", "high"})

    def test_fastapi_endpoints(self):
        r_health = self.client.get("/api/health")
        self.assertEqual(r_health.status_code, 200)
        self.assertTrue(r_health.json()["models_loaded"])
        self.assertEqual(r_health.json()["credit_calibration"], "Isotonic")

        r_metrics = self.client.get("/api/metrics")
        self.assertEqual(r_metrics.status_code, 200)
        m = r_metrics.json()
        self.assertGreater(m["credit_model"]["roc_auc"], 0.85)
        self.assertLess(m["credit_model"]["ece"], 0.02)
        self.assertGreater(m["sdg12_model"]["r2_score"], 0.80)

        r_fair = self.client.get("/api/fairness")
        self.assertEqual(r_fair.status_code, 200)
        fair = r_fair.json()
        self.assertEqual(fair["test_samples"], 6000)
        self.assertIn("Gender", fair["segment_analysis"])
        self.assertIn("Age_Group", fair["segment_analysis"])
        self.assertGreaterEqual(fair["segment_analysis"]["Gender"]["demographic_parity_ratio"], 0.80)

        r_macro = self.client.get("/api/macro", params={"region": "Sub-Saharan Africa"})
        self.assertEqual(r_macro.status_code, 200)
        self.assertGreaterEqual(r_macro.json()["count"], 5)

        r_presets = self.client.get("/api/presets")
        self.assertEqual(r_presets.status_code, 200)
        pdata = r_presets.json()
        self.assertIn("Credit_Score", pdata["credit_bounds"])
        presets = pdata["presets"]

        sample = presets["borderline_trader"]
        r_score = self.client.post(
            "/api/score",
            json={
                "credit": sample["credit"],
                "consumption": sample["consumption"],
                "profile_label": "Test Trader",
                "save_history": True,
            },
        )
        self.assertEqual(r_score.status_code, 200)
        score_json = r_score.json()
        self.assertIn("shap_drivers", score_json)
        self.assertIn("saved_assessment_id", score_json)
        saved_id = score_json["saved_assessment_id"]

        r_hist = self.client.get("/api/assessments")
        self.assertEqual(r_hist.status_code, 200)
        self.assertTrue(any(item["id"] == saved_id for item in r_hist.json()["items"]))

        r_del = self.client.delete(f"/api/assessments/{saved_id}")
        self.assertEqual(r_del.status_code, 200)
        self.assertTrue(r_del.json()["deleted"])

        r_sim = self.client.post(
            "/api/simulate",
            json={
                "credit": sample["credit"],
                "consumption": sample["consumption"],
                "waste_cut_pct": 50.0,
                "cashflow_stabilization_pct": 50.0,
                "horizon_months": 6,
            },
        )
        self.assertEqual(r_sim.status_code, 200)
        self.assertTrue(r_sim.json()["simulated"])

        r_home = self.client.get("/")
        self.assertEqual(r_home.status_code, 200)
        self.assertIn("FinCycle", r_home.text)

        r_graph = self.client.get("/api/graphs/01_credit_confusion_matrix.png")
        self.assertEqual(r_graph.status_code, 200)

    def test_auth_and_profile_flow(self):
        r_demo = self.client.get("/api/auth/demo-accounts")
        self.assertEqual(r_demo.status_code, 200)
        self.assertGreaterEqual(len(r_demo.json()["accounts"]), 3)

        r_login = self.client.post(
            "/api/auth/login",
            json={"email": "trader@fincycle.ai", "password": "fincycle2026"},
        )
        self.assertEqual(r_login.status_code, 200)
        token = r_login.json()["token"]
        self.assertEqual(r_login.json()["user"]["email"], "trader@fincycle.ai")

        headers = {"Authorization": f"Bearer {token}"}
        r_me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(r_me.status_code, 200)
        self.assertEqual(r_me.json()["user"]["email"], "trader@fincycle.ai")

        r_upd = self.client.put(
            "/api/auth/profile",
            headers=headers,
            json={"waste_reduction_goal_pct": 60},
        )
        self.assertEqual(r_upd.status_code, 200)
        self.assertEqual(r_upd.json()["user"]["waste_reduction_goal_pct"], 60)

        r_out = self.client.post("/api/auth/logout", headers=headers)
        self.assertEqual(r_out.status_code, 200)
        self.assertTrue(r_out.json()["logged_out"])


if __name__ == "__main__":
    unittest.main()
