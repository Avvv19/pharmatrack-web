# Security Remediation Status

**Status:** Provider action required; local tree corrected, historical exposure not fully remediated.

## Verified findings

- `.env` is not tracked in the current commit.
- `.env.example` contains an empty `RESEND_API_KEY` placeholder.
- Repository history includes four revisions of `.env`; two contain a non-empty Resend key value.
- The secret value was not reproduced during this remediation.
- Git history was not rewritten.

## Required external action

1. Sign in to the Resend provider account.
2. Revoke the exposed credential or rotate it and disable the old value.
3. Review provider logs for unexpected use from the earliest exposure date through revocation.
4. Record the revocation/rotation date and the operator who completed it outside this public repository.

## Local safeguards

- Keep all real values in an untracked `.env` or a managed secret store.
- Use `.env.example` for variable names and empty/example values only.
- Run secret scanning in pull requests and before releases.
- Never paste provider values into issues, logs, screenshots, or diagnostic exports.

## History cleanup boundary

Revoking the credential is the immediate containment step. Removing the value from Git history requires a coordinated history rewrite and force-push, which can disrupt clones and forks. That irreversible action is intentionally not performed without separate authorization. Even after a rewrite, the old value must remain revoked because copies may exist outside the repository.
