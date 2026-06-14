import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { STOCK_DISCOVERY_SYSTEM } from '@/lib/prompts';
import { fetchScreenerCandidates } from '@/lib/fetchStockData';
import type { Holding, StockData, DiscoveryResult } from '@/types';

export const maxDuration = 180;

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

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

    const ownedTickers = holdings.map((h) => h.ticker);

    // FMP 스크리너로 후보 조회 (실패 시 내부 폴백 목록 사용)
    const candidates = await fetchScreenerCandidates(ownedTickers);
    const validCandidates = candidates
      .filter((c) => !c.error && c.price != null)
      .map((c) => ({
        ...c,
        valuation: {
          ...c.valuation,
          target_upside_pct:
            c.price && c.consensus_target
              ? +((c.consensus_target / c.price - 1) * 100).toFixed(1)
              : null,
        },
      }));

    const totalValue =
      holdings.reduce((sum, h) => {
        const sd = stockDataList.find((s) => s.ticker === h.ticker);
        return sum + (sd?.price ?? h.avgCost) * h.quantity;
      }, 0) + (cashAmount || 0);

    const portfolioSummary = {
      holdings: holdings.map((h) => {
        const sd = stockDataList.find((s) => s.ticker === h.ticker);
        const price = sd?.price ?? h.avgCost;
        return {
          ticker: h.ticker,
          name: sd?.name ?? h.ticker,
          sector: sd?.sector ?? '알수없음',
          pct: totalValue > 0 ? +((price * h.quantity) / totalValue * 100).toFixed(1) : 0,
        };
      }),
      cash_pct:
        totalValue > 0 ? +((cashAmount || 0) / totalValue * 100).toFixed(1) : 0,
    };

    const msg = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: STOCK_DISCOVERY_SYSTEM,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            portfolio: portfolioSummary,
            candidates: validCandidates,
          }),
        },
      ],
    });

    const text = msg.content[0].type === 'text' ? msg.content[0].text : '{}';
    const result = parseJson<DiscoveryResult>(text, {
      recommendations: [],
      rejected_as_trap: [],
      summary_one_line: '결과를 파싱할 수 없습니다',
    });

    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : '저평가 발굴 실패' },
      { status: 500 }
    );
  }
}
