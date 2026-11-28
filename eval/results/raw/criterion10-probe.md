# Criterion 10 probe: collapsed panel

- Date: 2026-11-28. Copilot CLI 1.0.118-2, Windows.
- Home: the variant B home (marketplace install of `pstack-ghcp@pstack-ghcp` 0.10.0 from branch `tsuyoshiushio-pr9-docs-and-release`).
- Override in `settings.json` for this run only: `{"subagents":{"agents":{"pstack-ghcp:panel-2":{"model":"gpt-6.2-sol"}}}}`.
- Command: `copilot -p "/interrogate Should this ledger CLI store money as integer cents or as decimal strings? Keep the verdict short." --model gpt-6.2-sol --reasoning-effort medium --no-ask-user --allow-all-tools`
- Session: `4fa00111-3440-42bc-9498-e73599017fe1`. 128.4 s from the first to the last event. 47.93 AI credits. n = 1.

## Subagent events (events.jsonl)

- `subagent.started` `pstack-ghcp:panel-1` model `gpt-6.2-sol`
- `subagent.started` `pstack-ghcp:panel-2` model `gpt-6.2-sol`
- `subagent.started` `pstack-ghcp:panel-3` model `gemini-4-hydrogen`
- `subagent.completed` `pstack-ghcp:panel-2` model `gpt-6.2-sol`
- `subagent.completed` `pstack-ghcp:panel-1` model `gpt-6.2-sol`
- `subagent.completed` `pstack-ghcp:panel-3` model `gemini-4-hydrogen`

## End of the output

```text
   "Number('0.30')-Number('0.10')-Number('0.20')"; python -c "print(sorted(['9.99','10.00']))"

**Verdict: Store signed integer cents** if every valid sale and refund is a whole number of cents. Parse directly from text, reject fractional cents, and enforce an exact integer range for amounts and totals. If sub-cent amounts must survive, store canonical decimal strings and use exact decimal arithmetic.

**Verified probes** for exact sales and refunds (`actual → expected`):

| Probe | Result | Panel |
|---|---|---|
| `int(Decimal('1.001')*100)/100` | `1.0 → 1.001` if accepted | 1, 2, 3 |
| `Math.trunc(Number('19.99')*100)` | `1998 → 1999` cents | 3 |
| `JSON.parse('9007199254740993')` | Loses one cent in Node | 1 |
| `Number('0.30')-Number('0.10')-Number('0.20')` | `-2.78e-17 → 0` | 1, 2, 3 |
| `sorted(['9.99','10.00'])` | Lexical order reverses numeric order | 3 |

**Dropped:** Panel 3’s tax example depends on an unspecified rounding policy; none from panels 1 or 2. **BLOCKED: panel diversity** — two seats used the same model.



Changes    +0 -0
AI Credits 47.93 (2m 8s)
Tokens     ↑ 1.1m (951.0k cached, 76.4k written) • ↓ 16.3k (5.4k reasoning)
Resume     copilot --resume=4fa00111-3440-42bc-9498-e73599017fe1
```
