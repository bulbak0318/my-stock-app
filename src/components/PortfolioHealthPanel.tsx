import type { PortfolioAnalysisResult } from '@/types';

const HEALTH_STYLE: Record<string, string> = {
  good: 'text-green-400 bg-green-900/30 border-green-700',
  fair: 'text-yellow-400 bg-yellow-900/30 border-yellow-700',
  poor: 'text-red-400 bg-red-900/30 border-red-700',
};

const HEALTH_LABEL: Record<string, string> = {
  good: '양호',
  fair: '주의',
  poor: '위험',
};

const HEALTH_ICON: Record<string, string> = {
  good: '●',
  fair: '◑',
  poor: '○',
};

const TARGET_LABEL: Record<string, string> = {
  above: '초과',
  below: '미달',
  at: '적정',
};

const TARGET_COLOR: Record<string, string> = {
  above: 'text-yellow-400',
  below: 'text-blue-400',
  at: 'text-green-400',
};

const STATUS_COLOR: Record<string, string> = {
  high: 'text-red-400',
  ok: 'text-green-400',
  low: 'text-blue-400',
};

const FLAG_ICON: Record<string, string> = {
  single_stock_watch: '👁️',
  single_stock_trim: '✂️',
  core_underweight: '📉',
  core_overweight: '📈',
  cash_low: '💸',
  cash_high: '🏦',
  sector_concentration: '⚠️',
};

export default function PortfolioHealthPanel({
  analysis,
}: {
  analysis: PortfolioAnalysisResult;
}) {
  const { totals, sector_breakdown, flags, advice, health, summary_one_line } = analysis;

  return (
    <div className="space-y-4">
      {/* 요약 헤더 */}
      <div
        className={`rounded-xl border p-4 flex items-start gap-3 ${HEALTH_STYLE[health] ?? HEALTH_STYLE.fair}`}
      >
        <span className="text-2xl mt-0.5">{HEALTH_ICON[health]}</span>
        <div>
          <div className="font-bold text-base">포트폴리오 상태: {HEALTH_LABEL[health] ?? health}</div>
          <div className="text-sm mt-0.5 opacity-90">{summary_one_line}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 비중 구조 */}
        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
          <h4 className="text-sm font-semibold text-slate-300 mb-3">비중 구조</h4>
          <div className="space-y-2">
            {[
              { label: '코어 (인덱스)', pct: totals.core_pct, target: 40, status: totals.vs_target.core },
              { label: '위성 (개별주)', pct: totals.satellite_pct, target: 38, status: totals.vs_target.satellite },
              { label: '현금·단기채', pct: totals.cash_pct, target: 20, status: totals.vs_target.cash },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-2">
                <div className="w-24 text-xs text-slate-400 shrink-0">{row.label}</div>
                <div className="flex-1 bg-slate-700 rounded-full h-2 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500"
                    style={{ width: `${Math.min(row.pct, 100)}%` }}
                  />
                </div>
                <div className="w-10 text-right text-sm text-white font-mono">{row.pct}%</div>
                <div className={`w-12 text-right text-xs ${TARGET_COLOR[row.status] ?? 'text-slate-400'}`}>
                  {TARGET_LABEL[row.status] ?? row.status}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-slate-500">목표: 코어 40% / 위성 38% / 현금 20%</div>
        </div>

        {/* 섹터 집중도 */}
        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
          <h4 className="text-sm font-semibold text-slate-300 mb-3">섹터 집중도</h4>
          {sector_breakdown.length > 0 ? (
            <div className="space-y-2">
              {sector_breakdown.slice(0, 6).map((s) => (
                <div key={s.sector} className="flex items-center gap-2">
                  <div className="flex-1 text-xs text-slate-300 truncate">{s.sector}</div>
                  <div className="w-20 bg-slate-700 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        s.status === 'high' ? 'bg-red-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${Math.min(s.pct, 100)}%` }}
                    />
                  </div>
                  <div className="w-10 text-right text-xs font-mono text-white">{s.pct}%</div>
                  <div className={`w-8 text-right text-xs ${STATUS_COLOR[s.status] ?? 'text-slate-400'}`}>
                    {s.status === 'high' ? '과다' : s.status === 'low' ? '부족' : '적정'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500 text-xs">섹터 데이터 없음</p>
          )}
        </div>
      </div>

      {/* 플래그 경고 */}
      {flags.length > 0 && (
        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
          <h4 className="text-sm font-semibold text-slate-300 mb-3">주의 사항</h4>
          <div className="space-y-2">
            {flags.map((f, i) => (
              <div
                key={i}
                className="flex items-start gap-2 bg-yellow-900/20 border border-yellow-800/40 rounded-lg px-3 py-2 text-sm"
              >
                <span className="shrink-0 mt-0.5">
                  {FLAG_ICON[f.type] ?? '⚠️'}
                </span>
                <div className="text-yellow-200/90">
                  {f.ticker && (
                    <span className="font-mono font-bold mr-1">{f.ticker}</span>
                  )}
                  {f.pct != null && (
                    <span className="mr-1 text-yellow-300">{f.pct}%</span>
                  )}
                  {f.action ?? f.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI 조언 */}
      {advice.length > 0 && (
        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
          <h4 className="text-sm font-semibold text-slate-300 mb-3">AI 조언</h4>
          <ul className="space-y-2">
            {advice.map((a, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-200">
                <span className="text-blue-400 shrink-0 mt-0.5">→</span>
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
