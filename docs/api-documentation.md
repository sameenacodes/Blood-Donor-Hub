# API (base /api). Auth: `Authorization: Bearer <JWT>`
## Auth
POST /auth/donor/register | /auth/donor/login | /auth/admin/login
## Public (no login)
POST /public/requests -> {request_code, tracking_token, flagged}
GET /public/requests/:code/status?token= -> status, units, hospital, donors_on_the_way (positions only)
## Donor (role DONOR)
GET|PUT /donors/profile; PUT /donors/availability {is_available}; PUT /donors/location {latitude,longitude}; GET /donors/emergency-requests
## Matching
POST /matching/match/:id/accept | decline | on-the-way | arrived | location {latitude,longitude} (DONOR)
POST|GET /matching/request/:id (ADMIN)
NOTE: `arrived` does NOT count units. Admin/hospital confirmation does: GET /admin/pending-donations, POST /admin/matches/:id/confirm | reject.
## Blood banks (public)
GET /blood-banks; GET /blood-banks/nearby?lat&lng&blood_group; GET /blood-banks/:id/stock
## AI
POST /ai/extract-emergency {text} (public); POST /ai/predict-eta, /ai/predict-acceptance (DONOR/ADMIN); POST /ai/predict-demand {blood_group} (ADMIN)
## Admin (role ADMIN)
GET /admin/dashboard | requests | donors | blood-banks | suspicious-requests | analytics | audit-logs | model-info; PUT /admin/suspicious-requests/:id {status: CLEARED|CONFIRMED}

## Added later
POST /auth/hospital/login; POST /hospital/lookup|confirm|reject {code}; GET /hospital/pending (HOSPITAL or ADMIN)
GET /push/public-key; POST /push/subscribe (DONOR)
Donor register now requires age (18-65), weight_kg (>=45), gender, consent=true. GET /donors/emergency-requests returns checkin_code once the donor accepts.
POST /public/requests returns 429 after 3 requests per phone per hour.
