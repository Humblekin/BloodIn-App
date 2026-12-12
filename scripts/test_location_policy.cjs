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

const migrationPath = path.join(
  __dirname,
  '..',
  'supabase',
  'migrations',
  '20261212000000_location_discovery_without_gps.sql',
);
const migration = fs.readFileSync(migrationPath, 'utf8');
const noLocationBranch = migration
  .split('IF v_own_coordinates IS NULL THEN')[1]
  ?.split('RETURN;')[0];
assert.ok(noLocationBranch, 'The nearby RPC has an explicit no-location discovery path');
assert.match(noLocationBranch, /NULL::DOUBLE PRECISION/, 'No-location results have no distances');
assert.match(noLocationBranch, /ps\.show_in_discovery = true/, 'No-location results respect discovery visibility');
assert.match(noLocationBranch, /user_blocks/, 'No-location results respect user blocks');
assert.match(noLocationBranch, /p_blood_group/, 'No-location results retain blood-group filtering');
assert.doesNotMatch(noLocationBranch, /ST_Distance|ST_DWithin|current_coordinates|home_coordinates/);
assert.match(
  migration,
  /IF auth\.uid\(\) IS NULL OR p_user_id IS DISTINCT FROM auth\.uid\(\)/,
  'The existing nearby RPC remains scoped to the signed-in user',
);
assert.doesNotMatch(migration, /CREATE POLICY|ALTER TABLE .*ROW LEVEL SECURITY/i);

const homeAreaFunction = migration
  .split('CREATE OR REPLACE FUNCTION public.set_user_home_area')[1]
  ?.split('$$;')[0];
assert.ok(homeAreaFunction, 'Manual area updates use a dedicated database function');
assert.match(homeAreaFunction, /FROM public\.cities/, 'Manual areas use saved city records');
assert.match(homeAreaFunction, /ST_MakePoint/, 'Approximate points come from database city coordinates');
assert.doesNotMatch(homeAreaFunction, /current_coordinates|coordinates_updated_at/);

console.log('✔ PASS: legacy and stale saved coordinates remain discoverable.');
console.log('✔ PASS: inaccurate browser readings are rejected and saved points are protected.');
console.log('✔ PASS: locationless discovery has privacy filters and no distances.');
console.log('✔ PASS: manual area selection uses database coordinates without changing current GPS.');
