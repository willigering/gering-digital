#!/usr/bin/env python3
"""Private local regression: original PDF and generated sample never enter Git.
Usage: python tests/bewerbungen_original_visual.py ORIGINAL.pdf EXPORT.pdf
Requires PyMuPDF and numpy. Run after generating a test export with the actual
approved source; CI uses the separate public synthetic PDF/browser fixtures.
"""
import sys
import fitz
import numpy as np

original, exported = (fitz.open(path) for path in sys.argv[1:3])
assert len(original) == len(exported) == 5
for index in range(5):
    before = original[index].get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
    after = exported[index].get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
    assert (before.width, before.height) == (after.width, after.height)
    a = np.frombuffer(before.samples, dtype=np.uint8).reshape(before.height, before.width, 3)
    b = np.frombuffer(after.samples, dtype=np.uint8).reshape(after.height, after.width, 3)
    changed = np.any(a != b, axis=2)
    if index == 1:
        # Only recipient block, right-aligned date and salutation may differ.
        for rect in [(69, 150, 558, 233), (440, 269, 559, 291), (69, 340, 558, 365)]:
            x0, y0, x1, y1 = [int(value * 2) for value in rect]
            changed[y0:y1, x0:x1] = False
    assert not changed.any(), f"Page {index + 1}: changed pixels outside permitted fields"
    # Compare font resources without object numbers, which may be reserialized.
    assert [font[1:] for font in original[index].get_fonts()] == [font[1:] for font in exported[index].get_fonts()]
text = exported[1].get_text()
assert text.count("Sehr geehrte Damen und Herren,") == 1
assert "Sehr geehrte Frau Mehrens," not in text
for term in ["derzeit", "Nach fast", "Mit freundlichen"]:
    assert original[1].search_for(term) == exported[1].search_for(term)
print("PASS: five pages, original fonts, one salutation, unchanged body positions, pixel-identical outside permitted fields")
