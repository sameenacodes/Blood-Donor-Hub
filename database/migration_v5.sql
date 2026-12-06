-- Run once (after v2, v3, v4): hospital staff accounts get a registered hospital location
USE urgentalert_db;
ALTER TABLE users ADD COLUMN hospital_name VARCHAR(150) NULL, ADD COLUMN hospital_lat DECIMAL(10,7) NULL, ADD COLUMN hospital_lng DECIMAL(10,7) NULL, ADD COLUMN hospital_radius_m INT NULL;
-- Existing demo hospital staff account gets the demo hospital (Kovilpatti). Change these values to your own hospital if needed.
UPDATE users SET hospital_name='Government Hospital, Kovilpatti (demo)', hospital_lat=9.172, hospital_lng=77.868, hospital_radius_m=1500 WHERE role='HOSPITAL' AND hospital_lat IS NULL;
