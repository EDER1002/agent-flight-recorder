# Release candidate gates

Version: 1.0.0-rc.3. Node 22+, tested Linux. No live framework adapter or automatic monitoring. Registry publication is disabled (`private: true`); tarball distribution is supported. This is a deliberate guard against accidental npm publication.

From a fresh source extraction:

```sh
sha256sum -c SHA256SUMS
npm ci --offline --ignore-scripts
npm run check
npm test
python3 test/tui-pty.py
npm run benchmark
bash test/package-smoke.sh
```

Optional browser tests require local Python Playwright and Chromium; do not install them globally to validate AFR. They use `set_content` in the development sandbox. Open `examples/dashboard/catalog.html` and `examples/dashboard/policy.html` manually on a trusted desktop and exercise evidence navigation. Inspect `SECURITY.md`, license and documentation. Treat generated reports as sensitive. Never commit signing keys, actual captured evidence, or `local-demo/` and `local-evidence/` directories. 

Only after maintainer approval: create a clean Git repository, inspect staged paths, publish the source to the intended GitHub repository, run CI, and attach verified release archives/checksums to the prerelease. Registry publication needs separate approval, name availability and removal of the private flag. No production integration is necessary. Do not claim the RC is a certified forensic or compliance product.

See [publication checklist](PUBLISHING.md) and [release notes](RELEASE_NOTES.md). The previously validated RC.2 is preserved separately.
