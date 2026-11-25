/**
 * Deliverable 9.3 – In-App Notification Center with Unread/Read State
 */
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

interface NotificationRow {
  notification_id: string
  user_id: string
  notification_type: string
  message: string
  is_read: boolean
  created_at: string
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const TYPE_STYLES: Record<string, string> = {
  restock: 'bg-green-100 text-green-700',
  order_update: 'bg-blue-100 text-blue-700',
}

export default function NotificationsPage() {
  const { user } = useAuth()

  const [notifications, setNotifications] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState(false)

  const fetchNotifications = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError(null)

    try {
      const { data, error: err } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (err) throw err
      setNotifications((data as NotificationRow[]) ?? [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load notifications')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  async function handleMarkRead(notificationId: string) {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) =>
        n.notification_id === notificationId ? { ...n, is_read: true } : n,
      ),
    )
    try {
      const { error } = await supabase.rpc('mark_notification_read', {
        p_notification_id: notificationId,
      })
      if (error) throw error
    } catch {
      // Revert optimistic update on error
      setNotifications((prev) =>
        prev.map((n) =>
          n.notification_id === notificationId ? { ...n, is_read: false } : n,
        ),
      )
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true)
    try {
      const { error } = await supabase.rpc('mark_all_notifications_read')
      if (error) throw error
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    } catch (e: unknown) {
      alert(`Failed: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setMarkingAll(false)
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length

  if (loading) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Loading notifications...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-2">{error}</p>
        <button onClick={fetchNotifications} className="btn-secondary text-sm">
          Retry
        </button>
      </div>
    )
  }

  if (notifications.length === 0) {
    return (
      <div className="card text-center py-16 space-y-4">
        <span className="text-6xl">🔔</span>
        <h1 className="text-2xl font-bold text-hw-dark">No notifications yet</h1>
        <p className="text-gray-500 text-sm max-w-sm mx-auto">
          We'll notify you when items you're watching come back in stock or your
          orders are updated.
        </p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-hw-dark">Notifications</h1>
          {unreadCount > 0 && (
            <span className="bg-hw-red text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {unreadCount} unread
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            disabled={markingAll}
            onClick={handleMarkAllRead}
            className="btn-secondary text-xs px-3 py-1.5 disabled:opacity-50"
          >
            {markingAll ? 'Marking...' : 'Mark all as read'}
          </button>
        )}
      </div>

      {/* Notification list */}
      <div className="space-y-2">
        {notifications.map((n) => (
          <div
            key={n.notification_id}
            onClick={() => { if (!n.is_read) handleMarkRead(n.notification_id) }}
            className={`card p-4 cursor-pointer transition-all border-l-4 ${
              n.is_read
                ? 'border-l-gray-200 bg-white opacity-75'
                : 'border-l-hw-red bg-blue-50/30 shadow-sm'
            }`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !n.is_read) handleMarkRead(n.notification_id)
            }}
          >
            <div className="flex items-start gap-3">
              {/* Unread dot */}
              <div className="mt-1.5 flex-shrink-0">
                {!n.is_read ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-hw-red block" />
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full bg-transparent block" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      TYPE_STYLES[n.notification_type] ?? 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {n.notification_type.replace('_', ' ')}
                  </span>
                  <span className="text-xs text-gray-400">{timeAgo(n.created_at)}</span>
                  {n.is_read && (
                    <span className="text-xs text-gray-400">· Read</span>
                  )}
                </div>
                <p
                  className={`mt-1 text-sm leading-snug ${
                    n.is_read ? 'text-gray-500' : 'text-gray-800 font-semibold'
                  }`}
                >
                  {n.message}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
