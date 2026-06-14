'use client';

import { Fragment, useState } from 'react';
import type { EnrichedHolding } from '@/types';

const VERDICT_STYLE: Record<string, string> = {
  저평가: 'bg-green-900/60 text-green-300 border-green-700',
  적정: 'bg-blue-900/60 text-blue-300 border-blue-700',
  고평가: 'bg-yellow-900/60 text-yellow-300 border-yellow-700',
  밸류트랩: 'bg-red-900/60 text-red-300 border-red-700',
};

const CONVICTION_ICON: Record<string, string> = {
  high: '●',
  medium: '◑',
  low: '○',
};

const CONVICTION_COLOR: Record<string, string> = {
  high: 'text-blue-400',
  medium: 'text-yellow-400',
  low: 'text-slate-400',
};

function fmt(n: number | null | undefined, digits = 2, prefix = '') {
  if (n == null) return '-';
  return `${prefix}${n.toFixed(digits)}`;
}

function fmtPct(n: number | null | undefined) {
  if (n == null) return '-';
  const sign = n >= 0 ? '+' : '';
  return `${sign}${n.toFixed(1)}%`;
}

export default function StockTable({ holdings }: { holdings: EnrichedHolding[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (holdings.length === 0) return null;

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-700">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-800 text-slate-400 text-xs">
            <th className="text-left px-4 py-3 font-medium">종목</th>
            <th className="text-right px-3 py-3 font-medium">현재가</th>
            <th className="text-right px-3 py-3 font-medium">평단가</th>
            <th className="text-right px-3 py-3 font-medium">수익률</th>
            <th className="text-right px-3 py-3 font-medium">비중</th>
            <th className="text-center px-3 py-3 font-medium">평가</th>
            <th className="text-center px-3 py-3 font-medium">확신도</th>
            <th className="text-right px-3 py-3 font-medium hidden lg:table-cell">1차매수가</th>
            <th className="text-right px-3 py-3 font-medium hidden lg:table-cell">목표가</th>
            <th className="text-right px-3 py-3 font-medium hidden xl:table-cell">PEG</th>
            <th className="text-right px-3 py-3 font-medium hidden xl:table-cell">ROE%</th>
            <th className="text-left px-3 py-3 font-medium hidden 2xl:table-cell">한 줄 요약</th>
            <th className="px-3 py-3 w-8" />
          </tr>
        </thead>
        <tbody>
          {holdings.map((h) => {
            const ev = h.evaluation;
            const gainColor =
              h.gainLossPct == null
                ? 'text-slate-400'
                : h.gainLossPct >= 0
                ? 'text-green-400'
                : 'text-red-400';
            const isExp = expanded === h.ticker;

            return (
              <Fragment key={h.ticker}>
                <tr
                  className="border-t border-slate-700 bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
                  onClick={() => setExpanded(isExp ? null : h.ticker)}
                >
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-white">{h.ticker}</div>
                    <div className="text-slate-400 text-xs truncate max-w-[120px]">
                      {h.stockData?.name ?? h.stockData?.sector ?? ''}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-white">
                    {fmt(h.stockData?.price, 2, '$')}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-300">
                    {fmt(h.avgCost, 2, '$')}
                  </td>
                  <td className={`px-3 py-3 text-right font-mono font-semibold ${gainColor}`}>
                    {fmtPct(h.gainLossPct)}
                    {h.gainLoss != null && (
                      <div className="text-xs font-normal">
                        {h.gainLoss >= 0 ? '+' : ''}{fmt(h.gainLoss, 0, '$')}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-300">
                    {h.weight != null ? `${h.weight.toFixed(1)}%` : '-'}
                  </td>
                  <td className="px-3 py-3 text-center">
                    {ev?.verdict ? (
                      <span
                        className={`inline-block text-xs px-2 py-0.5 rounded-full border font-medium ${
                          VERDICT_STYLE[ev.verdict] ?? 'bg-slate-700 text-slate-300 border-slate-600'
                        }`}
                      >
                        {ev.verdict}
                      </span>
                    ) : (
                      <span className="text-slate-600 text-xs">-</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center">
                    {ev?.conviction ? (
                      <span
                        className={`text-lg ${CONVICTION_COLOR[ev.conviction]}`}
                        title={ev.conviction}
                      >
                        {CONVICTION_ICON[ev.conviction]}
                      </span>
                    ) : (
                      <span className="text-slate-600">-</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-300 hidden lg:table-cell font-mono text-xs">
                    {ev?.buy_zones?.first_buy ? `$${ev.buy_zones.first_buy}` : '-'}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-300 hidden lg:table-cell font-mono text-xs">
                    {ev?.buy_zones?.target_price
                      ? `$${ev.buy_zones.target_price}`
                      : '-'}
                  </td>
                  <td className="px-3 py-3 text-right hidden xl:table-cell text-slate-300 font-mono text-xs">
                    {fmt(ev?.valuation?.peg, 2)}
                  </td>
                  <td className="px-3 py-3 text-right hidden xl:table-cell text-slate-300 font-mono text-xs">
                    {fmt(ev?.valuation?.roe, 1)}
                  </td>
                  <td className="px-3 py-3 hidden 2xl:table-cell text-slate-400 text-xs max-w-[200px]">
                    <span className="line-clamp-1">{ev?.one_line ?? '-'}</span>
                  </td>
                  <td className="px-3 py-3 text-slate-500 text-xs text-center">
                    {isExp ? '▲' : '▼'}
                  </td>
                </tr>

                {isExp && ev && (
                  <tr className="border-t border-slate-700 bg-slate-800/50">
                    <td colSpan={13} className="px-4 py-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <div className="text-slate-400 text-xs mb-1">한 줄 요약</div>
                          <div className="text-slate-200">{ev.one_line}</div>
                          {ev.trap_reason && (
                            <div className="mt-2 text-red-400 text-xs bg-red-900/30 rounded px-2 py-1">
                              ⚠️ {ev.trap_reason}
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="text-slate-400 text-xs mb-1">리스크 요인</div>
                          <ul className="space-y-0.5">
                            {ev.risks.map((r, i) => (
                              <li key={i} className="text-yellow-300 text-xs flex gap-1">
                                <span>•</span>
                                <span>{r}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="lg:hidden">
                          <div className="text-slate-400 text-xs mb-1">매수 구간</div>
                          <div className="text-xs space-y-1">
                            <div>1차: <span className="text-green-300">${ev.buy_zones.first_buy}</span></div>
                            <div>적극: <span className="text-blue-300">${ev.buy_zones.aggressive_buy}</span></div>
                            <div>목표: <span className="text-yellow-300">${ev.buy_zones.target_price}</span></div>
                          </div>
                        </div>
                        <div className="xl:hidden">
                          <div className="text-slate-400 text-xs mb-1">밸류에이션</div>
                          <div className="text-xs space-y-1">
                            <div>PER(TTM): <span className="text-slate-200">{fmt(ev.valuation.forward_pe, 1)}x</span></div>
                            <div>PEG: <span className="text-slate-200">{fmt(ev.valuation.peg, 2)}</span></div>
                            <div>ROE: <span className="text-slate-200">{fmt(ev.valuation.roe, 1)}%</span></div>
                            <div>목표가 상방: <span className="text-slate-200">{fmtPct(ev.valuation.target_upside_pct)}</span></div>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
