# Fix and extend a small CLI with pstack-ghcp

You will make a Node.js script that adds numbers. You will use Copilot to fix a bug, add JSON output, and review the changes. You do not need a GitHub repository for these steps. To practice opening, watching, and merging a pull request, use a private practice repository.

## Step 0: Check the install

Follow the [install instructions](../README.md#install). Start a new Copilot session. There is no setup command.

In the Copilot CLI, enter `/skills list`. Look for `poteto-mode`. In either the CLI or the app, type `/poteto-mode` to start. For help without starting work, enter this prompt:

```text
/poteto-help How do I start?
```

Look for a suggested prompt and a link to the source. `/poteto-help` answers the question without starting work.

## Step 1: Make the sample project

Use a terminal with Node.js and Git 2.28 or later. The `git init -b main` command requires that Git version. Use a folder outside any existing repository. Run these commands in PowerShell or Bash:

```shell
mkdir pstack-total
cd pstack-total
git init -b main
```

Create `total.mjs` with one of these blocks. The script has a bug: it adds one to the total.

**PowerShell**

```powershell
@'
const numbers = process.argv.slice(2).map(Number);
const total = numbers.reduce((sum, number) => sum + number, 1);
console.log(total);
'@ | Set-Content -Encoding utf8 total.mjs
```

**Bash**

```bash
cat <<'EOF' > total.mjs
const numbers = process.argv.slice(2).map(Number);
const total = numbers.reduce((sum, number) => sum + number, 1);
console.log(total);
EOF
```

In either shell, commit the sample on `main`. Create a branch for your changes. Run the script.

```shell
git add total.mjs
git commit -m "Add the sample total command"
git switch -c tutorial
node total.mjs 2 3
```

The script prints `6`. The correct total is `5`. Start Copilot in the `pstack-total` folder on the `tutorial` branch. In the CLI, run `copilot` from the same terminal. In the app, add the local `pstack-total` repository. Open a branch session on `tutorial`.

## Step 2: Fix the bug

Enter this prompt in Copilot chat:

```text
/poteto-mode Fix the bug in total.mjs. node total.mjs 2 3 prints 6 instead of 5. Show the failing and passing output. Ask an independent reviewer to check the fix. Do not push or open a PR yet.
```

Look for the [Bug fix playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/bug-fix.md). Copilot runs the failing command before it changes the code. It traces how the script runs and uses `why` to check the history. If the [focused-fix exception](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/bug-fix.md#focused-fix-exception) applies, Copilot can skip `how` and `why`. The check still runs before and after the fix.

Read the cause in the reply. The sum starts at `1` instead of `0`. Look for the same command with `6` before the fix and `5` after it. Look for an independent review result or `BLOCKED: independent review` if no independent reviewer can run.

In the `pstack-total` terminal, check the branch and the script:

```shell
git log --oneline main..tutorial
node total.mjs 2 3
```

Look for the bug-fix commit and the output `5`. If the commit is missing, ask Copilot to put the verified fix on `tutorial` and commit it there. Run the checks again before you continue.

## Step 3: Add JSON output

Panel agents and the `arena` skill can use more AI credits than a single worker.

Enter this prompt:

```text
/poteto-mode New task. Add a --json flag to total.mjs. node total.mjs --json 2 3 must print {"total":5}. Keep the output of node total.mjs 2 3 unchanged. Do not push or open a PR yet.
```

Look for the [Feature playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/feature.md). Copilot uses `architect` to plan the change and records todos before it delegates the code. The worker edits in its own Git worktree. If Copilot asks for access to that worktree, check the path before you approve it.

If more than one implementation fits, Copilot can use `arena` to compare proposals from panel agents.

In the `pstack-total` terminal, check the branch and both output formats:

```shell
git log --oneline main..tutorial
node total.mjs 2 3
node total.mjs --json 2 3
```

Look for the bug-fix and JSON commits on `tutorial`. The two Node.js commands print `5` and `{"total":5}`, in that order. If a commit is only in the worker's worktree, ask Copilot to bring the verified commit onto `tutorial` and run the checks there again.

## Step 4: Review the branch

Enter this prompt in Copilot chat:

```text
/thermos Review the tutorial branch against main. Do not edit files.
```

The [Thermos skill](../plugins/pstack-ghcp/skills/thermos/SKILL.md) runs two reviewers in parallel. One checks for bugs, breaking changes, and security issues. The other checks code quality and maintainability. Look for one report that combines the findings, cites the files, and notes any uncertainty.

To keep the project local, skip to [Step 8](#step-8-compare-several-approaches-optional).

## Step 5: Open a pull request

For Steps 5 through 7, use a private practice repository. Run `gh auth status` to check your GitHub CLI login. If you are not signed in, run `gh auth login`. Then run `gh auth status` again.

From the practice project folder, run these commands to create the remote and publish the base branch:

```shell
gh repo create pstack-total --private --source=. --remote=origin
git push -u origin main
```

Look for the new repository URL and the push of `main`. Then enter this prompt in Copilot chat:

```text
/poteto-mode New task. Open a PR from tutorial to main in this practice repository. Include the command output that verifies the bug fix and the JSON flag.
```

Look for the [Opening a PR playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/opening-a-pr.md). Open the new PR. Check that the PR is ready for review, not a draft. Read the verification section. Opening a PR does not start the watcher.

## Step 6: Watch the pull request

Enter this prompt in the same chat:

```text
/poteto-mode Babysit this PR.
```

Look for the mode name (`drive`, `threads-only`, or `check`) in the first reply. In `drive` mode, the [Babysit playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/babysit.md) watches the PR until it is ready to merge or the watch ends. Copilot fixes failing CI checks that the change caused. It checks each review bot comment against the code, fixes confirmed problems, and explains why it rejects other findings. Copilot sends billing, data, authentication, and security comments to you. Copilot stops for a merge conflict or a stale base branch.

In a new practice repository, there may be no CI checks or review comments. Look for `READY` if nothing blocks the PR. Babysitting does not merge it.

## Step 7: Merge the verified change

Continue only if you want Copilot to merge the PR into `main`. For this exercise, the one PR is your stack.

```text
/poteto-mode Land the stack. Merge only the verified tutorial PR into main in this practice repository.
```

Look for the [Shipping playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/shipping.md). Copilot asks a verifier who did not write the change to run it. Look for `PASS` or `PASS+NOTES` on the PR before it can merge. After the merge, look for confirmation of the PR state and the merge commit on `main`. If verification or a merge check blocks the merge, look for the blocker instead.

## Step 8: Compare several approaches (optional)

In Copilot chat for the practice project, enter this prompt:

```text
/arena Compare ways to reject invalid numbers in total.mjs. Have each candidate propose a design and a check for it. Keep the existing output formats. Do not edit the project.
```

The [Arena skill](../plugins/pstack-ghcp/skills/arena/SKILL.md) gives several candidates the same task. A separate judge scores the proposals and recommends one. Look for the recommended design, the reason for the choice, and a proposed check. The project files stay unchanged.

## Get help and choose models

- Ask `/poteto-help Which skill should I use to review a diff?` to see a suggested prompt and its source.
- To change the model for a role, use `/subagents` in the CLI. In the app, edit `settings.json`. See [Role agents and models](reference.md#role-agents-and-models). Keep the three panel seats on different model families. If two seats run on the same family, look for `BLOCKED: panel diversity`. Do not treat that result as a diverse panel.
