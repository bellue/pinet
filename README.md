# Pinet

실시간 주식 시세와 증권사별 투자의견 및 목표가를 한곳에서 확인하는 투자 정보 서비스입니다.

## 주요 기능

- 종목 검색 및 실시간 시세 조회
- 실시간 캔들 차트와 거래량 표시
- 증권사별 투자의견과 목표가 비교
- 목표가 평균, 최고가, 최저가 및 상승 여력 제공
- 기술 지표 기반 AI 참고 신호와 판단 근거 제공
- 실적 발표, 배당, 공시 및 주요 뉴스 타임라인
- 최대 3개 종목 비교
- 관심 종목 관리

## 저장소 구조

```text
pinet/
├── client/    Next.js 기반 웹 클라이언트
└── server/    Spring Boot 기반 API 서버
```

## 기술 스택

### Client

- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui
- TanStack Query
- Lightweight Charts

### Server

- Java
- Spring Boot
- Spring Security
- Spring Data JPA
- MySQL
- Redis
- WebSocket

## 상태

웹 클라이언트 MVP와 Spring Boot 현재가 API가 구현됐습니다. KIS 인증정보가 있으면 실제 국내주식 현재가를, 없으면 데모 시세를 2초 간격으로 갱신합니다.
