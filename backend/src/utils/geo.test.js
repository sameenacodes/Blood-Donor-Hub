import test from 'node:test'; import assert from 'node:assert';
import { canDonate, haversineKm } from './geo.js';
test('O- can donate to AB+', () => assert.ok(canDonate('O-', 'AB+')));
test('A+ cannot donate to O+', () => assert.ok(!canDonate('A+', 'O+')));
test('haversine ~0 for same point', () => assert.ok(haversineKm(9.17, 77.86, 9.17, 77.86) < 0.001));
