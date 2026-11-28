param([string] $Runtime)
$ErrorActionPreference = 'Stop'

function ReadHookFile([string] $name) {
    [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot $name), [System.Text.Encoding]::UTF8)
}

# copilot-context.awk's text() drops only the file's final newline.
function AsText([string] $text) {
    if ($text.EndsWith("`n", [System.StringComparison]::Ordinal)) { $text.Substring(0, $text.Length - 1) } else { $text }
}

# copilot-hooks.json passes the runtime name, as for session-start.sh.
if (-not ($Runtime -ceq 'copilot')) {
    [Console]::Error.WriteLine("session-start.ps1: unknown runtime '$Runtime' (expected copilot)")
    exit 2
}
if ('off'.Equals($env:PSTACK_SESSION_HOOK, [System.StringComparison]::Ordinal)) {
    exit 0
}

# Copilot reads one JSON object, as copilot-context.awk prints it: the mandate
# with the Copilot notes before its closing tag.
$notes = AsText (ReadHookFile 'session-start-copilot.md')
$output = AsText (ReadHookFile 'session-start-context.md')
$close = $output.IndexOf('</EXTREMELY_IMPORTANT>', [System.StringComparison]::Ordinal)
if ($close -ge 0) { $output = $output.Substring(0, $close) + "`n" + $notes + "`n" + $output.Substring($close) } else { $output += "`n" + $notes }
$output = (ConvertTo-Json -InputObject @{ additionalContext = $output + "`n" } -Compress) + "`n"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::Write($output)
