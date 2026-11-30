import React from 'react';
import { formatNPR } from '../i18n';

interface SeriesPoint {
  label: string;
  revenue: number;
  orders: number;
}

export const RevenueBarChart: React.FC<{ data: SeriesPoint[]; title: string }> = ({ data, title }) => {
  const safeData = data.length > 0 ? data : [{ label: 'Today', revenue: 0, orders: 0 }];
  const maxRev = Math.max(1000, ...safeData.map((d) => d.revenue));

  return (
    <div className="p-5 rounded-2xl bg-white border border-zinc-200">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-zinc-900">{title}</h3>
        <span className="text-xs text-zinc-500 tabular-nums">Max: {formatNPR(maxRev)}</span>
      </div>
      <div className="h-48 flex items-end gap-2 pt-4">
        {safeData.map((d, idx) => {
          const pct = Math.max(6, Math.round((d.revenue / maxRev) * 100));
          return (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 min-w-0 group">
              <div className="w-full flex flex-col items-center justify-end h-36 relative">
                <div
                  className="w-full max-w-[36px] rounded-t-md bg-red-700/90 group-hover:bg-red-700 transition-colors"
                  style={{ height: `${pct}%` }}
                  title={`${d.label}: ${formatNPR(d.revenue)} (${d.orders} orders)`}
                />
              </div>
              <span className="text-[10px] text-zinc-500 truncate w-full text-center font-mono">
                {d.label.slice(5) || d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PopularProductsChart: React.FC<{
  items: { id: number; name: string; sales_count: number; final_price_npr: number }[];
}> = ({ items }) => {
  const maxSales = Math.max(1, ...items.map((i) => i.sales_count));

  return (
    <div className="p-5 rounded-2xl bg-white border border-zinc-200">
      <h3 className="text-sm font-bold text-zinc-900 mb-4">Best-Selling Products</h3>
      {items.length === 0 ? (
        <p className="text-xs text-zinc-500 py-8 text-center">No product sales recorded yet.</p>
      ) : (
        <div className="space-y-3.5">
          {items.map((item) => {
            const pct = Math.max(8, Math.round((item.sales_count / maxSales) * 100));
            return (
              <div key={item.id}>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <span className="font-medium text-zinc-800 truncate">{item.name}</span>
                  <span className="font-mono text-zinc-600 tabular-nums shrink-0">
                    {item.sales_count} sold · {formatNPR(item.final_price_npr)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                  <div className="h-full rounded-full bg-teal-700" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
