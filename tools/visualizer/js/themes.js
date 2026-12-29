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
    const fontFamily = state.canvasMode === 'light'
      ? 'Inter, Arial, Helvetica, sans-serif'
      : 'Inter, system-ui, sans-serif';
    return {
      paper_bgcolor: c.paper,
      plot_bgcolor: c.bg,
      font: { family: fontFamily, color: c.text, size: 12 },
      colorway: this.getPalette(state.palette),
      title: state.title ? {
        text: state.title,
        font: { size: 16, color: c.text },
        x: 0.02,
        xanchor: 'left'
      } : undefined,
      margin: { t: state.title ? 56 : 32, r: 28, b: 56, l: 64 },
      hovermode: 'closest',
      showlegend: state.showLegend !== false,
      legend: {
        bgcolor: 'rgba(0,0,0,0)',
        font: { color: c.text, size: 11 },
        orientation: 'h',
        y: -0.18,
        x: 0.5,
        xanchor: 'center'
      },
      xaxis: {
        gridcolor: state.showGrid !== false ? c.grid : 'transparent',
        linecolor: c.axis,
        zerolinecolor: c.grid,
        tickfont: { color: c.muted },
        title: { text: state.xLabel || '', font: { color: c.text, size: 12 } }
      },
      yaxis: {
        gridcolor: state.showGrid !== false ? c.grid : 'transparent',
        linecolor: c.axis,
        zerolinecolor: c.grid,
        tickfont: { color: c.muted },
        title: { text: state.yLabel || '', font: { color: c.text, size: 12 } }
      }
    };
  }
};
