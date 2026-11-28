# Security

Report a vulnerability through [GitHub's private vulnerability reporting form](https://github.com/TsuyoshiUshio/pstack-ghcp/security/advisories/new). Do not open a public issue for a vulnerability, because the issue tracker is public immediately. A private advisory keeps the details private until a fix is released.

The skill tree, the Node scripts under `plugins/pstack-ghcp/skills/`, the role agents, and the CI workflows are in scope. These are examples of findings in scope:

- An agent runs a command that the user did not intend.
- An agent exposes a secret.
- An agent changes data outside the repository that the user gave it.
- A supply-chain weakness in how this repository pins and installs its dependencies.

Findings in GitHub Copilot itself belong to GitHub. Findings in the upstream projects belong upstream: [pstack-claude](https://github.com/michael-denyer/pstack-claude) and [cursor/plugins](https://github.com/cursor/plugins).

Only the latest release on `main` gets fixes. Plugin update installs by version number, so a fix comes as a new release. There are no release branches.
