import { useState } from "react";
import { Bar, Line } from "react-chartjs-2";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  BarElement,
  Title,
  Tooltip,
} from "chart.js";
import {
  buildActivityChartData,
  buildMuscleGroupChartData,
  buildProgressChartData,
} from "../../utils/progressUtils";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: "index", intersect: false },
  datasets: { bar: { maxBarThickness: 48 } },
  plugins: { legend: { labels: { color: "#bbb", boxWidth: 18 } } },
  scales: {
    x: { ticks: { color: "#aaa", maxRotation: 0, autoSkipPadding: 12 }, grid: { color: "#222" } },
    y: { beginAtZero: true, ticks: { color: "#aaa", maxTicksLimit: 7 }, grid: { color: "#222" } },
  },
};

function ChartPanel({ title, hasData, children, emptyMessage, height }) {
  return (
    <section className="content-section chart-panel">
      <div className="section-heading">
        <h2>{title}</h2>
      </div>
      {hasData ? (
        <div className="chart-canvas" style={{ height }}>
          {children}
        </div>
      ) : (
        <div className="empty-state">
          <p>{emptyMessage}</p>
        </div>
      )}
    </section>
  );
}

function wrapLabel(name, limit) {
  const lines = [];
  const chars = Array.from(name);
  while (chars.length > limit) {
    const space = chars.lastIndexOf(" ", limit);
    const line = chars.splice(0, space > 0 ? space + 1 : limit);
    lines.push(line.join("").trim());
  }
  lines.push(chars.join(""));
  return lines;
}

function MuscleGroupChart({ groups }) {
  const [labelLimit, setLabelLimit] = useState(10);
  const labels = groups.map((group) => wrapLabel(group.nombre, labelLimit));
  // Chart.js reparte el eje en filas de igual altura, incluso con etiquetas multilínea.
  const lines = labels.reduce((max, label) => Math.max(max, label.length), 1);
  const rowHeight = 16 * lines + 18;
  const options = {
    ...chartOptions,
    indexAxis: "y",
    interaction: { ...chartOptions.interaction, axis: "y" },
    onResize: (_, { width }) => setLabelLimit(Math.max(8, Math.min(30, Math.floor(width / 25)))),
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { title: ([item]) => labels[item.dataIndex] } },
    },
    scales: {
      x: { ...chartOptions.scales.x, beginAtZero: true },
      y: {
        ...chartOptions.scales.y,
        ticks: { color: "#aaa", autoSkip: false, callback: (value) => labels[value] },
      },
    },
  };

  return (
    <ChartPanel
      title="Volumen por grupo muscular"
      hasData={groups.length > 0}
      height={Math.max(116, groups.length * rowHeight + 40)}
      emptyMessage="No hay series registradas en este período."
    >
      <Bar options={options} data={buildMuscleGroupChartData(groups)} />
    </ChartPanel>
  );
}

function ProgressCharts({ progress, activity, muscleGroupVolume = [], exerciseName }) {
  return (
    <div className="chart-grid">
      <ChartPanel
        title={exerciseName ? `Progresión de fuerza · ${exerciseName}` : "Progresión de fuerza"}
        hasData={progress.length > 0}
        emptyMessage="Elegí un ejercicio con registros en este período."
      >
        <Line options={chartOptions} data={buildProgressChartData(progress)} />
      </ChartPanel>
      <ChartPanel
        title="Volumen por día"
        hasData={activity.length > 0}
        emptyMessage="No hay actividad en este período."
      >
        <Bar options={chartOptions} data={buildActivityChartData(activity)} />
      </ChartPanel>
      <MuscleGroupChart groups={muscleGroupVolume} />
    </div>
  );
}

export default ProgressCharts;
