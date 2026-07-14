# Security Remediation Status

**Status:** Remediated in the working tree; provider revocation/rotation is reported complete by the repository owner. Remote history replacement remains pending explicit review approval.

## Provider-side status

The repository owner reported that the previously exposed Resend credential was revoked or rotated at Resend. The replacement value is intentionally not requested, displayed, logged, or stored in this repository. Direct provider-dashboard verification is not available from this checkout, so the provider action is recorded as owner-confirmed external evidence.

## Verified current configuration

- No `.env` file is tracked or present in the checkout.
- `.env.example` contains variable names and a non-secret placeholder only.
- `.gitignore` ignores `.env`, `.env.*`, `.dev.vars`, Wrangler output, logs, build output, and local tooling state while allowing only `.env.example`.
- Application code reads `RESEND_API_KEY` only from the Supabase Edge Function runtime (`Deno.env.get`) and never from a `VITE_*` browser variable.
- GitHub repository secret listing returned no configured repository secrets; deployment-provider secret values were not exposed or copied.

## History cleanup

A disposable mirror was rewritten locally with:

```text
py -m git_filter_repo --force --path .env --invert-paths
```

The pre-rewrite checkout remains available as the local review backup. The cleaned mirror contains no `.env` path in reachable objects. No force-push, remote ref replacement, or merge was performed. Replacing `main` history requires review of the impact on clones, forks, releases, and open pull requests.

## Secret scanning record

Commands run from the repository checkout:

```text
gh secret list --repo Avvv19/pharmatrack-web
git log --all -G 're_[A-Za-z0-9_-]{20,}' --format='%H' -- .env
git log --all -G 'AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|sk_(live|test)_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{20,}' --format='%H' -- .
```

Results: no GitHub repository secrets were listed; the current tree contains no active credential value; the current repository history still contains the historical `.env` exposure until the reviewed rewrite is adopted. The local cleaned mirror reports zero reachable `.env` objects. Gitleaks and TruffleHog are not installed in this environment, so the CI Gitleaks workflow remains the authoritative hosted scan after the pull request is opened.

## Deployment verification boundary

The linked Supabase project is `pharmatrack-mvp`; its secret list could not be queried because the connected CLI has no `SUPABASE_ACCESS_TOKEN`. No Vercel project metadata is present in this checkout, and GitHub Actions has no repository secrets. Lovable runtime secret values are managed outside the repository and were not copied or displayed. These external checks must be re-run by an operator with platform access.

## Application verification boundary

`npm run lint` and `npm run build` are the repository’s available automated checks. There is no test script in `package.json`. A controlled Resend email was not sent from this checkout because doing so would require accessing a managed replacement secret and a configured deployment runtime; no credential was requested or handled here.
