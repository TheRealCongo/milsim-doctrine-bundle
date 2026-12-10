"""Build the Training Library site from the bundle.

Copies every guide, handbook and qualification PDF into pdf/, grabs one poster
frame for each video in videos.json into img/, and writes data.js for the page
and words.js for its search.
Run it again after any PDF is re-exported or a YouTube ID is added:

    uv run -q --with pypdf python build.py
"""
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from pypdf import PdfReader

SITE = Path(__file__).resolve().parent
BUNDLE = SITE.parent
PDF_DIR = SITE / "pdf"
IMG_DIR = SITE / "img"

# The four shelves and the courses on each, by course code.
SHELVES = [
    ("INFANTRY", ["IN", "MTR", "LDR", "SNP"]),
    ("ARMOR", ["AR", "SCT"]),
    ("AVIATION", ["AV", "AA", "UAS"]),
    ("ADDITIONAL MOS TRAINING", ["EN", "FS", "MED", "SIG", "LOG", "REC", "FA", "AD", "EOD", "MGMP", "GM"]),
]
REFERENCE = [
    ("Milsim Doctrine Bundle Qualification Standard.pdf", "Qualification Standard", "qualification-standard.pdf"),
    ("Milsim Doctrine Bundle Master Appendix.pdf", "Master Appendix", "master-appendix.pdf"),
]
# Instructor handbook for a qualification guide first, so "IH QG" is not read as an IH.
DOC_NAME = re.compile(r"^([A-Z]+) (IH QG|QG|TG|IH) (\d\d) (.+)\.pdf$")
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
# Words too common to help a search; left out of words.js to keep it small.
STOP = set("""the and for with that this from are was were has have its into not but all any can each one two who
when then than they their them out off per may must use used will also only over upon such what which while where
there these those been being both does doing done more most other some very your you our his her him she""".split())


def pdf_entry(src: Path, slug: str) -> dict:
    """Copy one PDF into the site when it changed, and describe it."""
    dst = PDF_DIR / slug
    st = src.stat()
    if not dst.exists() or dst.stat().st_size != st.st_size or dst.stat().st_mtime < st.st_mtime:
        shutil.copy2(src, dst)
    return {"file": "pdf/" + slug, "name": src.name, "pages": len(PdfReader(src).pages),
            "mb": round(st.st_size / 1048576, 1)}


def run(args: list) -> str:
    return subprocess.run(args, capture_output=True, text=True, check=True, creationflags=NO_WINDOW).stdout


def video_entry(v: dict) -> dict:
    """Read the video's length and grab its poster frame when the video is newer."""
    src = BUNDLE / v["file"]
    secs = int(float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(src)])))
    img = IMG_DIR / ("v" + v["n"] + ".jpg")
    if not img.exists() or img.stat().st_mtime < src.stat().st_mtime:
        run(["ffmpeg", "-v", "error", "-y", "-ss", str(v.get("poster", 2)), "-i", str(src), "-frames:v", "1",
             "-vf", "scale=1280:-2", "-q:v", "4", str(img)])
    return {"n": v["n"], "code": v["code"], "title": v["title"], "lessons": v["lessons"],
            "youtube": v["youtube"].strip(), "len": f"{secs // 60}:{secs % 60:02d}", "img": "img/" + img.name}


def search_index(docs: dict) -> tuple:
    """Every chapter and section heading of every PDF with its page, and the words of each section's text.

    A section's text runs from its heading's page to the page before the next heading (its own page when the next
    heading starts on the same page). Words are lower case, three letters or more, without STOP words.
    """
    sections, words = [], []
    for doc_id, d in docs.items():
        reader = PdfReader(SITE / d["file"])
        found = []

        def walk(outline):
            for x in outline:
                if isinstance(x, list):
                    walk(x)
                elif x.title.strip() != "Preface":
                    found.append((reader.get_destination_page_number(x) + 1, x.title.strip()))
        walk(reader.outline)
        found.sort(key=lambda h: h[0])
        texts = {}
        for k, (page, title) in enumerate(found):
            end = found[k + 1][0] if k + 1 < len(found) else len(reader.pages) + 1
            pages = range(page - 1, max(page, end - 1))
            for j in pages:
                if j not in texts:
                    texts[j] = (reader.pages[j].extract_text() or "").lower()
            text = " ".join(texts[j] for j in pages)
            sections.append([doc_id, title, page])
            words.append(" ".join(sorted({w for w in re.findall(r"[a-z]+[a-z0-9]*", text)
                                          if len(w) > 2 and w not in STOP})))
    return sections, words


