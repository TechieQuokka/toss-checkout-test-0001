import { Hono } from 'hono';
import { cors } from 'hono/cors';

export interface Env {
    DB: D1Database;
    TOSS_SECRET_KEY: string;
}

const app = new Hono<{ Bindings: Env }>();

// 모든 도메인에서의 요청 허용 (테스트용)
app.use('*', cors());

// 1. 결제 준비 API: 클라이언트 IP 및 지역 정보 수집
app.post('/api/prepare', async (c) => {
    const { orderId, amount } = await c.req.json();
    
    // Cloudflare가 제공하는 요청 정보 (IP 및 지역)
    const clientIp = c.req.header('CF-Connecting-IP') || 'unknown';
    const cf = (c.req.raw as any).cf || {};
    const city = cf.city || 'unknown';
    const country = cf.country || 'unknown';

    try {
        await c.env.DB.prepare(
            "INSERT INTO payments (order_id, amount, status, client_ip, city, country) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(orderId, amount, 'READY', clientIp, city, country).run();

        console.log(`[Log] Payment prepared: ${orderId} from ${clientIp} (${city}, ${country})`);
        return c.json({ success: true, message: 'Payment info logged' });
    } catch (e: any) {
        return c.json({ success: false, error: e.message }, 500);
    }
});

// 2. 결제 승인 API: 토스 API 호출 및 DB 업데이트
app.post('/api/confirm', async (c) => {
    try {
        const { paymentKey, orderId, amount } = await c.req.json();
        console.log(`[Log] Confirming payment for orderId: ${orderId}, amount: ${amount}`);

        if (!c.env.TOSS_SECRET_KEY) {
            console.error('[Error] TOSS_SECRET_KEY is missing in environment variables');
            return c.json({ success: false, message: 'Server configuration error' }, 500);
        }

        // 토스 API 승인 요청 (Secret Key는 환경변수에서 가져옴)
        // Cloudflare Workers의 nodejs_compat 모드에서 Buffer 사용 가능 여부 재확인
        const encodedKey = btoa(c.env.TOSS_SECRET_KEY + ":");
        
        const response = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
            method: "POST",
            headers: {
                Authorization: `Basic ${encodedKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ paymentKey, orderId, amount }),
        });

        const result = await response.json() as any;
        console.log(`[Log] Toss API Response:`, result);

        if (response.ok) {
            // 성공 시 DB 업데이트
            await c.env.DB.prepare(
                "UPDATE payments SET payment_key = ?, status = 'SUCCESS', updated_at = datetime('now', 'localtime') WHERE order_id = ?"
            ).bind(paymentKey, orderId).run();
            
            return c.json({ success: true, data: result });
        } else {
            // 실패 시 사유 기록
            const failReason = result.message || 'Unknown error';
            await c.env.DB.prepare(
                "UPDATE payments SET status = 'FAIL', fail_reason = ?, updated_at = datetime('now', 'localtime') WHERE order_id = ?"
            ).bind(failReason, orderId).run();
            
            return c.json({ success: false, data: result }, 400);
        }
    } catch (e: any) {
        console.error(`[Fatal Error]`, e);
        return c.json({ success: false, error: e.message, stack: e.stack }, 500);
    }
});

// 3. 결제 로그 조회 API
app.get('/api/logs', async (c) => {
    const { results } = await c.env.DB.prepare(
        "SELECT * FROM payments ORDER BY created_at DESC LIMIT 50"
    ).all();
    return c.json(results);
});

export default app;
