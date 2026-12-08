export default async function handler(req: any, res: any) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (req.headers['x-webhook-secret'] !== process.env.WEBHOOK_SECRET) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const record = req.body?.record;
    if (!record?.user_id || !record?.message) return res.status(200).json({ skipped: true });

    const supaUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supaUrl || !serviceKey || !process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL) {
        console.log('send-email: missing env variables');
        return res.status(500).json({ error: 'Server not configured' });
    }

    try {
        const userRes = await fetch(`${supaUrl}/auth/v1/admin/users/${record.user_id}`, {
            headers: { apikey: serviceKey },
        });
        if (!userRes.ok) {
            console.log('send-email: user lookup failed', userRes.status);
            return res.status(502).json({ error: 'User lookup failed' });
        }
        const user = await userRes.json();
        const email = user?.email;
        if (!email) return res.status(200).json({ skipped: 'no email' });

        const safe = String(record.message)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'api-key': process.env.BREVO_API_KEY,
                'content-type': 'application/json',
                accept: 'application/json',
            },
            body: JSON.stringify({
                sender: { name: 'BanglaWheels', email: process.env.BREVO_SENDER_EMAIL },
                to: [{ email }],
                subject: 'BanglaWheels notification',
                htmlContent:
                    `<div style="font-family:Arial,sans-serif;max-width:480px">` +
                    `<h2>BanglaWheels</h2><p>${safe}</p>` +
                    `<p style="color:#888;font-size:12px">You received this because you have an account at banglawheels.vercel.app</p></div>`,
            }),
        });

        if (!brevoRes.ok) {
            console.log('send-email: brevo failed', brevoRes.status, await brevoRes.text());
            return res.status(502).json({ error: 'Email send failed' });
        }
        return res.status(200).json({ sent: true });
    } catch (err) {
        console.log('send-email: error', err);
        return res.status(500).json({ error: 'Internal error' });
    }
}