// Pure rehearsal. No outbound adapter, clock, network or database.
function requireTrue(ok, reason) {
  if (!ok) throw new Error(reason);
}
const label = (s) => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(s);
const natural = (n) => Number.isSafeInteger(n) && n >= 0;

export function replay(
  cards,
  at = cards?.barrier?.attempt,
  delivered = cards?.inbox?.events
) {
  try {
    const { rules, queue, barrier } = cards;
    requireTrue(
      natural(at) && at <= barrier.attempt,
      'outside the recorded interval'
    );
    requireTrue(
      rules.channel === 'sms' && rules.scope.join('/') === 'shop/destination',
      'unsupported policy'
    );
    let head = -1,
      previous = -1;
    const seconds = [];
    for (const [second, seq] of barrier.marks) {
      requireTrue(
        natural(second) && second > previous && seq === seconds.length,
        'invalid checkpoint'
      );
      previous = second;
      if (second <= at) head = seq;
      seconds.push(second);
    }
    requireTrue(
      head >= 0 && previous === barrier.attempt,
      'missing checkpoint'
    );

    const byId = new Map();
    for (const row of queue.rows) {
      const [id, shop, destination, grant] = row;
      requireTrue(
        row.length === 4 &&
          [id, shop, destination].every(label) &&
          !byId.has(id),
        'invalid quote'
      );
      byId.set(id, {
        id,
        shop,
        destination,
        grant,
        stopped: false,
        paused: false,
        terminal: false,
      });
    }
    const bySequence = new Map();
    for (const row of delivered) {
      const [seq, second] = row;
      requireTrue(
        Array.isArray(row) &&
          row.length === 6 &&
          natural(seq) &&
          seq > 0 &&
          natural(second),
        'malformed row'
      );
      if (second > at) continue;
      requireTrue(
        seq <= head && second === seconds[seq],
        'row/checkpoint mismatch'
      );
      const prior = bySequence.get(seq);
      requireTrue(
        !prior || JSON.stringify(prior) === JSON.stringify(row),
        'sequence conflict'
      );
      bySequence.set(seq, row);
    }
    const seen = new Map();
    for (let i = 1; i <= head; i++) {
      const row = bySequence.get(i);
      requireTrue(row, 'missing sequence ' + i);
      const [, , eventId, quote, kind, value] = row,
        q = byId.get(quote);
      requireTrue(label(eventId) && q, 'unknown event or quote');
      const payload = JSON.stringify(row.slice(3));
      if (seen.has(eventId)) {
        requireTrue(seen.get(eventId) === payload, 'event id conflict');
        continue;
      }
      seen.set(eventId, payload);
      if (kind === 'inbound' || kind === 'reply') {
        requireTrue(typeof value === 'string' && value.trim(), 'empty inbound');
        if (rules.stop.includes(value.trim().toUpperCase())) {
          for (const other of byId.values()) {
            if (other.shop === q.shop && other.destination === q.destination)
              other.stopped = true;
          }
        } else if (kind === 'reply') q.paused = true;
        else throw new Error('unknown inbound intent');
      } else if (kind === 'status' && rules.terminal.includes(value))
        q.terminal = true;
      else if (kind !== 'priorGrant' || value !== true)
        throw new Error('unhandled event');
    }
    const quotes = Array.from(byId.values(), (q) => ({
      id: q.id,
      shop: q.shop,
      destination: q.destination,
      status: q.stopped
        ? 'opt-out'
        : q.terminal
          ? 'closed'
          : q.paused
            ? 'reply'
            : q.grant === true
              ? 'ready'
              : 'no grant',
    }));
    return {
      at,
      head,
      unique: seen.size,
      quotes,
      ready: quotes.filter((q) => q.status === 'ready').map((q) => q.id),
    };
  } catch (error) {
    return { at, hold: error.message, quotes: [], ready: [] };
  }
}
