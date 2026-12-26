# Source texts

These files are loaded into the database when the backend starts (only when
missing or out of date; see `src/sources/sources-loader.ts`). They are
produced by `scripts/fetch-sources.mjs`, which pins the versions used.

## The Quran: `quran-simple.txt.gz`

A verbatim copy of the Tanzil Quran Text (Simple, Version 1.1), compressed.
The file is kept exactly as Tanzil publishes it. When it is loaded, the
basmala that Tanzil writes at the head of each surah's first ayah is set
aside (it is a numbered ayah only in al-Fatihah), so that ayah N of a surah
is that ayah alone; the words of every ayah are otherwise unchanged. The
quoting panel credits Tanzil with a link to tanzil.net.

```
Tanzil Quran Text (Simple, Version 1.1)
Copyright (C) 2007-2026 Tanzil Project
License: Creative Commons Attribution 3.0

This copy of the Quran text is carefully produced, highly
verified and continuously monitored by a group of specialists
at Tanzil Project.

TERMS OF USE:

- Permission is granted to copy and distribute verbatim copies
  of this text, but CHANGING IT IS NOT ALLOWED.

- This Quran text can be used in any website or application,
  provided that its source (Tanzil Project) is clearly indicated,
  and a link is made to tanzil.net to enable users to keep
  track of changes.

- This copyright notice shall be included in all verbatim copies
  of the text, and shall be reproduced appropriately in all files
  derived from or containing substantial portion of this text.

Please check updates at: http://tanzil.net/updates/
```

## Hadith: `hadith-*.jsonl.gz`

The six books (Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami'
al-Tirmidhi, Sunan al-Nasa'i, Sunan Ibn Majah) in Arabic with harakat, from
[fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api), released
into the public domain (The Unlicense). One JSON object per line:
`n` hadith number, `v` variant (sub-number, 0 for none), `l` the number as
cited (e.g. `402.2`), `t` the text. Sahih Muslim uses Abd al-Baqi's numbering.
