import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalJSON, parseStrictJSON, canonicalHash, xoshiro128ss, deriveStream } from './deterministic.ts';
import { createMemoryCAS } from './runtime.mjs';

test('RNG rejects sparse states, including inherited indices', () => {
  const inherited = [1, , 3, 4];
  Object.setPrototypeOf(inherited, Object.assign(Object.create(Array.prototype), {1: 2}));
  for (const state of [Array(4), [1, , 3, 4], inherited]) {
    assert.throws(() => xoshiro128ss(state), /INVALID_RNG_STATE/);
  }
});
test('RNG rejects non-arrays and non-uint32 words without coercion', () => {
  for (const state of [null, '1234', new Uint32Array([1,2,3,4]), [1,2,3,'4'], [1,2,3,NaN], [1,2,3,1.5], [1,2,3,-1], [1,2,3,2**32]]) {
    assert.throws(() => xoshiro128ss(state), /INVALID_RNG_STATE/);
  }
});
test('RNG rejects accessor words without invoking them', () => {
  const state = [1,2,3,4]; let reads = 0;
  Object.defineProperty(state, '1', {get(){ reads++; return 2; }, enumerable:true});
  assert.throws(() => xoshiro128ss(state), /INVALID_RNG_STATE/);
  assert.equal(reads, 0);
});
test('stream scope rejects coercible non-string tokens and seed', async () => {
  const args = ['00112233445566778899aabbccddeeff','v1','u','match','f','w','carry'];
  for (const [index, value] of [[0, new String(args[0])], [1, 1], [2, null], [6, {toString: () => 'carry'}]]) {
    const bad = [...args]; bad[index] = value;
    await assert.rejects(deriveStream(...bad), /INVALID_SEED_SCOPE/);
  }
});
test('strict JSON parser rejects non-string sources', () => {
  for (const source of [null, 1, {}, new String('null')]) assert.throws(() => parseStrictJSON(source), /INVALID_JSON/);
});
test('canonical JSON preserves valid Unicode pairs and rejects unpaired surrogates in keys and values', async () => {
  const valid = {'😀':'é', other:'e\u0301'};
  assert.equal(canonicalJSON(parseStrictJSON(canonicalJSON(valid))), canonicalJSON(valid));
  assert.equal(await canonicalHash(valid), await canonicalHash(parseStrictJSON(canonicalJSON(valid))));
  assert.notEqual(await canonicalHash('é'), await canonicalHash('e\u0301'));
  for (const value of ['\ud800', '\udc00', {'\ud800':1}, {nested:['\udc00']}]) assert.throws(() => canonicalJSON(value), /INVALID_UNICODE/);
  for (const source of ['{"\\ud800":1}', '"\\udc00"']) assert.throws(() => parseStrictJSON(source), /INVALID_UNICODE/);
});
test('memory CAS mock rejects incompatible JSON at creation and commit, leaving revision untouched', () => {
  const invalid = [{text:'\ud800'}, {'\udc00':1}, {nested:[,1]}, {nested:undefined}];
  const cmd = {universeId:'u', commandId:'c', expectedRevision:0};
  const hash = 'a'.repeat(64);
  for (const state of invalid) {
    assert.throws(() => createMemoryCAS('u', state), /INVALID_STATE/);
    const store = createMemoryCAS('u', {text:'😀'});
    assert.throws(() => store.commit(cmd, hash, state), /INVALID_STATE/);
    assert.deepEqual(store.read(), {revision:0,state:{text:'😀'}});
    assert.equal(store.commit(cmd, hash, {text:'é'}).kind, 'COMMITTED');
  }
});
