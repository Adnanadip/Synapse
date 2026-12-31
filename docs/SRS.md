# Software Requirements Specification (SRS) — Synapse v1.0

## 1. Functional Requirements

### FR-01: Global Navigation & Platform
- Unified sticky topbar displaying the Synapse vector mark, ordered tool pills (`Overview`, `Data Visualizer`, `Cover Page`, `PDF Studio`, `Text Analytics`, `Images`, `Citations`), and segmented Light/Dark theme toggle.
- Theme selection persists in `localStorage` (`synapse-theme`) and applies before paint to avoid flashing.
- Service Worker (`sw.js`) caches the static app shell for offline launch after first visit.
- One-click **Clear Local Data** removes all `synapse-*` keys (except theme) and deletes the `synapse-bridge-db` IndexedDB database.

### FR-02: Data Visualizer (`tools/visualizer/`)
- Parse `.csv`, `.tsv`, `.xlsx`, `.xls`, `.json`, `.fasta`, and `.nwk` files plus direct Excel/Sheets paste.
- Auto-detect column types (`numeric`, `categorical`, `date`) and auto-map axes.
- Support inline cell editing, `+ Row`, `+ Col`, tap-header role assignment (`X`, `Y`, `Group`, `Error ±`), and safe computed formulas (`ƒ(x)`).
- Render 22 chart types via Plotly.js and pure SVG renderers (`Sequence Logo`, `Phylogenetic Tree`, `Network Graph`, `Word Cloud`).
- Provide regression fits (`linear`, `poly2`, `poly3`, `exp`, `log`, `power`) with `R²` & `RMSE`, grouped error bars (`SD`, `SEM`, `95% CI`), Max/Min/AUC overlays, Desmos-style navigation (`+`, `−`, `Pan`, `Home`), saved snapshots, and `PNG` / `SVG` / `JPEG` / `PDF` export.

### FR-03: Cover Page (`tools/coverpage/`)
- Support BUET default and custom institution names/logos.
- Support dynamic group submission in **Rolls Only (Grid)** or **Names & Rolls (Table)** modes.
- Support background image watermark upload with opacity (`5–100%`) and fit mode (`cover`, `contain`, `tile`).
- Persist default student profile (`synapse-coverpage-profile`) and multiple named lab mate groups (`synapse-coverpage-groups`) in `localStorage`.
- Export A4 PDF via `html2canvas` + `jsPDF`, print via `@media print`, or push PDF bytes directly to **PDF Studio** via IndexedDB (`synapse-bridge-db`).

### FR-04: PDF Studio (`tools/pdf-studio/`)
- **Organize & Merge**: Multi-PDF & image ingestion, reorder (drag + mobile arrows), rotate 90°, duplicate, delete, insert vector note/graph paper (`blank`, `lined`, `dotted`, `5mm graph`), **Force All to A4**, and **Attach Cover Page**.
- **A4 Visual Layout Builder**: Multi-page normalized (0–1) A4 canvas, Pointer Events free drag & aspect-locked corner resize, floating toolbar (rotate, z-order, scan filter, 4-corner perspective crop, delete), `1-up / 2-up / 4-up` presets, margin/center snap guides, direct PDF export, and **Send to Organize**.
- **4-Corner Perspective Crop**: Pure-JS 8×8 homography solver + bilinear inverse warp.
- **Split & Convert**: Extract page ranges, split individual pages to ZIP, convert PDF pages to PNG/JPEG ZIP.
- **Polish & Sign**: Page numbering (`Skip Page 1` option), text watermark, and interactive drag-and-drop signature/date stamping across selected/all/range pages.

### FR-05: Text Analytics (`tools/text-analytics/`)
- Live metrics (words, characters w/ & w/o spaces, sentences, paragraphs, reading/speaking time, unique words, TTR lexical diversity).
- Word target progress bar, keyword & bigram frequency (stopword filter), rubric term density & coverage check, Flesch–Kincaid readability, long-sentence & passive-voice flags, find & replace, Undo stack, PDF-paste cleanup, case converter, `localStorage` auto-save, summary copy, and `.txt`/`.json` export.

### FR-06: Image Processor (`tools/image-processor/`)
- Resize (`W × H`, aspect lock, scale %, academic presets), rotate/flip, Auto-Crop/Border Trim (tolerance & padding), Document/Lab-Sheet filters (`Lab Sheet`, `Crisp B&W`, `Print Gray`) with 3×3 sharpen, brightness/contrast/saturation sliders, `JPEG/WebP/PNG` conversion, quality + **Target KB** binary-search compression, live before/after size readout, and batch ZIP export.

### FR-07: Citation Generator (`tools/citations/`)
- Fetch metadata via Crossref DOI API and NCBI PubMed E-utilities API.
- Manual entry/edit for Journal, Conference, Book, Thesis/Report, and Website.
- Format outputs: IEEE, Vancouver, APA 7th, MLA 9th, BibTeX, RIS.
- Save multiple named lists in `localStorage`, live search, reorder, sort, in-text copy, and export as Copy All, `.pdf`, `.bib`, `.ris`, or `.txt`.

## 2. Non-Functional Requirements
- **Privacy**: No user document/dataset is ever uploaded to any Synapse server.
- **Performance**: Debounced UI re-renders (`60–150 ms`) for sliders/text inputs; low-resolution (`0.3×`) PDF.js thumbnails for mobile memory safety.
- **Compatibility**: Latest Chrome, Edge, Safari (iOS 15+), and Firefox with ES2020+ support.
- **Accessibility**: Responsive viewport (`100dvh`), `16px` mobile input font-size guard, semantic labels, and Light/Dark contrast compliance.

## 3. Local Persistence Schema
| Store | Key / DB Name | Contents |
|---|---|---|
| `localStorage` | `synapse-theme` | `'light' \| 'dark'` |
| `localStorage` | `synapse-coverpage-profile` | Default student profile JSON |
| `localStorage` | `synapse-coverpage-groups` | Named lab mate group presets array |
| `localStorage` | `synapse-saved-charts` | Saved Visualizer datasets & chart states |
| `localStorage` | `synapse-text-draft` / `terms` / `target` | Text Analytics auto-saved draft & settings |
| `localStorage` | `synapse-citation-lists` | Named citation bibliography lists |
| `IndexedDB` | `synapse-bridge-db` / `blobs` | `latest-coverpage` PDF bytes + metadata |
