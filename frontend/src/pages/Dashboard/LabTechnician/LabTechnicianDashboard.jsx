import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { useCallback, useEffect, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { toast } from 'react-hot-toast';
import {
  FaArrowLeft,
  FaArrowRight,
  FaCheckCircle,
  FaClock,
  FaFlask,
  FaPercentage,
  FaSyncAlt,
} from 'react-icons/fa';

import Loading from '../../../components/Loader/Loading';
import { BASE_URL } from '../../../config';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Title, Tooltip, Legend);

const getTodayIso = () => new Date().toISOString().slice(0, 10);

const getDaysAgoIso = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
};

const buildQuery = (mode, year, range) => {
  const params = new URLSearchParams();
  if (mode === 'range' && range.startDate && range.endDate) {
    params.set('startDate', range.startDate);
    params.set('endDate', range.endDate);
  } else {
    params.set('year', String(year));
  }
  return params.toString();
};

const fetchLabGraphs = async (query) => {
  const response = await fetch(`${BASE_URL}/patients/lab-tests/graphs?${query}`, {
    credentials: 'include',
  });
  const text = await response.text();
  let payload = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = {};
  }
  if (!response.ok) {
    throw new Error(payload.message || text || `Failed to load lab graphs (${response.status})`);
  }
  return payload.data;
};

const CATEGORY_COLORS = [
  'rgba(37, 99, 235, 0.8)',
  'rgba(16, 185, 129, 0.8)',
  'rgba(245, 158, 11, 0.8)',
  'rgba(239, 68, 68, 0.8)',
  'rgba(139, 92, 246, 0.8)',
  'rgba(6, 182, 212, 0.8)',
];

const createBarOptions = (yLabel, stacked = false) => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'top', labels: { color: '#374151', usePointStyle: true, boxWidth: 8 } },
    tooltip: { mode: 'index', intersect: false },
  },
  scales: {
    x: {
      stacked,
      grid: { display: false },
      ticks: { color: '#6B7280', maxRotation: 45, autoSkip: true },
    },
    y: {
      stacked,
      beginAtZero: true,
      title: { display: true, text: yLabel, color: '#4B5563', font: { weight: 'bold', size: 11 } },
      ticks: { color: '#6B7280', precision: 0 },
      grid: { color: 'rgba(156, 163, 175, 0.2)' },
    },
  },
});

const doughnutOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom', labels: { color: '#374151', usePointStyle: true, boxWidth: 10 } },
  },
};

const FiltersBar = ({
  mode,
  setMode,
  year,
  setYear,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  loading,
  onApply,
  onRefresh,
}) => {
  const btnClass = (active) =>
    `rounded-md px-3 py-1.5 text-sm font-medium transition ${
      active ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'
    }`;

  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <span className="mb-1 block text-xs font-medium text-gray-500">Period</span>
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1">
            <button
              type="button"
              className={btnClass(mode === 'year')}
              onClick={() => setMode('year')}
            >
              Yearly
            </button>
            <button
              type="button"
              className={btnClass(mode === 'range')}
              onClick={() => setMode('range')}
            >
              Date Range
            </button>
          </div>
        </div>

        {mode === 'year' ? (
          <div>
            <span className="mb-1 block text-xs font-medium text-gray-500">Year</span>
            <div className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-2 py-1">
              <button
                type="button"
                aria-label="Previous year"
                className="rounded p-1 text-gray-600 hover:bg-gray-100"
                onClick={() => setYear((prev) => prev - 1)}
              >
                <FaArrowLeft className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[3.5rem] text-center text-sm font-semibold text-gray-800">
                {year}
              </span>
              <button
                type="button"
                aria-label="Next year"
                className="rounded p-1 text-gray-600 hover:bg-gray-100"
                onClick={() => setYear((prev) => prev + 1)}
              >
                <FaArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="lab-start" className="mb-1 block text-xs font-medium text-gray-500">
                Start Date
              </label>
              <input
                id="lab-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700"
              />
            </div>
            <div>
              <label htmlFor="lab-end" className="mb-1 block text-xs font-medium text-gray-500">
                End Date
              </label>
              <input
                id="lab-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700"
              />
            </div>
            <button
              type="button"
              onClick={onApply}
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Apply
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
      >
        <FaSyncAlt className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
        Refresh
      </button>
    </div>
  );
};

const SummaryCards = ({ summary }) => {
  const cards = [
    {
      id: 'total',
      label: 'Total Lab Tests',
      value: summary?.totalTests ?? 0,
      icon: FaFlask,
      accent: 'bg-blue-50 text-blue-600',
    },
    {
      id: 'completed',
      label: 'Completed Reports',
      value: summary?.completedTests ?? 0,
      icon: FaCheckCircle,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      id: 'pending',
      label: 'Pending Tests',
      value: summary?.pendingTests ?? 0,
      icon: FaClock,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      id: 'rate',
      label: 'Completion Rate',
      value: `${summary?.completionRate ?? 0}%`,
      icon: FaPercentage,
      accent: 'bg-indigo-50 text-indigo-600',
    },
  ];

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.id}
            className="flex items-start justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
          >
            <div>
              <p className="text-sm font-medium text-gray-500">{card.label}</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{card.value}</p>
            </div>
            <span className={`rounded-lg p-3 ${card.accent}`}>
              <Icon className="h-5 w-5" />
            </span>
          </div>
        );
      })}
    </div>
  );
};

