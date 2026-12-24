---
name: ledger-account-rollforward
description: LC-ROLLFORWARD account currency movement against independent opening and closing controls.
---
# LC-ROLLFORWARD — check movements against independent controls

For each account/currency key separately, movement = sum(debit_minor − credit_minor) of the corresponding valid rows in that one period. Compare OPEN + left movement = LEFT_CLOSE and RIGHT_OPEN + right movement = CLOSE. Use arbitrary precision integer arithmetic; never combine currencies, different account keys or periods to eliminate residuals. Preserve credit-side balances as negative control integers. Movement zero for an absent key is allowed only under an explicitly complete movement export; missing controls are not zero.

If independent control coverage and that period's full movement coverage are declared, any nonzero per-key residual is HOLD. If coverage is not declared, UNKNOWN instead of claiming that an observed arithmetic residual demonstrates a posting error. A control mismatch is an investigation prompt, not authority to create a plug journal.

Synthetic query: LC-ROLLFORWARD account currency movement. Suppose a balanced left journal debits CASH 200 and credits SALES 200, but independent controls imply +100 and −100. The global movement sum is zero; two separate per-key residuals still require HOLD. Request original journals and controls, do not report pass from global balance.

Scope and evidence: technical check on a declared input contract, no legal or accounting assurance. Use only fixed rule-query phrases, and distinguish a receipt proving retrieval from an independent numerical check.
