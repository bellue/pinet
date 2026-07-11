# Pinet Client

Pinet의 Next.js 웹 클라이언트입니다. Spring API가 연결되지 않은 환경에서는 현실적인 목 데이터를 사용합니다.

## 실행

```bash
pnpm install
pnpm dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 엽니다.

## 환경변수

```bash
cp .env.example .env.local
```

`NEXT_PUBLIC_API_BASE_URL`을 비워 두면 목 API가 사용됩니다.

## 명령어

```bash
pnpm lint
pnpm build
pnpm dev
```

## 주요 경로

- `/` 시장 대시보드
- `/stocks/005930` 종목 상세
- `/reports` 증권사 리포트
- `/news` 뉴스 및 투자 일정
- `/compare` 종목 비교
- `/watchlist` 관심 종목
