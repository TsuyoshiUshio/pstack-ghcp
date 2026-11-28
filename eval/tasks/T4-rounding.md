---
id: T4
kind: refactor
check: T4.mjs
---
Rename `calcTot` to `invoiceTotal` everywhere. The invoice and report both round dollars to cents. Move that rounding into `roundCents` in `src/money.js` and use it in both places. Keep the current calculations otherwise.
