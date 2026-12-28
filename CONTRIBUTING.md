# Contributing to Morphical

Thanks for your interest. Morphical is an early-stage project, so please read this page before opening
a pull request.

## Project status

- Version `0.x`. All MVP specs are in `draft` state and may change in breaking ways without notice.
- Specs, `docs/`, `CHANGELOG.md` and commit messages are in English.
  Issues and pull requests should be in **English** (Czech is fine too).
- The reference implementations (`packages/react`, `packages/angular`, `packages/swiftui`, `packages/compose`, `packages/react-native`) exist to prove
  that the context is sufficient. They are not published as libraries.

## What helps most

- **Bug reports** in specs, tokens, the validator or the generator, ideally with a minimal reproduction.
- **Spec review:** ambiguities, missing states, accessibility gaps, scenarios that cannot be translated
  to a platform.
- **New platform profiles** (`core/platforms/`) and scenario translations for platforms beyond web, iOS
  and Android.
- **Documentation fixes** in `docs/`: unclear passages, outdated facts, missing examples.

For new components or larger changes, **open an issue first** so we can agree on the scope. The catalog
and its order are in [`CATALOG.md`](CATALOG.md): a spec can only be written once all its dependencies have one.

## How to make a change

1. Read [`docs/component-spec.md`](docs/component-spec.md) and the sample spec
   `core/components/ACT-01.button.yaml` before writing a spec.
2. Specs contain no concrete numbers or colors, only token references (`"{…}"`) and the keywords
   `fill`, `hug`, `none`. Platform differences belong in profiles, not in scenarios.
3. Never hand-edit generated output (`build/`, `generated/` folders). Change the spec, the seed or the templates
   and regenerate.
4. Every change updates the relevant document in `docs/` and adds an entry to `CHANGELOG.md`
   under `[Unreleased]`.
5. Run the checks before committing:

   ```bash
   npm run check          # validation, tokens, generation
   npm run test:react     # if you touched components or the React harness
   npm run test:angular   # if you touched the Angular target (npm ci --prefix packages/angular first)
   ```

   iOS (`npm run test:swift`) and Android (`npm run test:compose`) tests need Xcode or the Android SDK.
   If you cannot run them, say so in the pull request.

## Versioning and releases

Morphical has several version numbers, each for its own purpose:

| What | Where | Changes when |
|---|---|---|
| **Package** (CLI, specs, tools) | `package.json`, git tag `vX.Y.Z`, GitHub Release | every release, [SemVer](https://semver.org/) |
| Spec schema | `specVersion` in each spec | the schema changes (new or changed sections) |
| Generator contract | `CONTRACT_VERSION` in `tools/generate/lib.mjs` | the contract between generator and components changes |
| Each spec | `version` in its YAML | that component or behavior changes (major: API, minor: new prop or variant, patch: fix or text) |

Package version rules (while Morphical is `0.x`, a minor version may break compatibility):

- **major** (`1.0.0` onward): a breaking change for projects, e.g. a schema or contract change that needs projects to
  migrate their manifests or regenerate their code.
- **minor**: new components, behaviors, commands or schema additions; in `0.x` also breaking changes.
- **patch**: fixes in specs, tools or docs that need no action in projects.

A schema (`specVersion`) or contract (`CONTRACT_VERSION`) change always bumps at least the minor version and is called
out at the top of the release notes, because it makes generated code in projects stale.

Projects pin a release: `npm i -D github:oskarkalas/morphical#v0.5.0`. Upgrading = moving the tag, then
`npx morphical upgrade`.

### Release checklist (maintainers)

1. `npm run check`, `test:mcp`, `test:package` and the conformance tests of all targets pass (`test:react`, `test:angular`, `test:swift`, `test:compose`, `test:react-native`).
2. Pick the version by the rules above; set it in `package.json` (`npm version X.Y.Z --no-git-tag-version`).
3. In `CHANGELOG.md` rename `[Unreleased]` to `[X.Y.Z] - YYYY-MM-DD`, add an empty `[Unreleased]` and update the
   compare links at the bottom.
4. Update the pinned version in `docs/cli.md`, both READMEs, `docs/guide.md`, `CONTRIBUTING.md` and the generated
   project README text in `tools/project.mjs` (`#vX.Y.Z`), and the version in `.claude-plugin/plugin.json`.
5. `node tools/support-hashes.mjs`: records the schemas, profiles, recipes and README that projects got from every
   released version in `tools/released-support.json`, so `upgrade` recognises their unchanged copies.
6. Commit (`Release X.Y.Z`), tag `git tag -a vX.Y.Z -m "Morphical X.Y.Z"`, push with tags.
7. `gh release create vX.Y.Z` with the changelog section as notes. CI must be green on the tag.
8. Update the pinned version in the install snippet on morphical.io (`../morphical_web/site/index.html`) and the numbers there if they changed (scenarios, components); rebuild and deploy the docs.

### npm

Not published yet. `npm run test:package` packs the archive, installs it into an empty project and runs its
commands on every platform. `npm publish` first runs `tools/release-check.mjs`, which refuses anything but a clean checkout of the release tag.

The first npm release, in this order:

1. In the release commit change the install command from `github:oskarkalas/morphical#vX.Y.Z` to `morphical@X.Y.Z` in both
   READMEs, `docs/cli.md`, `docs/guide.md`, `docs/mcp.md` (including the warning that the name is not registered), this
   file, `skills/morphical/SKILL.md`, `bin/morphical.mjs`, `tools/project.mjs` and `tools/mcp-launch.mjs`. Find them with `git grep "github:oskarkalas/morphical"`.
2. Tag the release and wait for CI, then `npm login` and `npm publish` from the tag (an account with two-factor sign-in).
3. Check `npx -y morphical@X.Y.Z --version` in an empty folder.

## Developer Certificate of Origin (DCO)

Morphical uses the [Developer Certificate of Origin](https://developercertificate.org/) instead of a CLA.
By signing off a commit you certify that you wrote the change or otherwise have the right to submit it
under the project's license (Apache 2.0).

Every commit must contain a `Signed-off-by` line with your real name and email:

```
Signed-off-by: Jane Doe <jane@example.com>
```

Git adds it for you with `-s`:

```bash
git commit -s -m "Your message"
```

To sign off commits you already made on your branch:

```bash
git rebase --signoff main
```

Pull requests with unsigned commits cannot be merged.

## License

By contributing you agree that your contributions are licensed under the [Apache License 2.0](LICENSE).
The Morphical name and logo are not part of that license, see [`NOTICE`](NOTICE).
