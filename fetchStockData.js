// fetchStockData.js
// FMP에서 한 종목의 가격·밸류·목표가·섹터를 가져와
// 우리 Claude 두뇌(01 종목평가)가 먹는 JSON 형태로 가공합니다.
//
// 사용: const data = await fetchStockData("NVDA");
// 환경변수 FMP_API_KEY 필요 (.env). 절대 프론트엔드에 노출 금지.

const FMP = "https://financialmodelingprep.com/api/v3";
const KEY = process.env.FMP_API_KEY;

async function get(path) {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${FMP}${path}${sep}apikey=${KEY}`);
  if (!res.ok) throw new Error(`FMP ${path} -> ${res.status}`);
  return res.json();
}

export async function fetchStockData(ticker) {
  // 병렬 호출로 속도 ↑ (무료 티어 호출수 아끼려 필요한 것만)
  const [quoteArr, ratiosArr, targetObj, profileArr] = await Promise.all([
    get(`/quote/${ticker}`),
    get(`/ratios-ttm/${ticker}`),
    get(`/price-target-consensus/${ticker}`).catch(() => null), // 일부 종목 없음
    get(`/profile/${ticker}`),
  ]);

  const quote = quoteArr?.[0] || {};
  const ratios = ratiosArr?.[0] || {};
  const profile = profileArr?.[0] || {};

  // Claude 01 프롬프트가 먹는 형태로 가공
  return {
    ticker,
    name: profile.companyName ?? ticker,
    sector: profile.sector ?? null,
    price: quote.price ?? null,
    high_52w: quote.yearHigh ?? null,
    valuation: {
      forward_pe: ratios.priceEarningsRatioTTM ?? null, // 주의: TTM PER (Fwd 아님)
      peg: ratios.priceEarningsToGrowthRatioTTM ?? null,
      roe: ratios.returnOnEquityTTM != null
        ? +(ratios.returnOnEquityTTM * 100).toFixed(1) : null,
    },
    consensus_target: targetObj?.targetConsensus ?? null,
    // sentiment는 나중에 레딧/디시 모듈에서 채움
    sentiment: null,
  };
}

// 여러 종목 한 번에 (보유 포트폴리오용)
export async function fetchPortfolioData(tickers) {
  const out = [];
  for (const t of tickers) {
    try { out.push(await fetchStockData(t)); }
    catch (e) { out.push({ ticker: t, error: String(e) }); }
  }
  return out;
}
