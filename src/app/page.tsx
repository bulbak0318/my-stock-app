'use client';

import { useState } from 'react';
import PortfolioInput from '@/components/PortfolioInput';
import StockTable from '@/components/StockTable';
import AllocationPieChart from '@/components/AllocationPieChart';
import PortfolioHealthPanel from '@/components/PortfolioHealthPanel';
import DiscoveryPanel from '@/components/DiscoveryPanel';
import ScreeningTab from '@/components/ScreeningTab';
import type {
  Holding,
  StockData,
  StockEvalResult,
  PortfolioAnalysisResult,
  DiscoveryResult,
  EnrichedHolding,
} from '@/types';

type MainMode = 'portfolio' | 'screen';
type Tab = 'eval' | 'allocation' | 'discovery';
type LoadingStep = 'idle' | 'fetching' | 'analyzing' | 'portfolio' | 'done';

const TABS: { id: Tab; label: string }[] = [
  { id: 'eval', label: '종목 평가' },
  { id: 'allocation', label: '비중 분석' },
  { id: 'discovery', label: '저평가 발굴' },
];

const DEFAULT_HOLDINGS: Holding[] = [
  { ticker: 'NVDA', quantity: 10, avgCost: 500 },
  { ticker: 'AAPL', quantity: 20, avgCost: 180 },
  { ticker: 'VOO', quantity: 5, avgCost: 440 },
];

