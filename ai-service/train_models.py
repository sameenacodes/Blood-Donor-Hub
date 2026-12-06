"""Trains models on SYNTHETIC data (no real history exists). Metadata marks them synthetic."""
import json, joblib, numpy as np
from sklearn.ensemble import RandomForestClassifier, GradientBoostingRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, roc_auc_score, mean_absolute_error, r2_score
rng = np.random.default_rng(42); N = 5000; meta = {}
# Acceptance: distance, available, hour, dow, prev_accept_rate, successful, avg_resp_min, radius
d = rng.uniform(0.5, 30, N); av = rng.integers(0, 2, N); hr = rng.integers(0, 24, N); dow = rng.integers(0, 7, N)
pa = rng.uniform(0, 1, N); sd = rng.integers(0, 15, N); rt = rng.uniform(1, 60, N); rad = rng.choice([5, 10, 20, 30], N)
z = -0.12*d + 1.5*av + 2.0*pa + 0.05*sd - 0.02*rt + 0.3*((hr > 7) & (hr < 21)) - 0.5
y = (rng.uniform(0, 1, N) < 1/(1+np.exp(-z))).astype(int)
X = np.c_[d, av, hr, dow, pa, sd, rt, rad]; Xa, Xb, ya, yb = train_test_split(X, y, test_size=.2, random_state=1)
clf = RandomForestClassifier(200, random_state=1).fit(Xa, ya)
meta['acceptance'] = dict(model='RandomForestClassifier', accuracy=round(accuracy_score(yb, clf.predict(Xb)), 3), roc_auc=round(roc_auc_score(yb, clf.predict_proba(Xb)[:, 1]), 3), synthetic=True)
joblib.dump(clf, 'models/acceptance.joblib')
# ETA: distance_km, speed_kmph, hour, priority(0-2) -> minutes
d = rng.uniform(0.5, 40, N); sp = rng.uniform(15, 55, N); hr = rng.integers(0, 24, N); pr = rng.integers(0, 3, N)
rush = ((hr >= 8) & (hr <= 10)) | ((hr >= 17) & (hr <= 20))
t = d/sp*60*(1+0.25*rush) + 3 + rng.normal(0, 2, N)
X = np.c_[d, sp, hr, pr]; Xa, Xb, ya, yb = train_test_split(X, t, test_size=.2, random_state=1)
reg = GradientBoostingRegressor(random_state=1).fit(Xa, ya); p = reg.predict(Xb)
meta['eta'] = dict(model='GradientBoostingRegressor', mae_minutes=round(mean_absolute_error(yb, p), 2), r2=round(r2_score(yb, p), 3), synthetic=True)
joblib.dump(reg, 'models/eta.joblib'); json.dump(meta, open('models/meta.json', 'w'), indent=1); print(json.dumps(meta, indent=1))
# Demand: blood_group_idx, day_of_week, month, requests_last_7d -> expected requests/day (SYNTHETIC)
from sklearn.ensemble import GradientBoostingRegressor as GBR
base = np.array([2.4, 0.6, 2.2, 0.5, 0.8, 0.3, 3.0, 0.7]); g = rng.integers(0, 8, N); dw = rng.integers(0, 7, N); mo = rng.integers(1, 13, N)
rec = base[g]*7*rng.uniform(.6, 1.4, N)
y = base[g]*(1+0.15*(dw >= 4)+0.1*np.isin(mo, [6, 7, 12])) + 0.05*(rec-base[g]*7) + rng.normal(0, .3, N)
X = np.c_[g, dw, mo, rec]; Xa, Xb, ya, yb = train_test_split(X, y, test_size=.2, random_state=1)
dm = GBR(random_state=1).fit(Xa, ya); p = dm.predict(Xb)
meta['demand'] = dict(model='GradientBoostingRegressor', mae=round(mean_absolute_error(yb, p), 3), r2=round(r2_score(yb, p), 3), synthetic=True, note='Trained on synthetic data; location is not a model feature.')
joblib.dump(dm, 'models/demand.joblib'); json.dump(meta, open('models/meta.json', 'w'), indent=1); print(meta['demand'])
