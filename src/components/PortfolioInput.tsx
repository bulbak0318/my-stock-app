'use client';

import { useRef } from 'react';
import type { Holding } from '@/types';

interface Props {
  holdings: Holding[];
  setHoldings: (h: Holding[]) => void;
  cashAmount: number;
  setCashAmount: (n: number) => void;
  onAnalyze: () => void;
  loading: boolean;
  loadingStep: string;
}

const STEP_LABELS: Record<string, string> = {
  fetching: '주가 데이터 조회 중...',
  analyzing: 'AI 종목 평가 중...',
  portfolio: 'AI 비중 분석 중...',
};

export default function PortfolioInput({
  holdings,
  setHoldings,
  cashAmount,
  setCashAmount,
  onAnalyze,
  loading,
  loadingStep,
}: Props) {
  const newTickerRef = useRef<HTMLInputElement>(null);

  const update = (idx: number, field: keyof Holding, value: string) => {
    const next = [...holdings];
    if (field === 'ticker') {
      next[idx] = { ...next[idx], ticker: value.toUpperCase() };
    } else {
      const num = parseFloat(value);
      next[idx] = { ...next[idx], [field]: isNaN(num) ? 0 : num };
    }
    setHoldings(next);
  };

  const add = () => {
    setHoldings([...holdings, { ticker: '', quantity: 0, avgCost: 0 }]);
    setTimeout(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>('.ticker-input');
      inputs[inputs.length - 1]?.focus();
    }, 50);
  };

  const remove = (idx: number) => {
    setHoldings(holdings.filter((_, i) => i !== idx));
  };

  const canAnalyze = holdings.length > 0 && holdings.every((h) => h.ticker.trim() !== '') && !loading;

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 md:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">내 보유 종목</h2>
        <button
          onClick={add}
          className="text-sm text-blue-400 hover:text-blue-300 border border-blue-700 hover:border-blue-500 rounded-lg px-3 py-1 transition-colors"
        >
          + 종목 추가
        </button>
      </div>

      {/* 헤더 (모바일 숨김) */}
      <div className="hidden md:grid grid-cols-[2fr_1fr_1.5fr_auto] gap-2 mb-2 px-1">
        <span className="text-xs text-slate-400">티커</span>
        <span className="text-xs text-slate-400">수량</span>
        <span className="text-xs text-slate-400">평단가 ($)</span>
        <span className="text-xs text-slate-400 w-8" />
      </div>

      <div className="space-y-2">
        {holdings.map((h, i) => (
          <div key={i} className="grid grid-cols-[2fr_1fr_1.5fr_auto] gap-2 items-center">
            <input
              className="ticker-input bg-slate-700 text-white rounded-lg px-3 py-2 text-sm font-mono uppercase placeholder-slate-500 border border-slate-600 focus:border-blue-500 focus:outline-none"
              placeholder="NVDA"
              value={h.ticker}
              onChange={(e) => update(i, 'ticker', e.target.value)}
            />
            <input
              type="number"
              min="0"
              step="1"
              className="bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              placeholder="10"
              value={h.quantity || ''}
              onChange={(e) => update(i, 'quantity', e.target.value)}
            />
            <input
              type="number"
              min="0"
              step="0.01"
              className="bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              placeholder="500.00"
              value={h.avgCost || ''}
              onChange={(e) => update(i, 'avgCost', e.target.value)}
            />
            <button
              onClick={() => remove(i)}
              className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-red-400 transition-colors rounded"
              title="삭제"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {holdings.length === 0 && (
        <div className="text-center py-6 text-slate-500 text-sm">
          종목을 추가해주세요
        </div>
      )}

      {/* 현금 */}
      <div className="mt-4 pt-4 border-t border-slate-700 flex flex-col sm:flex-row sm:items-center gap-3">
        <label className="text-sm text-slate-400 whitespace-nowrap">현금 보유액 ($)</label>
        <input
          type="number"
          min="0"
          step="100"
          className="bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none w-full sm:w-48"
          placeholder="5000"
          value={cashAmount || ''}
          onChange={(e) => setCashAmount(parseFloat(e.target.value) || 0)}
        />
        <span className="text-xs text-slate-500">SGOV·HYSA·원화 환산 포함</span>
      </div>

      {/* 분석 버튼 */}
      <div className="mt-4">
        <button
          onClick={onAnalyze}
          disabled={!canAnalyze}
          className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold py-3 rounded-xl transition-colors text-sm"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              {STEP_LABELS[loadingStep] ?? '분석 중...'}
            </span>
          ) : (
            '분석 시작'
          )}
        </button>
      </div>

      {/* 무료 티어 안내 */}
      <p className="mt-2 text-xs text-slate-500 text-center">
        FMP 무료 티어 기준 · 데이터는 지연될 수 있습니다 · 투자 판단의 최종 책임은 본인에게 있습니다
      </p>
    </div>
  );
}
