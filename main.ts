// Fastest bulk IBAN checksum validator (Node, stdlib only).
//
// One pass over the input bytes through a 256-entry value table:
// 0-9 digit, 10-35 letter (either case), 36 space, 37 LF, 38 anything
// else (punctuation, a byte of a non-ASCII character, control chars).
//
// The rearranged IBAN number is suffix * 10^6 + prefix: the first four
// characters (2 letters + 2 check digits) always expand to exactly 6
// digits, so both parts accumulate in input order and combine mod 97 at
// the line end (10^6 mod 97 = 27). The suffix accumulator is reduced
// only when it passes 10^7, keeping it a small integer; no strings,
// regex, or BigInt anywhere in the loop. Answers are written as bytes
// into one preallocated buffer.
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

let outBuf = Buffer.allocUnsafe(n > 65536 ? n : 65536);
let out = new Uint8Array(outBuf.buffer, outBuf.byteOffset, outBuf.length);
let o = 0;

let pos = 0; // non-space characters seen on this line
let bad = 0; // pattern violation on this line
let cc = 0; // 1 while the first two characters are both A-Z
let c0 = 88; // 'X'
let c1 = 88;
let pre = 0; // first 4 chars as a digit string (letters = 2 digits)
let suf = 0; // remaining chars as a digit string, reduced lazily

for (let i = 0; i < n; i++) {
  const v = T[b[i]];
  if (v < 36) {
    if (pos >= 4) {
      suf = suf * (v < 10 ? 10 : 100) + v;
      if (suf > 10000000) suf %= 97;
    } else if (v < 10) {
      if (pos < 2) { bad = 1; cc = 0; }
      pre = pre * 10 + v;
    } else {
      if (pos === 0) { c0 = v + 55; cc = 1; }
      else if (pos === 1) { if (cc) c1 = v + 55; }
      else bad = 1; // letter in the check digits
      pre = pre * 100 + v;
    }
    pos++;
  } else if (v === 37) {
    // LF: emit this line's answer
    if (o + 11 > out.length) {
      const grown = Buffer.allocUnsafe(outBuf.length * 2);
      outBuf.copy(grown);
      outBuf = grown;
      out = new Uint8Array(outBuf.buffer, outBuf.byteOffset, outBuf.length);
    }
    if (cc && pos >= 2) {
      out[o] = c0;
      out[o + 1] = c1;
    } else {
      out[o] = 88;
      out[o + 1] = 88;
    }
    o += 2;
    if (!bad && pos >= 15 && pos <= 34 && ((suf % 97) * 27 + pre) % 97 === 1) {
      out[o] = 32; out[o + 1] = 86; out[o + 2] = 65; out[o + 3] = 76;
      out[o + 4] = 73; out[o + 5] = 68; out[o + 6] = 10;
      o += 7;
    } else {
      out[o] = 32; out[o + 1] = 73; out[o + 2] = 78; out[o + 3] = 86;
      out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73; out[o + 7] = 68;
      out[o + 8] = 10;
      o += 9;
    }
    pos = 0; bad = 0; cc = 0; c0 = 88; c1 = 88; pre = 0; suf = 0;
  } else if (v === 38) {
    // punctuation / non-ASCII / control: counts, never matches
    if (pos < 2) cc = 0;
    bad = 1;
    pos++;
  }
  // v === 36: space, removed
}

writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', outBuf.subarray(0, o));
