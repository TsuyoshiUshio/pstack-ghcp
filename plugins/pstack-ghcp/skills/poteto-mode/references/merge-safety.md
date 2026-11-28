# Merge and restack safety

Use this reference with [Shipping](../playbooks/shipping.md) and before topology changes in [Autopilot-stack](../playbooks/autopilot-stack.md). Keep the watcher responsible for CI and blocker classification. These operations add revision and destination checks; they do not grant merge authority.

## Read both pending mechanisms

Read the landing revision and both pending mechanisms with one GraphQL query. The watcher's `READY` verdict carries the same landing revision: the repository, PR number, head OID, base branch, and base OID.

```sh
gh api graphql --jq .data.repository.pullRequest \
  -f query='query($owner:String!,$repo:String!,$pr:Int!){repository(owner:$owner,name:$repo){pullRequest(number:$pr){id state headRefOid baseRefName baseRef{target{oid}} autoMergeRequest{enabledAt} mergeQueueEntry{id} mergeCommit{oid}}}}' \
  -f owner="$owner" -f repo="$repo" -F pr="$pr" > "$record_file"
```

Save that record with the verification evidence. A non-null `autoMergeRequest` is a pending auto-merge, and a non-null `mergeQueueEntry` is a pending queue entry. A missing field or a failed read never means an absent request. `baseRef.target.oid` is the live tip of the base branch. Do not use the `baseRefOid` field, because it can lag that tip. An open PR with a null `baseRef` has no usable record.

To cancel, first read again and compare `state`, `headRefOid`, `baseRefName`, and `baseRef.target.oid` with the saved record. Stop if one changed or the PR is not open. Then disable auto-merge when it is present, and remove the queue entry when it is present:

```sh
gh pr merge "$pr" --repo "$owner/$repo" --disable-auto
gh api graphql -f query='mutation($id:ID!){dequeuePullRequest(input:{id:$id}){clientMutationId}}' -f id="$pr_node_id"
```

`$pr_node_id` is the record's `id`. Read the PR again after the mutations. Only a readback with `state` `OPEN`, `autoMergeRequest` null, `mergeQueueEntry` null, and the saved head and base permits the planned topology operation. Any other readback, or a failed command, stops the operation until you reconcile it. Do not replace the saved record merely to bypass a mismatch. These commands do not merge, push, retarget, or grant landing authority.

Establish the affected dependency chain and coordinate with the owner of each branch the operation rewrites first. Inspect and cancel each affected PR, including descendants whose context will change; leave unrelated PRs alone. Cancellation is an observed condition, not a lock against another actor rearming afterward. If state changes, stop and reconcile. Origin must supply an equivalent validated operation through its installed service; these commands are GitHub-specific and must not be presented as Origin support.

## Preserve concurrent writes and child changes

Capture the remote branch SHA before rewriting with `git ls-remote --exit-code origin "refs/heads/$branch"`, and validate that exactly the intended ref was returned. Keep that SHA in the operation record. An implicit lease or a prior read alone is insufficient; a background fetch can move a tracking ref.

After confirming the parent squash landed in the intended destination, fetch trunk and identify the recorded old parent tip on which this child was built. Verify it is an ancestor of the child and inspect `old-parent..child` to confirm the range contains only child work. If it does not, reconstruct the boundary before proceeding. Never infer it from the parent's new squash commit.

```sh
git merge-base --is-ancestor "$old_parent_tip" "$child"
git rebase --onto "$trunk_tip" "$old_parent_tip" "$child"
git push --force-with-lease="refs/heads/$child:$captured_remote_head" \
  origin "HEAD:refs/heads/$child"
```

Run the rebase in the child's clean worktree, where `HEAD` is the prepared child. This excludes the parent's old commits. Inspect the resulting diff and content, reassess review applicability, and run checks at the new head. If the lease refuses the push, fetch and reconcile the concurrent work; do not refresh the lease and retry the overwrite blindly. Retarget only after cancellation has been verified. Keep the recorded boundary for each remaining child when preparing later levels.

## What the service guards

GitHub's immediate merge head condition is `--match-head-commit` in `gh`, `expectedHeadOid` in GraphQL `mergePullRequest`, or `sha` in the REST merge endpoint. Use one, carrying the exact verified SHA. None of these supplies an expected base-branch condition. Observe the base immediately before and after and coordinate retargeting; do not call those observations atomic.

A queue or automatic request may outlive its admission revision. Use it only when existing repository rules enforce the required verification for the eventual revision and merge context. A prose verdict or a green check on an older head is not such a gate. If those guarantees cannot be established, keep watching for an immediate guarded merge. If the repository requires a queue, stop at that unmet gate rather than bypassing protection.

After a merge, confirm state `MERGED`, the approved final head, the intended base, and a non-null merge commit. Fetch the destination and run `git merge-base --is-ancestor "$merge_commit" "$destination_tip"`; then check resulting content before advancing. If the service cannot report the relevant facts, the outcome remains unconfirmed.

Service references: [GitHub CLI merge flags](https://cli.github.com/manual/gh_pr_merge), [GraphQL pull requests and queue mutations](https://docs.github.com/en/graphql/reference/pulls), and [REST merge endpoint](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request). Recheck installed service capabilities when these differ. Test service behavior in a disposable repository, never with production PRs.
