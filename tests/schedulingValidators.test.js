import test from 'node:test';
import assert from 'node:assert/strict';
import plan from '../fixtures/day1-invalid.json' with { type: 'json' };
import {
  validateChainingConsistency,
  validateDayPlan,
  validateMissingRouteCoverage,
  validateNoTemporalOverlap,
  validatePernocteRule,
  validateUnitUniquenessPerDriver,
} from '../scheduling/validators.js';

test('detecta unidad duplicada por chofer', () => {
  const violations = validateUnitUniquenessPerDriver(plan);
  assert.equal(violations.some((v) => v.code === 'UNIT_DUPLICATED_FOR_DRIVER'), true);
});

test('detecta rutas sin cobertura', () => {
  const violations = validateMissingRouteCoverage(plan);
  assert.equal(violations.some((v) => v.routeId === 'r3'), true);
});

test('detecta violación de pernocte y encadenación', () => {
  const pernocte = validatePernocteRule(plan);
  const chaining = validateChainingConsistency(plan);
  assert.equal(pernocte.length > 0, true);
  assert.equal(chaining.length > 0, true);
});

test('no reporta solapamiento temporal cuando no lo hay', () => {
  const violations = validateNoTemporalOverlap(plan);
  assert.equal(violations.length, 0);
});

test('resume todas las violaciones en validateDayPlan', () => {
  const violations = validateDayPlan(plan);
  assert.equal(violations.length >= 4, true);
});
