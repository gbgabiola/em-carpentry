# Releasing

The repository follows [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow)
and [Semantic Versioning](https://semver.org). Versions are set by
[release-please](https://github.com/googleapis/release-please) from pull
request titles; nothing is versioned by hand.

## Pull requests

1. Branch from `main` with a short, descriptive name such as
   `fix/owner-recovery` or `docs/deployment-guide`.
2. Open a pull request to `main` with a
   [Conventional Commits](https://www.conventionalcommits.org) title, such as
   `fix(api): reject expired sessions`. The **Pull request** workflow rejects
   other titles.
3. Wait for the required `validate` and `title` checks.
4. Merge with **Squash and merge**. The pull request title and description
   become the single commit on `main`, and GitHub deletes the branch.

The `Protect main` ruleset enforces this on the default branch, with no bypass:
changes reach `main` only through a pull request, squash merging is the only
allowed method, history stays linear, the `validate` and `title` checks must
pass, and force pushes and deletion are blocked. Branches don't need to be up
to date with `main` before merging.

## Continuous integration

The **Website validation** workflow (`ci.yml`) runs on every pull request and
push to `main`, in the Playwright container image that matches the locked
Playwright version. It installs dependencies, then runs lint, formatting and
type checks, checks that the migrations match the database schema, runs the
Node tests, builds the website from sample content, and runs the browser
tests. Its `validate` job is the required check. Failed browser tests keep
their traces and screenshots as an artifact for 7 days.

## Versions

The squash commit title decides the next version:

| Title                                                                         | Release           | Example       |
| ----------------------------------------------------------------------------- | ----------------- | ------------- |
| `fix:` or `perf:`                                                             | Patch             | 0.5.0 → 0.5.1 |
| `feat:`                                                                       | Minor             | 0.5.0 → 0.6.0 |
| `!` after the type, or a `BREAKING CHANGE:` footer                            | Major             | 0.5.0 → 1.0.0 |
| `docs:`, `chore:`, `ci:`, `build:`, `refactor:`, `test:`, `style:`, `revert:` | None on their own | —             |

## Release flow

1. After each merge to `main`, the **Release** workflow runs release-please.
   When there are releasable changes, it opens or updates a pull request titled
   `chore(main): release X.Y.Z`, which bumps `package.json`,
   `package-lock.json`, and `.release-please-manifest.json`, and adds the
   entries to `CHANGELOG.md`.
2. release-please acts as the **gbgabiola-release** GitHub App, so the release
   pull request is opened by `gbgabiola-release[bot]` and runs the required
   checks like any other pull request. Pull requests opened with the default
   workflow token wouldn't trigger them.
3. Review the release pull request and merge it with **Squash and merge**.
4. release-please tags the merge commit `vX.Y.Z` and publishes a GitHub
   release with the same notes.

Every merge to `main` deploys the website, so a release only versions what is
already live (see [Deployment](deployment.md#website)). The content API is
deployed by hand (see [Deployment](deployment.md#content-api)); deploy it after
merging a change to `src/server/content-api/`.

The website is deployed continuously, so keep the release pull request
short-lived: once the last `feat`, `fix`, or `perf` pull request of a batch is
merged and the release pull request's checks pass, merge it. Check the version
first, because published tags can't be changed, and hold back a major version
until it is agreed. Don't enable auto-merge on release pull requests.

release-please rewrites an open release pull request only when its title or
notes change. After a merge that changes the files it bumps but not its notes,
such as adding `CHANGELOG.md`, recreate it: close the release pull request,
remove its `autorelease: pending` label, and rerun the **Release** workflow.
Check that the new pull request is opened by `gbgabiola-release[bot]` and that
its files are right.

The App's credentials are the `RELEASE_APP_CLIENT_ID` and
`RELEASE_APP_PRIVATE_KEY` repository secrets. A private key belongs to the App,
not to one repository: any of its keys can create tokens for every repository
the App is installed on. Keep it only in these secrets, and if it leaks, delete
it in the App settings and replace the secret with a new key.

Don't edit versions, `CHANGELOG.md`, the manifest, or tags by hand. For a
deliberate version jump, set `release-as` in `release-please-config.json` for
one release and remove it afterwards.

## Release files

| File                            | Role                                                                       |
| ------------------------------- | -------------------------------------------------------------------------- |
| `.github/workflows/release.yml` | Runs release-please with the release App token                             |
| `release-please-config.json`    | Release type `node`, tags without a component, and the history start point |
| `.release-please-manifest.json` | The last released version; release-please reads and updates it             |
| `CHANGELOG.md`                  | Release notes; entries up to 0.5.0 come from the GitHub releases           |

## Dependencies

Dependabot opens one grouped pull request a month for npm and one for GitHub
Actions, with minor and patch updates only. Major updates are done by hand in
their own pull requests. Third-party actions are pinned to a full commit SHA.

`overrides` in `package.json` raises the `esbuild` used by drizzle-kit's
`@esbuild-kit/core-utils` from 0.18 to 0.28.2, which fixes the esbuild
development server advisory. Remove it once `npm ls esbuild` shows no 0.18
release without the override.
