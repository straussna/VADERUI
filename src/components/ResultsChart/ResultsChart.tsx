import Plotly from 'plotly.js/dist/plotly-basic.min.js';
import createPlotlyComponent from 'react-plotly.js/factory';
import { Theme } from '../../theme';
import { BreakthroughCurves, ObservedPoint } from '../../types';
import { TimeAxis } from '../../format';

/** The basic Plotly build draws scatter, bar and pie traces. */
const Plot = createPlotlyComponent(Plotly);

export interface ConcentrationVisibility {
  mainChannel: boolean;
  storageZone: boolean;
  sorbed: boolean;
}

/** How to draw the model curves at one station of the result. */
export interface StationStyle {
  label: string;
  colour: string;
}

export interface PlottedObservedSet {
  name: string;
  colour: string;
  points: ObservedPoint[];
}

interface ResultsChartProps {
  curves: BreakthroughCurves;
  styles: StationStyle[];
  observed: PlottedObservedSet[];
  visible: ConcentrationVisibility;
  timeAxis: TimeAxis;
  theme: Theme;
  /** Zoom and pan persist while this stays the same. */
  revision: string;
}

/** Breakthrough curves at each station, with observed data sets as markers. */
export default function ResultsChart({
  curves,
  styles,
  observed,
  visible,
  timeAxis,
  theme,
  revision,
}: ResultsChartProps) {
  const narrow = window.matchMedia('(max-width: 48rem)').matches;
  const time = curves.time.map((t) => t / timeAxis.factor);

  const traces: Plotly.Data[] = [];
  curves.stations.forEach((station, i) => {
    const style = styles[i];
    const concentrations: [boolean, number[], Plotly.Dash, string, string?][] = [
      [visible.mainChannel, station.mainChannel, 'solid', 'C'],
      [visible.storageZone, station.storageZone, 'dot', 'C_S'],
      [visible.sorbed, station.sorbed, 'dash', 'C_sed', 'y2'],
    ];
    let legendShown = false;
    for (const [on, y, dash, label, axis] of concentrations) {
      if (!on) continue;
      traces.push({
        x: time,
        y,
        type: 'scatter',
        mode: 'lines',
        name: style.label,
        legendgroup: `s${i}`,
        showlegend: !legendShown,
        line: { color: style.colour, dash, width: dash === 'solid' ? 2 : 1.6 },
        hovertemplate: `${label} %{y:.4g} at t = %{x:.4g} ${timeAxis.unit}, ${style.label}<extra></extra>`,
        yaxis: axis,
      });
      legendShown = true;
    }
  });

  for (const o of observed) {
    traces.push({
      x: o.points.map((p) => p.time / timeAxis.factor),
      y: o.points.map((p) => p.concentration),
      type: 'scatter',
      mode: 'markers',
      name: `${o.name} (observed)`,
      marker: { color: o.colour, size: 7, line: { color: theme.surface, width: 1 } },
      hovertemplate: `${o.name} %{y:.4g} at t = %{x:.4g} ${timeAxis.unit}<extra></extra>`,
    });
  }

  const axis = {
    gridcolor: theme.rule,
    zerolinecolor: theme.rule,
    linecolor: theme.rule,
    tickcolor: theme.rule,
    tickfont: { color: theme.faint, family: 'Fira Code, monospace', size: 11 },
    title: { font: { color: theme.soft, size: 12 } },
  };

  const layout: Partial<Plotly.Layout> = {
    uirevision: revision,
    autosize: true,
    paper_bgcolor: theme.surface,
    plot_bgcolor: theme.surface,
    font: { family: 'Fira Sans, system-ui, sans-serif', color: theme.soft },
    margin: { l: narrow ? 52 : 64, r: visible.sorbed ? 64 : 16, t: 12, b: narrow ? 40 : 52 },
    xaxis: { ...axis, title: { ...axis.title, text: `Time (${timeAxis.unit})` }, rangemode: 'tozero' },
    yaxis: { ...axis, title: { ...axis.title, text: 'Concentration (kg/m³)' }, rangemode: 'tozero' },
    yaxis2: {
      ...axis,
      title: { ...axis.title, text: 'Sorbed concentration (kg/kg)' },
      overlaying: 'y',
      side: 'right',
      showgrid: false,
      rangemode: 'tozero',
      visible: visible.sorbed,
    },
    showlegend: !narrow,
    legend: {
      title: { text: 'Curve', font: { color: theme.faint, size: 11 } },
      font: { color: theme.soft, size: 11 },
      bgcolor: 'rgba(0,0,0,0)',
    },
    hoverlabel: {
      bgcolor: theme.surface,
      bordercolor: theme.rule,
      font: { family: 'Fira Code, monospace', color: theme.ink, size: 11 },
    },
  };

  return (
    <Plot
      className="chart"
      data={traces}
      layout={layout}
      useResizeHandler
      style={{ width: '100%', height: '100%' }}
      config={{ responsive: true, displaylogo: false, displayModeBar: narrow ? false : 'hover' }}
    />
  );
}
