---
name: ledger-bridge-continuity
description: LC-BRIDGE adjacent period checkpoint handoff; identify discontinuity despite individually matched rollforwards.
---
# LC-BRIDGE — compare controls at the shared cut

First establish the same book, account/currency taxonomy, units, sign basis and cut date across the two exports. The left period's closing control and right period's opening control describe the same handoff instant. For every literal account/currency key, compare LEFT_CLOSE = RIGHT_OPEN exactly. A sign change, zero/missing confusion, or offsetting movements in other keys do not justify a handoff.

This comparison is independent of the two movement rollforwards. Both rollforwards can be internally matched yet the bridge can disagree, e.g., the independently supplied opening controls in a new export were shifted by a migration. If independently supplied controls differ, HOLD even if both period rollforwards pass. If evidence of independence or a checkpoint is missing, UNKNOWN; never infer that missing balances are zero or that a balanced net across keys proves continuity.

Synthetic query: LC-BRIDGE adjacent period checkpoint handoff. Example: CASH USD left closing +120, right opening +130; SALES USD left −120, right −130. Both combined checkpoint totals are zero, but the two discontinuities are HOLD. Ask for independently sourced reconciliation evidence, migration mappings or authorized adjustments reviewed by a human; do not auto-post a correcting journal.

Decision priority: HOLD for known contract violation or independently evidenced discrepancy; UNKNOWN for missing evidence without a known violation; PASS only when this bounded technical contract is satisfied. PASS is not accounting or legal assurance, completeness proof, fraud detection, or evidence that the controls themselves are true. Preserve the original records and state assumptions. Only query Knolo with the fixed rule keyword, never private source rows; receipt verification confirms the rule was retrieved, not that the handoff occurred.
