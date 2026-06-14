import type { DiscoveryResult } from '@/types';

const CONVICTION_LABEL: Record<string, string> = {
  high: '확신 높음',
  medium: '확신 중간',
  low: '확신 낮음',
};

const CONVICTION_COLOR: Record<string, string> = {
  high: 'text-blue-400 bg-blue-900/30 border-blue-700',
  medium: 'text-yellow-400 bg-yellow-900/30 border-yellow-700',
  low: 'text-slate-400 bg-slate-700/30 border-slate-600',
};

export default function DiscoveryPanel({
  result,
  onDiscover,
  loading,
}: {
  result: DiscoveryResult | null;
  onDiscover: () => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-4">
      {/* 실행 버튼 */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-white">저평가 종목 발굴</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              FMP 스크리너에서 대형주 후보를 선별한 뒤 Claude가 진짜 저평가만 골라냅니다
            </p>
          </div>
          <button
            onClick={onDiscover}
            disabled={loading}
            className="bg-purple-700 hover:bg-purple-600 disabled:bg-slate-700 disabled:text-slate-500 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors whitespace-nowrap"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                발굴 중...
              </span>
            ) : (
              result ? '다시 발굴' : '발굴 시작'
            )}
          </button>
        </div>
      </div>

      {!result && !loading && (
        <div className="text-center py-12 text-slate-500">
          <div className="text-4xl mb-3">🔍</div>
          <div className="text-sm">발굴 시작 버튼을 눌러 저평가 종목을 찾아보세요</div>
        </div>
      )}

      {result && (
        <>
          {/* 요약 */}
          <div className="bg-purple-900/30 border border-purple-700/50 rounded-xl px-4 py-3 text-purple-200 text-sm">
            {result.summary_one_line}
          </div>

          {/* 추천 종목 */}
          {result.recommendations.length > 0 ? (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-300">
                추천 종목 ({result.recommendations.length}개)
              </h4>
              {result.recommendations.map((rec) => (
                <div
                  key={rec.ticker}
                  className="bg-slate-800 rounded-xl border border-slate-700 p-4"
                >
                  <div className="flex flex-wrap items-start gap-2 mb-3">
                    <span className="font-mono font-bold text-white text-base">{rec.ticker}</span>
                    <span className="text-slate-400 text-sm">{rec.name}</span>
                    {rec.sector && (
                      <span className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">
                        {rec.sector}
                      </span>
                    )}
                    <span
                      className={`text-xs border px-2 py-0.5 rounded-full ml-auto ${
                        CONVICTION_COLOR[rec.conviction] ?? CONVICTION_COLOR.low
                      }`}
                    >
                      {CONVICTION_LABEL[rec.conviction] ?? rec.conviction}
                    </span>
                  </div>

                  <p className="text-slate-300 text-sm mb-3">{rec.why}</p>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="bg-slate-700/50 rounded-lg p-2">
                      <div className="text-slate-400 mb-0.5">1차 매수가</div>
                      <div className="text-green-300 font-mono font-semibold">
                        ${rec.buy_zones.first_buy}
                      </div>
                    </div>
                    <div className="bg-slate-700/50 rounded-lg p-2">
                      <div className="text-slate-400 mb-0.5">적극 매수가</div>
                      <div className="text-blue-300 font-mono font-semibold">
                        ${rec.buy_zones.aggressive_buy}
                      </div>
                    </div>
                    <div className="bg-slate-700/50 rounded-lg p-2">
                      <div className="text-slate-400 mb-0.5">목표가</div>
                      <div className="text-yellow-300 font-mono font-semibold">
                        ${rec.buy_zones.target_price}
                      </div>
                    </div>
                    <div className="bg-slate-700/50 rounded-lg p-2">
                      <div className="text-slate-400 mb-0.5">목표 상방</div>
                      <div className="text-slate-200 font-mono">
                        {rec.valuation.target_upside_pct != null
                          ? `+${rec.valuation.target_upside_pct}%`
                          : '-'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mt-3">
                    {rec.fills_gap && (
                      <span className="text-xs bg-green-900/40 text-green-300 border border-green-700/50 px-2 py-0.5 rounded-full">
                        빈 섹터 보완
                      </span>
                    )}
                    {rec.overlap_with_index && (
                      <span className="text-xs bg-yellow-900/40 text-yellow-300 border border-yellow-700/50 px-2 py-0.5 rounded-full">
                        인덱스 중복
                      </span>
                    )}
                  </div>

                  {rec.risks.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {rec.risks.map((r, i) => (
                        <span
                          key={i}
                          className="text-xs bg-red-900/30 text-red-300 border border-red-800/40 px-2 py-0.5 rounded"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500 text-sm">
              이번 스크리닝에서 추천할 종목이 없습니다
            </div>
          )}

          {/* 밸류 트랩 제외 목록 */}
          {result.rejected_as_trap.length > 0 && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
              <h4 className="text-sm font-semibold text-red-400 mb-3">
                밸류 트랩 제외 ({result.rejected_as_trap.length}개)
              </h4>
              <div className="space-y-2">
                {result.rejected_as_trap.map((t) => (
                  <div key={t.ticker} className="flex flex-wrap gap-2 items-start text-sm">
                    <span className="font-mono font-bold text-white w-16 shrink-0">{t.ticker}</span>
                    <span className="text-slate-400 flex-1">{t.name}</span>
                    <span className="text-red-400 text-xs w-full sm:w-auto">{t.trap_reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
