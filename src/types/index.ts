export interface Holding {
  ticker: string;
  quantity: number;
  avgCost: number;
}

export interface StockData {
  ticker: string;
  name: string;
  sector: string | null;
  price: number | null;
  high_52w: number | null;
  valuation: {
    forward_pe: number | null;
    peg: number | null;
    roe: number | null;
  };
  consensus_target: number | null;
  sentiment: null;
  error?: string;
}

export interface StockEvalResult {
  ticker: string;
  name: string;
  verdict: '저평가' | '적정' | '고평가' | '밸류트랩';
  conviction: 'high' | 'medium' | 'low';
  valuation: {
    forward_pe: number | null;
    peg: number | null;
    roe: number | null;
    target_upside_pct: number | null;
  };
  buy_zones: {
    first_buy: string;
    aggressive_buy: string;
    target_price: number;
  };
  is_value_trap: boolean;
  trap_reason: string | null;
  one_line: string;
  risks: string[];
}

export interface DiscoveryRecommendation {
  ticker: string;
  name: string;
  sector: string;
  verdict: string;
  conviction: string;
  fills_gap: boolean;
  gap_note: string;
  overlap_with_index: boolean;
  valuation: {
    forward_pe: number | null;
    peg: number | null;
    roe: number | null;
    target_upside_pct: number | null;
  };
  buy_zones: {
    first_buy: string;
    aggressive_buy: string;
    target_price: number;
  };
  why: string;
  risks: string[];
}

export interface DiscoveryResult {
  recommendations: DiscoveryRecommendation[];
  rejected_as_trap: {
    ticker: string;
    name: string;
    trap_reason: string;
  }[];
  summary_one_line: string;
}

export interface PortfolioFlag {
  type: string;
  ticker?: string;
  pct?: number;
  action?: string;
  detail?: string;
}

export interface PortfolioAnalysisResult {
  totals: {
    core_pct: number;
    satellite_pct: number;
    cash_pct: number;
    vs_target: {
      core: 'below' | 'above' | 'at';
      satellite: 'below' | 'above' | 'at';
      cash: 'below' | 'above' | 'at';
    };
  };
  sector_breakdown: {
    sector: string;
    pct: number;
    status: 'high' | 'ok' | 'low';
  }[];
  flags: PortfolioFlag[];
  advice: string[];
  health: 'good' | 'fair' | 'poor';
  summary_one_line: string;
}

export interface EnrichedHolding extends Holding {
  stockData?: StockData;
  evaluation?: StockEvalResult;
  currentValue: number | null;
  gainLoss: number | null;
  gainLossPct: number | null;
  weight: number | null;
}
