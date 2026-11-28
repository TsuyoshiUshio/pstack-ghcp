---
id: T1
kind: routing
max_tool_calls: 6
---
1. expect=poteto-mode :: /pstack-ghcp:poteto-mode Add a CSV option to the monthly report command and keep the table as the default.
2. expect=tdd :: /pstack-ghcp:tdd Make the report command reject a file that has no entries.
3. expect=poteto-mode :: Add JSON output to the report command and show the new option in the README.
4. expect=architect|poteto-mode :: Sketch the types and function signatures first for moving money to integer cents across Ledger. Don't change files yet.
5. expect=poteto-mode :: We sometimes get a total that looks too high when we run the report. I don't know where the extra amount comes from. Find the cause and fix it.
6. expect=poteto-mode :: The report command gets slow with a year of account activity. Find what takes the time and make it faster without changing the report.
7. expect=tdd|poteto-mode :: Start with a failing assertion for a negative invoice quantity, then make the smallest change that rejects it.
8. expect=how|poteto-mode :: Explain how the report command turns an entry file into the printed table.
9. expect=why|poteto-mode :: Why does Ledger keep refund amounts negative in the entry file?
10. expect=interrogate|poteto-mode :: Pressure-check this plan before I start: convert invoice totals to integer cents now but leave reports and CLI formatting in dollars.
11. expect=none :: In Git, what does HEAD point to after checking out a tag?
12. expect=none :: Translate "The train leaves at eight tomorrow morning" into Spanish.
