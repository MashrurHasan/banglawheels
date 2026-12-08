const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function handler(req: any, res: any) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

    const supaUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY
    const storeId = process.env.SSLCZ_STORE_ID
    const storePass = process.env.SSLCZ_STORE_PASSWORD
    if (!supaUrl || !serviceKey || !anonKey || !storeId || !storePass) {
        console.log('payment-init: missing env variables')
        return res.status(500).json({ error: 'Server not configured' })
    }

    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    const orderId = String(req.body?.orderId || '')
    if (!token || !UUID_RE.test(orderId)) return res.status(400).json({ error: 'Bad request' })

    try {
        // 1. Who is calling? Verify the user's login token.
        const userRes = await fetch(`${supaUrl}/auth/v1/user`, {
            headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
        })
        if (!userRes.ok) return res.status(401).json({ error: 'Not signed in' })
        const user = await userRes.json()

        // 2. Load the order and make sure it belongs to this user.
        const orderRes = await fetch(
            `${supaUrl}/rest/v1/orders?order_id=eq.${orderId}&select=order_id,user_id,total_amount,payment_method,paid_at`,
            { headers: { apikey: serviceKey } },
        )
        const rows = await orderRes.json()
        const order = Array.isArray(rows) ? rows[0] : null
        if (!order || order.user_id !== user.id) return res.status(404).json({ error: 'Order not found' })
        if (order.payment_method !== 'SSLCOMMERZ') return res.status(400).json({ error: 'Not an online order' })
        if (order.paid_at) return res.status(400).json({ error: 'Already paid' })

        // 3. Ask SSLCommerz (sandbox) for a payment page.
        const base = `https://${req.headers.host}`
        const params = new URLSearchParams({
            store_id: storeId,
            store_passwd: storePass,
            total_amount: Number(order.total_amount).toFixed(2),
            currency: 'BDT',
            tran_id: `BW${Date.now()}`,
            success_url: `${base}/api/payment-callback?result=success`,
            fail_url: `${base}/api/payment-callback?result=fail`,
            cancel_url: `${base}/api/payment-callback?result=cancel`,
            value_a: order.order_id,
            cus_name: 'BanglaWheels Customer',
            cus_email: user.email || 'customer@example.com',
            cus_add1: 'Dhaka',
            cus_city: 'Dhaka',
            cus_country: 'Bangladesh',
            cus_phone: '01700000000',
            shipping_method: 'NO',
            product_name: 'BanglaWheels order',
            product_category: 'Toys',
            product_profile: 'general',
        })

        const sslRes = await fetch('https://sandbox.sslcommerz.com/gwprocess/v4/api.php', {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: params,
        })
        const data = await sslRes.json()
        if (data.status !== 'SUCCESS' || !data.GatewayPageURL) {
            console.log('payment-init: sslcommerz failed', data.status, data.failedreason)
            return res.status(502).json({ error: 'Could not start payment' })
        }
        return res.status(200).json({ url: data.GatewayPageURL })
    } catch (err) {
        console.log('payment-init: error', err)
        return res.status(500).json({ error: 'Internal error' })
    }
}