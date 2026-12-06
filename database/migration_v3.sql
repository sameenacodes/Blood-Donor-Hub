-- Run once on an existing database (after migration_v2.sql): adds QUEUED status for wave notifications
USE urgentalert_db;
ALTER TABLE donor_matches MODIFY status ENUM('NOTIFIED','ACCEPTED','DECLINED','ON_THE_WAY','ARRIVED','DONATED','REJECTED','QUEUED','EXPIRED') DEFAULT 'NOTIFIED';
