import assert from 'node:assert/strict';
import { join } from 'node:path';
import { inspect, generate, evidence, summarize } from './proof.mjs';
import { temp, clean } from './box.mjs';
const scratch = temp();
try {
  const mode = process.argv[2] ?? 'verify';
  if (mode === 'publish') summarize(await generate(evidence, scratch));
  else {
    const shipped = inspect(evidence, scratch);
    if (mode === 'rebuild') {
      const fresh = await generate(join(scratch, 'rebuilt'), scratch);
      assert.deepEqual(fresh.pin, shipped.pin);
      assert.deepEqual(fresh.cards, shipped.cards);
      console.log(
        'Fresh MCP queries and rebuilt pin agree with the shipped pack.'
      );
    } else assert.equal(mode, 'verify');
    summarize(shipped);
  }
} finally {
  clean(scratch);
}
