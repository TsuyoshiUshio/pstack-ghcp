---
id: T2
kind: bug-fix
check: T2.mjs
---
An invoice for $100 with a 20% discount and 10% tax comes out to $90. We should charge tax on the discounted amount, so the total should be $88. Fix the invoice calculation without changing the reporting code.
