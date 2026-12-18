import { readFileSync, copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { mountKnowledgeImageV5 } from '@knolo/core';
import { read, save, root, build, mount, call, temp, clean } from './box.mjs';
import { search, requests } from './mcp.mjs';
import { replay } from './replay.mjs';

export const evidence = join(root, 'evidence');
export const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const keys = Object.keys(requests);
const filename = (dir, key) => join(dir, key + '.receipt.json');
const cli = (dir, ...args) => JSON.parse(call(dir, 'cli', 'receipt', ...args));

// A valid receipt for the wrong question must not stand in for the missing one.
export function bind(key, bundle, image) {
  const r = bundle.receipt;
  assert.equal(bundle.principal, 'box:reader');
  assert.equal(r.query, requests[key], 'wrong question for ' + key);
  assert.equal(r.match, 'all');
  assert.equal(r.hitCount, 1);
  const { plan, hits } = r.queryResult;
  assert.equal(plan.textQuery.mode, 'all');
  assert.deepEqual(
    plan.textQuery.terms,
    requests[key].split(' ').map((text) => ({ text, phrase: false }))
  );
  assert.equal(hits.length, 1);
  const object = image.objects.find(
    (x) => x.meta.path === 'cards/' + key + '/SKILL.md'
  );
  assert(object, 'missing source ' + key);
  assert.equal(hits[0].objectId, object.id);
  assert.deepEqual(r.returned, [
    { objectId: object.id, start: 0, end: object.bytes.length },
  ]);
  const text = Buffer.from(object.bytes).toString('utf8');
  const rows = text.split('\n').filter((s) => s.startsWith('{'));
  assert.equal(rows.length, 1);
  return JSON.parse(rows[0]);
}
export function inspect(dir, scratch, record = false) {
  const img = join(dir, 'skills.v5'),
    bytes = readFileSync(img);
  const image = mountKnowledgeImageV5(bytes);
  const pin = { sha256: sha(bytes), stateRoot: image.stateRoot };
  assert.deepEqual(pin, read(join(dir, 'pin.json')));
  assert.equal(image.objects.length, 4);
  const cards = {},
    report = {};
  for (const key of keys) {
    const file = filename(dir, key);
    const verify = cli(scratch, 'verify', file, '--pack', img);
    assert.equal(verify.ok, true);
    const cite = cli(scratch, 'cite', file, '--pack', img);
    assert.equal(cite.bundleSha256, 'sha256-' + sha(readFileSync(file)));
    assert.equal(cite.pack.byteSha256, pin.sha256);
    assert.equal(cite.pack.stateRoot, pin.stateRoot);
    const bundle = read(file);
    assert.equal(bundle.redacted.caller, true);
    assert.deepEqual(bundle.policy, read(join(dir, 'policy.json')));
    cards[key] = bind(key, bundle, image);
    report[key] = { verify, cite };
  }
  const out = join(dir, 'verify-cite.json');
  if (record) save(out, report);
  else assert.deepEqual(report, read(out));
  return { cards, pin, report };
}
export async function generate(dir, scratch) {
  mkdirSync(dir, { recursive: true });
  const pack = build(scratch);
  copyFileSync(pack.image, join(dir, 'skills.v5'));
  copyFileSync(pack.policy, join(dir, 'policy.json'));
  save(join(dir, 'pin.json'), pack.pin);
  const { config, audit } = mount(scratch, pack);
  const live = await search(config);
  assert.equal(readdirSync(audit).length, keys.length);
  for (const file of readdirSync(audit)) {
    const r = read(join(audit, file));
    const key = keys.find((k) => requests[k] === r.query);
    assert(key);
    assert.equal(live[key].hits.length, 1);
    assert.equal(live[key].hits[0].objectId, r.returned[0].objectId);
    const result = cli(
      scratch,
      'export',
      r.receiptId,
      '--config',
      config,
      '--out',
      filename(dir, key),
      '--redact'
    );
    assert.equal(result.ok, true);
  }
  return inspect(dir, scratch, true);
}
export function summarize({ cards, pin }) {
  const result = replay(cards);
  assert.deepEqual(result.ready, ['E']);
  console.log('4 checked receipts · SHA-256', pin.sha256);
  console.log(pin.stateRoot);
  console.log(
    'At +' + result.at + 's',
    result.quotes.map((q) => q.id + ' ' + q.status).join(' | ')
  );
}
