"""Validate real system Save-as-PDF files, not only the container header."""
from pathlib import Path
import pymupdf

folder = Path(__file__).resolve().parents[2] / "artifacts/android-notebook"
for name, expected in {
    "Leaflight-notebook-native": ["Updated mobile definition.", "図書館", "としょかん", "笔记 PDF"],
    "Leaflight-reading-native": ["Native long-press comment.", "Native whole-book reflection.", "Imported desktop note.", "Native sentence collection.", "Updated mobile definition.", "Paragraph 30.", "図書館", "としょかん", "阅读 PDF"],
}.items():
    document = pymupdf.open(folder / (name + ".pdf"))
    text = "".join(page.get_text() for page in document)
    assert "Webpage not available" not in text, name
    for phrase in expected:
        assert phrase in text, (name, phrase)
    if name == "Leaflight-notebook-native":
        assert "Native whole-book reflection." not in text
        assert "Imported desktop note." not in text
    else:
        yellow = (246 / 255, 217 / 255, 121 / 255)
        fills = [shape["fill"] for page in document for shape in page.get_drawings() if shape.get("fill")]
        assert any(len(color) == 3 and max(abs(a - b) for a, b in zip(color, yellow)) < .02 for color in fills), "Missing printed highlights"
    for index in sorted({0, 1, len(document) - 1}):
        if index < len(document):
            document[index].get_pixmap(matrix=pymupdf.Matrix(1.2, 1.2)).save(folder / f"{name}-page-{index + 1}.png")
    print(f"PASS PDF content/ruby/filter/highlights: {name}, {len(document)} pages")
