# Before Send

**Which of five reminders can leave the queue nine seconds later?**

[Try the bilingual rehearsal](https://cotizakit-web.khakifield32.chatgpt.site/en/before-send) or open [demo.html](demo.html) offline. Move the clock from 0 to 9 and hide event 2. No messages leave the page.

The word **BAJA** on A also cancels B. Both belong to North and point at R7. C gets a human reply and D is booked. In this fictional policy, South holds a separate grant for R7, so **only E** is eligible. If record 2 is missing, **hold all five**, even with a later copy of the opt-out. The copy shows what happened. It cannot certify the missing position in the journal.

## Reproduce locally

Tested with Node 24.22.3 and npm 11.19.1 on Linux. Use Node 22.13+ and the lockfile. Only dependency installation needs network access.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run verify
npm test
npm run rebuild
```

`verify` checks all four bundled receipts, reproduces their citations and resolves their source objects. `rebuild` starts in an isolated temporary home, builds the four allowlisted cards with knolo-box, pins the image, starts a fresh MCP server over stdio and replays four searches. The image digest, state root and decoded facts must agree. Fresh receipt IDs, clock readings and bundle hashes may vary. The shipped evidence stays unchanged.

## Ask an agent to check the last nine seconds

```sh
node src/trace.mjs 0       # five eligible
node src/trace.mjs 9       # E only
node src/trace.mjs 9 2     # omit sequence 2, intentional exit 2
```

Each command writes JSON with the image pin, four citation hashes and the decision. An agent should treat exit 2 as a request to recover the missing history. Other nonzero exits indicate an invocation or verification failure. Do not authorize a send from any output.

| Second | Incoming fact | Eligible |
| --- | --- | --- |
| 0 | Five open estimates with separate grants | A B C D E |
| 2 | C asks to move the visit | A B D E |
| 5 | A texts “ baja ” | D E |
| 7 | D is booked | E |
| 8 | A stale grant arrives for B | E |
| 9 | Event 2 arrives again with a new sequence | E |

## Inspect the evidence

[Knolo Challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294) · Lane 3 · [Apache-2.0](LICENSE). The cards, simulation, tests and interface are original AI-assisted work with synthetic data. No private memory, transcripts, personal details, customer accounts or live integrations.

| MCP search | Source card | Portable receipt |
| --- | --- | --- |
| consent perimeter | [Scope](cards/rules/SKILL.md) | [rules](evidence/rules.receipt.json) |
| pending estimates | [Queue](cards/queue/SKILL.md) | [queue](evidence/queue.receipt.json) |
| inbound journal | [Journal](cards/inbox/SKILL.md) | [inbox](evidence/inbox.receipt.json) |
| handoff barrier | [Checkpoints](cards/barrier/SKILL.md) | [barrier](evidence/barrier.receipt.json) |

[Image](evidence/skills.v5) · [Policy](evidence/policy.json) · [Raw verify and cite results](evidence/verify-cite.json)

```text
SHA-256    c4476f15d011d948bd1fbd91a1fc37e49b91a7573cd317d207448ca9366c2a94
stateRoot  sha256-8126cdb93ff4cec514b5e316b437b36822cc62775b5638bb3a02bb9d1d20b777
```

```sh
npx --no-install knolo receipt verify evidence/inbox.receipt.json --pack evidence/skills.v5
npx --no-install knolo receipt cite evidence/inbox.receipt.json --pack evidence/skills.v5
```

The [verifier](src/proof.mjs) checks the query terms, principal, source path, returned object and complete byte range. It parses the machine-readable line from each verified object in the image. A different valid receipt cannot silently take its place. The [replay](src/replay.mjs) then checks journal continuity against the latest recorded checkpoint before deduplicating business events. [Tests](tests/check.test.mjs) cover all 120 arrival orders at ten times, all 31 incomplete final views, scope boundaries, language variants, swapped receipts and edited bytes.

## Where the evidence ends

A Knolo receipt establishes query integrity against a pin. It cannot prove the fixture is true, that an inbox is fresh or that an SMS is lawful. The offline viewer contains build-time data. Run `npm run view` to regenerate it after verification. The two stop words and cross-shop boundaries are exercise assumptions. A live system would need provider suppression rules, validated consent and a conditional or transactional handoff that rechecks the current inbox position and reserves a unique send key. No such handoff exists here.
