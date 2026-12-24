---
name: ledger-checkpoint-evidence
description: LC-EVIDENCE checkpoint coverage explicit zero for offline CSV adjacent-period closing handoff.
---
# LC-EVIDENCE — checkpoint coverage and explicit zero

**Scope**: Read-only technical checks on two adjacent period exports and separately supplied signed account/currency balance controls. Posting data is synthetic in this pack. No bookkeeping, audit certification, accounting-policy or legal guarantee; a passing check cannot establish completeness, authorization, valuation, fraud absence, or legal compliance.

Before calculating, confirm the two periods refer to the same entity/book, account identifiers, reporting currency keys, sign basis (debit-positive, credit-negative), and exact integer minor units. The control provider must identify four independently supplied checkpoints: OPEN, LEFT_CLOSE, RIGHT_OPEN, CLOSE. An opening or closing value recomputed from the same movement file is not independent evidence. Confirm the full movement export covers each declared period; source statements are assertions, not independently verified truth.

Construct the union of account/currency keys from both movement files and all four controls. Every key must be represented in every checkpoint, even when balance is zero. Do not turn absence into zero. A missing checkpoint, absent coverage affirmation, or no known key scope makes the result UNKNOWN; structural errors require HOLD. A header-only movement file is acceptable only when coverage is explicitly affirmed. Duplicate checkpoint keys are HOLD, not a sum.

Transport profile of this reference: plain comma-separated fields, exact header, optional leading UTF-8 BOM, LF or CRLF, no quoting/embedded separators/newlines; reject unsupported formats rather than silently transform. IDs remain literal strings. Integer minor units are exact (no floating point, exponent, locale separators or implicit conversion); code limits are declared in README. User must use a proper audited converter for other CSV formats and retain original evidence.

Synthetic query: LC-EVIDENCE checkpoint coverage explicit zero. Example: CASH|USD has OPEN=0, LEFT_CLOSE=100, RIGHT_OPEN missing, CLOSE=100. Even if the visible arithmetic matches, UNKNOWN; obtain the missing control. Never invent it or alter the ledger.

Agent output: state the status and missing evidence, recommend requesting independently sourced explicit values, not an adjusting entry. Send only fixed rule query terms to Knolo; never actual account identifiers, customer details, journal text, paths, or credentials. A verified receipt proves rule retrieval integrity, not the control values.
