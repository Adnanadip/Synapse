# Synapse — Biomedical Engineering Utility Workspace

**Synapse v1.0** is a fast, minimalist, **100% client-side** web toolkit built for university and biomedical engineering (BME) students. Zero backend, zero accounts, zero file uploads, offline-ready PWA — works seamlessly on desktop, tablet, and phone.

## The 6 Core Tools

| # | Tool | What It Does |
|---|---|---|
| **01** | [**Data Visualizer**](./tools/visualizer/workspace.html?chart=scatter) | 22 interactive & bioinformatics charts, CSV/XLSX/JSON/FASTA/Newick import, Excel paste, tap-to-assign headers, formula columns (`ƒ(x)`), regressions (`R²`, `RMSE`), Peak/Min/AUC, Desmos-style controls, saved snapshots, and PNG/SVG/JPEG/PDF export. |
| **02** | [**Cover Page**](./tools/coverpage/index.html) | A4 front pages for BUET & custom universities, saved default profile, multiple saved lab mate groups (Names + Rolls or Rolls Only), background watermarks, and 1-click **Send to PDF Studio**. |
| **03** | [**PDF Studio**](./tools/pdf-studio/index.html) | Organize & merge PDFs/images, **A4 Visual Layout Builder**, **4-Corner Perspective Crop**, document scan filters, vector note/graph paper, Force-A4 standardization, split/ZIP, PDF→Images, page numbers (skip cover page), watermarks, and drag-and-drop signatures. |
| **04** | [**Text Analytics**](./tools/text-analytics/index.html) | Live words/chars/speaking time, word target progress bar, lexical diversity (TTR), Flesch–Kincaid readability, rubric term coverage, PDF-paste line-break fixer, case converter, find & replace, and `.txt`/`.json` export. |
| **05** | [**Image Processor**](./tools/image-processor/index.html) | Resize with academic presets (`IEEE Col`, `1080px`), target-KB binary-search compression, **Lab-Sheet sharpen mode**, **Auto-Crop / Border Trim**, rotate/flip, PNG/JPG/WebP conversion, and batch ZIP export. |
| **06** | [**Citation Generator**](./tools/citations/index.html) | Free Crossref **DOI** & PubMed **PMID** auto-fetch, manual entry, IEEE/Vancouver/APA 7th/MLA 9th/BibTeX/RIS formats, multiple saved searchable lists, in-text copy, and A4 PDF export. |

## Highlights

- **Minimalist SaaS Bento UI** — Strictly neutral Light Mode default with optional Dark Mode (`localStorage`), inspired by Linear / Vercel / Stripe.
- **Offline-Ready PWA** — Install to your phone's Home Screen via `manifest.json`; Service Worker (`sw.js`) caches the full app shell.
- **Privacy First** — Every file, scan, dataset, and signature stays inside your browser. Use **Clear Local Data** in the footer or About page to wipe local storage anytime.

## Project Structure

```text
Synapse/
├── index.html                  # Balanced 6-tool Bento Homepage
├── about.html                  # Creator & project overview
├── manifest.json               # Installable PWA manifest + shortcuts
├── sw.js                       # Offline app-shell Service Worker
├── asset/                      # Vector Synapse mark & BUET emblem
├── docs/                       # PRD, SRS, TDD with Mermaid.js diagrams
├── shared/
│   ├── css/                    # theme.css, layout.css, home.css, about.css
│   └── js/                     # theme-toggle.js, hub.js, pwa.js, coverpage-bridge.js
└── tools/
    ├── visualizer/             # 01 Data Visualizer (22 charts + studio)
    ├── coverpage/              # 02 Cover Page Gen
    ├── pdf-studio/             # 03 PDF Studio + A4 Layout Builder + Perspective Crop
    ├── text-analytics/         # 04 Text Analytics
    ├── image-processor/        # 05 Image Processor
    └── citations/              # 06 Citation Generator
```

## Documentation

- [Product Requirements Document (PRD)](./docs/PRD.md)
- [Software Requirements Specification (SRS)](./docs/SRS.md)
- [Technical Design Document (TDD)](./docs/TDD.md)

## Running Locally

No build step required! Serve the folder with any static server (e.g. VS Code **Live Server** or `python -m http.server`) and open `http://localhost:8000`. Note: CDN libraries (Plotly, SheetJS, pdf-lib, PDF.js, JSZip, jsPDF, html2canvas) and DOI/PubMed auto-fetch require internet access on first load.

## License

[MIT License](./LICENSE) — Built by [Adnan Adib Khan](https://github.com/Adnanadip).
