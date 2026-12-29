/* Color Palettes & Canvas Themes for Synapse Data Visualizer */
window.SynapseViz = window.SynapseViz || {};

window.SynapseViz.THEMES = {
  palettes: {
    synapse: {
      name: 'Synapse Neon',
      colors: ['#00D2EF', '#FF5C5C', '#FFC72C', '#00FF7F', '#A78BFA', '#FF8C42', '#38BDF8', '#F472B6']
    },
    okabe: {
      name: 'Okabe-Ito (Colorblind-Safe)',
      colors: ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#56B4E9', '#CC79A7', '#F0E442', '#4D4D4D']
    },
    publication: {
      name: 'Nature / IEEE Classic',
      colors: ['#1F4E79', '#C0392B', '#1E8449', '#D68910', '#6C3483', '#148F77', '#5D6D7E', '#B7950B']
    },
    viridis: {
      name: 'Viridis Scale',
      colors: ['#440154', '#414487', '#2A788E', '#22A884', '#7AD151', '#FDE725']
    },
    clinical: {
      name: 'Clinical Pastel',
      colors: ['#4E79A7', '#F28E2B', '#E15759', '#76B7B2', '#59A14F', '#EDC948', '#B07AA1', '#FF9DA7']
    }
  },

  canvasModes: {
    dark: {
      name: 'Synapse Dark',
      bg: '#121417',
      paper: '#121417',
      text: '#F0F4F8',
      muted: '#8A94A0',
      grid: 'rgba(255,255,255,0.08)',
      axis: '#4A5360',
      colorscale: 'Viridis'
    },
    light: {
      name: 'Publication Light',
      bg: '#FFFFFF',
      paper: '#FFFFFF',
      text: '#111827',
      muted: '#4B5563',
      grid: 'rgba(17,24,39,0.10)',
      axis: '#374151',
      colorscale: 'RdBu'
    }
  },

  getPalette(key) {
    return (this.palettes[key] || this.palettes.synapse).colors;
  },

  getCanvas(mode) {
    return this.canvasModes[mode] || this.canvasModes.dark;
  },

  basePlotlyLayout(state) {
    const c = this.getCanvas(state.canvasMode);
    const baseSize = Number(state.fontSize) || 12;
    const fontFamily = state.canvasMode === 'light'
      ? 'Inter, Arial, Helvetica, sans-serif'
      : 'Inter, system-ui, sans-serif';
    const legendPos = state.legendPos || 'bottom';
    const showLegend = legendPos !== 'none' && state.showLegend !== false;
    const legendCfg = {
      bgcolor: 'rgba(0,0,0,0)',
      font: { color: c.text, size: Math.max(10, baseSize - 1) }
    };
    let marginT = state.title ? 58 : 30;
    let marginB = state.xLabel ? 64 : 48;
    let marginR = 28;
    if (showLegend) {
      if (legendPos === 'top') {
        legendCfg.orientation = 'h';
        legendCfg.y = 1.02;
        legendCfg.yanchor = 'bottom';
        legendCfg.x = 0.5;
        legendCfg.xanchor = 'center';
        marginT += 28;
      } else if (legendPos === 'right') {
        legendCfg.orientation = 'v';
        legendCfg.x = 1.02;
        legendCfg.y = 1;
        legendCfg.xanchor = 'left';
        marginR = 116;
      } else {
        legendCfg.orientation = 'h';
        legendCfg.y = -0.22;
        legendCfg.yanchor = 'top';
        legendCfg.x = 0.5;
        legendCfg.xanchor = 'center';
        marginB += 32;
      }
    }

    return {
      autosize: true,
      paper_bgcolor: c.paper,
      plot_bgcolor: c.bg,
      font: { family: fontFamily, color: c.text, size: baseSize },
      colorway: this.getPalette(state.palette),
      title: state.title ? {
        text: state.title,
        font: { size: baseSize + 4, color: c.text },
        x: 0.02,
        xanchor: 'left',
        y: 0.96,
        yanchor: 'top'
      } : undefined,
      margin: { t: marginT, r: marginR, b: marginB, l: 68 },
      hovermode: 'closest',
      showlegend: showLegend,
      legend: legendCfg,
      xaxis: {
        automargin: true,
        gridcolor: state.showGrid !== false ? c.grid : 'transparent',
        linecolor: c.axis,
        zerolinecolor: c.grid,
        tickfont: { color: c.muted, size: Math.max(9, baseSize - 1) },
        title: { text: state.xLabel || '', font: { color: c.text, size: baseSize }, standoff: 10 }
      },
      yaxis: {
        automargin: true,
        gridcolor: state.showGrid !== false ? c.grid : 'transparent',
        linecolor: c.axis,
        zerolinecolor: c.grid,
        tickfont: { color: c.muted, size: Math.max(9, baseSize - 1) },
        title: { text: state.yLabel || '', font: { color: c.text, size: baseSize }, standoff: 10 }
      }
    };
  }
};
