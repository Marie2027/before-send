import { inspect, evidence } from './proof.mjs';
import { temp, clean } from './box.mjs';
import { replay } from './replay.mjs';

const dir = temp();
try {
  const { cards, pin, report } = inspect(evidence, dir);
  const [second = '9', omit] = process.argv.slice(2);
  if (!/^[0-9]$/.test(second) || (omit && !/^[1-5]$/.test(omit))) {
    throw new Error('Expected second 0..9 and optional omitted sequence 1..5.');
  }
  const rows = cards.inbox.events.filter(([seq]) => seq !== Number(omit));
  const result = replay(cards, Number(second), rows);
  const citations = Object.fromEntries(
    Object.entries(report).map(([key, r]) => [key, r.cite.bundleSha256])
  );
  const record = {
    version: 'before-send-rehearsal/v1',
    synthetic: true,
    pin,
    citations,
    omitted: omit ? Number(omit) : null,
    result,
  };
  console.log(JSON.stringify(record, null, 2));
  if (result.hold) process.exitCode = 2;
} finally {
  clean(dir);
}
