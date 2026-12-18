import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { temp, clean, root } from './box.mjs';
import { evidence, inspect } from './proof.mjs';
const dir = temp();
try {
  const data = inspect(evidence, dir);
  const load = (file) => readFileSync(join(root, 'src', file), 'utf8');
  const html = load('view.html')
    .replace('/*ENGINE*/', () =>
      load('replay.mjs').replace('export function replay', 'function replay')
    )
    .replace('__PACK_DATA__', () => JSON.stringify(data).replaceAll('<', '\\u003c'));
  writeFileSync(join(root, 'demo.html'), html);
} finally {
  clean(dir);
}
