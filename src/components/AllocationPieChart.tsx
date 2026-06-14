'use client';

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import type { EnrichedHolding } from '@/types';

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899',
  '#06b6d4', '#84cc16', '#f97316', '#6366f1', '#14b8a6',
  '#e11d48', '#0ea5e9', '#22c55e', '#a855f7', '#f43f5e',
];
const CASH_COLOR = '#475569';

interface ChartEntry {
  name: string;
  value: number;
  pct: number;
  color: string;
}

interface Props {
  holdings: EnrichedHolding[];
  cashAmount: number;
  totalValue: number;
}

export default function AllocationPieChart({ holdings, cashAmount, totalValue }: Props) {
  if (totalValue === 0) return null;

  const data: ChartEntry[] = [
    ...holdings
      .filter((h) => h.currentValue != null && h.currentValue > 0)
      .map((h, i) => ({
        name: h.ticker,
        value: h.currentValue!,
        pct: +((h.currentValue! / totalValue) * 100).toFixed(1),
        color: COLORS[i % COLORS.length],
      })),
    ...(cashAmount > 0
      ? [
          {
            name: '현금',
            value: cashAmount,
            pct: +((cashAmount / totalValue) * 100).toFixed(1),
            color: CASH_COLOR,
          },
        ]
      : []),
  ].sort((a, b) => b.value - a.value);

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 md:p-6">
      <h3 className="text-base font-semibold text-white mb-4">포트폴리오 비중</h3>
      <div className="flex flex-col lg:flex-row gap-6 items-center">
        <div className="w-full lg:w-64 h-64 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number) => [`$${value.toLocaleString()}`, '평가액']}
                contentStyle={{
                  backgroundColor: '#1e293b',
                  borderColor: '#334155',
                  color: '#e2e8f0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* 범례 테이블 */}
        <div className="flex-1 w-full">
          <div className="space-y-1.5">
            {data.map((entry) => (
              <div key={entry.name} className="flex items-center gap-3">
                <div
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="font-mono text-sm font-bold text-white w-14 shrink-0">
                    {entry.name}
                  </span>
                  <div className="flex-1 bg-slate-700 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(entry.pct, 100)}%`,
                        backgroundColor: entry.color,
                      }}
                    />
                  </div>
                  <span className="text-slate-300 text-sm w-12 text-right shrink-0">
                    {entry.pct}%
                  </span>
                  <span className="text-slate-500 text-xs w-20 text-right shrink-0 hidden sm:block">
                    ${entry.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-700 flex justify-between text-sm">
            <span className="text-slate-400">총 평가액</span>
            <span className="text-white font-bold">
              ${totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
