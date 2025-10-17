'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface PropertyHistoryChartProps {
  history: Record<string, {
    event: string;
    date: string;
    price: number;
  }>;
}

export default function PropertyHistoryChart({ history }: PropertyHistoryChartProps) {
  // Convert history object to sorted array of events
  const historyEntries = Object.entries(history || {})
    .map(([key, value]) => ({
      ...value,
      id: key,
    }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (!history || Object.keys(history).length === 0) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 text-center">
        <div className="text-gray-500 text-sm">No historical data available</div>
      </div>
    );
  }

  const chartData = {
    labels: historyEntries.map(entry => {
      const date = new Date(entry.date);
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        year: 'numeric' 
      });
    }),
    datasets: [
      {
        label: 'Property Value',
        data: historyEntries.map(entry => entry.price),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 2,
        fill: false,
        tension: 0,
        pointRadius: 6,
        pointHoverRadius: 8,
      },
    ],
  };

  // Calculate min and max values for y-axis scaling
  const prices = historyEntries.map(entry => entry.price);
  
  // Guard against empty prices array
  if (prices.length === 0) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 text-center">
        <div className="text-gray-500 text-sm">No valid price data available</div>
      </div>
    );
  }
  
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  
  // Round to nearest $1000 for cleaner chart scaling
  const yMin = Math.floor(minPrice * 0.8 / 1000) * 1000;
  const yMax = Math.ceil(maxPrice * 1.2 / 1000) * 1000;

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: function(context: any) {
            return `$${context.parsed.y.toLocaleString()}`;
          },
        },
      },
    },
    scales: {
      y: {
        min: yMin,
        max: yMax,
        ticks: {
          callback: function(value: any) {
            return '$' + value.toLocaleString();
          },
        },
      },
      x: {
        grid: {
          display: false,
        },
      },
    },
    elements: {
      point: {
        radius: 6,
        hoverRadius: 8,
      },
      line: {
        tension: 0,
      },
    },
  };

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      <div className="bg-blue-500/80 text-white p-4">
        <h2 className="text-lg font-medium">Sale History</h2>
      </div>
      <div className="p-6">
        <div className="h-64">
          <Line data={chartData} options={options} />
        </div>
        <div className="mt-4 text-sm text-gray-600">
          <div className="flex justify-between items-center">
            <span>Events tracked: {historyEntries.length}</span>
            <span>
              {historyEntries.length > 0 && (
                <>
                  Latest: {new Date(historyEntries[historyEntries.length - 1].date).toLocaleDateString()}
                </>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
} 