export default function Home() {
  const [mainMode, setMainMode] = useState<MainMode>('portfolio');
  const [holdings, setHoldings] = useState<Holding[]>(DEFAULT_HOLDINGS);
  const [cashAmount, setCashAmount] = useState<number>(5000);
  const [activeTab, setActiveTab] = useState<Tab>('eval');
  const [loadingStep, setLoadingStep] = useState<LoadingStep>('idle');
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stockDataList, setStockDataList] = useState<StockData[]>([]);
  const [evaluations, setEvaluations] = useState<StockEvalResult[]>([]);
  const [portfolioAnalysis, setPortfolioAnalysis] = useState<PortfolioAnalysisResult | null>(null);
  const [discovery, setDiscovery] = useState<DiscoveryResult | null>(null);

  // 계산된 보유 종목 (현재가·손익·비중 포함)
  const totalStockValue = stockDataList.reduce((sum, sd) => {
    const h = holdings.find((h) => h.ticker === sd.ticker);
    if (!h || sd.price == null) return sum;
    return sum + h.quantity * sd.price;
  }, 0);
  const totalValue = totalStockValue + cashAmount;

  const enrichedHoldings: EnrichedHolding[] = holdings.map((h) => {
    const sd = stockDataList.find((s) => s.ticker === h.ticker);
    const ev = evaluations.find((e) => e.ticker === h.ticker);
    const price = sd?.price ?? null;
    const currentValue = price != null ? h.quantity * price : null;
    const gainLoss = price != null ? h.quantity * (price - h.avgCost) : null;
    const gainLossPct = price != null ? ((price - h.avgCost) / h.avgCost) * 100 : null;
    const weight = totalValue > 0 && currentValue != null ? (currentValue / totalValue) * 100 : null;
    return { ...h, stockData: sd, evaluation: ev, currentValue, gainLoss, gainLossPct, weight };
  });

  // 총 손익
  const totalGainLoss = enrichedHoldings.reduce((sum, h) => sum + (h.gainLoss ?? 0), 0);
  const totalCost = holdings.reduce((sum, h) => sum + h.quantity * h.avgCost, 0);
  const totalGainLossPct = totalCost > 0 ? (totalGainLoss / totalCost) * 100 : 0;

  const handleAnalyze = async () => {
    if (holdings.length === 0) return;
    setError(null);
    setEvaluations([]);
    setPortfolioAnalysis(null);
    setDiscovery(null);

    try {
      // Step 1: FMP 주가 데이터
      setLoadingStep('fetching');
      const stockRes = await fetch('/api/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tickers: holdings.map((h) => h.ticker) }),
      });
      if (!stockRes.ok) {
        const err = await stockRes.json();
        throw new Error(err.error ?? '주가 데이터 조회 실패');
      }
      const stockData: StockData[] = await stockRes.json();
      setStockDataList(stockData);

      // Step 2: Claude 종목 평가
      setLoadingStep('analyzing');
      const analyzeRes = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ holdings, stockDataList: stockData }),
      });
      if (!analyzeRes.ok) {
        const err = await analyzeRes.json();
        throw new Error(err.error ?? '종목 분석 실패');
      }
      const evals: StockEvalResult[] = await analyzeRes.json();
      setEvaluations(Array.isArray(evals) ? evals : []);

      // Step 3: Claude 포트폴리오 비중 분석
      setLoadingStep('portfolio');
      const portRes = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ holdings, stockDataList: stockData, cashAmount }),
      });
      if (!portRes.ok) {
        const err = await portRes.json();
        throw new Error(err.error ?? '포트폴리오 분석 실패');
      }
      const portAnalysis: PortfolioAnalysisResult = await portRes.json();
      setPortfolioAnalysis(portAnalysis);

      setLoadingStep('done');
      setActiveTab('eval');
    } catch (e) {
      setError(e instanceof Error ? e.message : '분석 중 오류가 발생했습니다');
      setLoadingStep('idle');
    }
  };

  const handleDiscover = async () => {
    setDiscoveryLoading(true);
    setError(null);
    try {
      const discoverRes = await fetch('/api/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ holdings, stockDataList, cashAmount }),
      });
      if (!discoverRes.ok) {
        const err = await discoverRes.json();
        throw new Error(err.error ?? '저평가 발굴 실패');
      }
      const disc: DiscoveryResult = await discoverRes.json();
      setDiscovery(disc);
    } catch (e) {
      setError(e instanceof Error ? e.message : '저평가 발굴 중 오류가 발생했습니다');
    }
    setDiscoveryLoading(false);
  };

  const isDone = loadingStep === 'done';
  const isLoading = loadingStep !== 'idle' && loadingStep !== 'done';

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* 헤더 */}
      <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-base md:text-lg font-bold text-white">
              미국주식 AI 분석 대시보드
            </h1>
            <p className="text-xs text-slate-400 hidden sm:block">
              FMP + Claude AI 기반 가치투자
            </p>
          </div>
          {/* 최상위 모드 탭 */}
          <div className="flex bg-slate-700 rounded-lg p-1 gap-1">
            <button
              onClick={() => setMainMode('portfolio')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                mainMode === 'portfolio'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              포트폴리오
            </button>
            <button
              onClick={() => setMainMode('screen')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                mainMode === 'screen'
                  ? 'bg-purple-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              종목 스크리닝
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-4 md:py-6 space-y-4">
        {/* 종목 스크리닝 모드 */}
        {mainMode === 'screen' && <ScreeningTab />}

        {/* 포트폴리오 모드 */}
        {mainMode === 'portfolio' && <>
        <PortfolioInput
          holdings={holdings}
          setHoldings={setHoldings}
          cashAmount={cashAmount}
          setCashAmount={setCashAmount}
          onAnalyze={handleAnalyze}
          loading={isLoading}
          loadingStep={loadingStep}
        />

        {/* 오류 메시지 */}
        {error && (
          <div className="bg-red-900/40 border border-red-700 text-red-300 px-4 py-3 rounded-xl text-sm">
            <span className="font-bold">오류: </span>{error}
          </div>
        )}

        {/* 분석 결과 */}
        {isDone && (
          <div className="space-y-4">
            {/* 포트폴리오 요약 바 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3">
                <div className="text-xs text-slate-400 mb-1">총 평가액</div>
                <div className="text-lg font-bold text-white font-mono">
                  ${totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
              </div>
              <div className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3">
                <div className="text-xs text-slate-400 mb-1">총 손익</div>
                <div
                  className={`text-lg font-bold font-mono ${
                    totalGainLoss >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}
                >
                  {totalGainLoss >= 0 ? '+' : ''}$
                  {Math.abs(totalGainLoss).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
              </div>
              <div className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3">
                <div className="text-xs text-slate-400 mb-1">수익률</div>
                <div
                  className={`text-lg font-bold font-mono ${
                    totalGainLossPct >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}
                >
                  {totalGainLossPct >= 0 ? '+' : ''}
                  {totalGainLossPct.toFixed(1)}%
                </div>
              </div>
              <div className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3">
                <div className="text-xs text-slate-400 mb-1">포트폴리오 상태</div>
                <div
                  className={`text-lg font-bold ${
                    portfolioAnalysis?.health === 'good'
                      ? 'text-green-400'
                      : portfolioAnalysis?.health === 'fair'
                      ? 'text-yellow-400'
                      : 'text-red-400'
                  }`}
                >
                  {portfolioAnalysis?.health === 'good'
                    ? '● 양호'
                    : portfolioAnalysis?.health === 'fair'
                    ? '◑ 주의'
                    : portfolioAnalysis?.health === 'poor'
                    ? '○ 위험'
                    : '-'}
                </div>
              </div>
            </div>

            {/* 탭 */}
            <div className="flex border-b border-slate-700">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-400'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 종목 평가 탭 */}
            {activeTab === 'eval' && (
              <div className="space-y-4">
                <StockTable holdings={enrichedHoldings} />
                <p className="text-xs text-slate-500 text-center">
                  행을 클릭하면 한 줄 요약·리스크·매수 구간 상세가 펼쳐집니다
                </p>
              </div>
            )}

            {/* 비중 분석 탭 */}
            {activeTab === 'allocation' && (
              <div className="space-y-4">
                <AllocationPieChart
                  holdings={enrichedHoldings}
                  cashAmount={cashAmount}
                  totalValue={totalValue}
                />
                {portfolioAnalysis && (
                  <PortfolioHealthPanel analysis={portfolioAnalysis} />
                )}
              </div>
            )}

            {/* 저평가 발굴 탭 */}
            {activeTab === 'discovery' && (
              <DiscoveryPanel
                result={discovery}
                onDiscover={handleDiscover}
                loading={discoveryLoading}
              />
            )}
          </div>
        )}
        </>}
      </main>

      {/* 푸터 */}
      <footer className="mt-12 border-t border-slate-800 px-4 py-6 text-center text-xs text-slate-600">
        <p>이 대시보드는 투자 참고용입니다. 투자 판단의 최종 책임은 본인에게 있습니다.</p>
        <p className="mt-1">데이터 제공: Financial Modeling Prep · AI 분석: Anthropic Claude</p>
      </footer>
    </div>
  );
}
