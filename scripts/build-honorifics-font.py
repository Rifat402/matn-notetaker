"""Builds the small font that draws the Arabic honorific characters (﵁ ﵀ ﷾ …).

Amiri, the app's Arabic font, has none of the honorifics Unicode added in
version 14 (U+FD40–U+FD4F, U+FDCF, U+FDFE, U+FDFF). Noto Naskh Arabic has
them, so this keeps only those characters from it, for the web app and the
PDF renderer, which fall back to it for those characters alone.

    python scripts/build-honorifics-font.py path/to/NotoNaskhArabic-Regular.ttf

Needs fontTools and brotli (pip install fonttools brotli). The Noto release
used: https://github.com/notofonts/arabic/releases/tag/NotoNaskhArabic-v2.021
"""
import shutil
import sys
from pathlib import Path

from fontTools import subset

UNICODES = [*range(0xFD40, 0xFD50), 0xFDCF, 0xFDFE, 0xFDFF]
ROOT = Path(__file__).resolve().parent.parent
TARGETS = [ROOT / 'frontend/src/shared/styles/fonts', ROOT / 'backend/data/fonts']


def main(source: str) -> None:
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = []
    options.name_IDs = ['*']
    font = subset.load_font(source, options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    missing = [hex(cp) for cp in UNICODES if cp not in font.getBestCmap()]
    if missing:
        sys.exit(f'The source font lacks {missing}')
    first = TARGETS[0] / 'matn-honorifics.woff2'
    subset.save_font(font, str(first), options)
    for target in TARGETS[1:]:
        shutil.copyfile(first, target / first.name)
    print(f'{first.stat().st_size} bytes, written to', ', '.join(str(t.relative_to(ROOT)) for t in TARGETS))


if __name__ == '__main__':
    main(sys.argv[1])
