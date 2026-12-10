# Training Library site

A static page for GitHub Pages: drill videos (YouTube embeds) with their training guides, instructor handbooks and
qualification guides, shelved by course.

| File | What it is |
|---|---|
| `index.html`, `site.css`, `site.js` | The page. No framework and no build step in the browser. |
| `videos.json` | The videos, the lessons each belongs to, and their YouTube IDs. Edit this by hand. |
| `build.py` | Copies the PDFs into `pdf/`, grabs a poster frame for each video into `img/`, and writes `data.js`. |
| `pdf/`, `img/`, `data.js`, `words.js` | Made by `build.py`. Do not edit them. `words.js` holds the words of every guide section for the search and loads the first time someone clicks into the search box. |

## Update the site

1. After a PDF is exported again, or a video is added or uploaded, run from this folder:

   ```powershell
   uv run -q --with pypdf python build.py
   ```

2. To put a video on YouTube, paste its ID (the part after `watch?v=`) into `"youtube"` in `videos.json`, then run the
   build. Until then the page shows the poster with "Video coming soon".
3. A new video gets a new entry in `videos.json`. `lessons` names the lesson spines it is shelved on, such as
   `IN-TG-03` or `IN-QG-01`. `poster` (optional) is the second its poster frame is taken from; the default is 2.
4. A new course folder needs its code on a shelf in `SHELVES` in `build.py`; the build stops and says so if it is missing.

## Look at it locally

```powershell
python -m http.server 8765 -d website
```

Then open http://localhost:8765.

A link to one lesson is the page address with its spine, such as `#IN-TG-03`, or one item in it, such as
`#IN-TG-03/v02` or `#IN-TG-03/IN-IH-03`.

## Search

The FIND box at the top searches lesson codes and titles, video titles, every chapter and section heading of the guides
and handbooks (from the PDF bookmarks), and the words in each section's text. A lesson or video opens in the player;
a section opens its PDF at that page. `build.py` rebuilds the search with everything else.