const GraphCard = ({ title, subtitle, children }) => (
  <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
    <div className="mb-4">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
    </div>
    <div className="h-72 w-full">{children}</div>
  </section>
);

const LabTechnicianDashboard = () => {
  const [mode, setMode] = useState('year');
  const [year, setYear] = useState(new Date().getFullYear());
  const [startDate, setStartDate] = useState(getDaysAgoIso(30));
  const [endDate, setEndDate] = useState(getTodayIso());
  const [appliedRange, setAppliedRange] = useState({
    startDate: getDaysAgoIso(30),
    endDate: getTodayIso(),
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  const loadGraphs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchLabGraphs(buildQuery(mode, year, appliedRange));
      setData(result);
    } catch (err) {
      const message = err.message || 'Failed to load lab graphs';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [mode, year, appliedRange]);

  useEffect(() => {
    loadGraphs();
  }, [loadGraphs]);

  const handleApplyRange = () => {
    if (!startDate || !endDate) {
      toast.error('Please select both start and end dates');
      return;
    }
    if (startDate > endDate) {
      toast.error('Start date cannot be after end date');
      return;
    }
    const diffDays =
      Math.floor(
        (new Date(`${endDate}T00:00:00.000Z`) - new Date(`${startDate}T00:00:00.000Z`)) /
          (24 * 60 * 60 * 1000)
      ) + 1;
    if (diffDays > 366) {
      toast.error('Date range cannot exceed 366 days');
      return;
    }
    setAppliedRange({ startDate, endDate });
  };

  const periodLabel =
    mode === 'year' ? `Year ${year}` : `${appliedRange.startDate} to ${appliedRange.endDate}`;

  const trendData = {
    labels: (data?.series || []).map((item) => item.label),
    datasets: [
      {
        label: 'Completed',
        data: (data?.series || []).map((item) => item.completed),
        backgroundColor: 'rgba(16, 185, 129, 0.8)',
        borderRadius: 4,
      },
      {
        label: 'Pending',
        data: (data?.series || []).map((item) => item.pending),
        backgroundColor: 'rgba(245, 158, 11, 0.8)',
        borderRadius: 4,
      },
    ],
  };

  const statusData = {
    labels: ['Completed', 'Pending'],
    datasets: [
      {
        data: [data?.summary?.completedTests || 0, data?.summary?.pendingTests || 0],
        backgroundColor: ['#10B981', '#F59E0B'],
        borderWidth: 1,
      },
    ],
  };

  const topTests = data?.topTests || [];
  const categorySeries = data?.categorySeries || [];
  const categorizedData = {
    labels: (data?.series || []).map((item) => item.label),
    datasets: categorySeries.map((seriesItem, idx) => ({
      label: seriesItem.name,
      data: seriesItem.data,
      backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      borderRadius: 3,
    })),
  };

  const topTestsData = {
    labels: topTests.map((item) => item.testName),
    datasets: [
      {
        label: 'Orders',
        data: topTests.map((item) => item.count),
        backgroundColor: 'rgba(37, 99, 235, 0.75)',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4 sm:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Lab Dashboard</h1>
        <p className="text-sm text-gray-500">
          Overview of lab test reports and completion trends ({periodLabel})
        </p>
      </div>

      <FiltersBar
        mode={mode}
        setMode={setMode}
        year={year}
        setYear={setYear}
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        loading={loading}
        onApply={handleApplyRange}
        onRefresh={loadGraphs}
      />

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-gray-200 bg-white">
          <Loading />
        </div>
      ) : (
        <>
          <SummaryCards summary={data?.summary} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <GraphCard
                title="Lab Reports Trend"
                subtitle={`Completed vs Pending tests · ${periodLabel}`}
              >
                <Bar data={trendData} options={createBarOptions('Tests')} />
              </GraphCard>
            </div>
            <GraphCard title="Status Breakdown" subtitle="Completed vs Pending share">
              <Doughnut data={statusData} options={doughnutOptions} />
            </GraphCard>
          </div>

          {categorySeries.length > 0 && (
            <div className="mt-6">
              <GraphCard
                title={
                  mode === 'range'
                    ? 'Daily Lab Reports by Category'
                    : 'Monthly Lab Reports by Category'
                }
                subtitle={`Stacked test count breakdown · ${periodLabel}`}
              >
                <Bar data={categorizedData} options={createBarOptions('Reports', true)} />
              </GraphCard>
            </div>
          )}

          {topTests.length > 0 && (
            <div className="mt-6">
              <GraphCard title="Top Ordered Lab Tests" subtitle={`Most requested · ${periodLabel}`}>
                <Bar data={topTestsData} options={createBarOptions('Orders')} />
              </GraphCard>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LabTechnicianDashboard;
