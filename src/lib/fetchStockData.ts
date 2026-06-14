import type { StockData } from '@/types';

// 2025년 9월 이후 신규 사용자는 stable API만 사용 가능
const FMP = 'https://financialmodelingprep.com/stable';

async function get<T>(path: string): Promise<T> {
  const key = process.env.FMP_API_KEY;
  if (!key) throw new Error('FMP_API_KEY 환경변수가 설정되지 않았습니다');
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${FMP}${path}${sep}apikey=${key}`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`FMP ${path} → ${res.status}: ${body.slice(0, 100)}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchStockData(ticker: string): Promise<StockData> {
  type QuoteItem = {
    price?: number;
    yearHigh?: number;
    name?: string;
  };
  type RatioItem = {
    priceToEarningsRatioTTM?: number;
    priceToEarningsGrowthRatioTTM?: number;
  };
  type MetricItem = {
    returnOnEquityTTM?: number;
  };
  type TargetItem = { targetConsensus?: number };
  type ProfileItem = { companyName?: string; sector?: string };

  const sym = `?symbol=${ticker}`;

  const [quoteArr, ratiosArr, metricsArr, targetArr, profileArr] = await Promise.all([
    get<QuoteItem[]>(`/quote${sym}`).catch(() => null),
    get<RatioItem[]>(`/ratios-ttm${sym}`).catch(() => null),
    get<MetricItem[]>(`/key-metrics-ttm${sym}`).catch(() => null),
    get<TargetItem[]>(`/price-target-consensus${sym}`).catch(() => null),
    get<ProfileItem[]>(`/profile${sym}`).catch(() => null),
  ]);

  const quote = quoteArr?.[0] ?? {};
  const ratios = ratiosArr?.[0] ?? {};
  const metrics = metricsArr?.[0] ?? {};
  const target = targetArr?.[0] ?? {};
  const profile = profileArr?.[0] ?? {};

  return {
    ticker,
    name: profile.companyName ?? quote.name ?? ticker,
    sector: profile.sector ?? null,
    price: quote.price ?? null,
    high_52w: quote.yearHigh ?? null,
    valuation: {
      forward_pe: ratios.priceToEarningsRatioTTM ?? null,
      peg: ratios.priceToEarningsGrowthRatioTTM ?? null,
      roe:
        metrics.returnOnEquityTTM != null
          ? +(metrics.returnOnEquityTTM * 100).toFixed(1)
          : null,
    },
    consensus_target: target.targetConsensus ?? null,
    sentiment: null,
  };
}

export async function fetchPortfolioData(tickers: string[]): Promise<StockData[]> {
  const out: StockData[] = [];
  for (const t of tickers) {
    try {
      out.push(await fetchStockData(t));
    } catch (e) {
      console.error(`fetchStockData(${t}) failed:`, e);
      out.push({
        ticker: t,
        name: t,
        sector: null,
        price: null,
        high_52w: null,
        valuation: { forward_pe: null, peg: null, roe: null },
        consensus_target: null,
        sentiment: null,
        error: String(e),
      });
    }
  }
  return out;
}

export async function fetchScreenerCandidates(
  excludeTickers: string[]
): Promise<StockData[]> {
  type ScreenerItem = { symbol?: string };

  try {
    // 새 stable API 스크리너
    const candidates = await get<ScreenerItem[]>(
      '/stock-screener?marketCapMoreThan=10000000000&country=US&isEtf=false&limit=50'
    );
    const symbols = candidates
      .map((c) => c.symbol)
      .filter((s): s is string => !!s && !excludeTickers.includes(s))
      .slice(0, 20);
    if (symbols.length > 0) return fetchPortfolioData(symbols);
    throw new Error('스크리너 결과 없음');
  } catch {
    // 폴백: 내장 대형주 목록
    const FALLBACK = [
      'BRK.B', 'JPM', 'BAC', 'WFC', 'GS',
      'XOM', 'CVX', 'JNJ', 'ABT', 'PFE', 'MRK', 'UNH',
      'PG', 'KO', 'PEP', 'WMT', 'COST', 'HD',
      'CAT', 'GE', 'HON', 'MMM',
      'VZ', 'T', 'DIS', 'NKE', 'MCD', 'SBUX',
    ].filter((t) => !excludeTickers.includes(t)).slice(0, 20);
    return fetchPortfolioData(FALLBACK);
  }
}
