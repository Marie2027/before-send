import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { bin } from './box.mjs';

export const requests = {
  rules: 'consent perimeter',
  queue: 'pending estimates',
  inbox: 'inbound journal',
  barrier: 'handoff barrier',
};

// One outstanding RPC at a time. Never interpret text received over MCP as code.
export async function search(config) {
  const server = spawn(process.execPath, [bin('mcp'), '--config', config], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const done = once(server, 'exit');
  const lines = createInterface({ input: server.stdout })[
    Symbol.asyncIterator
  ]();
  let serial = 0;
  const timer = setTimeout(() => server.kill(), 30000);
  function send(message) {
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  }
  async function rpc(method, params) {
    const id = ++serial;
    send({ id, method, params });
    while (true) {
      const line = await lines.next();
      if (line.done) throw new Error('Knolo MCP closed the connection');
      const msg = JSON.parse(line.value);
      if (msg.id == null) continue;
      if (msg.id !== id || msg.error || msg.result?.isError)
        throw new Error('RPC failed ' + line.value.slice(0, 350));
      return msg.result;
    }
  }
  try {
    await rpc('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'before-send', version: '1.0.0' },
    });
    send({ method: 'notifications/initialized' });
    const results = {};
    for (const [key, query] of Object.entries(requests)) {
      const response = await rpc('tools/call', {
        name: 'knolo_search',
        arguments: { query, limit: 1 },
      });
      results[key] =
        response.structuredContent ?? JSON.parse(response.content[0].text);
    }
    return results;
  } finally {
    server.stdin.end();
    await done;
    clearTimeout(timer);
  }
}
