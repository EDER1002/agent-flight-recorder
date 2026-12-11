// Offline, pinned-signer evidence bundles. No archive extraction or network access.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify as verifySignature } from 'node:crypto';
import { constants, openSync, fstatSync, readSync, closeSync, writeFileSync, fsyncSync } from 'node:fs';
import { LIMIT, sha, verify } from './index.js';
import { verifySwarm } from './swarm.js';
const MAX_BUNDLE = Math.ceil(LIMIT / 3) * 4 + 4096;
const SCHEMA = 'afr.bundle/1';
const fail = msg => { throw new Error(msg); };
const hash = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const canonical = x => Array.isArray(x) ? '[' + x.map(canonical).join(',') + ']' : x !== null && typeof x === 'object' ? '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}' : JSON.stringify(x);
const parse = text => { try { return JSON.parse(text); } catch { fail('Invalid JSON'); } };
const decode = b => { try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b); } catch { fail('Invalid UTF-8'); } };
const exact = (x, keys) => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
function readBytes(path, max, secret = false) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const st = fstatSync(fd);
    if (!st.isFile() || st.size > max) fail('Input must be a bounded regular file');
    if (secret && ((st.mode & 0o077) !== 0 || (process.getuid && st.uid !== process.getuid()))) fail('Private key must be owner-only');
    const buf = Buffer.alloc(max + 1); let n = 0;
    while (n < buf.length) { const r = readSync(fd, buf, n, buf.length - n, null); if (!r) break; n += r; }
    if (n > max) fail('Input exceeds limit');
    return buf.subarray(0, n);
  } finally { closeSync(fd); }
}
function writeExclusive(path, bytes) {
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
  try { writeFileSync(fd, bytes); fsyncSync(fd); } finally { closeSync(fd); }
}
function b64(s, max) {
  if (typeof s !== 'string' || s.length > Math.ceil(max / 3) * 4) fail('Invalid base64 field');
  const b = Buffer.from(s, 'base64');
  if (b.length > max || b.toString('base64') !== s) fail('Noncanonical base64');
  return b;
}
function readTrace(bytes) {
  if (!bytes.length || bytes.length > LIMIT) fail('Invalid trace size');
  const text = decode(bytes);
  if (!text.endsWith('\n')) fail('Missing final newline');
  const lines = text.slice(0, -1).split('\n');
  if (lines.length > 10000) fail('Event limit exceeded');
  const events = lines.map(l => {
    if (!l || Buffer.byteLength(l) > 4096) fail('Invalid trace line');
    const e = parse(l);
    // Compact AFR-emitted lines only: rejects duplicate keys, BOM and ambiguous encodings.
    if (JSON.stringify(e) !== l) fail('Trace must use compact AFR JSONL');
    return e;
  });
  const version = events[0]?.v;
  if (version !== 1 && version !== 2) fail('Unsupported event protocol');
  const result = version === 1 ? verify(events) : verifySwarm(events);
  return { protocol: version, mission: events[0].mission, head: result.head, events: result.events, complete: result.complete };
}
function publicDer(key) { return createPublicKey(key).export({ type: 'spki', format: 'der' }); }
function privateKey(path) {
  const bytes = readBytes(path, 4096, true);
  try { const key = createPrivateKey(bytes); if (key.asymmetricKeyType !== 'ed25519') fail('Expected Ed25519 key'); return key; }
  finally { bytes.fill(0); }
}
export function generateBundleKey(path) {
  const { privateKey: key } = generateKeyPairSync('ed25519');
  const pem = Buffer.from(key.export({ type: 'pkcs8', format: 'pem' }));
  try { writeExclusive(path, pem); } finally { pem.fill(0); }
  return { algorithm: 'Ed25519', fingerprint: sha(publicDer(key)) };
}
export function bundleKeyFingerprint(path) { return { algorithm: 'Ed25519', fingerprint: sha(publicDer(privateKey(path))) }; }
export function createBundle(tracePath, outputPath, keyPath) {
  const trace = readBytes(tracePath, LIMIT), metadata = readTrace(trace);
  const key = privateKey(keyPath), der = publicDer(key);
  const manifest = { schema: SCHEMA, algorithm: 'Ed25519', signer: sha(der), traceSha256: sha(trace), traceBytes: trace.length, ...metadata };
  const signature = sign(null, Buffer.from(canonical(manifest)), key);
  const envelope = { manifest, publicKey: der.toString('base64'), signature: signature.toString('base64'), trace: trace.toString('base64') };
  const bytes = Buffer.from(canonical(envelope) + '\n');
  if (bytes.length > MAX_BUNDLE) fail('Bundle exceeds limit');
  writeExclusive(outputPath, bytes);
  return manifest;
}
function checkedBundle(path, expectedSigner) {
  if (expectedSigner !== undefined && !hash(expectedSigner)) fail('Invalid pinned fingerprint');
  const raw = readBytes(path, MAX_BUNDLE), text = decode(raw), envelope = parse(text);
  if (!exact(envelope, ['manifest','publicKey','signature','trace'])) fail('Invalid bundle envelope');
  const { manifest: m } = envelope;
  if (!exact(m, ['schema','algorithm','signer','traceSha256','traceBytes','protocol','mission','head','events','complete']) || m.schema !== SCHEMA || m.algorithm !== 'Ed25519' || !hash(m.signer) || !hash(m.traceSha256) || !hash(m.head) || !Number.isSafeInteger(m.traceBytes) || m.traceBytes < 1 || m.traceBytes > LIMIT || ![1,2].includes(m.protocol) || typeof m.mission !== 'string' || m.mission.length !== 36 || !Number.isSafeInteger(m.events) || m.events < 1 || m.events > 10000 || typeof m.complete !== 'boolean') fail('Invalid bundle manifest');
  const der = b64(envelope.publicKey, 128), signature = b64(envelope.signature, 64), trace = b64(envelope.trace, LIMIT);
  if (signature.length !== 64 || canonical(envelope) + '\n' !== text) fail('Noncanonical bundle encoding');
  if (sha(der) !== m.signer || (expectedSigner !== undefined && expectedSigner !== m.signer)) fail('Signer fingerprint mismatch');
  const key = createPublicKey({ key: der, type: 'spki', format: 'der' });
  if (key.asymmetricKeyType !== 'ed25519' || !key.export({ type: 'spki', format: 'der' }).equals(der)) fail('Invalid Ed25519 public key');
  if (!verifySignature(null, Buffer.from(canonical(m)), key, signature)) fail('Invalid bundle signature');
  if (trace.length !== m.traceBytes || sha(trace) !== m.traceSha256) fail('Trace digest or size mismatch');
  const meta = readTrace(trace);
  for (const [k,v] of Object.entries(meta)) if (m[k] !== v) fail('Signed metadata does not match trace');
  return { trace, report: { schema: SCHEMA, signature: 'valid', signerTrust: expectedSigner === undefined ? 'untrusted_embedded_key' : 'pinned_key_matched', traceIntegrity: 'valid', manifest: m, limitations: ['Signature authenticates bytes relative to a key, not agent identities or factual truth.', 'No trusted timestamp, revocation, or guarantee that all events were captured.'] } };
}
export function inspectBundle(path) { return checkedBundle(path).report; }
export function verifyBundle(path, expectedSigner) {
  if (!hash(expectedSigner)) fail('Independent signer fingerprint required');
  return checkedBundle(path, expectedSigner).report;
}
export function extractBundle(path, expectedSigner, outputPath) {
  if (!hash(expectedSigner)) fail('Independent signer fingerprint required');
  const { trace, report } = checkedBundle(path, expectedSigner);
  writeExclusive(outputPath, trace);
  return report;
}
