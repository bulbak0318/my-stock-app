import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '미국주식 포트폴리오 분석',
  description: 'FMP + Claude AI 기반 가치투자 대시보드',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
