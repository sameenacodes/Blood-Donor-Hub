# UrgentAlert (Phases 1-3)
Done: MySQL schema (12 tables), demo seed, Express API (donor register/login, admin login, anonymous patient request + secure token tracking, duplicate flag), blood compatibility + Haversine (with tests), Flask rule-based voice-text extraction.
Not yet built: React frontend, matching engine, Socket.IO flows, ML models, admin analytics (next phases).

## Status (final)
All planned features implemented: anonymous patient requests with secure tracking, voice assistant (browser speech + manual fallback), matching engine, real-time alerts, accept/decline with row locking, partial/full fulfilment, Leaflet live tracking + ETA, blood bank fallback + admin stock management, duplicate detection + review, demand/acceptance/ETA models, admin dashboard (Recharts), audit logs, docs.
Verified: unit tests (`npm test`) and integration tests (`npm run test:integration`, needs MySQL + backend running) passed on MariaDB 10.11 (MySQL-compatible) during development. Frontend builds. Browser UI was NOT manually tested end-to-end.
Limits: ML models use SYNTHETIC training data; ETA assumes 30 km/h and no live traffic; demand model ignores location; Tamil/Tanglish extraction not implemented (rule-based English only); donor-to-patient chat/SMS not included.
Change the default admin password in .env before any real use.

## Real-world flow (as implemented)
Request -> auto matching -> donor accepts -> on the way (live map) -> ARRIVED -> **admin/hospital confirms donation** (units counted only now) -> PARTIALLY_FULFILLED / FULFILLED. If a donor is rejected or declines, remaining units trigger another matching round (radius expands 5/10/20/city). No donors anywhere -> BLOOD_BANK_FALLBACK (only banks with recorded stock). Existing database? Run `database/migration_v2.sql` once.
Limit: there is no separate hospital-staff login; admins confirm donations. UrgentAlert coordinates only; hospitals decide eligibility and cross-matching.

## Quick start (one command after setup)
`npm install` (repo root) -> `npm run setup` (installs everything and trains models) -> `npm run dev` starts API (5000), AI (5001) and web (5173) together. Still needs MySQL + `backend/.env`.
Existing DB: run `database/migration_v2.sql` then `database/migration_v3.sql` once.

## What each of the 7 improvements is (and its limits)
1. Alerts: live socket + **Web Push** (works with the tab closed; needs VAPID keys and HTTPS or localhost; not tested on a real phone) + optional **SMS** (Twilio is paid; `console` provider logs for demos). Requester gets a tracking-link SMS when SMS is on.
2. Waves + scheduler: see below.
3. **Hospital staff role** (`/hospital/login`) and **donor check-in code + QR**. Staff type/scan the code, then confirm. No in-browser camera scanner yet.
4. Abuse/trust: 3 requests per phone per hour, donor age/weight/gender-based donation gap, consent, 180-day anonymisation. **Phone OTP is NOT built** (needs an SMS provider).
5. Speed: SQL spatial pre-filter (`ST_Distance_Sphere`), lazy-loaded routes, fewer animated cells on weak devices / reduced motion. Redis socket adapter not added (single server).
6. AI: acceptance probability is used in ranking; real outcomes are logged in `donor_matches`; `ai-service/retrain_from_db.py` retrains from them once 200+ outcomes exist; Tamil/Tanglish keyword extraction + Tamil speech option. Models are still synthetic until you retrain.
7. Setup: `docker compose up --build` (untested here) and `npm run dev`. **Not done:** httpOnly-cookie sessions (JWT is still in localStorage). e-RaktKosh has a public web portal for stock, but no documented open API was found, so stock is entered by blood bank staff via the admin panel.
Existing DB: run migration_v2, v3, v4 in order.

## Smart notifications
Matching ranks donors (distance, reliability, AI acceptance probability, priority). Only the best wave is alerted first (3+ donors); others wait as QUEUED. A scheduler (every 20 s) promotes the next wave if nobody answers within 2 min, expires stale alerts, widens the radius, and falls back to blood banks. Tune with WAVE_SECONDS / SCHEDULER_SECONDS in .env.

## Setup
1. Node 18+, Python 3.10+, MySQL 8.
2. `mysql -u root -p < database/schema.sql` and `< database/seed.sql`
3. Backend: `cd backend && cp .env.example .env` (edit), `npm install && npm run seed:admin && npm run dev`
4. AI: `cd ai-service && python -m venv venv && venv\Scripts\activate && pip install -r requirements.txt && python train_models.py && python app.py`
5. Frontend: `cd frontend && npm install && npm run dev` then open http://localhost:5173
6. Tests: `cd backend && npm test`
