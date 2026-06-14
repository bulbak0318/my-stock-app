import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { STOCK_EVAL_SYSTEM } from '@/lib/prompts';
import type { StockData, Holding, StockEvalResult } from '@/types';

export const maxDuration = 120;

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function parseJson<T>(text: string, fallback: T): T {
  try {
    const trimmed = text.trim();
    const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/) ;
    return JSON.parse(match ? match[1].trim() : trimmed) as T;
  } catch {
    return fallback;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { holdings, stockDataList } = (await req.json()) as {
      holdings: Holding[];
      stockDataList: StockData[];
    };

    if (!stockDataList || stockDataList.length === 0) {
      return NextResponse.json({ error: '주가 데이터가 없습니다' }, { status: 400 });
    }

    // 현재가 + 평단 + 밸류지표를 합쳐 Claude에 전달
    const inputData = stockDataList.map((sd) => {
      const holding = holdings.find((h) => h.ticker === sd.ticker);
      const upside =
        sd.price && sd.consensus_target
          ? +((sd.consensus_target / sd.price - 1) * 100).toFixed(1)
          : null;
      return {
        ...sd,
        avg_cost: holding?.avgCost ?? null,
        quantity: holding?.quantity ?? null,
        valuation: {
          ...sd.valuation,
          target_upside_pct: upside,
        },
      };
    });

    const msg = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      system: STOCK_EVAL_SYSTEM,
      messages: [
        {
          role: 'user',
          content: `아래 종목 배열을 각각 평가하고 JSON 배열로 응답하세요:\n${JSON.stringify(inputData)}`,
        },
      ],
    });

    const text = msg.content[0].type === 'text' ? msg.content[0].text : '[]';
    const results = parseJson<StockEvalResult[]>(text, []);
    return NextResponse.json(results);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : '종목 분석 실패' },
      { status: 500 }
    );
  }
}
