-- Run once if you already created the database with the older schema.sql
USE urgentalert_db;
ALTER TABLE donor_matches MODIFY status ENUM('NOTIFIED','ACCEPTED','DECLINED','ON_THE_WAY','ARRIVED','DONATED','REJECTED','EXPIRED') DEFAULT 'NOTIFIED';
