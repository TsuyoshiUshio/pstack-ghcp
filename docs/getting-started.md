# Fix and extend a small CLI with pstack-ghcp

You will make a Node.js script that adds numbers. Then you will use Copilot to fix a bug and add JSON output. You can finish those steps without a GitHub repository. To practice a review and a merge, use a private practice repository.

## Step 0: Check the install

Follow the [install instructions](../README.md#install). Start a new Copilot session. There is no setup command.

In the Copilot CLI, enter `/skills list`. Look for `poteto-mode`. In either the CLI or the app, enter this prompt:

```text
/poteto-help How do I start?
```

Look for a suggested prompt and a link to the source. `/poteto-help` answers the question without starting work.

## Step 1: Make the sample project

Use a terminal with `git` and `node`. Use a folder outside any existing repository. Run these commands in PowerShell or Bash:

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

The script prints `6`. The correct total is `5`. Start Copilot in the `pstack-total` folder on the `tutorial` branch. In the CLI, run `copilot` from the terminal you used above. In the app, open a session for the practice repository on the `tutorial` branch.

## Step 2: Fix the bug

Enter this prompt in Copilot chat:

```text
/poteto-mode Fix the bug in total.mjs. node total.mjs 2 3 prints 6 instead of 5. Show the failing and passing output. Ask an independent reviewer to check the fix. Do not push or open a PR yet.
```

Look for the [Bug fix playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/bug-fix.md). Copilot runs the failing command before it changes the code. It traces how the script runs and uses `why` to check the history. If the [focused-fix exception](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/bug-fix.md#focused-fix-exception) applies, Copilot can skip `how` and `why`. The check still runs before and after the fix.

Read the cause in the reply. The sum starts at `1` instead of `0`. Look for the same command with `6` before the fix and `5` after it. Look for an independent review result or `BLOCKED: independent review` if no independent reviewer can run.

## Step 3: Add JSON output

Enter this prompt:

```text
/poteto-mode New task. Add a --json flag to total.mjs. node total.mjs --json 2 3 must print {"total":5}. Keep the output of node total.mjs 2 3 unchanged. Do not push or open a PR yet.
```

Look for the [Feature playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/feature.md). Copilot uses `architect` to plan the change and records todos before it delegates the code. The worker edits in its own Git worktree. If Copilot asks for access to that worktree, check the path before you approve it.

Look for the results of both commands in the verification. The JSON command prints an object with `total` set to `5`. The original command still prints `5`.

## Step 4: Open a pull request

For the next three steps, use a private practice repository. Skip to [Step 7](#step-7-compare-several-approaches) if you want to keep the project local.

Sign in to GitHub CLI (`gh`) if needed. From the practice project folder, run these commands to create the remote and publish the base branch:

```shell
gh repo create pstack-total --private --source=. --remote=origin
git push -u origin main
```

Look for the new repository URL and the push of `main`. Then enter this prompt in Copilot chat:

```text
/poteto-mode New task. Open a PR from tutorial to main in this practice repository. Include the command output that verifies the bug fix and the JSON flag.
```

Look for the [Opening a PR playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/opening-a-pr.md). Open the new PR. Check that the PR is ready for review, not a draft. Read the verification section. Opening a PR does not start the watcher.

## Step 5: Watch the pull request

Enter this prompt in the same chat:

```text
/poteto-mode Babysit this PR.
```

Look for `drive` mode in the first reply. The [Babysit playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/babysit.md) watches the PR until it is ready to merge or the watch ends. Copilot fixes failing CI checks caused by the change. It checks each review bot comment against the code, fixes real findings, and explains why it rejects others. Copilot stops for a merge conflict or a stale base branch.

In a new practice repository, there may be no CI checks or review comments. Look for `READY` if nothing blocks the PR. Babysitting does not merge it.

## Step 6: Merge the verified change

Run [Step 8](#step-8-review-the-branch) before the merge if you want to review the branch first. Continue only if you want Copilot to merge the PR into `main`. For this exercise, the one PR is your stack.

```text
/poteto-mode Land the stack. Merge only the verified tutorial PR into main in this practice repository.
```

Look for the [Shipping playbook](../plugins/pstack-ghcp/skills/poteto-mode/playbooks/shipping.md). Copilot asks a verifier who did not write the change to run it. Look for `PASS` or `PASS+NOTES` on the PR before it can merge. After the merge, look for confirmation of the PR state and the merge commit on `main`. If verification or a merge check blocks the merge, look for the blocker instead.

## Step 7: Compare several approaches

In Copilot chat for the practice project, enter this prompt:

```text
/arena Compare ways to reject invalid numbers in total.mjs. Have each candidate propose a design and a check for it. Keep the existing output formats. Do not edit the project.
```

The [Arena skill](../plugins/pstack-ghcp/skills/arena/SKILL.md) gives several candidates the same task. A separate judge scores the proposals and recommends a base. The lead picks the base, adds useful parts from other proposals, and verifies the result. Look for a note that names the base, explains what the lead kept, and gives the verification result.

## Step 8: Review the branch

Run this step on `tutorial` before the PR merges. You can also run it on the local branch if you skipped the PR steps. Enter this prompt:

```text
/thermos Review the tutorial branch against main. Do not edit files.
```

The [Thermos skill](../plugins/pstack-ghcp/skills/thermos/SKILL.md) runs two reviewers in parallel. One checks for bugs, breaking changes, and security issues. The other checks code quality and maintainability. Look for one report that combines the findings, cites the files, and notes any uncertainty.

## Get help and choose models

- Ask `/poteto-help Which skill should I use to review a diff?` to see a suggested prompt and its source.
- Use `/subagents` to see or change the model for a role. Keep the three panel seats on different model families. If two seats run on the same family, look for `BLOCKED: panel diversity`. Do not treat that result as a diverse panel.
- Panels and other subagents can use more credits. Use them when you need separate attempts or separate reviews.
