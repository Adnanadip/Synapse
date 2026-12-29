/* Single source of truth for the Synapse Data Visualizer (Dopamine-01) */
window.VIZ_REGISTRY = {
  categories: [
    { id: 'basic', name: 'Charts', accent: '#0284C7' },
    { id: 'dist', name: 'Statistical Distribution', accent: '#D97706' },
    { id: 'bio', name: 'Biomedical & Bioinformatics', accent: '#059669' },
    { id: 'net', name: 'Networks, Hierarchies & Flow', accent: '#E11D48' },
    { id: 'dim', name: 'Dimensionality Reduction & Text', accent: '#7C3AED' }
  ],
  charts: [
    {
      id: 'scatter', cat: 'basic', cell: 'Neuron', name: 'Scatter', engine: 'plotly', status: 'ready',
      desc: 'Plot X vs Y measurements to reveal correlations, clusters, and outliers. Optional trendline with R².',
      tags: 'xy correlation regression trendline r2 points'
    },
    {
      id: 'bubble', cat: 'basic', cell: 'Cardiomyocytes', name: 'Bubble', engine: 'plotly', status: 'ready',
      desc: 'Like a scatter plot, with bubble size encoding a third numeric variable and optional color grouping.',
      tags: '3d three variables size scatter'
    },
    {
      id: 'line', cat: 'basic', cell: 'Erythrocytes', name: 'Line', engine: 'plotly', status: 'ready',
      desc: 'Connect ordered values across time or conditions. Supports multi-series, smoothing, and markers.',
      tags: 'time series ecg signal waveform trend multi'
    },
    {
      id: 'multiaxis', cat: 'basic', cell: 'Leukocytes', name: 'Multi-axis', engine: 'plotly', status: 'ready',
      desc: 'Overlay two series with different units on dual Y axes (left & right) in one clean chart.',
      tags: 'dual axis secondary units overlay'
    },
    {
      id: 'parcoords', cat: 'basic', cell: 'Osteoblasts', name: 'Parallel Coordinates', engine: 'plotly', status: 'ready',
      desc: 'Compare many numeric variables simultaneously. Drag along any axis to filter rows interactively.',
      tags: 'multivariate parallel filter high dimensional'
    },
    {
      id: 'pie', cat: 'basic', cell: 'Osteoclasts', name: 'Pie / Donut', engine: 'plotly', status: 'ready',
      desc: 'Show proportional breakdown of categories as a crisp pie or donut chart with percentages.',
      tags: 'proportion share percentage composition donut'
    },
    {
      id: 'bar', cat: 'basic', cell: 'Osteocytes', name: 'Bar / Column', engine: 'plotly', status: 'ready',
      desc: 'Compare categories with vertical, horizontal, grouped, or stacked bars and optional error bars.',
      tags: 'column grouped stacked horizontal error bars'
    },
    {
      id: 'boxviolin', cat: 'dist', cell: 'Adipocytes', name: 'Box & Violin', engine: 'plotly', status: 'ready',
      desc: 'Inspect group spread with medians, quartiles, outliers, or full density shape in violin mode.',
      tags: 'distribution quartiles median iqr spread outliers'
    },
    {
      id: 'histkde', cat: 'dist', cell: 'Myocytes', name: 'Histogram & KDE', engine: 'plotly', status: 'ready',
      desc: 'Visualize value frequency distributions with adjustable bins and a smooth KDE density overlay.',
      tags: 'frequency bins density gaussian distribution'
    },
    {
      id: 'qq', cat: 'dist', cell: 'Astrocytes', name: 'QQ Plot', engine: 'plotly', status: 'ready',
      desc: 'Compare sample quantiles against theoretical normal quantiles to visually test normality.',
      tags: 'normality quantile shapiro normal distribution'
    },
    {
      id: 'volcano', cat: 'bio', cell: 'Microglia', name: 'Volcano', engine: 'plotly', status: 'ready',
      desc: 'Plot log2 fold-change vs -log10(p-value) with live threshold sliders for up/down-regulated genes.',
      tags: 'rna seq differential expression gene fc pvalue'
    },
    {
      id: 'km', cat: 'bio', cell: 'Oligodendrocytes', name: 'Kaplan-Meier Survival', engine: 'plotly', status: 'ready',
      desc: 'Survival curves by group with censor tick marks, survival table summary, and log-rank p-value.',
      tags: 'survival clinical censor hazard log-rank'
    },
    {
      id: 'manhattan', cat: 'bio', cell: 'Schwann Cells', name: 'Manhattan', engine: 'plotly', status: 'ready',
      desc: 'Plot genome-wide association -log10(p-values) across chromosomes with significance threshold line.',
      tags: 'gwas snp genome association chromosome'
    },
    {
      id: 'seqlogo', cat: 'bio', cell: 'Hepatocytes', name: 'Sequence Logo', engine: 'svg', status: 'ready',
      desc: 'Render information content (bits) of aligned DNA, RNA, or protein sequences as stacked SVG letters.',
      tags: 'fasta motif dna rna protein alignment conservation'
    },
    {
      id: 'network', cat: 'net', cell: 'Podocytes', name: 'Network Graph', engine: 'svg', status: 'ready',
      desc: 'Interactive force-directed node-link graph for protein interactions, pathways, or entity networks.',
      tags: 'graph nodes edges force pathway ppi'
    },
    {
      id: 'heatdendro', cat: 'net', cell: 'Keratinocytes', name: 'Heatmap + Dendrograms', engine: 'plotly', status: 'ready',
      desc: 'Clustered matrix heatmap with hierarchical row ordering and dendrogram branches.',
      tags: 'matrix clustering gene expression correlation'
    },
    {
      id: 'sankey', cat: 'net', cell: 'Melanocytes', name: 'Sankey', engine: 'plotly', status: 'ready',
      desc: 'Visualize flows and transitions between stages with proportional-width ribbons.',
      tags: 'flow transition pathway cohort diagram'
    },
    {
      id: 'phylo', cat: 'net', cell: 'Fibroblasts', name: 'Phylogenetic Tree', engine: 'svg', status: 'ready',
      desc: 'Parse Newick format trees to render evolutionary cladograms and phylograms with branch lengths.',
      tags: 'newick evolution clade tree species'
    },
    {
      id: 'dimred', cat: 'dim', cell: 'Chondrocytes', name: 'PCA (2D / 3D)', engine: 'plotly', status: 'ready',
      desc: 'Compute Principal Component Analysis directly in browser and plot 2D or 3D scores with variance %.',
      tags: 'pca dimensionality reduction 2d 3d clustering'
    },
    {
      id: 'confusion', cat: 'dim', cell: 'Macrophages', name: 'Confusion Matrix', engine: 'plotly', status: 'ready',
      desc: 'Evaluate classifiers with an annotated heatmap plus accuracy, precision, recall, and F1 summary.',
      tags: 'ml classification accuracy precision recall f1'
    },
    {
      id: 'wordcloud', cat: 'dim', cell: 'Parietal Cells', name: 'Word Cloud & Treemap', engine: 'svg', status: 'ready',
      desc: 'Explore term frequencies from raw text or counts as a word cloud or proportional treemap.',
      tags: 'text nlp frequency keywords treemap'
    },
    {
      id: 'gantt', cat: 'dim', cell: 'Enterocytes', name: 'Gantt', engine: 'plotly', status: 'ready',
      desc: 'Plan lab projects, theses, and coursework as crisp timeline bars grouped by phase.',
      tags: 'timeline schedule project tasks dates'
    }
  ],

  getChart(id) {
    return this.charts.find(c => c.id === id) || this.charts[0];
  },

  getCategory(id) {
    return this.categories.find(c => c.id === id) || this.categories[0];
  }
};
