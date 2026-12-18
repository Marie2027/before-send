import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { mountKnowledgeImageV5 } from '@knolo/core';
import { temp, clean, read, call, save } from '../src/box.mjs';
import { inspect, bind, evidence } from '../src/proof.mjs';
import { replay } from '../src/replay.mjs';

const dir = temp();
after(() => clean(dir));
const { cards, pin } = inspect(evidence, dir);
const events = cards.inbox.events;
const path = join(evidence, 'skills.v5');
const image = mountKnowledgeImageV5(readFileSync(path));
const bundle = (key) => read(join(evidence, key + '.receipt.json'));

test('Four CLI-verified queries bind to their own whole objects', () => {
  assert.equal(pin.stateRoot, image.stateRoot);
  assert.equal(Object.keys(cards).length, 4);
  for (const key of Object.keys(cards)) {
    for (const wrong of Object.keys(cards).filter((x) => x !== key)) {
      assert.throws(() => bind(key, bundle(wrong), image), /wrong question/);
    }
  }
});
test('The CLI rejects an edited query result even with the right pin', () => {
  const changed = bundle('rules');
  changed.receipt.queryResult.hits[0].objectId =
    bundle('queue').receipt.queryResult.hits[0].objectId;
  const file = join(dir, 'changed.json');
  save(file, changed);
  assert.throws(
    () => call(dir, 'cli', 'receipt', 'verify', file, '--pack', path),
    (err) => err.status > 0
  );
});
test('The CLI rejects a one-byte edit to the image', () => {
  const data = readFileSync(path);
  data[Math.floor(data.length / 2)] ^= 1;
  const other = join(dir, 'changed.v5');
  writeFileSync(other, data);
  assert.throws(
    () =>
      call(
        dir,
        'cli',
        'receipt',
        'verify',
        join(evidence, 'queue.receipt.json'),
        '--pack',
        other
      ),
    (err) => err.status > 0
  );
});

test('Independent expected decisions at each second', () => {
  const trace = [
    'ABCDE',
    'ABCDE',
    'ABDE',
    'ABDE',
    'ABDE',
    'DE',
    'DE',
    'E',
    'E',
    'E',
  ];
  for (const [s, expected] of trace.entries()) {
    const result = replay(cards, s);
    assert.equal(result.hold, undefined);
    assert.equal(result.ready.join(''), expected);
  }
  assert.deepEqual(
    replay(cards).quotes.map((q) => q.status),
    ['opt-out', 'opt-out', 'reply', 'closed', 'ready']
  );
});
function* permutations(xs) {
  if (!xs.length) {
    yield [];
    return;
  }
  for (const [i, item] of xs.entries()) {
    for (const rest of permutations(xs.filter((_, j) => j !== i)))
      yield [item, ...rest];
  }
}
test('The 120 arrival orders agree at all ten observation times', () => {
  let n = 0;
  for (const order of permutations(events)) {
    for (let t = 0; t <= 9; t++) {
      assert.deepEqual(replay(cards, t, order), replay(cards, t));
      n++;
    }
  }
  assert.equal(n, 1200);
});
test('All 31 incomplete final views hold, including a missing redelivery', () => {
  for (let mask = 0; mask < 31; mask++) {
    const partial = events.filter((_, i) => mask & (1 << i));
    const r = replay(cards, 9, partial);
    assert.match(r.hold, /missing sequence/);
    assert.deepEqual(r.ready, []);
  }
});
test('Review unclassified Spanish and English requests. Recognize exact stop words even if tagged reply.', () => {
  for (const text of ['No quiero más', 'please cancel', 'STOP!', '']) {
    const input = structuredClone(events);
    input[1][5] = text;
    assert.ok(replay(cards, 5, input).hold);
  }
  for (const text of ['STOP', 'bAjA', ' Stop ']) {
    const input = structuredClone(events);
    input[1][4] = 'reply';
    input[1][5] = text;
    assert.deepEqual(replay(cards, 5, input).ready, ['D', 'E']);
  }
});
test('Duplicate rows and replayed ids apply once. Conflicting copies hold.', () => {
  assert.equal(replay(cards).unique, 4);
  assert.deepEqual(replay(cards, 9, events.concat(events)), replay(cards));
  const bad = structuredClone(events);
  bad.at(-1)[3] = 'D';
  assert.equal(replay(cards, 9, bad).hold, 'event id conflict');
  assert.equal(replay(cards, 9, events.concat(bad)).hold, 'sequence conflict');
});
test('The old grant cannot reinstate B or fill an absent grant', () => {
  const changed = structuredClone(cards);
  changed.queue.rows[4][3] = null;
  assert.equal(replay(changed).quotes.at(-1).status, 'no grant');
  assert.deepEqual(replay(changed).ready, []);
});
test('No prediction beyond the last head or with a malformed boundary', () => {
  for (const at of [-1, 0.2, 10, NaN]) assert.ok(replay(cards, at).hold);
  const changed = structuredClone(cards);
  changed.barrier.marks[2][1] = 1;
  assert.ok(replay(changed).hold);
});
test('A normal reply pauses one quote. An opt-out crosses only matching shop and destination.', () => {
  const changed = structuredClone(cards);
  changed.inbox.events[0][3] = 'B';
  assert.deepEqual(replay(changed, 2).ready, ['A', 'C', 'D', 'E']);
  assert.deepEqual(replay(changed, 5).ready, ['C', 'D', 'E']);
  changed.inbox.events[2][5] = 'accepted';
  assert.deepEqual(replay(changed).ready, ['C', 'E']);
});
test('A complete queue-time check is a stale dispatch-time view', () => {
  assert.equal(replay(cards, 0, []).ready.length, 5);
  assert.equal(replay(cards, 9, []).hold, 'missing sequence 1');
  assert.deepEqual(replay(cards, 9).ready, ['E']);
});
