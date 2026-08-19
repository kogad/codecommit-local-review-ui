# CodeCommit Workspace

A local, GitHub-style web UI for browsing and reviewing **AWS CodeCommit** repositories.

The CodeCommit console is hard to use for day-to-day code browsing and review. This tool adds a practical repository browser and pull request workflow while keeping every review artifact — pull requests, comments, approvals, merges — **in CodeCommit itself** via its APIs. No other database or service stores your data.

> Runs locally (`next dev`) against your own AWS account. AWS calls happen only on the server side; credentials are never sent to the browser.

## Features

- **Repository browser** — switch branches, navigate folders with breadcrumbs, inspect files with syntax highlighting, and copy the HTTPS clone URL.
- **Pull request creation** — choose base/compare branches, preview the merge-base diff, add a title and description, and create the PR in CodeCommit.
- **Repository & PR lists** — find repositories and filter PRs by status (Open / Closed / All) with Open / Merged / Closed badges.
- **Code review diff** — powered by [`@pierre/diffs`](https://github.com/pierrecomputer/pierre): Unified / Split toggle, Shiki syntax highlighting, line/range comments, expandable hunks, stacked files with a file tree, lazy-loaded file contents, and a theme that follows your system light/dark setting.
- **Overall & per-commit diffs** — review the whole PR, or step through individual commits with a selector and prev/next navigation.
- **Inline comments & threads** — click a line to comment, view existing threads, and reply (multi-line, auto-growing input; Enter inserts a newline, the button submits).
- **PR-wide conversation** — leave comments on the pull request as a whole.
- **Approvals** — approve or revoke your approval.
- **Merge** — merge a PR using whichever strategies CodeCommit reports as available (fast-forward / squash / three-way), with an editable commit message for squash and three-way. Conflict / stale / approval-rule errors are surfaced clearly.
- **i18n** — Japanese / English toggle (auto-detected from the browser, persisted).

All comments, approvals, and merges are written back to CodeCommit through its APIs.

## Tech stack

- [Next.js](https://nextjs.org) (App Router) with [Hono](https://hono.dev) route handlers under `app/api/[[...route]]`
- [`@aws-sdk/client-codecommit`](https://www.npmjs.com/package/@aws-sdk/client-codecommit) (server-side only)
- [`@pierre/diffs`](https://www.npmjs.com/package/@pierre/diffs) for diffs
- [`@tanstack/react-query`](https://tanstack.com/query) for server state
- TypeScript, [Vitest](https://vitest.dev) (+ [`aws-sdk-client-mock`](https://www.npmjs.com/package/aws-sdk-client-mock)), [oxlint](https://oxc.rs) / oxfmt, pnpm

## Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io)
- AWS credentials with CodeCommit read/write access, available through the standard [AWS SDK credential provider chain](https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html) (a named profile, environment variables, SSO, etc.)

## Setup

```bash
pnpm install
```

Create `.env.local` in the project root (it is gitignored) so Next.js loads your AWS settings automatically:

```bash
# The named profile the AWS SDK should use (or omit and use env vars / SSO).
AWS_PROFILE=your-profile
# The region your CodeCommit repositories live in.
AWS_REGION=ap-northeast-1
```

Then start the dev server:

```bash
pnpm dev
```

Open <http://localhost:3000> (set `PORT` to use a different port). Pick a repository to browse code, create a pull request, or review an existing one.

> **Credentials & expiry:** the app relies on the default credential provider chain. If you use temporary credentials (e.g. SSO / assumed roles) and they expire, API calls fail with an auth message asking you to re-authenticate; refresh your credentials and retry — no server restart needed.
>
> **Try it against a test repository first.** Merging and approving are real, and merging is irreversible.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm test` | Run the test suite (Vitest) |
| `pnpm lint` | Lint with oxlint (`--deny-warnings`) |
| `pnpm fmt` / `pnpm fmt:check` | Format / check formatting with oxfmt |

## Project layout

```
app/                     Next.js App Router pages + the Hono API route
src/server/              Hono app, CodeCommit API wrappers, domain logic
src/client/              React components, API client, i18n
src/shared/              Types shared between server and client
docs/                    Design specs and implementation plans
```

## Security & data

- AWS SDK calls run only in server-side route handlers; the AWS SDK and credentials are never bundled into the client.
- Comments, approvals, and merges are persisted **only** to CodeCommit — the tool keeps no separate store.
- Keep credentials out of the repo: `.env.local` (and any `.env*`) is gitignored.

## Status

Implements code browsing, PR creation and management, Pierre-powered diff viewing, inline & PR-wide comments, approvals, merging, and i18n. Tests mock the AWS SDK; verify against a non-production repository before pointing it at anything important.
