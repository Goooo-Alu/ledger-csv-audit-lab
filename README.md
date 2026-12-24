# Ledger CSV Audit Lab — adjacent-period checkpoint handoff

Original Apache-2.0 knowledge pack for agents. This is **not** a general accounting policy pack, bookkeeping system, bank reconciliation, or audit opinion. It audits a small declared CSV contract for two adjacent ledger exports and *independently supplied* account/currency controls. A passing result is only consistency under declared assumptions.

## Run local, no install

Node 22.18+ or 24 (native TypeScript stripping). Run from this directory:

    node --experimental-strip-types --test checker.test.ts

No dependencies, network, or real ledgers. TypeScript is stripped by Node, not type-checked by tsc. The reference checker is a pure in-memory function; tests execute synthetic cases. It is not a production importer.

## Input and outcomes

`audit({left,right,controls,start,cut,end,coverage})` consumes two CSV strings and one controls CSV string. Exact headers:
- Journal: entry_id,line_id,date,account,currency,debit_minor,credit_minor
- Controls: checkpoint,account,currency,balance_minor

Manifest declares YYYY-MM-DD start < cut < end, intervals [start,cut) and [cut,end), and coverage flags left/right/independentControls. A human must establish the same entity/book/account taxonomy and sign basis. Control balance is signed debit-positive, credit-negative. Amounts are minor units (no currency conversion), canonical integers up to 24 digits; currencies are explicit three uppercase letters, not validated ISO lists. Rows have literal ASCII IDs up to 64 characters; fields are unquoted only, optional leading BOM/LF/CRLF, no empty records. Up to 1,000,000 UTF-16 code units and 10,000 data rows per file. No unsupported quote, locale, exponent, whitespace or delimiter repair. Each entry balances by currency in this narrow closed-entry profile. See cards for limitations.

The four checkpoints are OPEN, LEFT_CLOSE, RIGHT_OPEN, CLOSE. Each observed account/currency key must have an explicit value at each point, even if zero. Reports contain fixed codes and local positional indices (not original account values). HOLD overrides UNKNOWN; PASS means only declared-contract consistency. A false completeness assertion, omitted balanced entries, incorrect independent controls, collusion, or bad evidence can remain undetected. Journal totals and accounting judgment are separate.

## Originality / disclosure

This original implementation and cards were independently prepared with AI assistance on behalf of Goooo-Alu, not a rewrite of the user's MoonBit four-column import validator. Unlike Knolo #2051 (general journal invariants, reversal, allocation and FX), this package isolates a handoff between separately supplied period checkpoints, declaration of coverage and per-key continuity. No third-party source code or prose is copied. Only synthetic fixtures. The account owner authorized AI agents to prepare and publicly release this original work; AI systems implemented substantially all of the package and performed the verification. A submission or receipt is not proof of an award or payment.

## Package contents

| Path | Purpose |
|---|---|
| `skills/period-rollforward/SKILL.md` | Period movement and roll-forward rules |
| `skills/account-rollforward/SKILL.md` | Per-account/currency roll-forward rules |
| `skills/checkpoint-evidence/SKILL.md` | Independently supplied checkpoint evidence and limits |
| `skills/bridge-continuity/SKILL.md` | Per-key bridge checks at the shared cut |
| `checker.ts`, `checker.test.ts` | Original dependency-free TypeScript reference checker and 25 synthetic tests |
| `dist/skills.v5` | Exported Knolo V5 Knowledge Image |
| `dist/pins.json`, `dist/policy.json` | Build pins and policy |
| `dist/ledger-query.receipt.json` | Real portable MCP query receipt |
| `dist/ledger-query.citation.json` | Official `knolo-verified-answer-v1` citation |
| `dist/release-verification.json` | Machine-readable verification summary |
| `LICENSE` | Apache-2.0 |

## Measured verification

Node v22.23.2: `node --experimental-strip-types --test checker.test.ts` → **25 passed, 0 failed** (synthetic reference tests only).

Official tools `@knolo/box@0.1.4`, `@knolo/cli@6.2.13`, `@knolo/mcp@0.2.6`; scope `skills`, format `v5-knowledge-image`, version 5.

- Image size: 15568 bytes, 8 chunks; export findings: none; license Apache-2.0.
- Image byte SHA-256: `0f0b2271314392b4b0123cfe7fd379fb7af162f2680d23ff40b10ac7cfd683cf`.
- `stateRoot`: `sha256-0ae730389f640ca6e7d98632fe9057cb9531bddefee191d773830322d75960c7`.
- `commitDigest`: `sha256-afa238c8072ccdc451ef9dfcb6fc4118690546929787c5f513b909e701aba6a4`.
- `knolo verify` → `verified: true`, same stateRoot and commitDigest.
- `knolo-box build` → `pinMatches: true`, `stale: false`; `knolo-box export` → `ok: true`, no findings.
- Live MCP `knolo_status` → `ready`, `stale: false`; `knolo_verify` → `valid: true` with same hashes.
- Live MCP `knolo_search({"query":"rollforward checkpoint bridge","limit":3})` → 3 hits from this image, receipt `qr_b4c3eab4594a4f2c84c21055`.
- `knolo receipt export` → 4173 bytes, unredacted caller. `knolo receipt verify --pack dist/skills.v5` → `ok: true`, type `openclaw-knolo-query-v1`, principal `box:reader`, integrity `record-and-replay`, decision `allow`.
- `knolo receipt cite` → `knolo-verified-answer-v1`, `bundleSha256: sha256-d62863c4174763ba28522cf67184e22602c77285ebfef4a29d292db525e9ef3e`, naming the same image byte hash and stateRoot. A receipt proves retrieval/integrity under this image and configuration, not real-world truth or any prize.
