# Reflections 2026–27 — Vasavi Public School

A responsive PDF-powered digital magazine with a royal navy-and-gold book-opening intro and page-turn reader.

## Required file

Upload the original magazine PDF to this repository's root and name it exactly:

`magazine.pdf`

The website code is already configured to load `./magazine.pdf`. The PDF is not included by this code upload because the GitHub text-file connector cannot upload binary PDF files.

## Files

- `index.html` — page structure and library links
- `styles.css` — royal velvet theme, responsive layout and opening animation
- `app.js` — PDF.js loading, page rendering and page-turn controls
- `config.js` — PDF filename and magazine details

## Publish with GitHub Pages

1. Open repository **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. After GitHub finishes publishing, open the Pages URL shown there.

## Local preview on Windows

Install Python if needed, open Command Prompt in the downloaded project folder, and run:

```bash
py -m http.server 8000
```

Then visit http://localhost:8000 in Chrome.

## Notes

- Uses PDF.js 3.11.174 and StPageFlip 2.0.7 from public CDNs.
- The reader detects the actual PDF page count; the published magazine file should be the 108-page PDF supplied for this project.
- Desktop uses a two-page book layout; narrow screens use a single-page layout.
- This source has been committed, but a live browser test and GitHub Pages deployment still need to be completed.
