# Forensic evidence bundles — afr.bundle/1

A portable, offline evidence container for AFR v1 and v2 compact JSONL captures. It preserves exact trace bytes and verifies their protocol, event chain, and signed metadata. It is **not** an archive extractor, encrypted vault, timestamp authority, or source of proof that agent claims are true.

## Trust model

- `bundle-inspect` checks the signature using the embedded key and reports `untrusted_embedded_key`. An attacker can generate a new key and replace the entire bundle.
- `bundle-verify` requires the SHA-256 fingerprint of an independently authenticated Ed25519 public key, and reports `pinned_key_matched` only when the pin and signature match. Obtain the pin separately from the bundle, via a trusted channel; a pin delivered with the bundle is not independent.
- `bundle-extract` requires the same pin, verifies the entire bundle, and writes the exact original bytes to a new file. No supplied filenames, archive entries, commands or HTML are executed.
- A signature attests to a key and bytes, not the identity of each agent, a trustworthy time, factual truth, or completeness of real-world capture. Incomplete traces are valid and explicitly marked incomplete. `complete` only means a terminal protocol event was recorded.

## Local example

```sh
umask 077
mkdir -m 700 local-evidence
node bin/afr.js bundle-keygen local-evidence/signer.pem
PIN=$(node bin/afr.js bundle-key-id local-evidence/signer.pem | node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).fingerprint')
node bin/afr.js bundle-create examples/swarm/incident.jsonl local-evidence/incident.bundle.json local-evidence/signer.pem
node bin/afr.js bundle-inspect local-evidence/incident.bundle.json
node bin/afr.js bundle-verify local-evidence/incident.bundle.json "$PIN"
node bin/afr.js bundle-extract local-evidence/incident.bundle.json "$PIN" local-evidence/extracted.jsonl
cmp examples/swarm/incident.jsonl local-evidence/extracted.jsonl
```

This local test obtains the pin directly from the generated key. For third-party verification, exchange the pin through an authenticated independent channel instead. Never share or commit `signer.pem`. The private key is an unencrypted PKCS#8 PEM, owner-only (0600 on ordinary POSIX umask); keep it in a trusted private directory. Production keys should use stronger custody, backups, rotation and access controls. AFR does not implement key rotation, revocation or hardware-backed signing. The generated private key is not in the package.

## Wire format

One UTF-8 JSON object, sorted object keys (lexicographic JS string order), no whitespace except one final LF; scalars encoded with `JSON.stringify`. Duplicate keys, noncanonical encoding and extra fields are rejected. Fields:

- `manifest`: `schema` (`afr.bundle/1`), `algorithm` (`Ed25519`), `signer` (lowercase hex SHA-256 of DER SPKI), `traceSha256` (exact byte digest), `traceBytes`, `protocol` (1 or 2), `mission` (UUID), `head`, `events`, `complete`.
- `publicKey`: canonical base64 DER SPKI Ed25519 public key.
- `signature`: canonical base64 64-byte Ed25519 signature over the UTF-8 canonical manifest **without** final LF. The manifest binds the public-key fingerprint and trace digest.
- `trace`: canonical base64 original JSONL bytes, maximum 8 MiB. Only compact AFR JSONL lines (`JSON.stringify(JSON.parse(line)) === line`), LF-terminated, maximum 10,000 events and 4096 bytes per line, are supported. Other semantically valid whitespace/encodings may be rejected by the bundle feature; legacy readers are unchanged.

Verification validates the pin, embedded key, signature, trace digest, event protocol and recomputed metadata. No report or arbitrary attachment is signed. Regenerate reports from the extracted trace; the reports are not themselves signed.

No network, no dependencies. POSIX trusted parent directories required; symlinks in the final path component, existing output files and nonregular input files are refused. Output is exclusive and fsynced but not an atomic directory transaction; interrupted writes may leave incomplete files that fail verification. No claim of secure memory erasure (Node/OpenSSL may retain copies). No independent timestamp or identity certification. See SECURITY.md.
