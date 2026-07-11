# Pinet Server

Pinet의 Spring Boot API 서버입니다. 기본적으로 키가 필요 없는 네이버 금융 현재가를 사용하고, KIS Open API 인증정보가 있으면 KIS 공급자를 우선 사용합니다. 외부 시세 조회에 실패하면 데모 시세로 폴백합니다.

## 실행

```bash
./gradlew bootRun
```

기본 주소는 `http://localhost:8080`입니다.

별도 인증정보가 없어도 네이버 금융 현재가가 활성화됩니다. 네이버 응답의 권장 폴링 간격만큼 서버에서 캐시하며, 여러 종목은 한 번의 요청으로 조회합니다. NXT 시세가 제공되는 종목은 KRX보다 늦은 NXT 가격을 우선 사용하고 통합 거래량을 반환합니다. 장기 일봉·주봉·월봉은 2000년부터, 상장종목 검색은 KOSPI·KOSDAQ 전체 목록을 사용합니다. 네이버 금융 엔드포인트는 공식 오픈 API가 아니므로 응답 형식이 변경될 수 있습니다.

## KIS 실시간 현재가 활성화

인증정보를 코드나 Git에 저장하지 말고 실행 환경변수로 전달합니다.

```bash
export KIS_ENABLED=true
export KIS_APP_KEY="발급받은 앱키"
export KIS_APP_SECRET="발급받은 앱시크릿"
./gradlew bootRun
```

KIS를 활성화하면 네이버 대신 KIS REST 현재가를 사용합니다. 클라이언트는 백엔드를 2초 간격으로 조회하며, 체결 단위 스트리밍은 추후 KIS WebSocket 공급자로 확장합니다.

## OpenDART 공시 일정 보강

OpenDART 인증키가 있으면 KIND 일정에 없는 종목별 공시를 추가로 조회합니다. 인증키는 코드나 Git에 저장하지 않고 환경변수로 전달합니다.

```bash
export OPEN_DART_API_KEY="발급받은 40자리 인증키"
```

키가 비어 있으면 OpenDART 호출을 생략하고 KRX KIND와 관련 뉴스 기반 일정만 제공합니다.

## API

```text
GET /api/v1/system/status
GET /api/v1/market/quotes/005930
GET /api/v1/market/quotes?symbols=005930,000660
GET /api/v1/market/candles/005930?timeframe=day&from=2000-01-01
GET /api/v1/market/consensus/005930
GET /api/v1/market/signals/005930
GET /api/v1/stocks
GET /api/v1/stocks/search?q=삼성
GET /api/v1/stocks/top-market-cap?limit=50
GET /api/v1/stocks/005930
GET /api/v1/reports?symbols=005930,000660
GET /api/v1/reports/93991/original?symbol=005930
GET /api/v1/news?symbols=005930,000660&limit=5
GET /actuator/health
```

리포트 API는 종목별 최근 15일 목록을 페이지 순회해 모두 반환합니다. 응답의 `source`가 `KIS`, `NAVER`, `NAVER_NXT`이면 외부 현재가이고, `DEMO`이면 장애 폴백 시세입니다.

## 검증

```bash
./gradlew test
./gradlew build
```
