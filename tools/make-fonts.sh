#!/bin/sh
# Web subsets of the fonts bundled with the app (run once; the .woff files are
# committed). Needs fontTools (pyftsubset). Sources: TeX Live.
#   TEXGYRE=<dir with texgyrebonum-*.otf> TEXGYREMATH=<dir with texgyrebonum-math.otf> \
#   FIRA=<dir with FiraSans-*.otf> sh tools/make-fonts.sh
# Defaults look the directories up with kpsewhich.
set -e
TEXGYRE=${TEXGYRE:-$(dirname "$(kpsewhich texgyrebonum-regular.otf)")}
TEXGYREMATH=${TEXGYREMATH:-$(dirname "$(kpsewhich texgyrebonum-math.otf)")}
FIRA=${FIRA:-$(dirname "$(kpsewhich FiraSans-Regular.otf)")}
OUT=$(dirname "$0")/../fonts
mkdir -p "$OUT"
TEXT="U+0020-007E,U+00A0-00FF,U+2010-2027,U+2032,U+2190-2193,U+2212"
# Symbols and Greek (upright and math italic) from Bonum Math.
MATH="U+00AC,U+00D7,U+0391-03C9,U+2032,U+2190-2193,U+21A6,U+2205,U+2208,U+2209,U+2212,U+2217,U+2218,U+2227-222A,U+2245,U+2260,U+2264,U+2265,U+2286,U+2295,U+22A4,U+22A5,U+27E8,U+27E9,U+27F5-27F7,U+27FC,U+2A7D,U+2A7E,U+1D6E2-1D71B"
sub() { pyftsubset "$1" --unicodes="$2" --layout-features="$3" --flavor=woff --output-file="$OUT/$4"; }
sub "$TEXGYRE/texgyrebonum-regular.otf" "$TEXT" 'kern,liga,lnum' bonum-regular.woff
sub "$TEXGYRE/texgyrebonum-italic.otf"  "$TEXT" 'kern,liga,lnum' bonum-italic.woff
sub "$TEXGYREMATH/texgyrebonum-math.otf" "$MATH" 'kern' bonum-math.woff
sub "$FIRA/FiraSans-Regular.otf"  "$TEXT" 'kern,liga,lnum' fira-sans-regular.woff
sub "$FIRA/FiraSans-SemiBold.otf" "$TEXT" 'kern,liga,lnum' fira-sans-semibold.woff
ls -l "$OUT"
