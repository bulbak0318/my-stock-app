import { NextRequest, NextResponse } from 'next/server';
import { fetchPortfolioData } from '@/lib/fetchStockData';
import type { StockData } from '@/types';

export const maxDuration = 120;

const FMP = 'https://financialmodelingprep.com/stable';

// Nasdaq-100 구성종목 (2025년 기준, QQQ 추적)
const NASDAQ100 = new Set([
  'AAPL','MSFT','NVDA','AMZN','META','TSLA','GOOGL','GOOG',
  'AVGO','COST','NFLX','AMD','ASML','ADBE','AZN','QCOM',
  'SBUX','INTU','AMAT','ISRG','BKNG','MU','PANW','ADI',
  'GILD','MDLZ','REGN','VRTX','KLAC','CTAS','CDNS','CRWD',
  'MRVL','LRCX','ORLY','CSX','MELI','ABNB','WDAY','SNPS',
  'MAR','FTNT','AEP','KDP','CPRT','IDXX','ROST','DXCM',
  'CEG','ROP','ODFL','GEHC','EXC','MNST','ON','PCAR',
  'CTSH','FAST','BIIB','XEL','CHTR','VRSK','TEAM','BKR',
  'EA','ANSS','DDOG','ZS','NXPI','DLTR','AMGN','PAYX',
  'MCHP','PDD','TTD','ARM','DASH','APP','PYPL','ADSK',
  'FSLR','LULU','TMUS','MRNA','SMCI','SIRI','ILMN','ALGN',
  'CDW','TTWO','GFS','CSGP','FANG','ACGL','GMAB','IDXX',
  'TTD','GEHC','ODFL','FAST','ROST','CPRT',
]);

async function getSp500Tickers(key: string): Promise<Set<string>> {
  try {
    const res = await fetch(`${FMP}/sp500-constituent?apikey=${key}`, {
      next: { revalidate: 86400 }, // 24시간 캐시
    });
    if (!res.ok) throw new Error('sp500 constituent 실패');
    const data = await res.json() as { symbol?: string }[];
    const tickers = data.map((d) => d.symbol).filter((s): s is string => !!s);
    return new Set(tickers);
  } catch {
    return new Set(); // 실패 시 빈 셋 → 스크리너만 사용
  }
}

async function runScreener(
  key: string,
  params: {
    per_max?: number;
    sector?: string;
    market_cap_min?: number;
    limit?: number;
  }
): Promise<string[]> {
  const qs = new URLSearchParams({
    country: 'US',
    isEtf: 'false',
    limit: String(params.limit ?? 200),
    apikey: key,
  });
  if (params.per_max && params.per_max > 0)
    qs.set('priceEarningsRatioLowerThan', String(params.per_max));
  if (params.sector) qs.set('sector', params.sector);
  if (params.market_cap_min)
    qs.set('marketCapMoreThan', String(params.market_cap_min));

  try {
    const res = await fetch(`${FMP}/stock-screener?${qs.toString()}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const data = await res.json() as { symbol?: string }[];
    return data.map((d) => d.symbol).filter((s): s is string => !!s);
  } catch {
    return [];
  }
}

export interface FilterParams {
  universe: 'sp500' | 'nasdaq100' | 'both';
  per_max: number;
  peg_max: number;
  roe_min: number;
  sector: string;
  upside_min: number;
  market_cap_min: number;
}

export async function POST(req: NextRequest) {
  try {
    const key = process.env.FMP_API_KEY;
    if (!key) return NextResponse.json({ error: 'FMP_API_KEY 없음' }, { status: 500 });

    const body = (await req.json()) as FilterParams;
    const {
      universe,
      per_max,
      peg_max,
      roe_min,
      sector,
      upside_min,
      market_cap_min,
    } = body;

    // Step 1: 유니버스 구성종목 가져오기
    let universeTickers: Set<string>;
    if (universe === 'nasdaq100') {
      universeTickers = NASDAQ100;
    } else if (universe === 'sp500') {
      universeTickers = await getSp500Tickers(key);
      if (universeTickers.size === 0) {
        return NextResponse.json({ error: 'S&P 500 구성종목 조회 실패. FMP API 한도를 확인하세요.' }, { status: 502 });
      }
    } else {
      // both
      const sp500 = await getSp500Tickers(key);
      universeTickers = new Set([...sp500, ...NASDAQ100]);
    }

    // Step 2: FMP 스크리너로 후보 선별
    const screenerResults = await runScreener(key, {
      per_max: per_max > 0 ? per_max : undefined,
      sector: sector || undefined,
      market_cap_min: market_cap_min > 0 ? market_cap_min * 1_000_000_000 : 1_000_000_000,
      limit: 300,
    });

    // Step 3: 유니버스 교집합 (스크리너 결과가 없으면 유니버스 전체 사용)
    let candidates: string[];
    if (screenerResults.length > 0) {
      candidates = screenerResults.filter((t) => universeTickers.has(t));
    } else {
      candidates = [...universeTickers];
    }

    if (candidates.length === 0) {
      return NextResponse.json({ results: [], total: 0, message: '조건에 맞는 종목이 없습니다' });
    }

    // Step 4: 최대 50개 상세 데이터 조회 (PEG/ROE/upside 필터는 데이터 받은 뒤 적용)
    const fetchCount = Math.min(candidates.length, 50);
    const stockData: StockData[] = await fetchPortfolioData(candidates.slice(0, fetchCount));

    // Step 5: PEG / ROE / upside 필터 (클라이언트 사이드)
    const filtered = stockData.filter((sd) => {
      if (sd.error || sd.price == null) return false;
      if (peg_max > 0 && sd.valuation.peg != null && sd.valuation.peg > peg_max) return false;
      if (roe_min > 0 && sd.valuation.roe != null && sd.valuation.roe < roe_min) return false;
      if (upside_min > 0 && sd.consensus_target != null && sd.price != null) {
        const upside = (sd.consensus_target / sd.price - 1) * 100;
        if (upside < upside_min) return false;
      }
      return true;
    });

    return NextResponse.json({
      results: filtered.slice(0, 30),
      total: filtered.length,
      universe_count: universeTickers.size,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : '스크리닝 실패' },
      { status: 500 }
    );
  }
}
