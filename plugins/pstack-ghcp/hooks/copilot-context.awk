# Prints the GitHub Copilot SessionStart output: one JSON object whose
# additionalContext is the poteto-mode mandate with the Copilot notes inside its
# closing tag. Run after json.awk, with PSTACK_HOOKS=<this directory> in the
# environment.
END {
  notes = text("session-start-copilot.md")
  body = text("session-start-context.md")
  close_tag = "</EXTREMELY_IMPORTANT>"
  i = index(body, close_tag)
  if (i) body = substr(body, 1, i - 1) "\n" notes "\n" substr(body, i)
  else body = body "\n" notes
  n = split(body "\n", L, "\n")
  out = ""
  for (i = 1; i <= n; i++) out = out (i > 1 ? "\\n" : "") esc(L[i])
  print "{\"additionalContext\":\"" out "\"}"
}

# The file's text without its trailing newline.
function text(name,    file, line, s, first) {
  file = ENVIRON["PSTACK_HOOKS"] "/" name
  s = ""
  first = 1
  while ((getline line < file) > 0) {
    s = s (first ? "" : "\n") line
    first = 0
  }
  close(file)
  return s
}
