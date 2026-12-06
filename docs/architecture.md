# Architecture
React (Vite, TS, Tailwind, Framer Motion, Leaflet, Recharts) -> REST + Socket.IO -> Node/Express -> MySQL. Node calls the Flask AI service (scikit-learn, joblib). The frontend never talks to MySQL or the AI service directly (Vite proxies /api and /socket.io).
- Patients: no accounts. Request code + 256-bit tracking token (only the SHA-256 hash is stored; 7-day expiry).
- Donors/Admins: bcrypt + JWT (8h), role middleware.
- Matching: compatibility filter -> 90-day donation gap -> Haversine + donor travel radius -> radius steps 5/10/20/city -> weighted score (utils/score.js).
- Concurrency: accept/decline/on-the-way/arrived run in a transaction with SELECT ... FOR UPDATE on the match and request rows.
- Realtime rooms: `user:<id>` (donor/admin), `request:<code>` (patient, verified by token).
- AI: rule-based voice-text extraction; acceptance, ETA, demand models trained on SYNTHETIC data (see ai-service/train_models.py and models/meta.json). ETA assumes 30 km/h average speed; no live traffic.
- Medical safety: matching is an initial filter only; cross-matching must be done by medical professionals.
