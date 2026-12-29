# Synapse — BME Utility Workspace

A fast, browser-native utility hub built for university and biomedical engineering (BME) students. Zero build step, zero backend — runs anywhere as a static site (desktop & mobile).

## Structure

```
Synapse/
├── index.html                  # Main Hub (Synaptic Cleft)
├── shared/
│   ├── css/
│   │   ├── theme.css           # Design tokens, dark industrial palette, typography
│   │   └── layout.css          # Shared navigation, cards, buttons, responsive layout
│   └── js/
│       └── hub.js              # Hub search & '/' keyboard shortcut
├── tools/
│   ├── coverpage/              # Epinephrine-10 — BUET Cover Page Generator
│   │   ├── index.html
│   │   ├── coverpage.css
│   │   └── coverpage.js
│   └── visualizer/             # Dopamine-01 — Data Visualizer (22 charts)
│       ├── index.html          # Chart catalog dashboard
│       ├── workspace.html      # Interactive 3-panel / mobile-tabbed studio
│       ├── css/
│       │   ├── dashboard.css
│       │   └── workspace.css
│       └── js/
│           ├── registry.js     # Chart catalog definitions
│           ├── dashboard.js    # Catalog search & category filters
│           ├── themes.js       # Color palettes & Dark / Publication Light canvas
│           ├── stats-engine.js # Regression, KDE, QQ, KM + log-rank, PCA, clustering
│           ├── data-engine.js  # CSV/TSV/XLSX/JSON/FASTA/Newick parser & BME samples
│           ├── exporters.js    # PNG (150/300/600 DPI), JPEG, SVG, CSV export
│           ├── custom-charts.js# Pure SVG Sequence Logo, Phylo Tree, Network, Word Cloud
│           ├── chart-builders.js # Plotly builders for 18 statistical/bio charts
│           └── workspace.js    # Studio UI controller
├── asset/                      # Logos & BUET emblem
└── Notes/                      # Planning notes
```

## Active Tools

- **Data Visualizer (`Dopamine-01`)** — Drag & drop CSV/TSV/XLSX/JSON/FASTA/Newick or paste from Excel. Auto-detects column types and maps axes instantly. Supports 22 chart types, Publication Light mode, live stat readouts, and high-DPI PNG / JPEG / SVG export.
- **Cover Page Gen (`Epinephrine-10`)** — Front page generator for BUET lab reports and assignments.
