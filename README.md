# 미국주식 포트폴리오 분석 대시보드

FMP(Financial Modeling Prep) + Anthropic Claude AI를 활용한 가치투자 포트폴리오 분석 웹 앱입니다.

## 주요 기능

- **종목 평가**: 보유 종목의 현재가·PEG·ROE·목표가를 자동 조회하고 Claude AI가 저평가/적정/고평가/밸류트랩으로 평가
- **비중 분석**: 파이차트로 비중 시각화 + 집중도 경고(10%/13%/15% 기준) + AI 조언
- **저평가 발굴**: FMP 스크리너로 대형주 후보 선별 → Claude가 진짜 저평가만 추천
- **반응형 디자인**: 모바일·태블릿·데스크탑 모두 지원

## 사전 준비

### API 키 발급

1. **FMP API 키** (주가 데이터)
   - [https://financialmodelingprep.com/](https://financialmodelingprep.com/) 가입 후 대시보드에서 발급
   - 무료 티어로도 기본 기능 사용 가능

2. **Anthropic API 키** (AI 분석)
   - [https://console.anthropic.com/](https://console.anthropic.com/) 에서 발급

## 설치 및 실행

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경변수 설정

프로젝트 루트에 `.env.local` 파일을 생성하고 API 키를 입력합니다:

```bash
# .env.local 예시
FMP_API_KEY=여기에_FMP_API_키_입력
ANTHROPIC_API_KEY=여기에_Anthropic_API_키_입력
```

> ⚠️ `.env.local`은 절대 깃허브에 올리지 마세요. `.gitignore`에 이미 포함되어 있습니다.

### 3. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000) 접속

### 4. 프로덕션 빌드 (선택)

```bash
npm run build
npm start
```

## 사용 방법

1. **종목 입력**: 보유 종목의 티커(예: NVDA)·수량·평단가를 입력합니다
2. **현금 입력**: 현금·SGOV 등 단기채 보유액을 달러로 입력합니다
3. **분석 시작**: 버튼을 클릭하면 3단계 분석이 순서대로 실행됩니다
   - FMP에서 주가·밸류지표 조회 (약 5~15초)
   - Claude Haiku로 종목 평가 (약 10~20초)
   - Claude Sonnet으로 비중 분석 (약 10~20초)
4. **결과 확인**:
   - **종목 평가 탭**: 각 종목의 AI 평가 / 행 클릭 시 상세 정보
   - **비중 분석 탭**: 파이차트 + 집중도 경고 + AI 조언
   - **저평가 발굴 탭**: "발굴 시작" 버튼으로 별도 실행

## 주의사항

- 이 앱은 **투자 참고용**입니다. 투자 판단의 최종 책임은 본인에게 있습니다.
- FMP 무료 티어는 일부 데이터가 제한되거나 지연될 수 있습니다.
- 저평가 발굴 기능은 FMP 스크리너가 무료 티어에서 제한될 경우 내장 대형주 목록으로 대체됩니다.
- Claude API 호출 비용이 발생합니다 (분석 1회 기준 약 $0.01~0.05 수준).

## 기술 스택

| 항목 | 기술 |
|------|------|
| 프레임워크 | Next.js 15 (App Router) |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS |
| 차트 | Recharts |
| AI | Anthropic Claude (Haiku + Sonnet) |
| 데이터 | Financial Modeling Prep API |
