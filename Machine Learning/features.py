"""Shared feature definitions and deterministic feature engineering for FinCycle.

Used identically by both training (`train_fincycle.py`) and live inference/simulation
(`predict_fincycle.py`) so there is zero train-serving skew.
"""

from __future__ import annotations

import pandas as pd

CREDIT_DROP_COLS = [
    "Application_ID",
    "Loan_Approved",
    "Approved_Amount",
    "Default_Risk",
    "Risk_Score",
    "Interest_Rate",
]

CREDIT_RAW_COLS = [
    "Age",
    "Gender",
    "Marital_Status",
    "Education_Level",
    "Employment_Status",
    "Job_Experience_Years",
    "Annual_Income",
    "Monthly_Income",
    "Credit_Score",
    "Credit_History_Years",
    "Existing_Loans",
    "Late_Payments_Last_2_Years",
    "Loan_Amount",
    "Loan_Term_Months",
    "Loan_Purpose",
    "Debt_To_Income_Ratio",
    "Savings_Balance",
    "Checking_Balance",
    "Total_Assets",
    "Total_Liabilities",
    "Monthly_Debt_Payment",
    "Property_Ownership",
    "Residential_Status",
    "Dependents",
    "Co_Applicant",
    "Collateral",
    "Application_Channel",
    "Region",
    "Bank_Account_Age_Years",
    "Previous_Loan_Status",
]

WASTE_TARGET_COLS = [
    "Potential_Savings_Groceries",
    "Potential_Savings_Transport",
    "Potential_Savings_Eating_Out",
    "Potential_Savings_Entertainment",
    "Potential_Savings_Utilities",
    "Potential_Savings_Miscellaneous",
]

WASTE_CATEGORY_MAP = {
    "Potential_Savings_Groceries": "Groceries & Perishables",
    "Potential_Savings_Utilities": "Utilities & Energy",
    "Potential_Savings_Transport": "Transport & Logistics",
    "Potential_Savings_Eating_Out": "Eating Out / Discretionary Food",
    "Potential_Savings_Entertainment": "Entertainment",
    "Potential_Savings_Miscellaneous": "Miscellaneous Leakage",
}

FIN_EXPENSE_COLS = [
    "Rent",
    "Loan_Repayment",
    "Insurance",
    "Groceries",
    "Transport",
    "Eating_Out",
    "Entertainment",
    "Utilities",
    "Healthcare",
    "Education",
    "Miscellaneous",
]

FIN_BASE_FEATURES = [
    "Income",
    "Age",
    "Dependents",
    "Occupation",
    "City_Tier",
    *FIN_EXPENSE_COLS,
]

CREDIT_FEATURE_LABELS = {
    "Credit_Score": "Credit Score",
    "Debt_To_Income_Ratio": "Debt-to-Income Ratio (%)",
    "Liquidity_Months": "Cash Buffer (Liquidity Months)",
    "Loan_To_Annual_Income": "Loan-to-Annual-Income Ratio",
    "Obligation_Ratio": "Monthly Debt Obligation Ratio",
    "Asset_Coverage_Ratio": "Asset-to-Liability Coverage",
    "Late_Payments_Last_2_Years": "Late Payments (Last 2 Yrs)",
    "Monthly_Income": "Monthly Income",
    "Annual_Income": "Annual Income",
    "Savings_Balance": "Savings Balance",
    "Checking_Balance": "Checking Balance",
    "Loan_Amount": "Requested Loan Amount",
    "Loan_Term_Months": "Loan Term (Months)",
    "Existing_Loans": "Existing Active Loans",
    "Credit_History_Years": "Credit History Length (Yrs)",
    "Job_Experience_Years": "Experience (Yrs)",
    "Bank_Account_Age_Years": "Bank Account Age (Yrs)",
    "Previous_Loan_Status": "Previous Loan Status",
    "Employment_Status": "Employment Status",
    "Collateral": "Collateral Available",
    "Co_Applicant": "Co-Applicant",
    "Loan_Purpose": "Loan Purpose",
    "Property_Ownership": "Property Ownership",
    "Residential_Status": "Residential Status",
    "Education_Level": "Education Level",
    "Application_Channel": "Application Channel",
    "Region": "Region",
    "Total_Assets": "Total Assets",
    "Total_Liabilities": "Total Liabilities",
    "Monthly_Debt_Payment": "Monthly Debt Payment",
    "Dependents": "Dependents",
    "Age": "Applicant Age",
    "Gender": "Gender",
    "Marital_Status": "Marital Status",
}


def engineer_credit_features(df: pd.DataFrame) -> pd.DataFrame:
    """Compute leak-free cash-flow and resilience ratios for Model A."""
    out = df[CREDIT_RAW_COLS].copy()
    monthly_inc = out["Monthly_Income"].astype(float).clip(lower=1.0)
    annual_inc = out["Annual_Income"].astype(float).clip(lower=1.0)
    liabilities = out["Total_Liabilities"].astype(float).clip(lower=1.0)

    out["Liquidity_Months"] = (
        out["Savings_Balance"].astype(float) + out["Checking_Balance"].astype(float)
    ) / monthly_inc
    out["Loan_To_Annual_Income"] = out["Loan_Amount"].astype(float) / annual_inc
    out["Obligation_Ratio"] = out["Monthly_Debt_Payment"].astype(float) / monthly_inc
    out["Asset_Coverage_Ratio"] = out["Total_Assets"].astype(float) / liabilities
    return out


def engineer_sdg12_features(df: pd.DataFrame) -> pd.DataFrame:
    """Compute monthly outflow and expense-intensity features for Model B."""
    out = df[FIN_BASE_FEATURES].copy()
    income = out["Income"].astype(float).clip(lower=1.0)
    out["Total_Expenses"] = out[FIN_EXPENSE_COLS].astype(float).sum(axis=1)
    out["Expense_Ratio"] = out["Total_Expenses"] / income
    discretionary = (
        out["Groceries"].astype(float)
        + out["Transport"].astype(float)
        + out["Eating_Out"].astype(float)
        + out["Entertainment"].astype(float)
        + out["Utilities"].astype(float)
        + out["Miscellaneous"].astype(float)
    )
    out["Discretionary_Share"] = discretionary / income
    return out
