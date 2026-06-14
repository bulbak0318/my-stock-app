'use client';

import { useState } from 'react';
import type { StockData, StockEvalResult } from '@/types';

const SECTORS = [
  { value: '', label: '전체 섹터' },
  { value: 'Technology', label: '테크놀로지' },
  { value: 'Healthcare', label: '헬스케어' },
  { value: 'Financial Services', label: '금융' },
  { value: 'Consumer Cyclical', label: '경기소비재' },
  { value: 'Communication Services', label: '커뮤니케이션' },
  { value: 'Industrials', label: '산업재' },
  { value: 'Consumer Defensive', label: '필수소비재' },
  { value: 'Energy', label: '에너지' },
  { value: 'Utilities', label: '유틸리티' },
  { value: 'Real Estate', label: '리츠/부동산' },
  { value: 'Basic Materials', label: '소재' },
];

const UNIVERSE_OPTIONS = [
  { value: 'sp500', label: 'S&P 500', desc: '대형주 500종' },
  { value: 'nasdaq100', label: 'Nasdaq 100', desc: 'QQQ 100종' },
  { value: 'both', label: '전체', desc: 'S&P500 + Nasdaq100' },
] as const;

const VERDICT_COLOR: Record<string, string> = {
  저평가: 'text-green-400',
  적정: 'text-blue-400',
  고평가: 'text-yellow-400',
  밸류트랩: 'text-red-400',
};

function fmt(n: number | null | undefined, d = 1) {
  return n == null ? '-' : n.toFixed(d);
}

function upside(sd: StockData) {
  if (!sd.price || !sd.consensus_target) return null;
  return (sd.consensus_target / sd.price - 1) * 100;
}

