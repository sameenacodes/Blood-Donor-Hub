import test from 'node:test'; import assert from 'node:assert';
import { scoreDonor } from './score.js';
const base = { stepKm: 10, successful: 2, total: 2, priority: 'CRITICAL' };
test('closer donor scores higher', () => assert.ok(scoreDonor({ ...base, distanceKm: 1 }) > scoreDonor({ ...base, distanceKm: 9 })));
test('reliable donor scores higher', () => assert.ok(scoreDonor({ ...base, distanceKm: 3 }) > scoreDonor({ ...base, distanceKm: 3, successful: 0 })));
test('higher acceptance probability ranks higher', () => assert.ok(scoreDonor({ ...base, distanceKm: 3, acceptance: 0.9 }) > scoreDonor({ ...base, distanceKm: 3, acceptance: 0.1 })));
