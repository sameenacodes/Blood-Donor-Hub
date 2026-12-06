-- DEMONSTRATION DATA ONLY (not real blood banks / stock)
USE urgentalert_db;
INSERT INTO blood_banks (name,address,phone,latitude,longitude) VALUES
('DEMO Blood Bank - Kovilpatti','Demo Address, Kovilpatti','0000000001',9.1720000,77.8680000),
('DEMO Blood Bank - Thoothukudi','Demo Address, Thoothukudi','0000000002',8.7642000,78.1348000);
INSERT INTO blood_bank_stock (blood_bank_id,blood_group,units_available) VALUES (1,'O+',5),(1,'A+',3),(1,'B+',2),(2,'O+',8),(2,'O-',2),(2,'AB+',1);
