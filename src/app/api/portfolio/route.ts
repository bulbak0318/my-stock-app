import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { PORTFOLIO_ALLOC_SYSTEM } from '@/lib/prompts';
import type { Holding, StockData, PortfolioAnalysisResult } from '@/types';

export const maxDuration = 120;

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const CORE_TICKERS = new Set([
  'VOO', 'SPY', 'VTI', 'QQQ', 'IVV', 'ITOT', 'SCHB', 'VT',
  'VEA', 'VXUS', 'VWO', 'BND', 'AGG', 'SGOV', 'SHV', 'BIL',
  'GLD', 'IAU', 'QQQI', 'JEPI', 'JEPQ',
]);

function parseJson<T>(text: string, fallback: T): T {
  try {
    const trimmed = text.trim();
    const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
    return JSON.parse(match ? match[1].trim() : trimmed) as T;
  } catch {
    return fallback;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { holdings, stockDataList, cashAmount } = (await req.json()) as {
      holdings: Holding[];
      stockDataList: StockData[];
      cashAmount: number;
    };

    const totalValue =
      holdings.reduce((sum, h) => {
        const sd = stockDataList.find((s) => s.ticker === h.ticker);
        const price = sd?.price ?? h.avgCost;
        return sum + price * h.quantity;
      }, 0) + (cashAmount || 0);

    const portfolioPayload = {
      holdings: holdings.map((h) => {
        const sd = stockDataList.find((s) => s.ticker === h.ticker);
        const price = sd?.price ?? h.avgCost;
        const value = price * h.quantity;
        const pct = totalValue > 0 ? +(value / totalValue * 100).toFixed(1) : 0;
        return {
          ticker: h.ticker,
          name: sd?.name ?? h.ticker,
          sector: sd?.sector ?? '알수없음',
          type: CORE_TICKERS.has(h.ticker) ? 'core' : 'satellite',
          quantity: h.quantity,
          avg_cost: h.avgCost,
          current_price: price,
          current_value: +value.toFixed(2),
          pct,
          gain_loss_pct:
            h.avgCost > 0
              ? +((price - h.avgCost) / h.avgCost * 100).toFixed(1)
              : 0,
        };
      }),
      cash: {
        value: cashAmount || 0,
        pct: totalValue > 0 ? +((cashAmount || 0) / totalValue * 100).toFixed(1) : 0,
      },
      total_value: +totalValue.toFixed(2),
      targets: { core_pct: 40, satellite_pct: 38, cash_pct: 20 },
      core_ticker: 'VOO',
      single_stock_watch: 10,
      single_stock_trim: 13,
      rebalance_period_months: 3,
    };

    const msg = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: PORTFOLIO_ALLOC_SYSTEM,
      messages: [
        {
          role: 'user',
          content: JSON.stringify(portfolioPayload),
        },
      ],
    });

    const text = msg.content[0].type === 'text' ? msg.content[0].text : '{}';
    const result = parseJson<PortfolioAnalysisResult>(text, {
      totals: { core_pct: 0, satellite_pct: 0, cash_pct: 0, vs_target: { core: 'at', satellite: 'at', cash: 'at' } },
      sector_breakdown: [],
      flags: [],
      advice: [],
      health: 'fair',
      summary_one_line: '분석 결과를 파싱할 수 없습니다',
    });

    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : '포트폴리오 분석 실패' },
      { status: 500 }
    );
  }
}
