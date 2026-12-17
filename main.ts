// Bulk IBAN checksum validator — Node 22, standard library only.
//
// Single pass over the raw input bytes. A 256-entry table classifies
// every byte: 0-9 for digits, 10-35 for letters of either case,
// 36 for space, 37 for LF, 38 for anything else (punctuation or a
// byte of a non-ASCII character).
//
// Mod-97 without strings or BigInt: moving the first four characters
// to the end makes the rearranged number equal to
// suffix * 10^6 + prefix, because two letters and two check digits
// always expand to exactly six digits. Both parts therefore
// accumulate in input order and combine at the line end
// (10^6 mod 97 = 27). The suffix accumulator is reduced mod 97 only
// once it passes 10^7, so it stays a small integer throughout.
//
// Answers are bytes in one preallocated buffer. The two country
// bytes default to 'XX' and are only overwritten by a genuine
// two-letter head, so emitting a line needs no head branch.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
let buf = readFileSync(inDir + '/' + name);
if (buf.length > 0 && buf[buf.length - 1] !== 10) {
  const grown = Buffer.allocUnsafe(buf.length + 1);
  buf.copy(grown);
  grown[buf.length] = 10;
  buf = grown;
}
const b = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
const n = b.length;

const T = new Uint8Array(256).fill(38);
T[32] = 36;
T[10] = 37;
for (let i = 0; i < 10; i++) T[48 + i] = i;
for (let i = 0; i < 26; i++) {
  T[65 + i] = 10 + i;
  T[97 + i] = 10 + i;
}
// Decimal width of each value: digits shift the accumulator by one
// digit, letters by two. A table lookup beat a per-character ternary
// by ~5% in interleaved head-to-head runs on the practice case.
const M = new Uint8Array(36).fill(100);
for (let i = 0; i < 10; i++) M[i] = 10;

let outBuf = Buffer.allocUnsafe(n > 65536 ? n : 65536);
let out = new Uint8Array(outBuf.buffer, outBuf.byteOffset, outBuf.length);
let o = 0;

let pos = 0; // non-space characters on this line
let bad = 0; // pattern violation on this line
let head = 0; // first character was a letter, second not yet judged
let c0 = 88; // 'X' until a two-letter head proves otherwise
let c1 = 88;
let pre = 0; // first four characters as a digit string
let suf = 0; // the rest as a digit string, reduced lazily

for (let i = 0; i < n; i++) {
  const v = T[b[i]];
  if (v < 36) {
    if (pos > 3) {
      suf = suf * M[v] + v;
      if (suf > 10000000) suf %= 97;
    } else if (v > 9) {
      if (pos === 0) { c0 = v + 55; head = 1; }
      else if (pos === 1) { if (head) c1 = v + 55; else c0 = 88; }
      else bad = 1; // letter among the check digits
      pre = pre * 100 + v;
    } else {
      if (pos < 2) { bad = 1; c0 = 88; head = 0; }
      pre = pre * 10 + v;
    }
    pos++;
  } else if (v === 36) {
    // space, removed — tested before LF, spaces are far more common
  } else if (v === 37) {
    if (o + 11 > out.length) {
      const grown = Buffer.allocUnsafe(outBuf.length * 2);
      outBuf.copy(grown);
      outBuf = grown;
      out = new Uint8Array(outBuf.buffer, outBuf.byteOffset, outBuf.length);
    }
    out[o] = pos > 1 ? c0 : 88; // a lone leading letter is still XX
    out[o + 1] = c1;
    o += 2;
    if (!bad && pos > 14 && pos < 35 && ((suf % 97) * 27 + pre) % 97 === 1) {
      out[o] = 32; out[o + 1] = 86; out[o + 2] = 65; out[o + 3] = 76;
      out[o + 4] = 73; out[o + 5] = 68; out[o + 6] = 10;
      o += 7;
    } else {
      out[o] = 32; out[o + 1] = 73; out[o + 2] = 78; out[o + 3] = 86;
      out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73; out[o + 7] = 68;
      out[o + 8] = 10;
      o += 9;
    }
    pos = 0; bad = 0; head = 0; c0 = 88; c1 = 88; pre = 0; suf = 0;
  } else {
    // v === 38: punctuation / non-ASCII byte — counts, never matches
    if (pos < 2) { c0 = 88; head = 0; }
    bad = 1;
    pos++;
  }
}

writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', outBuf.subarray(0, o));
