import re
from flask import Flask, request, jsonify
app = Flask(__name__)
NUM = {"one":1,"two":2,"three":3,"four":4,"five":5,"six":6}
REL = ["brother","sister","father","mother","wife","husband","friend","son","daughter"]
# Tamil / Tanglish -> English keyword normalisation (rule-based; extend this table to support more phrases)
TA = {"ஏபி பாசிடிவ்":"ab positive","ஏபி நெகட்டிவ்":"ab negative","ஓ பாசிடிவ்":"o positive","ஓ நெகட்டிவ்":"o negative","ஏ பாசிடிவ்":"a positive","ஏ நெகட்டிவ்":"a negative","பி பாசிடிவ்":"b positive","பி நெகட்டிவ்":"b negative",
 "யூனிட்டுகள்":"units","யூனிட்":"units","யுனிட்":"units","ஒரு":"one","இரண்டு":"two","ரெண்டு":"two","மூன்று":"three","மூணு":"three","நான்கு":"four","நாலு":"four","ஐந்து":"five","அஞ்சு":"five",
 "விபத்து":"accident","அவசரம்":"critical","ஆபத்து":"critical","முக்கியம்":"critical","மருத்துவமனை":"hospital","மருத்துவமனையில்":"hospital",
 "அண்ண":"brother","தம்பி":"brother","அக்கா":"sister","தங்கை":"sister","அப்பா":"father","அம்மா":"mother","மனைவி":"wife","கணவர்":"husband",
 "rendu":"two","moonu":"three","munu":"three","naalu":"four","anju":"five","oru":"one","vibathu":"accident","accidenta":"accident","avasaram":"critical","aabathu":"critical","aspathiri":"hospital",
 "anna":"brother","thambi":"brother","akka":"sister","thangai":"sister","appa":"father","amma":"mother","manaivi":"wife"}
def normalize(t):
    for k in sorted(TA, key=len, reverse=True):
        t = t.replace(k, TA[k]) if not k.isascii() else re.sub(r"\b" + k + r"\b", TA[k], t)
    return t
STOP = set("unit units positive negative pos neg venum blood need needs needed at in to of for he she it is the a an and with la ku critical urgent emergency please required require my accident brother sister father mother wife husband one two three four five six".split())
def extract_hospital(t):
    """Speech-to-text rarely adds commas, so find the hospital keyword and take nearby name words until a filler word."""
    w = re.findall(r"[a-z\u0b80-\u0bff']+|[,.]", t)
    for i, x in enumerate(w):
        if x in ("hospital", "clinic", "college", "centre"):
            j = i
            while j > 0 and w[j-1] not in STOP and w[j-1] not in ",." and i - j < 4: j -= 1
            e = i + 1
            if e < len(w) and w[e] == ",": e += 1
            n = 0
            while e < len(w) and w[e] not in STOP and w[e] not in ",." and n < 2: e += 1; n += 1
            return " ".join(y for y in w[j:e] if y not in ",.").title()
    m = re.search(r"\bat ([a-z\u0b80-\u0bff][a-z\u0b80-\u0bff' ]*)", t)
    if m:
        out = []
        for y in m.group(1).split():
            if y in STOP: break
            out.append(y)
            if len(out) == 4: break
        if out: return " ".join(out).title()
    return None
@app.get("/health")
def health(): return jsonify(ok=True)
@app.post("/api/extract-emergency")
def extract():
    t = normalize((request.json or {}).get("text", "").lower())
    bg = re.search(r"\b(a|b|ab|o)\s*(positive|negative|pos|neg|\+|-|plus|minus)", t)
    group = None
    if bg: group = bg.group(1).upper() + ("+" if bg.group(2) in ("positive","+","plus","pos") else "-")
    units = None
    m = re.search(r"(\d+|one|two|three|four|five|six)\s*units?", t)
    if m: units = int(m.group(1)) if m.group(1).isdigit() else NUM[m.group(1)]
    hosp = extract_hospital(t)
    prio = "CRITICAL" if re.search(r"critical|serious|dying", t) else "URGENT"
    etype = "ACCIDENT" if "accident" in t else None
    rel = next((x for x in REL if x in t), None)
    out = dict(blood_group=group, units_required=units, hospital_name=hosp, priority=prio, emergency_type=etype, relationship=rel)
    return jsonify(extracted=out, missing=[k for k in ("blood_group","units_required","hospital_name") if not out[k]], method="rule-based NLP")
import os, json, joblib
_m = {}
def model(n):
    if n not in _m: _m[n] = joblib.load(f"models/{n}.joblib")
    return _m[n]
def meta(): return json.load(open("models/meta.json"))
@app.post("/api/predict-acceptance")
def acc():
    b = request.json or {}
    try: x = [[float(b[k]) for k in ("distance_km","is_available","hour","day_of_week","prev_accept_rate","successful_donations","avg_response_min","travel_radius_km")]]
    except (KeyError, ValueError, TypeError): return jsonify(error="Missing or invalid features"), 400
    pr = float(model("acceptance").predict_proba(x)[0][1])
    return jsonify(probability=round(pr,3), category="HIGH" if pr>=.7 else "MEDIUM" if pr>=.4 else "LOW", model=meta()["acceptance"])
@app.post("/api/predict-acceptance-batch")
def accb():
    items = (request.json or {}).get("items", [])
    keys = ("distance_km","is_available","hour","day_of_week","prev_accept_rate","successful_donations","avg_response_min","travel_radius_km")
    try: X = [[float(i[k]) for k in keys] for i in items]
    except (KeyError, ValueError, TypeError): return jsonify(error="Missing or invalid features"), 400
    if not X: return jsonify(probabilities=[])
    return jsonify(probabilities=[round(float(p), 4) for p in model("acceptance").predict_proba(X)[:, 1]], model=meta()["acceptance"])
@app.post("/api/predict-eta")
def eta():
    b = request.json or {}
    try: x = [[float(b[k]) for k in ("distance_km","avg_speed_kmph","hour","priority")]]
    except (KeyError, ValueError, TypeError): return jsonify(error="Missing or invalid features"), 400
    return jsonify(eta_minutes=round(float(model("eta").predict(x)[0]),1), prediction_type="ML estimate (synthetic training, no live traffic)", model=meta()["eta"])
BGI = {g: i for i, g in enumerate(["A+","A-","B+","B-","AB+","AB-","O+","O-"])}
@app.get("/api/model-info")
def info(): return jsonify(meta())
@app.post("/api/predict-demand")
def demand():
    b = request.json or {}
    try:
        g = BGI[b["blood_group"]]; rec = float(b["recent_requests_7d"])
        x = [[g, int(d["day_of_week"]), int(d["month"]), rec] for d in b["days"]]
    except (KeyError, ValueError, TypeError): return jsonify(error="Missing or invalid features"), 400
    return jsonify(predictions=[round(float(v), 2) for v in model("demand").predict(x)], model=meta()["demand"])
for _n in ("acceptance", "eta", "demand"):  # warm up models so the first emergency request is not slow
    try: model(_n)
    except Exception: pass
if __name__ == "__main__": app.run(host=os.getenv("HOST", "127.0.0.1"), port=5001)
