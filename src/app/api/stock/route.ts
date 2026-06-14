import { NextRequest, NextResponse } from 'next/server';
import { fetchPortfolioData } from '@/lib/fetchStockData';

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { tickers } = await req.json();
    if (!Array.isArray(tickers) || tickers.length === 0) {
      return NextResponse.json({ error: '티커 목록이 필요합니다' }, { status: 400 });
    }
    const data = await fetchPortfolioData(tickers.map((t: string) => t.toUpperCase()));
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : '주가 데이터 조회 실패' },
      { status: 500 }
    );
  }
}