def main() -> None:
    PDF_DIR.mkdir(exist_ok=True)
    IMG_DIR.mkdir(exist_ok=True)
    courses, docs, topics = [], {}, []
    for folder in sorted(p for p in BUNDLE.iterdir() if p.is_dir() and re.match(r"\d\d ", p.name)):
        found = [(m, f) for f in sorted(folder.glob("*.pdf")) if (m := DOC_NAME.match(f.name))]
        if not found:
            continue
        code = found[0][0].group(1)
        ci = len(courses)
        courses.append({"code": code, "name": folder.name[3:]})
        for m, f in found:
            kind = m.group(2).replace(" ", "")
            doc_id = f"{code}-{kind}-{m.group(3)}"
            docs[doc_id] = {"id": doc_id, "code": f"{code} {m.group(2)} {m.group(3)}", "kind": kind,
                            "title": m.group(4), **pdf_entry(f, doc_id.lower() + ".pdf")}
        for kind, ih in (("TG", "IH"), ("QG", "IHQG")):
            for doc_id in sorted(d for d in docs if d.startswith(f"{code}-{kind}-")):
                n = doc_id.rsplit("-", 1)[1]
                pair = [doc_id] + ([f"{code}-{ih}-{n}"] if f"{code}-{ih}-{n}" in docs else [])
                topics.append({"id": doc_id, "course": ci, "kind": kind, "n": n,
                               "title": docs[doc_id]["title"], "docs": pair})

    videos = [video_entry(v) for v in json.loads((SITE / "videos.json").read_text(encoding="utf-8"))]
    topic_ids = {t["id"] for t in topics}
    for v in videos:
        missing = [x for x in v["lessons"] if x not in topic_ids]
        if missing:
            sys.exit(f"Video {v['n']} names a lesson that does not exist: {missing}")

    codes = {c["code"] for c in courses}
    shelved = {c for _, cs in SHELVES for c in cs}
    if codes - shelved:
        sys.exit(f"Courses on no shelf: {sorted(codes - shelved)}")
    reference = [{"title": t, **pdf_entry(BUNDLE / src, slug)} for src, t, slug in REFERENCE]

    keep = {Path(d["file"]).name for d in docs.values()} | {Path(r["file"]).name for r in reference}
    for f in PDF_DIR.iterdir():
        if f.name not in keep:
            f.unlink()
    keep_img = {Path(v["img"]).name for v in videos}
    for f in IMG_DIR.iterdir():
        if f.name not in keep_img:
            f.unlink()

    sections, words = search_index(docs)
    words_js = "window.SECTION_WORDS = " + json.dumps(words, ensure_ascii=False) + ";\n"
    (SITE / "words.js").write_text(words_js, encoding="utf-8")
    data = {"courses": courses, "docs": docs, "topics": topics, "videos": videos, "reference": reference,
            "shelves": [{"name": n, "codes": cs} for n, cs in SHELVES], "sections": sections,
            "words": "words.js?v=" + hashlib.sha1(words_js.encode()).hexdigest()[:10]}
    (SITE / "data.js").write_text("window.LIBRARY = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")

    kinds = [d["kind"] for d in docs.values()]
    total_mb = sum(f.stat().st_size for f in PDF_DIR.iterdir()) / 1048576
    print(f"{len(courses)} courses, {kinds.count('TG')} TG, {kinds.count('IH')} IH, {kinds.count('QG')} QG, "
          f"{kinds.count('IHQG')} IH QG, {len(reference)} reference, {len(videos)} videos "
          f"({sum(1 for v in videos if v['youtube'])} with a YouTube ID). PDFs {total_mb:.1f} MB. "
          f"Search: {len(sections)} headings, words.js {len(words_js) / 1024:.0f} KB.")


if __name__ == "__main__":
    main()
