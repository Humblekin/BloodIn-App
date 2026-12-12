const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const policyPath = path.join(__dirname, '..', 'src', 'features', 'location', 'locationPolicy.ts');
const source = fs.readFileSync(policyPath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
const compiledExports = {};
vm.runInNewContext(compiled, { exports: compiledExports });

const {
  canSaveBrowserLocation,
  classifyNearbyLocationSource,
  isAcceptableLocationAccuracy,
} = compiledExports;

console.log('--- Location compatibility and accuracy policy ---');
const now = Date.parse('2026-12-12T12:00:00.000Z');

assert.equal(
  classifyNearbyLocationSource({ current_coordinates: { type: 'Point' } }, now),
  'saved',
  'Legacy current coordinates without timestamp metadata remain usable',
);
assert.equal(
  classifyNearbyLocationSource({
    current_coordinates: { type: 'Point' },
    coordinates_updated_at: new Date(now - 60_000).toISOString(),
  }, now),
  'gps',
  'A fresh current fix is marked as GPS',
);
assert.equal(
  classifyNearbyLocationSource({
    current_coordinates: { type: 'Point' },
    coordinates_updated_at: new Date(now - 60 * 60_000).toISOString(),
  }, now),
  'saved',
  'A stale current fix remains usable as the last saved location',
);
assert.equal(
  classifyNearbyLocationSource({ home_coordinates: { type: 'Point' } }, now),
  'home',
  'A saved home point is used when no current point exists',
);
assert.equal(classifyNearbyLocationSource({}, now), 'none');

assert.equal(isAcceptableLocationAccuracy(5000, 'android'), true);
assert.equal(isAcceptableLocationAccuracy(5000.1, 'android'), false);
assert.equal(isAcceptableLocationAccuracy(25000, 'web'), true);
assert.equal(isAcceptableLocationAccuracy(25000.1, 'web'), false);
assert.equal(isAcceptableLocationAccuracy(null, 'web'), false);
assert.equal(isAcceptableLocationAccuracy(-1, 'android'), false);

assert.equal(canSaveBrowserLocation(null), true);
assert.equal(
  canSaveBrowserLocation({ type: 'Point' }),
  false,
  'A browser fix cannot overwrite an existing mobile or legacy current point',
);

console.log('✔ PASS: legacy and stale saved coordinates remain discoverable.');
console.log('✔ PASS: inaccurate browser readings are rejected and saved points are protected.');
