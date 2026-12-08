import { supabase } from '../../../lib/supabase'
import type { PaymentOrderInput, PaymentResult, PaymentStrategy } from './PaymentStrategy'

export class SslcommerzPayment implements PaymentStrategy {
    id = 'sslcommerz'
    label = 'Pay Online (SSLCommerz)'
    description = 'Pay by card or mobile banking (bKash, Nagad). Test mode.'

    async pay(_order: PaymentOrderInput): Promise<PaymentResult> {
        return { paymentMethod: 'SSLCOMMERZ', orderStatus: 'Pending' }
    }

    async startOnlinePayment(orderId: string): Promise<string> {
        const { data } = await supabase.auth.getSession()
        const token = data.session?.access_token
        if (!token) throw new Error('Please sign in again.')

        const res = await fetch('/api/payment-init', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ orderId }),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok || !json.url) {
            throw new Error(json.error || 'Could not start online payment.')
        }
        return json.url as string
    }
}