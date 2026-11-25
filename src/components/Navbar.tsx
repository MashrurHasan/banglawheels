import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { SPRINT_LEVEL, isActive } from '../config/sprints'
import { useAuth } from '../features/auth/AuthContext'
import { useUnreadCount } from '../features/notifications/useUnreadCount'

/** Nav items with their gating deliverable ID */
const NAV_ITEMS = [
  { label: 'Shop',          to: '/products',       id: '2.1' },
  { label: 'Search',        to: '/search',         id: '2.2' },
  { label: 'Cart',          to: '/cart',           id: '4.1' },
  { label: 'Wishlist',      to: '/wishlist',       id: '8.1' },
  { label: 'Collections',   to: '/collections',    id: '10.1' },
  { label: 'Discover',      to: '/discover',       id: '11.1' },
  { label: 'Notifications', to: '/notifications',  id: '9.3' },
  { label: 'My Orders',     to: '/orders',         id: '7.1' },
]

const ADMIN_NAV_ITEMS = [
  { label: 'Categories',   to: '/admin/categories', id: '3.1' },
  { label: 'Products',     to: '/admin/products',   id: '3.2' },
  { label: 'Inventory',    to: '/admin/inventory',  id: '3.3' },
  { label: 'Orders',       to: '/admin/orders',     id: '6.1' },
  { label: 'Reviews',      to: '/admin/reviews',    id: '13.1' },
  { label: 'Metrics',      to: '/admin/metrics',    id: '13.2' },
]

export default function Navbar() {
  const { user, profile, role, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const unreadCount = useUnreadCount()

  const isAdmin = role === 'admin'
  const navItems = (isAdmin ? ADMIN_NAV_ITEMS : NAV_ITEMS).filter((item) => isActive(item.id))

  const displayName = profile?.full_name?.trim() || user?.email || 'User'

  async function handleLogout() {
    await signOut()
    setMobileMenuOpen(false)
    navigate('/')
  }

  return (
    <header className="bg-hw-dark text-white shadow-md sticky top-0 z-50">
      <div className="container mx-auto px-4 max-w-6xl flex items-center justify-between h-14">
        {/* Logo */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2 font-bold text-lg tracking-tight flex-shrink-0"
        >
          <span className="text-hw-yellow">🏎</span>
          <span className="text-white">Bangla</span>
          <span className="text-hw-red">Wheels</span>
          {isAdmin && (
            <span className="bg-hw-red text-white text-[10px] uppercase font-extrabold px-1.5 py-0.5 rounded tracking-wide ml-1">
              Admin
            </span>
          )}
        </Link>

        {/* Desktop Nav links – only show items whose sprint ≤ SPRINT_LEVEL */}
        <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive: a }) =>
                `px-3 py-1.5 rounded-md transition-colors ${
                  a
                    ? 'bg-hw-red text-white'
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`
              }
            >
              {item.to === '/notifications' ? (
                <span className="flex items-center gap-1.5">
                  <span>🔔</span>
                  <span>{item.label}</span>
                  {unreadCount > 0 && (
                    <span className="bg-hw-red text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </span>
              ) : (
                item.label
              )}
            </NavLink>
          ))}
        </nav>

        {/* Desktop Auth actions */}
        <div className="hidden md:flex items-center gap-3 text-sm">
          {!user ? (
            <>
              <Link to="/login" className="text-gray-300 hover:text-white px-2 py-1">
                Login
              </Link>
              <Link
                to="/register"
                className="btn-primary text-xs px-3 py-1.5 rounded-md bg-hw-red hover:bg-red-700"
              >
                Register
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {isActive('9.3') && !isAdmin && (
                <Link
                  to="/notifications"
                  className="relative p-1.5 text-gray-300 hover:text-white rounded-full hover:bg-gray-800 transition-colors mr-1"
                  title="Notifications"
                >
                  <span className="text-base">🔔</span>
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-hw-red text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
              )}

              <Link
                to={isAdmin ? '/admin/products' : '/profile'}
                className="text-gray-200 hover:text-white flex items-center gap-1.5 text-xs max-w-[160px] truncate"
                title={user.email ?? ''}
              >
                <span className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center font-bold text-[11px] text-hw-yellow flex-shrink-0">
                  {displayName.charAt(0).toUpperCase()}
                </span>
                <span className="truncate">{displayName}</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="text-xs text-gray-300 hover:text-white border border-gray-600 hover:border-red-500 hover:bg-red-900/40 px-2.5 py-1 rounded transition-colors"
              >
                Logout
              </button>
            </div>
          )}
        </div>

        {/* Mobile menu hamburger button */}
        <div className="flex md:hidden items-center gap-2">
          {user && isActive('9.3') && !isAdmin && (
            <Link
              to="/notifications"
              className="relative p-1 text-gray-300 hover:text-white rounded-full mr-1"
              title="Notifications"
            >
              <span className="text-sm">🔔</span>
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-hw-red text-white text-[9px] font-bold rounded-full min-w-[14px] h-3.5 flex items-center justify-center px-0.5">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          )}

          {user && (
            <span className="text-xs text-gray-300 truncate max-w-[110px]">
              {profile?.full_name?.split(' ')[0] || user.email?.split('@')[0]}
            </span>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="p-1.5 rounded-md text-gray-300 hover:text-white hover:bg-gray-800 focus:outline-none"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-800 bg-hw-dark px-4 pt-2 pb-4 space-y-2">
          <nav className="flex flex-col space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive: a }) =>
                  `px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    a
                      ? 'bg-hw-red text-white'
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                {item.to === '/notifications' ? (
                  <span className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span>🔔</span>
                      <span>{item.label}</span>
                    </span>
                    {unreadCount > 0 && (
                      <span className="bg-hw-red text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </span>
                ) : (
                  item.label
                )}
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-gray-800 pt-3 mt-2">
            {!user ? (
              <div className="flex flex-col gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2 text-sm text-gray-300 hover:text-white bg-gray-800 rounded-md"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2 text-sm font-semibold text-white bg-hw-red hover:bg-red-700 rounded-md"
                >
                  Register
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-gray-300 px-1">
                  <div className="truncate">
                    <span className="text-gray-400 block text-[10px] uppercase">Logged in as</span>
                    <span className="font-semibold text-white truncate block">{displayName}</span>
                    <span className="text-[11px] text-gray-400 block truncate">{user.email}</span>
                  </div>
                  {isAdmin ? (
                    <span className="bg-hw-red text-white text-[10px] font-bold px-2 py-0.5 rounded">
                      Admin
                    </span>
                  ) : (
                    <Link
                      to="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-xs text-hw-yellow hover:underline"
                    >
                      View Profile
                    </Link>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2 text-sm font-semibold text-red-300 hover:text-white bg-red-950/40 hover:bg-red-900 border border-red-800/60 rounded-md transition-colors"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sprint level indicator (dev only – remove in production) */}
      {import.meta.env.DEV && (
        <div className="bg-hw-yellow text-hw-dark text-xs text-center py-0.5 font-semibold">
          Sprint {SPRINT_LEVEL} demo mode active
        </div>
      )}
    </header>
  )
}
