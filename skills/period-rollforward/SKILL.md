---
name: ledger-period-cutover
description: LC-PERIOD half-open posting cutover for offline two-period CSV.
---
# LC-PERIOD — isolate the posting partitions

Use three declared calendar dates start, cut, end, with start < cut < end. Left interval is [start, cut), right interval is [cut, end). A posting on cut belongs exclusively to the right. Validate real calendar dates, not merely ten characters. Use posting dates supplied by the exporter, not file modification time; this skill does not decide legally correct recognition dates.

Each row carries entry_id, line_id, date, account, currency, debit_minor, credit_minor. Entry and line tokens are literal, the pair is unique throughout these two exports, and all rows of one entry share a date and partition. Within the stated synthetic closed-entry profile, each entry balances separately by currency; debit and credit are nonnegative integers with exactly one positive side. HOLD invalid rows, wrong partition, duplicate pairs, split entries, or unbalanced currency buckets. Do not repair, reassign or delete a row. This profile excludes FX clearing or unsupported journal structures rather than applying invented exchange rates. Aggregate arithmetic is suppressed after a structural/posting defect.

Synthetic query: LC-PERIOD half-open posting cutover. Example: cut=2026-02-01 and posting 2026-02-01 in left. HOLD even if both period totals are zero; ask for the original correctly partitioned export.


Read-only technical gate. Passing proves only the declared partition and closed-entry contract; see LC-EVIDENCE and LC-ROLLFORWARD for independent controls. Only fixed rule keywords belong in retrieval queries.
