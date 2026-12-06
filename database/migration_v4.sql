-- Run once on an existing database (after v2, v3): hospital role, donor eligibility, check-in codes, web push
USE urgentalert_db;
ALTER TABLE users MODIFY role ENUM('DONOR','ADMIN','HOSPITAL') NOT NULL;
ALTER TABLE request_audit_logs MODIFY actor_type ENUM('PATIENT','DONOR','ADMIN','HOSPITAL','SYSTEM');
ALTER TABLE donors ADD COLUMN age INT NULL, ADD COLUMN weight_kg DECIMAL(5,1) NULL, ADD COLUMN gender ENUM('MALE','FEMALE','OTHER') NULL, ADD COLUMN consent_at DATETIME NULL;
ALTER TABLE donor_matches ADD COLUMN checkin_code CHAR(8) NULL, ADD COLUMN on_the_way_at DATETIME NULL, ADD COLUMN predicted_eta_min DECIMAL(6,1) NULL, ADD UNIQUE KEY uq_code (checkin_code);
CREATE TABLE IF NOT EXISTS push_subscriptions (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, endpoint VARCHAR(500) NOT NULL, p256dh VARCHAR(200) NOT NULL, auth VARCHAR(100) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_ep (endpoint(255)), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);
