import { useEffect, useRef, useState } from 'react'

type ChatMessage = { role: 'user' | 'assistant'; content: string }

const GREETING: ChatMessage = {
    role: 'assistant',
    content:
        "Hi! I'm the BanglaWheels assistant. New to Hot Wheels? Tell me what kind of cars you like and I'll help you find one.",
}

const SUGGESTIONS = [
    "I'm new to Hot Wheels",
    'Show me race cars',
    'I need a gift for a kid',
]

export default function ChatWidget() {
    const [open, setOpen] = useState(false)
    const [messages, setMessages] = useState<ChatMessage[]>([GREETING])
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const endRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, loading, open])

    async function send(text: string) {
        const content = text.trim()
        if (!content || loading) return
        const next: ChatMessage[] = [...messages, { role: 'user', content }]
        setMessages(next)
        setInput('')
        setLoading(true)
        try {
            // The greeting is only for the screen; it is not sent to the API.
            const payload = next.filter((m) => m !== GREETING)
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: payload }),
            })
            const data = (await res.json().catch(() => ({}))) as {
                reply?: string
                error?: string
            }
            const reply = data.reply
            if (!res.ok || !reply) throw new Error(data.error ?? 'Request failed')
            setMessages((prev) => [...prev, { role: 'assistant', content: reply }])
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    content: 'Sorry, I could not answer right now. Please try again in a moment.',
                },
            ])
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
            {open && (
                <div className="flex h-[28rem] w-[20rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
                    <div className="flex items-center justify-between bg-red-600 px-4 py-3 text-white">
                        <div>
                            <p className="text-sm font-bold">Car Finder</p>
                            <p className="text-xs opacity-90">Chat to find the right car</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Close chat"
                            className="text-xl leading-none"
                        >
                            ×
                        </button>
                    </div>

                    <div className="flex-1 space-y-2 overflow-y-auto bg-gray-50 p-3">
                        {messages.map((m, i) => (
                            <div
                                key={i}
                                className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
                            >
                                <div
                                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.role === 'user'
                                            ? 'bg-red-600 text-white'
                                            : 'bg-white text-gray-800 shadow-sm'
                                        }`}
                                >
                                    {m.content}
                                </div>
                            </div>
                        ))}

                        {messages.length === 1 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {SUGGESTIONS.map((s) => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => void send(s)}
                                        className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs text-red-700 hover:bg-red-50"
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        )}

                        {loading && (
                            <div className="flex justify-start">
                                <div className="rounded-2xl bg-white px-3 py-2 text-sm text-gray-500 shadow-sm">
                                    Thinking...
                                </div>
                            </div>
                        )}
                        <div ref={endRef} />
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault()
                            void send(input)
                        }}
                        className="flex gap-2 border-t border-gray-200 bg-white p-2"
                    >
                        <input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            maxLength={500}
                            placeholder="Type your message..."
                            className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-red-500"
                        />
                        <button
                            type="submit"
                            disabled={loading || !input.trim()}
                            className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            Send
                        </button>
                    </form>
                </div>
            )}

            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className="rounded-full bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-red-700"
            >
                {open ? 'Close' : '💬 Need help?'}
            </button>
        </div>
    )
}