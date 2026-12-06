-- Run once (after v2..v5): login lockout, password reset, escalation flag, blood bank staff role
USE urgentalert_db;
ALTER TABLE users MODIFY role ENUM('DONOR','ADMIN','HOSPITAL','BANK') NOT NULL;
ALTER TABLE users ADD COLUMN failed_logins INT NOT NULL DEFAULT 0, ADD COLUMN locked_until DATETIME NULL, ADD COLUMN blood_bank_id INT NULL;
ALTER TABLE request_audit_logs MODIFY actor_type ENUM('PATIENT','DONOR','ADMIN','HOSPITAL','BANK','SYSTEM');
ALTER TABLE blood_requests ADD COLUMN escalated_at DATETIME NULL;
CREATE TABLE IF NOT EXISTS password_resets (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, token_hash CHAR(64) NOT NULL UNIQUE, expires_at DATETIME NOT NULL, used_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);
