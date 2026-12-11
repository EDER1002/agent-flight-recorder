#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
EXPECTED=$(node -p 'const p=require("./package.json"); p.name+"@"+p.version')
WORK=$(mktemp -d)
trap 'rm -rf -- "$WORK"' EXIT
# npm output is not a stable cross-version contract. Use the generated artifact.
npm pack --offline --pack-destination "$WORK" --ignore-scripts > "$WORK/pack.log"
shopt -s nullglob
archives=("$WORK"/*.tgz)
if (( ${#archives[@]} != 1 )); then
  echo "AFR package smoke: expected exactly one tarball, found ${#archives[@]}" >&2
  exit 1
fi
TARBALL=${archives[0]}
if [[ ! -f "$TARBALL" || -L "$TARBALL" || ! -s "$TARBALL" ]]; then
  echo 'AFR package smoke: tarball must be a nonempty regular file' >&2
  exit 1
fi
tar -xzf "$TARBALL" -C "$WORK"
cd "$WORK/package"
test "$(node -p 'const p=require("./package.json"); p.name+"@"+p.version')" = "$EXPECTED"
test "$(node bin/afr.js --version)" = "$(node -p 'require("./package.json").version')"
test -z "$(find . -type f \( -name "*.pem" -o -name "*.bundle.json" -o -name '.env*' \) -print)"
test ! -e local-demo && test ! -e local-evidence && test ! -e node_modules
node bin/afr.js verify examples/demo/incident.jsonl >/dev/null
node bin/afr.js swarm-verify examples/swarm/incident.jsonl >/dev/null
node bin/afr.js regression examples/swarm/incident.jsonl examples/swarm/recovery.jsonl examples/regression/swarm-policy.json >/dev/null
node examples/instrumented.js "$WORK/calculation.jsonl" >/dev/null
node bin/afr.js verify "$WORK/calculation.jsonl" >/dev/null
node bin/afr.js dashboard "$WORK/report.html" examples/swarm/incident.jsonl examples/demo/incident.jsonl >/dev/null
test -s "$WORK/report.html"
node bin/afr.js bundle-keygen "$WORK/demo.pem" >/dev/null
PIN=$(node bin/afr.js bundle-key-id "$WORK/demo.pem" | node -e 'let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>console.log(JSON.parse(s).fingerprint))')
node bin/afr.js bundle-create examples/swarm/incident.jsonl "$WORK/incident.bundle.json" "$WORK/demo.pem" >/dev/null
node bin/afr.js bundle-verify "$WORK/incident.bundle.json" "$PIN" >/dev/null
node bin/afr.js bundle-extract "$WORK/incident.bundle.json" "$PIN" "$WORK/extracted.jsonl" >/dev/null
cmp examples/swarm/incident.jsonl "$WORK/extracted.jsonl"
echo 'PASS: unpacked npm distribution, version, fixtures, computation, regression, dashboard, signature and exact extraction; no private material in package.'
