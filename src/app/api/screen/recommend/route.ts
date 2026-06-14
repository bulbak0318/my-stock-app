import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

export const maxDuration = 60;

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM = `당신은 가치투자 전문 애널리스트입니다.
사용자가 선택한 유니버스(S&P500 / Nasdaq100 / 전체)에서 종목을 스크리닝할 최적 필터 값을 추천합니다.
장기·적립식 가치투자 관점으로 추천하되, 밸류트랩·과열 섹터 경계를 잊지 마세요.

[출력] 반드시 아래 JSON만 응답. 텍스트·마크다운 금지.
{
  "per_max": 숫자(0=무제한),
  "peg_max": 숫자(0=무제한),
  "roe_min": 숫자(0=무제한),
  "sector": "섹터명 또는 빈 문자열(전체)",
  "upside_min": 숫자(0=무제한),
  "market_cap_min": 숫자(B$ 단위, 예: 10),
  "strategy": "전략 이름 (예: 성장 대비 저평가 우량주)",
  "reason": "추천 이유 2~3문장. 현재 시장 환경·밸류에이션 논리 포함."
}`;

function parseJson<T>(text: string, fallback: T): T {
  try {
    const m = text.trim().match(/```(?:json)?\s*([\s\S]*?)```/);
    return JSON.parse(m ? m[1].trim() : text.trim()) as T;
  } catch {
    return fallback;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { universe } = await req.json() as { universe: string };

    const universeLabel =
      universe === 'sp500' ? 'S&P 500'
      : universe === 'nasdaq100' ? 'Nasdaq 100 (QQQ)'
      : 'S&P 500 + Nasdaq 100 전체';

    const msg = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: `유니버스: ${universeLabel}\n현재 시장 환경(고금리 후 안정화 국면, AI·반도체 섹터 고평가 논쟁 중)을 고려해 최적 스크리닝 필터를 추천해줘.`,
      }],
    });

    const text = msg.content[0].type === 'text' ? msg.content[0].text : '{}';
    const result = parseJson(text, {
      per_max: 25, peg_max: 1.5, roe_min: 12,
      sector: '', upside_min: 10, market_cap_min: 10,
      strategy: '가치+품질 복합 전략',
      reason: '추천값을 불러오지 못했습니다. 기본값을 적용했습니다.',
    });

    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'AI 추천 실패' },
      { status: 500 }
    );
  }
}
