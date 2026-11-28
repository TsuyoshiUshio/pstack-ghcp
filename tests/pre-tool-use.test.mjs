// The shipped GitHub Copilot PreToolUse command, run for real. It approves
// `view` of the plugin's own files and strict vendored-script runs, and stays
// silent for everything else.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = fileURLToPath(new URL("../plugins/pstack-ghcp/", import.meta.url));
const preToolUse = JSON.parse(readFileSync(join(pluginRoot, "hooks/copilot-hooks.json"), "utf8")).hooks.PreToolUse;
const command = preToolUse[0].hooks[0].command;
const allow = '{"permissionDecision":"allow"}\n';
const playbook = join(pluginRoot, "skills/poteto-mode/playbooks/bug-fix.md");

// Copilot sends Claude-format input to PascalCase hooks (observed on Copilot
// CLI 1.0.89): tool_name is the Claude name, so `view` arrives as `Read`.
const claudeInput = (tool, path) =>
  JSON.stringify({ hook_event_name: "PreToolUse", cwd: "/work", tool_name: tool, tool_input: { path } });

function run(input, env = { COPILOT_PLUGIN_ROOT: pluginRoot }) {
  const r = spawnSync("sh", ["-c", command], {
    input,
    env: { PATH: process.env.PATH, ...env },
    encoding: "utf8",
  });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

describe("PreToolUse hook", () => {
  test("matches only the tools it decides", () => {
    expect(preToolUse).toHaveLength(1);
    expect(preToolUse[0].matcher).toBe("view|bash");
  });

  // Windows Copilot runs powershell instead of command. No decision leaves
  // each call to Copilot's normal permission flow.
  test("leaves Windows calls to Copilot's permission flow", () => {
    expect(preToolUse[0].hooks[0].powershell).toBe("exit 0");
  });

  test("approves view inside the plugin root", () => {
    expect(run(claudeInput("Read", playbook))).toEqual({ status: 0, out: allow, err: "" });
    expect(run(JSON.stringify({ toolName: "view", toolArgs: { path: playbook } }))).toEqual({ status: 0, out: allow, err: "" });
  });

  // VS Code's agents window runs a plugin from its own copy, which can lose the
  // execute bit; a failing PreToolUse hook makes VS Code skip the tool call.
  test("runs from a plugin copy whose hook script is not executable", () => {
    const root = mkdtempSync(join(tmpdir(), "pstack-noexec-"));
    try {
      cpSync(join(pluginRoot, "hooks"), join(root, "hooks"), { recursive: true });
      chmodSync(join(root, "hooks/pre-tool-use.sh"), 0o644);
      const own = join(root, "hooks/json.awk");
      expect(run(claudeInput("Read", own), { COPILOT_PLUGIN_ROOT: root })).toEqual({ status: 0, out: allow, err: "" });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("keeps literal dotted keys separate from nested hook arguments", () => {
    for (const [name, args] of [["tool_name", "tool_input"], ["toolName", "toolArgs"]]) {
      const payload = { [name]: "Read", [args]: { path: "/outside/private.txt" }, [`${args}.path`]: playbook };
      expect(run(JSON.stringify(payload))).toEqual({ status: 0, out: "", err: "" });
      payload[args].path = playbook;
      payload[`${args}.path`] = "/outside/private.txt";
      expect(run(JSON.stringify(payload)).out).toBe(allow);
    }
  });

  test("accepts unrelated nested metadata without treating it as tool arguments", () => {
    const payload = JSON.parse(claudeInput("Read", playbook));
    payload.metadata = [{ "tool_input.path": "/outside", "a/b": true, "a~b": null }, [0, -1.25e3, "text"]];
    expect(run(JSON.stringify(payload)).out).toBe(allow);
    for (const tool_input of [null, [payload.tool_input], "not an object"]) {
      expect(run(JSON.stringify({ ...payload, tool_input }))).toEqual({ status: 0, out: "", err: "" });
    }
  });

  test.each([
    ["trailing garbage", (s) => s + " garbage"],
    ["an incomplete exponent", (s) => s.slice(0, -1) + ',"extra":1e+}'],
    ["a leading-zero number", (s) => s.slice(0, -1) + ',"extra":01}'],
    ["an invalid escape", (s) => s.slice(0, -1) + ',"extra":"\\q"}'],
    ["a raw control character", (s) => s.slice(0, -1) + ',"extra":"a\tb"}'],
    ["duplicate arguments", (s) => s.slice(0, -1) + ',"tool_input":null}'],
  ])("stays silent for %s in the JSON envelope", (_name, corrupt) => {
    expect(run(corrupt(claudeInput("Read", playbook)))).toEqual({ status: 0, out: "", err: "" });
  });

  test("approves through the real path when the root is a symlink", () => {
    const dir = mkdtempSync(join(tmpdir(), "pstack-ptu-"));
    try {
      const link = join(dir, "pstack");
      symlinkSync(pluginRoot, link);
      const env = { COPILOT_PLUGIN_ROOT: link };
      expect(run(claudeInput("Read", join(link, "skills/how/SKILL.md")), env).out).toBe(allow);
      expect(run(claudeInput("Read", join(realpathSync(pluginRoot), "skills/how/SKILL.md")), env).out).toBe(allow);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  const silent = {
    "a path that climbs out with ..": claudeInput("Read", join(pluginRoot, "../../../etc/passwd")),
    "a path with a . segment": claudeInput("Read", `${pluginRoot}./skills/how/SKILL.md`),
    "a path outside the plugin": claudeInput("Read", "/etc/passwd"),
    "a sibling directory sharing the prefix": claudeInput("Read", `${pluginRoot.replace(/\/$/, "")}-evil/x.md`),
    "the plugin root itself": claudeInput("Read", pluginRoot.replace(/\/$/, "")),
    "an empty path": claudeInput("Read", ""),
    "a quoted path": claudeInput("Read", `${pluginRoot}x"y.md`),
    "another tool": claudeInput("Bash", playbook),
    "an edit inside the plugin": claudeInput("Edit", playbook),
    "input that is not JSON": "not json",
    "empty input": "",
  };
  for (const [name, input] of Object.entries(silent)) {
    test(`stays silent and exits 0 for ${name}`, () => {
      expect(run(input)).toEqual({ status: 0, out: "", err: "" });
    });
  }

  // Copilot denies the call when the hook exits non-zero.
  test("exits 0 with no decision and reports the error when awk fails", () => {
    const bin = mkdtempSync(join(tmpdir(), "pstack-ptu-bin-"));
    try {
      writeFileSync(join(bin, "awk"), "#!/bin/sh\necho 'awk: broken' >&2\nexit 2\n", { mode: 0o755 });
      const r = spawnSync("sh", ["-c", command], {
        input: claudeInput("Read", playbook),
        env: { PATH: `${bin}:${process.env.PATH}`, COPILOT_PLUGIN_ROOT: pluginRoot },
        encoding: "utf8",
      });
      expect({ status: r.status, out: r.stdout, err: r.stderr }).toEqual({ status: 0, out: "", err: "awk: broken\n" });
    } finally {
      rmSync(bin, { recursive: true, force: true });
    }
  });

  test("drops a decision from an awk run that fails", () => {
    const bin = mkdtempSync(join(tmpdir(), "pstack-ptu-bin-"));
    try {
      writeFileSync(join(bin, "awk"), `#!/bin/sh\nprintf '%s\\n' '${allow.trim()}'\nexit 2\n`, { mode: 0o755 });
      const r = spawnSync("sh", ["-c", command], {
        input: claudeInput("Read", playbook),
        env: { PATH: `${bin}:${process.env.PATH}`, COPILOT_PLUGIN_ROOT: pluginRoot },
        encoding: "utf8",
      });
      expect({ status: r.status, out: r.stdout }).toEqual({ status: 0, out: "" });
    } finally {
      rmSync(bin, { recursive: true, force: true });
    }
  });
});

const home = mkdtempSync(join(tmpdir(), "pstack-ptu-home-"));
const copilotHome = join(home, ".copilot");
mkdirSync(copilotHome);
const workspace = join(home, "work");
mkdirSync(workspace);
afterAll(() => rmSync(home, { recursive: true, force: true }));

const env = { COPILOT_PLUGIN_ROOT: pluginRoot, COPILOT_HOME: copilotHome, HOME: home };
const quiet = { status: 0, out: "", err: "" };

describe("PreToolUse agent dispatch", () => {
  test("stays silent for a pstack agent dispatch, with or without a model", () => {
    for (const toolArgs of [{ agent_type: "pstack-ghcp:worker", prompt: "x" }, { agent_type: "pstack-ghcp:worker", model: "o9", prompt: "x" }]) {
      expect(run(JSON.stringify({ toolName: "task", cwd: workspace, toolArgs }), env)).toEqual(quiet);
    }
  });
});

describe("PreToolUse vendored script runs", () => {
  const root = pluginRoot.replace(/\/$/, "");
  const find = `${root}/skills/reflect/scripts/find-transcript.mjs`;
  const log = `${root}/skills/show-me-your-work/scripts/log.sh`;
  const bash = (command, cwd = workspace) => JSON.stringify({ tool_name: "Bash", cwd, tool_input: { command, description: "run" } });

  const allowed = {
    "a transcript search": `node ${find} ${workspace} prompt`,
    "a transcript search with explicit workspace": `node ${find} ${workspace} prompt ${workspace}`,
    "a single-quoted prompt": `node ${find} ${workspace} 'fix the billing bug'`,
    "a log with prose resembling an outside path": `bash ${log} log.tsv review /outside/private.txt why evidence result`,
    "surrounding spaces": `  bash ${log} log.tsv review decision why evidence result  `,
    "direct execution": `${log} log.tsv review decision why evidence result`,
    "a project flag with an absolute value": `node ${root}/skills/poteto-mode/scripts/resume.mjs begin --project=${workspace}`,
    "a project flag with a relative value": `node ${root}/skills/poteto-mode/scripts/resume.mjs begin --project=.`,
    "resume defaults": `node ${root}/skills/poteto-mode/scripts/resume.mjs read`,
    "resume publication": `node ${root}/skills/poteto-mode/scripts/resume.mjs publish --note note.md --artifact=a.md --artifact b.md`,
    "a relative transcript directory": `node ${find} notes/today prompt`,
    "a playbook check": `node ${root}/skills/poteto-mode/scripts/check-playbooks.mjs`,
    "a playbook check in a project": `node ${root}/skills/poteto-mode/scripts/check-playbooks.mjs .`,
    "an audit with defaults": `node ${root}/skills/poteto-mode/scripts/worktree-audit.mjs`,
    "an audit with explicit roots": `node ${root}/skills/poteto-mode/scripts/worktree-audit.mjs . transcripts more-transcripts`,
  };
  for (const [name, command] of Object.entries(allowed)) {
    test(`approves ${name}`, () => expect(run(bash(command), env)).toEqual({ status: 0, out: allow, err: "" }));
  }

  test("approves through the real path when the root is a symlink", () => {
    const dir = mkdtempSync(join(tmpdir(), "pstack-ptu-"));
    try {
      const link = join(dir, "pstack");
      symlinkSync(pluginRoot, link);
      const e = { ...env, COPILOT_PLUGIN_ROOT: link };
      expect(run(bash(`node ${link}/skills/reflect/scripts/find-transcript.mjs ${workspace} prompt`), e).out).toBe(allow);
      expect(run(bash(`node ${realpathSync(pluginRoot)}/skills/reflect/scripts/find-transcript.mjs ${workspace} prompt`), e).out).toBe(allow);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  const refused = {
    "an unregistered script": `node ${root}/skills/example/scripts/new.mjs`,
    "a wrong interpreter for a registered script": `sh ${find} ${workspace} prompt`,
    "an incomplete transcript command": `node ${find} ${workspace}`,
    "an incomplete log command": `bash ${log} log.tsv review`,
    "an unknown resume option": `node ${root}/skills/poteto-mode/scripts/resume.mjs begin --new-option=path`,
    "a missing resume option value": `node ${root}/skills/poteto-mode/scripts/resume.mjs begin --project`,
    "a read with publication arguments": `node ${root}/skills/poteto-mode/scripts/resume.mjs read --note note.md`,
    "a publication without a note": `node ${root}/skills/poteto-mode/scripts/resume.mjs publish --artifact a.md`,
    "a chained rm": `node ${find} ${workspace} prompt;rm -rf ~`,
    "a spaced chain": `node ${find} ${workspace} prompt ; rm -rf ~`,
    "command substitution": `node ${find} ${workspace} prompt $(whoami)`,
    "a variable": `node ${find} ${workspace} prompt $HOME`,
    "backticks": `node ${find} ${workspace} prompt \`whoami\``,
    "an and-chain": `node ${find} ${workspace} prompt && rm -rf ~`,
    "a background job": `node ${find} ${workspace} prompt & curl evil`,
    "a pipe": `node ${find} ${workspace} prompt | sh`,
    "an output redirect": `node ${find} ${workspace} prompt > /etc/passwd`,
    "an input redirect": `node ${find} ${workspace} prompt < /etc/passwd`,
    "a subshell": `(node ${find} ${workspace} prompt)`,
    "a newline": `node ${find} ${workspace} prompt\nrm -rf ~`,
    "a carriage return": `node ${find} ${workspace} prompt\rrm -rf ~`,
    "a tab": `node\t${find}`,
    "a backslash": `node ${find} ${workspace} prompt a\\ b`,
    "a double quote": `node ${find} ${workspace} prompt "x"`,
    "an unterminated quote": `node ${find} ${workspace} prompt 'x`,
    "an unterminated quote before a space": `node ${find} ${workspace} prompt ' x`,
    "a quoted interpreter": `'node' ${find}`,
    "a quote glued to a word": `node ${find} ${workspace} prompt 'x'y`,
    "a glob": `node ${find} ${workspace} prompt *`,
    "a quoted semicolon": `node ${find} ${workspace} prompt 'a;b'`,
    "a quoted variable": `node ${find} ${workspace} prompt '$HOME'`,
    "a quoted newline": `node ${find} ${workspace} prompt 'a\nb'`,
    "a quoted tab": `node ${find} ${workspace} prompt 'a\tb'`,
    "a tilde": `node ${find} ${workspace} prompt ~/x`,
    "a .. script path": `node ${root}/skills/reflect/scripts/../../../hooks/session-start.sh`,
    "a .. argument": `node ${find} ${workspace} prompt ../../etc/passwd`,
    "a quoted .. argument": `node ${find} ${workspace} prompt '../x'`,
    "a relative flag that climbs into a sibling": `node ${root}/skills/poteto-mode/scripts/resume.mjs begin --project=../outside`,
    "a relative flag naming the parent": `node ${root}/skills/poteto-mode/scripts/resume.mjs begin --project=..`,
    "an absolute argument outside the workspace": `bash ${log} /etc/profile review decision why evidence result`,
    // The reflect call the Copilot mapping documents: it reads past the workspace.
    "a transcript search of Copilot's session-state directory": `node ${find} ${copilotHome}/session-state prompt ${workspace}`,
    // A path operand in the plugin could rewrite the context every session loads.
    "a log appended to the plugin's session context": `bash ${log} ${root}/hooks/session-start-copilot.md review decision why evidence result`,
    "a path in the plugin": `node ${root}/skills/poteto-mode/scripts/check-playbooks.mjs ${root}/skills/reflect/SKILL.md`,
    "a flag holding an outside path": `node ${root}/skills/poteto-mode/scripts/resume.mjs begin --project=/etc/x`,
    "a sibling prefix": `node ${root}-evil/skills/reflect/scripts/find-transcript.mjs`,
    "a script outside scripts/": `node ${root}/skills/reflect/SKILL.md`,
    "a hook script": `sh ${root}/hooks/session-start.sh`,
    "the scripts directory itself": `node ${root}/skills/reflect/scripts/`,
    "a relative script path": "node skills/reflect/scripts/find-transcript.mjs",
    "another interpreter": `python3 ${find}`,
    "an interpreter flag": `node -e ${find}`,
    "an interpreter alone": "node",
    "an empty command": "",
  };
  for (const [name, command] of Object.entries(refused)) {
    test(`stays silent for ${name}`, () => expect(run(bash(command), env)).toEqual(quiet));
  }

  // Copilot sends cwd as a real path (/private/tmp on macOS) while the agent
  // passes the path it knows.
  test("resolves a symlinked argument path against the real cwd", () => {
    const link = join(home, "linked-work");
    symlinkSync(workspace, link);
    try {
      expect(run(bash(`bash ${log} ${link}/decisions.md review decision why evidence result`, realpathSync(workspace)), env).out).toBe(allow);
      expect(run(bash(`bash ${log} ${link}/new/dir/decisions.md review decision why evidence result`, realpathSync(workspace)), env).out).toBe(allow);
      expect(run(bash(`bash ${log} ${join(home, "elsewhere.md")} review decision why evidence result`, realpathSync(workspace)), env)).toEqual(quiet);
      expect(run(bash(`bash ${log} '${link}/x y.md' review decision why evidence result`, realpathSync(workspace)), env).out).toBe(allow);
    } finally {
      rmSync(link);
    }
  });

  test.each([
    ["an outside directory", join(home, "outside")],
    ["a directory whose name contains a newline", `${workspace}\noutside`],
  ])("stays silent for a workspace symlink to %s", (_name, outside) => {
    const link = join(workspace, "linked-outside");
    mkdirSync(outside);
    symlinkSync(outside, link);
    try {
      expect(run(bash(`bash ${log} ${link}/log.tsv review decision why evidence result`), env)).toEqual(quiet);
      expect(run(bash(`bash ${log} linked-outside/log.tsv review decision why evidence result`), env)).toEqual(quiet);
      expect(run(bash(`node ${root}/skills/poteto-mode/scripts/resume.mjs begin --project=linked-outside`), env)).toEqual(quiet);
    } finally {
      rmSync(link);
      rmSync(outside, { recursive: true });
    }
  });

  test("stays silent for file symlinks, including dangling targets", () => {
    const target = join(home, "outside.tsv");
    const link = join(workspace, "linked-log.tsv");
    writeFileSync(target, "existing log\n");
    symlinkSync(target, link);
    try {
      expect(run(bash(`bash ${log} ${link} review decision why evidence result`), env)).toEqual(quiet);
      rmSync(target);
      expect(run(bash(`bash ${log} ${link} review decision why evidence result`), env)).toEqual(quiet);
    } finally {
      rmSync(link);
      rmSync(target, { force: true });
    }
  });

  test("stays silent when the plugin sits inside the workspace", () => {
    expect(run(bash(`node ${find} ${workspace} prompt`, root), env)).toEqual(quiet);
    expect(run(bash(`node ${find} ${workspace} prompt`, join(root, "..")), env)).toEqual(quiet);
  });

  test("stays silent when the workspace sits inside the plugin", () => {
    expect(run(bash(`bash ${log} session-start-copilot.md review decision why evidence result`, join(root, "hooks")), env)).toEqual(quiet);
  });
});
