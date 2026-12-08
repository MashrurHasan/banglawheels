const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function redirect(res: any, url: string) {
    res.setHeader('Location', url)
    return res.status(303).end()
}

export default async function handler(req: any, res: any) {
    const base = `https://${req.headers.host}`
    const result = String(req.query?.result || '')
    const body = req.body || {}
    const orderId = String(body.value_a || '')
    const valId = String(body.val_id || '')

    // Customer failed or cancelled on the payment page
    if (result !== 'success') {
        return redirect(res, `${base}/orders?payment=${result === 'cancel' ? 'cancelled' : 'failed'}`)
    }

    const supaUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    const storeId = process.env.SSLCZ_STORE_ID
    const storePass = process.env.SSLCZ_STORE_PASSWORD
    if (!supaUrl || !serviceKey || !storeId || !storePass || !valId || !UUID_RE.test(orderId)) {
        console.log('payment-callback: bad request or missing env')
        return redirect(res, `${base}/orders?payment=failed`)
    }

    try {
        // 1. Never trust the browser redirect: ask SSLCommerz to confirm the payment.
        const q = new URLSearchParams({
            val_id: valId,
            store_id: storeId,
            store_passwd: storePass,
            format: 'json',
        })
        const vRes = await fetch(
            `https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php?${q.toString()}`,
        )
        const v = await vRes.json()
        const valid = v.status === 'VALID' || v.status === 'VALIDATED'
        if (!valid) {
            console.log('payment-callback: validation status', v.status)
            return redirect(res, `${base}/orders?payment=failed`)
        }

        // 2. Check the confirmed payment matches our order and amount.
        const orderRes = await fetch(
            `${supaUrl}/rest/v1/orders?order_id=eq.${orderId}&select=order_id,total_amount,payment_method,paid_at`,
            { headers: { apikey: serviceKey } },
        )
        const rows = await orderRes.json()
        const order = Array.isArray(rows) ? rows[0] : null
        if (!order || order.payment_method !== 'SSLCOMMERZ') {
            return redirect(res, `${base}/orders?payment=failed`)
        }
        if (order.paid_at) return redirect(res, `${base}/orders?payment=success`)

        const amountOk = Math.abs(Number(v.amount) - Number(order.total_amount)) < 0.01
        const orderOk = !v.value_a || v.value_a === orderId
        if (!amountOk || !orderOk) {
            console.log('payment-callback: mismatch', v.amount, order.total_amount)
            return redirect(res, `${base}/orders?payment=failed`)
        }

        // 3. Mark the order as paid online.
        const upd = await fetch(
            `${supaUrl}/rest/v1/orders?order_id=eq.${orderId}&paid_at=is.null`,
            {
                method: 'PATCH',
                headers: {
                    apikey: serviceKey,
                    'content-type': 'application/json',
                    Prefer: 'return=minimal',
                },
                body: JSON.stringify({
                    paid_at: new Date().toISOString(),
                    payment_reference: String(v.val_id || valId),
                }),
            },
        )
        if (!upd.ok) {
            console.log('payment-callback: update failed', upd.status, await upd.text())
            return redirect(res, `${base}/orders?payment=failed`)
        }
        return redirect(res, `${base}/orders?payment=success`)
    } catch (err) {
        console.log('payment-callback: error', err)
        return redirect(res, `${base}/orders?payment=failed`)
    }
}