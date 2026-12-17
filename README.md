# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/bento14/iban-validator-689658c9/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/bento14/iban-validator-689658c9/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Entry for the make.fun bounty
`u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9`.

`main.ts` (Node 22, standard library only) reads the one file in `/input`
and writes one `CC VALID` / `CC INVALID` line per input line to
`/output/<id>.out`. A line is valid when, with spaces removed and letters
upper-cased, it is 15–34 characters, matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`,
and its rearranged digit expansion is 1 mod 97. Lines whose first two
characters are not both A–Z answer `XX INVALID`.

Speed: one pass over the input bytes through a 256-entry value table
(digit / letter value / space / LF / other), with a second small table
giving each value's decimal width (digits shift by 10, letters by 100).
The rearranged number is `suffix * 10^6 + prefix` — the first four
characters always expand to exactly six digits — so both parts
accumulate in input order and combine mod 97 at the line end
(`10^6 mod 97 = 27`). The suffix accumulator is reduced only past
10^7, staying a small integer. No strings, regex, or BigInt in the
loop; answers are bytes in one preallocated buffer, and the country
bytes default to `XX` so a line needs no head branch when emitted.

Verified locally: byte-identical output on all three public examples
(including the ~95k-line practice case) and 16,500 sliced fuzz lines
(valid, single-error, lengths 13–70, check digits 00/01/02/97/98/99,
XX-valid, junk, empty/space, head edges) against an independent
BigInt oracle, 0 failures. Interleaved cold runs on the practice
case: median 169.7 ms including Node start, vs 123.7 ms for a
do-nothing entry on the same machine.
