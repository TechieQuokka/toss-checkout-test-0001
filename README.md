# Toss Checkout Test (Cloudflare Workers + D1)

Cloudflare Workers(Backend)와 Pages(Frontend)를 이용한 토스 결제 연동 테스트 프로젝트입니다.

## 주요 기능
- **토스 결제 연동**: 100원, 101원, 102원 결제 시연.
- **D1 Database 로그**: 결제 내역(status, amount 등) 및 요청자 정보(IP, City, Country) 저장.
- **Node.js Compatibility**: Hono 프레임워크 기반의 Worker 백엔드.

## 구조
- `/frontend`: Cloudflare Pages로 배포되는 정적 HTML/JS.
- `/backend`: Cloudflare Workers (Hono + D1).

## 설정 방법

### 1. Backend 설정
1. `backend/wrangler.toml`의 `database_id`를 본인의 D1 ID로 변경하세요.
2. `backend` 폴더에서 환경변수를 설정하세요:
   ```bash
   npx wrangler secret put TOSS_SECRET_KEY
   ```

### 2. Frontend 설정
1. `frontend/index.html`과 `success.html`의 `BACKEND_URL`을 본인의 Worker 주소로 변경하세요.
2. `frontend/index.html`의 `clientKey`를 본인의 테스트 클라이언트 키로 변경하세요.

## 라이선스
MIT
