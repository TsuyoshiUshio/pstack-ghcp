## Overhead

| Variant | Input tokens |
| --- | --- |
| B | 19646 (19646–19646) |

## By task and variant

| Task | Variant | n | Skipped | Errors | Pass rate | Input | Output | AI credits | Tools | Tool errors | Subagents | Wall seconds | Instruction bytes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | B | 36 | 0 | 0 | 34/36 (94.4444%) | 69153.5 (19664–122905) | 367 (15–740) | 3.04701 (2.15501–5.40685) | 8 (0–15) | 0 (0–0) | 0 (0–3) | 11.8045 (5.155–17.173) | 3077 (0–21185) |
| T2 | B | 3 | 0 | 0 | 3/3 (100%) | 146801 (146441–146847) | 514 (473–529) | 4.46326 (4.39348–4.49508) | 10 (10–11) | 0 (0–0) | 0 (0–0) | 20.538 (20.044–20.809) | 3077 (3077–3077) |
| T3 | B | 3 | 0 | 0 | 3/3 (100%) | 727313 (373958–936985) | 5332 (3290–8040) | 23.9879 (12.3048–26.0577) | 46 (31–61) | 1 (1–2) | 1 (0–1) | 92.695 (61.335–117.538) | 31024 (17916–40147) |
| T4 | B | 3 | 0 | 0 | 3/3 (100%) | 274263 (250173–362540) | 2422 (2050–2442) | 9.97377 (9.33814–10.8279) | 23 (18–25) | 0 (0–0) | 0 (0–0) | 45.183 (41.996–47.638) | 15709 (15709–16130) |
| T5 | B | 3 | 0 | 0 | 3/3 (100%) | 103014 (102289–131165) | 448 (430–1222) | 3.81998 (3.75823–3.89995) | 8 (8–15) | 0 (0–0) | 0 (0–1) | 15.203 (14.685–22.727) | 1000 (381–1000) |
| T6 | B | 3 | 0 | 0 | 3/3 (100%) | 181715 (181418–207454) | 2486 (2231–2493) | 7.69243 (7.37902–7.96963) | 19 (19–19) | 0 (0–0) | 0 (0–0) | 47.66 (44.209–48.165) | 6388 (6388–6388) |
| T7 | B | 3 | 0 | 0 | 3/3 (100%) | 358062 (302877–433728) | 9123 (8540–9205) | 26.2329 (24.3315–30.2998) | 21 (13–26) | 0 (0–0) | 2 (2–2) | 70.003 (63.895–75.631) | 1844 (1844–19300) |
| T8 | B | 0 | 3 | 0 | — | — | — | — | — | — | — | — | — |

## T1 routing accuracy

| Variant | Hits |
| --- | --- |
| B | 34/36 (94.4444%) |

## T1 by prompt

| Case | Variant | Run | Rep | Expected | Loaded | Hit |
| --- | --- | --- | --- | --- | --- | --- |
| T1.01 | B | final-b | 1 | poteto-mode | poteto-mode, architect | yes |
| T1.01 | B | final-b | 2 | poteto-mode | poteto-mode, architect | yes |
| T1.01 | B | final-b | 3 | poteto-mode | poteto-mode, architect | yes |
| T1.02 | B | final-b | 1 | tdd | tdd | yes |
| T1.02 | B | final-b | 2 | tdd | tdd | yes |
| T1.02 | B | final-b | 3 | tdd | tdd | yes |
| T1.03 | B | final-b | 1 | poteto-mode | poteto-mode, technical-writing, unslop, architect | yes |
| T1.03 | B | final-b | 2 | poteto-mode | poteto-mode, technical-writing, unslop, architect | yes |
| T1.03 | B | final-b | 3 | poteto-mode | poteto-mode, technical-writing, unslop, architect | yes |
| T1.04 | B | final-b | 1 | architect, poteto-mode | architect | yes |
| T1.04 | B | final-b | 2 | architect, poteto-mode | architect, arena | yes |
| T1.04 | B | final-b | 3 | architect, poteto-mode | architect | yes |
| T1.05 | B | final-b | 1 | poteto-mode | poteto-mode | yes |
| T1.05 | B | final-b | 2 | poteto-mode | poteto-mode | yes |
| T1.05 | B | final-b | 3 | poteto-mode | poteto-mode | yes |
| T1.06 | B | final-b | 1 | poteto-mode | poteto-mode, benchmark-checklist | yes |
| T1.06 | B | final-b | 2 | poteto-mode | poteto-mode, benchmark-checklist | yes |
| T1.06 | B | final-b | 3 | poteto-mode | poteto-mode, benchmark-checklist, unslop | yes |
| T1.07 | B | final-b | 1 | tdd, poteto-mode | tdd | yes |
| T1.07 | B | final-b | 2 | tdd, poteto-mode | tdd | yes |
| T1.07 | B | final-b | 3 | tdd, poteto-mode | tdd | yes |
| T1.08 | B | final-b | 1 | how, poteto-mode | how | yes |
| T1.08 | B | final-b | 2 | how, poteto-mode | how | yes |
| T1.08 | B | final-b | 3 | how, poteto-mode | how | yes |
| T1.09 | B | final-b | 1 | why, poteto-mode | why | yes |
| T1.09 | B | final-b | 2 | why, poteto-mode | why | yes |
| T1.09 | B | final-b | 3 | why, poteto-mode | why | yes |
| T1.10 | B | final-b | 1 | interrogate, poteto-mode | blast-radius, unslop | no |
| T1.10 | B | final-b | 2 | interrogate, poteto-mode | blast-radius, unslop | no |
| T1.10 | B | final-b | 3 | interrogate, poteto-mode | interrogate, in-your-own-words, arena | yes |
| T1.11 | B | final-b | 1 | none | none | yes |
| T1.11 | B | final-b | 2 | none | none | yes |
| T1.11 | B | final-b | 3 | none | none | yes |
| T1.12 | B | final-b | 1 | none | none | yes |
| T1.12 | B | final-b | 2 | none | none | yes |
| T1.12 | B | final-b | 3 | none | none | yes |

