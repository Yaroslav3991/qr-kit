# Publishing qr-kit

Publish from the tagged Git directory. npm reads the commit SHA from the checkout when preparing the package. Passing a local `.tgz` to npm can omit `gitHead` and place a machine-specific path in the public registry metadata. Use the release archive for comparison and offline installs.

## Before tagging

Update the version in `package.json` and the root entries in `package-lock.json`. Refresh the changelog, the offline download links in the README and `docs/releases/vX.Y.Z.md`. Run `node scripts/llms.mjs`, commit the changes and wait for CI. The annotated tag should point at that exact commit. Pushing it triggers the GitHub release workflow.

## Before publishing to npm

Use a new checkout with LF line endings to reproduce the Linux build on Windows. Substitute the release tag for `vX.Y.Z` throughout.

```sh
git clone -c core.autocrlf=false --depth 1 --branch vX.Y.Z https://github.com/Yaroslav3991/qr-kit.git qr-kit-release
cd qr-kit-release
git status --porcelain
git rev-parse HEAD
git rev-parse "vX.Y.Z^{commit}"
node -p "require('./package.json').version"
npm pack --ignore-scripts --json --pack-destination ..
npm publish . --dry-run --access public --ignore-scripts
```

Check that the checkout is clean, both SHAs match and the package version matches the tag. Confirm that the pack list includes one root `README.md`. Compare the SHA-256 of the local archive against `SHA256SUMS` from the GitHub release. Stop on any discrepancy. Keep the `integrity` value printed by `npm pack` for the registry check.

## Publish and verify

Run from the same directory. The publish step is irreversible.

```sh
npm publish . --access public --ignore-scripts --registry=https://registry.npmjs.org/
npm view qr-kit@X.Y.Z gitHead dist.integrity --json --prefer-online
npm view qr-kit dist-tags.latest --prefer-online
```

Compare `gitHead` to the commit and `dist.integrity` to the pack output. Check the latest version, install the package in a fresh project and compare its README with the tagged file. Inspect [the npm page](https://www.npmjs.com/package/qr-kit) separately. If the registry and installed file are correct but the page shows a placeholder, record the evidence for npm support before considering another release.
