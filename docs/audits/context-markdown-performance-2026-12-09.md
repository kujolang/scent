# Context Markdown performance

Scent now collects Markdown fragments and joins them once. Appending each fragment previously copied the report assembled so far. Selection, budgeting, redaction and the JSON artifacts follow the existing pipeline.

Four alternating end-to-end runs of `pack --task 'review docs' --budget 400000 --max-files 420 --format both --json` packed 420 synthetic Markdown files on Kujo 1.10.0 and Intel macOS. Against baseline aeccd045730511ba428a0b9cd6777372437221f4, the median dropped from 2,542.56 ms to 1,569.02 ms, a 38.3% reduction. Every pair selected the same files, estimated 193,945 tokens and produced the same 868,209-byte Markdown after normalizing the generated timestamp. Timing includes selection, redaction and file writes. A 180-file fixture showed a smaller improvement and overlapping timing ranges.

Both revisions passed `scripts/verify.sh`, including syntax, inline checks, artifact validation and the hardening integration suite.
