"""Retrain the acceptance model from REAL logged outcomes (donor_matches table).
Usage: python retrain_from_db.py [--dry-run]    (DB_HOST/DB_USER/DB_PASSWORD/DB_NAME from environment; MIN_ROWS default 200)
Until enough real outcomes exist the synthetic model stays in use (and is labelled synthetic)."""
import os, sys, json, shutil, joblib, numpy as np, pandas as pd, pymysql
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score, accuracy_score
MIN_ROWS, DRY = int(os.getenv("MIN_ROWS", 200)), "--dry-run" in sys.argv
con = pymysql.connect(host=os.getenv("DB_HOST", "localhost"), user=os.getenv("DB_USER", "root"), password=os.getenv("DB_PASSWORD", ""), database=os.getenv("DB_NAME", "urgentalert_db"))
df = pd.read_sql("""SELECT m.donor_id, m.distance_km, HOUR(m.notified_at) hour, WEEKDAY(m.notified_at) dow, d.successful_donations, d.travel_radius_km, m.status,
  TIMESTAMPDIFF(MINUTE,m.notified_at,m.responded_at) resp FROM donor_matches m JOIN donors d ON d.id=m.donor_id
  WHERE m.status IN ('ACCEPTED','ON_THE_WAY','ARRIVED','DONATED','REJECTED','DECLINED','EXPIRED')""", con); con.close()
if len(df) < MIN_ROWS: sys.exit(f"Not enough real data yet ({len(df)}/{MIN_ROWS} outcomes). Keeping the current model.")
df["y"] = df.status.isin(["ACCEPTED", "ON_THE_WAY", "ARRIVED", "DONATED", "REJECTED"]).astype(int)
if df.y.nunique() < 2: sys.exit("Only one outcome class so far (need both accepts and declines/expiries).")
g = df.groupby("donor_id"); n = g.y.transform("count"); den = (n - 1).clip(lower=1); resp = df.resp.fillna(15)
df["prev_accept_rate"] = np.where(n > 1, (g.y.transform("sum") - df.y) / den, 0.5)      # leave-one-out: no label leakage
df["avg_response_min"] = np.where(n > 1, (resp.groupby(df.donor_id).transform("sum") - resp) / den, 15); df["is_available"] = 1
FEATS = ["distance_km", "is_available", "hour", "dow", "prev_accept_rate", "successful_donations", "avg_response_min", "travel_radius_km"]  # same order as inference
X, y = df[FEATS].astype(float).values, df.y.values
Xa, Xb, ya, yb = train_test_split(X, y, test_size=.2, random_state=1, stratify=y if min(np.bincount(y)) > 1 else None)
clf = RandomForestClassifier(200, random_state=1).fit(Xa, ya)
auc = roc_auc_score(yb, clf.predict_proba(Xb)[:, 1]) if len(set(yb)) > 1 else float("nan")
info = dict(model="RandomForestClassifier", accuracy=round(accuracy_score(yb, clf.predict(Xb)), 3), roc_auc=round(float(auc), 3), synthetic=False, trained_on_rows=int(len(df)))
print(info)
if DRY: sys.exit("--dry-run: model not saved.")
if not os.path.exists("models/acceptance_synthetic.joblib"): shutil.copy("models/acceptance.joblib", "models/acceptance_synthetic.joblib")
joblib.dump(clf, "models/acceptance.joblib"); meta = json.load(open("models/meta.json")); meta["acceptance"] = info; json.dump(meta, open("models/meta.json", "w"), indent=1); print("Saved. Restart the AI service.")
