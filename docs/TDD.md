# Technical Design Document (TDD) — Synapse v1.0

## 1. Technology Stack
- **Core Platform**: Vanilla HTML5, CSS3 (Custom Properties, Grid, Flexbox, `aspect-ratio`), ES2020+ JavaScript (classic namespaced scripts via `window.Synapse*` so the repo works with zero build step and even via static servers / GitHub Pages).
- **UI System**: Shared design tokens (`shared/css/theme.css`) + reusable chrome & bento primitives (`shared/css/layout.css`).
- **Browser-Side Libraries (CDN)**:
  - **Plotly.js** `2.35.2` — interactive scientific & statistical charts
  - **SheetJS (`xlsx`)** `0.18.5` — `.xlsx` / `.xls` parsing
  - **pdf-lib** `1.17.1` — vector PDF manipulation, creation, pagination, watermarks, signatures
  - **PDF.js** `3.11.174` — thumbnail & PDF-to-image rendering
  - **JSZip** `3.10.1` — multi-file ZIP bundling
  - **html2canvas** `1.4.1` + **jsPDF** `2.5.1` — A4 PDF generation (Cover Page, Visualizer, Citations)
- **Public Read-Only APIs (Optional, Citation Auto-Fetch Only)**:
  - Crossref REST API (`api.crossref.org/works/{doi}`)
  - NCBI PubMed E-utilities (`eutils.ncbi.nlm.nih.gov`)

## 2. High-Level Architecture

```mermaid
flowchart TD
    User["Student Browser / Mobile PWA"] --> SW["Service Worker (sw.js)"]
    SW --> Shell["Synapse Static App Shell"]

    Shell --> Hub["index.html & about.html"]
    Shell --> Shared["shared/ (theme, layout, theme-toggle, pwa, bridge)"]

    Shared --> T1["01 Data Visualizer"]
    Shared --> T2["02 Cover Page"]
    Shared --> T3["03 PDF Studio"]
    Shared --> T4["04 Text Analytics"]
    Shared --> T5["05 Image Processor"]
    Shared --> T6["06 Citation Generator"]

    T2 <-->|"IndexedDB (PDF Bytes)"| T3
    T1 & T2 & T4 & T6 <--> LS["localStorage"]
    T6 -.->|"HTTPS GET"| APIs["Crossref DOI / PubMed APIs"]
```

## 3. Cover Page → PDF Studio Bridge Sequence

```mermaid
sequenceDiagram
    participant U as User
    participant CP as Cover Page Gen
    participant IDB as IndexedDB (synapse-bridge-db)
    participant PS as PDF Studio

    U->>CP: Click "Send to PDF Studio"
    CP->>CP: Render A4 #pageFrame via html2canvas + jsPDF
    CP->>IDB: saveCoverPage(Uint8Array bytes, name)
    CP->>PS: Navigate to tools/pdf-studio/?attach=cover
    PS->>IDB: loadCoverPage()
    IDB-->>PS: Return PDF bytes
    PS->>PS: Render thumbnail & prepend as Page 1
```

## 4. Data Visualizer Rendering Pipeline

```mermaid
flowchart LR
    In["Drop CSV / XLSX / JSON / FASTA / NWK / Paste"] --> Parse["data-engine.js"]
    Parse --> Types["detectColumnTypes() & autoMap()"]
    Types --> Table["Editable Table + Header Role Popover + f(x) Formulas"]
    Table --> Stats["stats-engine.js (Regressions, KDE, KM, PCA, AUC)"]
    Stats --> Engine{"Chart Engine"}
    Engine -->|"18 charts"| Plotly["chart-builders.js (Plotly.react)"]
    Engine -->|"4 charts"| SVG["custom-charts.js (Pure SVG)"]
    Plotly & SVG --> Export["exporters.js (PNG / SVG / JPEG / PDF)"]
```

## 5. Offline Caching Strategy (`sw.js`)
- **Install**: Pre-caches all local HTML, CSS, JS, SVG logos, `buetLogo.jpg`, and `manifest.json` under `synapse-shell-v1`.
- **Activate**: Deletes stale caches when `CACHE_NAME` increments.
- **Fetch**:
  - Cross-origin APIs (Crossref, PubMed): **Bypassed** (network only).
  - Same-origin HTML (`text/html`): **Network-first** with cache fallback (ensures fast updates while staying offline-ready).
  - Same-origin CSS/JS/images: **Stale-while-revalidate**.

## 6. Key Engineering Decisions
- **Normalized Coordinates (0–1)** in both the **A4 Visual Layout Builder** and **Drag-and-Drop Signature Placement** guarantee pixel-identical mapping between phones, laptops, and exported `595.28 × 841.89 pt` A4 PDFs.
- **Pure-JS 8×8 Homography Solver** (`perspective-crop.js`) avoids shipping an 8–10 MB OpenCV.js WASM bundle while still delivering sharp deskewed document scans.
- **Classic Namespaced Scripts (`window.Synapse*`)** avoid strict ES-module CORS failures when students open files directly or host on subpath deployments like GitHub Pages.
- **PowerShell `--body-file` Workflow** ensures GitHub issues and PR descriptions never get truncated by Windows `cmd.exe` argument parsing.