export default function ScreeningTab() {
  const [universe, setUniverse] = useState<'sp500' | 'nasdaq100' | 'both'>('sp500');
  const [filters, setFilters] = useState({
    per_max: 30,
    peg_max: 0,
    roe_min: 0,
    sector: '',
    upside_min: 0,
    market_cap_min: 10,
  });

  const [aiRec, setAiRec] = useState<{ strategy: string; reason: string } | null>(null);
  const [recLoading, setRecLoading] = useState(false);

  const [results, setResults] = useState<StockData[]>([]);
  const [total, setTotal] = useState(0);
  const [universeCount, setUniverseCount] = useState(0);
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [evaluations, setEvaluations] = useState<Record<string, StockEvalResult>>({});
  const [loading, setLoading] = useState(false);
  const [evalLoading, setEvalLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAiRecommend = async () => {
    setRecLoading(true);
    setAiRec(null);
    try {
      const res = await fetch('/api/screen/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ universe }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'AI 추천 실패');
      // 필터값 자동 적용
      setFilters({
        per_max: data.per_max ?? 0,
        peg_max: data.peg_max ?? 0,
        roe_min: data.roe_min ?? 0,
        sector: data.sector ?? '',
        upside_min: data.upside_min ?? 0,
        market_cap_min: data.market_cap_min ?? 10,
      });
      setAiRec({ strategy: data.strategy, reason: data.reason });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI 추천 실패');
    }
    setRecLoading(false);
  };

  const handleFilter = async () => {
    setLoading(true);
    setError(null);
    setResults([]);
    setSelected(new Set());
    setEvaluations({});
    setMessage('');

    try {
      const res = await fetch('/api/screen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ universe, ...filters }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '스크리닝 실패');
      setResults(data.results ?? []);
      setTotal(data.total ?? 0);
      setUniverseCount(data.universe_count ?? 0);
      setMessage(data.message ?? '');
    } catch (e) {
      setError(e instanceof Error ? e.message : '오류 발생');
    }
    setLoading(false);
  };

  const toggleSelect = (ticker: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(ticker) ? next.delete(ticker) : next.add(ticker);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === results.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(results.map((r) => r.ticker)));
    }
  };

  const handleEvaluate = async () => {
    const toEval = results.filter((r) => selected.has(r.ticker));
    if (toEval.length === 0) return;

    setEvalLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          holdings: toEval.map((r) => ({
            ticker: r.ticker,
            quantity: 0,
            avgCost: r.price ?? 0,
          })),
          stockDataList: toEval,
        }),
      });
      if (!res.ok) throw new Error('평가 실패');
      const evals: StockEvalResult[] = await res.json();
      const map: Record<string, StockEvalResult> = {};
      evals.forEach((e) => { map[e.ticker] = e; });
      setEvaluations((prev) => ({ ...prev, ...map }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Claude 평가 오류');
    }
    setEvalLoading(false);
  };

  const setFilter = (k: keyof typeof filters, v: number | string) =>
    setFilters((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-4">
      {/* 유니버스 선택 */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
        <h3 className="text-sm font-semibold text-slate-300 mb-3">유니버스 선택</h3>
        <div className="flex flex-wrap gap-2">
          {UNIVERSE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setUniverse(opt.value)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${
                universe === opt.value
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-700 border-slate-600 text-slate-300 hover:border-slate-400'
              }`}
            >
              {opt.label}
              <span className="ml-1.5 text-xs opacity-60">{opt.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 필터 + 적용 */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-300">필터</h3>
          <button
            onClick={handleAiRecommend}
            disabled={recLoading}
            className="flex items-center gap-1.5 bg-gradient-to-r from-purple-700 to-blue-700 hover:from-purple-600 hover:to-blue-600 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
          >
            {recLoading ? (
              <>
                <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                </svg>
                AI 추천 중...
              </>
            ) : (
              <>🤖 AI 추천</>
            )}
          </button>
        </div>

        {/* AI 추천 결과 배너 */}
        {aiRec && (
          <div className="mb-3 bg-purple-900/30 border border-purple-700/50 rounded-lg px-3 py-2.5">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-purple-300">🤖 {aiRec.strategy}</span>
              <span className="text-xs text-slate-500">— 아래 값이 자동 적용됨. 수동으로 수정 가능.</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{aiRec.reason}</p>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="text-xs text-slate-400 block mb-1">PER(TTM) 최대</label>
            <input
              type="number"
              min="0"
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              value={filters.per_max || ''}
              placeholder="30"
              onChange={(e) => setFilter('per_max', parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">PEG 최대</label>
            <input
              type="number"
              min="0"
              step="0.1"
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              value={filters.peg_max || ''}
              placeholder="0=무제한"
              onChange={(e) => setFilter('peg_max', parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">ROE 최소 (%)</label>
            <input
              type="number"
              min="0"
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              value={filters.roe_min || ''}
              placeholder="0=무제한"
              onChange={(e) => setFilter('roe_min', parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">목표가 상방 최소 (%)</label>
            <input
              type="number"
              min="0"
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              value={filters.upside_min || ''}
              placeholder="0=무제한"
              onChange={(e) => setFilter('upside_min', parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">시가총액 최소 (B$)</label>
            <input
              type="number"
              min="0"
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              value={filters.market_cap_min || ''}
              placeholder="10"
              onChange={(e) => setFilter('market_cap_min', parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">섹터</label>
            <select
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-blue-500 focus:outline-none"
              value={filters.sector}
              onChange={(e) => setFilter('sector', e.target.value)}
            >
              {SECTORS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={handleFilter}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold px-6 py-2.5 rounded-lg transition-colors text-sm flex items-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                </svg>
                스크리닝 중...
              </>
            ) : '필터 적용'}
          </button>
          <p className="text-xs text-slate-500">
            FMP 스크리너 → 구성종목 교집합 → 상세 데이터 최대 30개 조회
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-900/40 border border-red-700 text-red-300 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* 결과 */}
      {(results.length > 0 || message) && (
        <div className="space-y-3">
          {/* 결과 요약 + 평가 버튼 */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm text-slate-300">
              {message ? (
                <span className="text-yellow-400">{message}</span>
              ) : (
                <>
                  <span className="text-white font-bold">{results.length}개</span>
                  <span className="text-slate-400"> 표시 (필터 통과 {total}개 / 유니버스 {universeCount}종)</span>
                </>
              )}
            </div>
            {results.length > 0 && (
              <button
                onClick={handleEvaluate}
                disabled={evalLoading || selected.size === 0}
                className="ml-auto bg-purple-700 hover:bg-purple-600 disabled:bg-slate-700 disabled:text-slate-500 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
              >
                {evalLoading ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                    </svg>
                    Claude 평가 중...
                  </>
                ) : (
                  `선택 종목 AI 평가 (${selected.size}개)`
                )}
              </button>
            )}
          </div>

          {/* 결과 테이블 */}
          <div className="overflow-x-auto rounded-xl border border-slate-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-800 text-slate-400 text-xs">
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={selected.size === results.length && results.length > 0}
                      onChange={toggleAll}
                      className="rounded accent-blue-500"
                    />
                  </th>
                  <th className="text-left px-3 py-3">종목</th>
                  <th className="text-left px-3 py-3 hidden sm:table-cell">섹터</th>
                  <th className="text-right px-3 py-3">현재가</th>
                  <th className="text-right px-3 py-3">PER</th>
                  <th className="text-right px-3 py-3 hidden md:table-cell">PEG</th>
                  <th className="text-right px-3 py-3 hidden md:table-cell">ROE%</th>
                  <th className="text-right px-3 py-3 hidden lg:table-cell">목표가</th>
                  <th className="text-right px-3 py-3">상방%</th>
                  <th className="text-center px-3 py-3">AI 평가</th>
                </tr>
              </thead>
              <tbody>
                {results.map((sd) => {
                  const ev = evaluations[sd.ticker];
                  const up = upside(sd);
                  const isSelected = selected.has(sd.ticker);
                  return (
                    <tr
                      key={sd.ticker}
                      className={`border-t border-slate-700 transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-900/20' : 'bg-slate-900 hover:bg-slate-800'
                      }`}
                      onClick={() => toggleSelect(sd.ticker)}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(sd.ticker)}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded accent-blue-500"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-mono font-bold text-white">{sd.ticker}</div>
                        <div className="text-slate-400 text-xs truncate max-w-[120px]">{sd.name}</div>
                      </td>
                      <td className="px-3 py-3 hidden sm:table-cell">
                        <span className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">
                          {sd.sector ?? '-'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-white">
                        {sd.price != null ? `$${sd.price.toFixed(2)}` : '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-300">
                        {fmt(sd.valuation.forward_pe, 1)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-300 hidden md:table-cell">
                        {fmt(sd.valuation.peg, 2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-300 hidden md:table-cell">
                        {fmt(sd.valuation.roe, 1)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-400 text-xs hidden lg:table-cell">
                        {sd.consensus_target != null ? `$${sd.consensus_target.toFixed(0)}` : '-'}
                      </td>
                      <td className={`px-3 py-3 text-right font-mono text-sm font-semibold ${
                        up == null ? 'text-slate-500' : up >= 15 ? 'text-green-400' : up >= 0 ? 'text-slate-300' : 'text-red-400'
                      }`}>
                        {up != null ? `${up >= 0 ? '+' : ''}${up.toFixed(1)}%` : '-'}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {ev ? (
                          <div>
                            <span className={`text-xs font-bold ${VERDICT_COLOR[ev.verdict] ?? 'text-slate-400'}`}>
                              {ev.verdict}
                            </span>
                            <div className="text-slate-500 text-xs mt-0.5 line-clamp-1 max-w-[140px] mx-auto hidden xl:block">
                              {ev.one_line}
                            </div>
                          </div>
                        ) : isSelected ? (
                          <span className="text-slate-500 text-xs">대기중</span>
                        ) : (
                          <span className="text-slate-700 text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 상세 평가 결과 (평가된 종목 있을 때) */}
          {Object.keys(evaluations).length > 0 && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
              <h4 className="text-sm font-semibold text-slate-300 mb-3">
                AI 평가 상세 ({Object.keys(evaluations).length}개)
              </h4>
              <div className="space-y-3">
                {Object.values(evaluations).map((ev) => (
                  <div key={ev.ticker} className="bg-slate-700/50 rounded-lg p-3">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="font-mono font-bold text-white">{ev.ticker}</span>
                      <span className="text-slate-400 text-sm">{ev.name}</span>
                      <span className={`text-xs font-bold ml-auto ${VERDICT_COLOR[ev.verdict] ?? 'text-slate-400'}`}>
                        {ev.verdict}
                      </span>
                      <span className="text-slate-500 text-xs">확신: {ev.conviction}</span>
                    </div>
                    <p className="text-slate-300 text-sm mb-2">{ev.one_line}</p>
                    <div className="grid grid-cols-3 gap-2 text-xs mb-2">
                      <div className="bg-slate-700 rounded p-1.5">
                        <div className="text-slate-400">1차 매수가</div>
                        <div className="text-green-300 font-mono">${ev.buy_zones.first_buy}</div>
                      </div>
                      <div className="bg-slate-700 rounded p-1.5">
                        <div className="text-slate-400">적극 매수가</div>
                        <div className="text-blue-300 font-mono">${ev.buy_zones.aggressive_buy}</div>
                      </div>
                      <div className="bg-slate-700 rounded p-1.5">
                        <div className="text-slate-400">목표가</div>
                        <div className="text-yellow-300 font-mono">${ev.buy_zones.target_price}</div>
                      </div>
                    </div>
                    {ev.risks.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {ev.risks.map((r, i) => (
                          <span key={i} className="text-xs bg-red-900/30 text-red-300 border border-red-800/40 px-2 py-0.5 rounded">
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && results.length === 0 && !message && (
        <div className="text-center py-16 text-slate-500">
          <div className="text-4xl mb-3">🔍</div>
          <div className="text-sm">필터를 설정하고 적용 버튼을 누르세요</div>
          <div className="text-xs mt-1 text-slate-600">S&P 500 / Nasdaq 100 전 종목에서 조건에 맞는 종목을 찾아드립니다</div>
        </div>
      )}
    </div>
  );
}
