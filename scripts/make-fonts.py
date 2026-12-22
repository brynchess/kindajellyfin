#!/usr/bin/env python3
"""Wycina z krojów zmiennych stałe odmiany dla apps/tv, bo React Native na iOS nie ustawia osi kroju.
Użycie: make-fonts.py BricolageGrotesque.ttf Figtree.ttf (oba z github.com/google/fonts; wymaga fonttools)."""
import pathlib, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

OUT = pathlib.Path(__file__).resolve().parent.parent / 'apps/tv/assets/fonts'
display, body = sys.argv[1:3]
for src, axes, name in [
    (display, {'opsz': 14, 'wdth': 100, 'wght': 760}, 'KindaDisplay'),
    (body, {'wght': 450}, 'KindaBody'), (body, {'wght': 620}, 'KindaSemi'), (body, {'wght': 700}, 'KindaBold'),
]:
    font = instantiateVariableFont(TTFont(src), axes)
    missing = [c for c in 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ„”−×…' if ord(c) not in font.getBestCmap()]
    assert not missing, (name, missing)
    for i in (16, 17, 21, 22, 25):
        font['name'].removeNames(nameID=i)
    for rec in list(font['name'].names):
        value = {1: name, 2: 'Regular', 3: name, 4: name, 6: name}.get(rec.nameID)
        if value:
            font['name'].setName(value, rec.nameID, rec.platformID, rec.platEncID, rec.langID)
    font.save(OUT / f'{name}.ttf')
