# Product Requirements Document (PRD) — Synapse v1.0

## 1. Overview
**Synapse** is a unified, zero-backend browser utility hub designed for university and biomedical engineering (BME) students — specifically eliminating the need to jump across ad-heavy websites for daily lab reports, graphs, PDFs, images, writing checks, and citations.

## 2. Problem Statement
Every week, engineering students repeat the same friction-filled workflows:
- Excel makes selecting axes, adding regression equations, or exporting high-DPI report graphs frustrating.
- Cover pages for university lab reports require repeated manual formatting of student profiles & lab mate lists.
- Merging PDFs, flattening angled phone scans of handwritten pages, arranging 2–4 screenshots on an A4 sheet, paginating reports, and signing forms are scattered across slow, privacy-risky sites.
- Academic writing tools bury simple word limits, PDF-paste cleanup, and rubric keyword coverage behind paywalls.
- University upload portals enforce strict image KB caps and formats.
- Formatting IEEE / Vancouver / BibTeX citations manually is error-prone.

## 3. Target Users
- **Primary**: Undergraduate & graduate biomedical engineering students (desktop, tablet, and phone).
- **Secondary**: Any STEM university student needing clean, fast, privacy-preserving browser tools.

## 4. Core Product Goals & Non-Goals

### Goals
1. **Six deeply useful tools** instead of dozens of shallow calculators.
2. **100% client-side privacy** — no backend, no user accounts, no file uploads.
3. **Mobile-first ergonomics** — works comfortably from a phone during lab or class.
4. **Offline-ready PWA** — installs to phone Home Screen with cached app shell.
5. **Minimalist Bento SaaS UI** — neutral Light Mode default + optional Dark Mode so charts and content remain the focus.

### Non-Goals (Intentionally Excluded)
- Server-side file storage, user authentication, or paid cloud APIs.
- Heavy WASM OCR / OpenCV auto-edge detection models (~10–25 MB mobile bloat).
- Full word-processor/Office `.docx`/`.pptx` rendering.
- Cryptographic PKI digital certificate signing.

## 5. Tool Suite Serial Order
1. **Data Visualizer** — 22 charts, auto-mapping, regressions, Peak/Min/AUC, computed formulas, Desmos controls, high-DPI exports.
2. **Cover Page** — BUET & custom university A4 front pages, saved profiles/groups, watermarks, Send to PDF Studio.
3. **PDF Studio** — Merge/organize, A4 Layout Builder, 4-corner perspective crop, scan filters, note/graph paper, split, paginate, watermark, drag-and-drop sign.
4. **Text Analytics** — Live metrics, speaking time, word target bar, lexical diversity, term coverage, readability, PDF-paste cleanup, find & replace.
5. **Image Processor** — Resize/presets, target-KB compression, Lab-Sheet sharpen mode, auto-crop borders, batch ZIP export.
6. **Citation Generator** — Crossref DOI & PubMed PMID auto-fetch, IEEE/Vancouver/APA/MLA/BibTeX/RIS, saved searchable lists, A4 PDF export.

## 6. Success Criteria
- Zero backend errors or runtime console crashes on modern Chrome, Edge, Safari, and Firefox (desktop & mobile).
- Common tasks (generate a graph, attach a cover page, compress an image under 500 KB, fetch a DOI citation) complete in **under 30 seconds**.
- Full static link & DOM ID integrity across all HTML pages.
