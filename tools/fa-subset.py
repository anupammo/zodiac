#!/usr/bin/env python3
"""Rebuild the Font Awesome subset fonts in app/_fa/ from app/_fa/codepoints.txt.

The site uses about a hundred Font Awesome icons, but the full fonts are ~300 KB.
tools/postcss-purge-vendor.js points the Font Awesome 6 @font-face rules at
these subsets after PurgeCSS runs. The build also checks that every icon rule
kept by PurgeCSS has its codepoint in codepoints.txt, and fails with the
missing ones if not: add them to codepoints.txt and run this script (needs
fonttools and brotli:
`pip install fonttools brotli`). The glyphs are copied unchanged from the
installed @fortawesome/fontawesome-free package, so icons look the same.
"""
import os
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'node_modules', '@fortawesome', 'fontawesome-free', 'webfonts')
OUT = os.path.join(ROOT, 'app', '_fa')

with open(os.path.join(OUT, 'codepoints.txt')) as f:
    cps = [int(line.strip(), 16) for line in f if line.strip() and not line.startswith('#')]

for name in ('fa-solid-900', 'fa-regular-400', 'fa-brands-400'):
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    font = subset.load_font(os.path.join(SRC, name + '.woff2'), opts)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=cps)
    sub.subset(font)
    dest = os.path.join(OUT, name + '.woff2')
    subset.save_font(font, dest, opts)
    print(name, os.path.getsize(dest), 'bytes')
