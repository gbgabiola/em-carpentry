# Contributing

This is the website and owner CMS of EM Carpentry & Home Maintenance, so most
changes come from its maintainer. Reports of bugs, broken links, or
accessibility problems are welcome as
[issues](https://github.com/gbgabiola/em-carpentry/issues).

To propose a change:

1. Follow [Development](docs/development.md) to set up the project.
2. Branch from `main` and keep the change focused.
3. Run `npm run check` and `npm test`, and the browser tests for UI changes.
   Change the database schema only with a generated migration.
4. Open a pull request with a
   [Conventional Commits](https://www.conventionalcommits.org) title, such as
   `fix(admin): keep unsaved changes after a conflict`. The title sets the next
   version; see [Releasing](docs/releasing.md).

Use synthetic content in tests and examples. Never commit real credentials,
environment files, or customer details.

Report security problems privately as described in [SECURITY.md](SECURITY.md).
