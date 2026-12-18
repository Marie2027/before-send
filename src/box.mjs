import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  cpSync,
  rmSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
export const root = fileURLToPath(new URL('../', import.meta.url));
export const bin = (name) =>
  join(
    root,
    'node_modules',
    '@knolo',
    name,
    'bin',
    name === 'cli' ? 'knolo.mjs' : 'knolo-' + name + '.mjs'
  );
export const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const save = (file, data) =>
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
export const temp = () => mkdtempSync(join(tmpdir(), 'before-send-'));
export const clean = (dir) => rmSync(dir, { recursive: true, force: true });
export function call(dir, tool, ...args) {
  const env = { ...process.env, HOME: dir, USERPROFILE: dir };
  delete env.GROK_HOME;
  delete env.KNOLO_MCP_CONFIG;
  return execFileSync(process.execPath, [bin(tool), ...args], {
    cwd: dir,
    env,
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim();
}
export function build(dir) {
  const dest = join(dir, 'cards'),
    managed = join(dir, 'managed'),
    config = join(dir, 'box.json');
  mkdirSync(managed);
  for (const id of ['rules', 'inbox', 'queue', 'barrier']) {
    const path = join(id, 'SKILL.md');
    mkdirSync(join(dest, id), { recursive: true });
    cpSync(join(root, 'cards', path), join(dest, path));
  }
  call(
    dir,
    'box',
    'init',
    '--config',
    config,
    '--skills',
    dest,
    '--managed-skills',
    managed,
    '--agent',
    'publisher'
  );
  call(dir, 'box', 'build', '--config', config);
  const out = join(dir, '.knolo', 'box');
  const { sha256, stateRoot } = read(join(out, 'pins.json')).scopes.skills;
  return {
    image: join(out, 'skills.v5'),
    policy: join(out, 'policy.json'),
    pin: { sha256, stateRoot },
  };
}
export function mount(dir, pack) {
  const config = resolve(dir, 'mount.json'),
    audit = join(dir, 'audit');
  mkdirSync(audit);
  call(
    dir,
    'cli',
    'mount',
    'add',
    'sha256:' + pack.pin.sha256,
    '--path',
    pack.image,
    '--policy',
    pack.policy,
    '--config',
    config,
    '--id',
    'skills',
    '--agent',
    'reviewer',
    '--audit-dir',
    audit
  );
  return { config, audit };
}
