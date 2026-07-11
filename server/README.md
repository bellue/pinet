# Pinet Server

Pinet의 Spring Boot API 서버입니다. KIS Open API 인증정보가 있으면 실제 국내주식 현재가를 제공하고, 없으면 데모 공급자로 실행됩니다.

## 실행

```bash
./gradlew bootRun
```

기본 주소는 `http://localhost:8080`입니다.

## KIS 실시간 현재가 활성화

인증정보를 코드나 Git에 저장하지 말고 실행 환경변수로 전달합니다.

```bash
export KIS_ENABLED=true
export KIS_APP_KEY="발급받은 앱키"
export KIS_APP_SECRET="발급받은 앱시크릿"
./gradlew bootRun
```

현재 구현은 KIS REST 현재가를 클라이언트에서 2초 간격으로 조회합니다. 체결 단위 스트리밍은 추후 KIS WebSocket 공급자로 확장합니다.

## API

```text
GET /api/v1/system/status
GET /api/v1/market/quotes/005930
GET /api/v1/market/quotes?symbols=005930,000660
GET /actuator/health
```

응답의 `source`가 `KIS`이면 실제 시세, `DEMO`이면 데모 시세입니다.

## 검증

```bash
./gradlew test
./gradlew build
```
