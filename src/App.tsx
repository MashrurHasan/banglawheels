import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import { isActive, sprintOf } from './config/sprints'
import { AuthProvider } from './features/auth/AuthContext'
import ProtectedRoute from './features/auth/ProtectedRoute'

// Sprint 1 – always visible
import CatalogPage      from './features/catalog/CatalogPage'
import ProductDetailPage from './features/catalog/ProductDetailPage'
import SearchPage        from './features/catalog/SearchPage'
import LoginPage         from './features/auth/LoginPage'
import RegisterPage      from './features/auth/RegisterPage'
import ProfilePage       from './features/auth/ProfilePage'
import AdminCategoryPage from './features/admin-catalog/AdminCategoryPage'
import AdminProductPage  from './features/admin-catalog/AdminProductPage'
import AdminInventoryPage from './features/admin-catalog/AdminInventoryPage'

// Sprint 2
import CartPage          from './features/cart/CartPage'
import CheckoutPage      from './features/checkout/CheckoutPage'
import OrderSuccessPage  from './features/checkout/OrderSuccessPage'
import AdminOrdersPage   from './features/admin-orders/AdminOrdersPage'
import OrderHistoryPage  from './features/orders/OrderHistoryPage'

// Sprint 3
import WishlistPage      from './features/wishlist/WishlistPage'
import NotificationsPage from './features/notifications/NotificationsPage'
import CollectionPage    from './features/collection/CollectionPage'

// Sprint 4
import DiscoveryFeedPage    from './features/discovery/DiscoveryFeedPage'
import ShowcaseProfilePage  from './features/discovery/ShowcaseProfilePage'
import ReviewSubmitPage     from './features/review-submit/ReviewSubmitPage'
import ReviewsPage          from './features/reviews/ReviewsPage'
import AdminReviewsPage     from './features/reviews/AdminReviewsPage'
import AdminMetricsPage     from './features/admin-metrics/AdminMetricsPage'

import ComingSoonPage from './components/ComingSoonPage'
import NotFoundPage   from './components/NotFoundPage'
import ChatWidget     from './features/chatbot/ChatWidget'

function SprintRoute({
  id,
  element,
}: {
  id: string
  element: React.ReactElement
}) {
  if (!isActive(id)) {
    return <ComingSoonPage sprint={sprintOf(id)} />
  }
  return element
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            {/* ── Sprint 1 ── */}
            <Route index element={<CatalogPage />} />
            <Route path="products" element={<CatalogPage />} />
            <Route path="products/:id" element={<ProductDetailPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route
              path="profile"
              element={
                <ProtectedRoute requiredRole="buyer">
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* ── Admin routes (role: admin) ── */}
            <Route
              path="admin/categories"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminCategoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/products"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminProductPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/inventory"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminInventoryPage />
                </ProtectedRoute>
              }
            />

            {/* ── Sprint 2 ── */}
            <Route
              path="cart"
              element={
                <SprintRoute
                  id="4.1"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <CartPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="checkout"
              element={
                <SprintRoute
                  id="5.1"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <CheckoutPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="checkout/success"
              element={
                <SprintRoute
                  id="5.2"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <OrderSuccessPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="admin/orders"
              element={
                <SprintRoute
                  id="6.1"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminOrdersPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="orders"
              element={
                <SprintRoute
                  id="7.1"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <OrderHistoryPage />
                    </ProtectedRoute>
                  }
                />
              }
            />

            {/* ── Sprint 3 ── */}
            <Route
              path="wishlist"
              element={
                <SprintRoute
                  id="8.1"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <WishlistPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="notifications"
              element={
                <SprintRoute
                  id="9.3"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="collections"
              element={
                <SprintRoute
                  id="10.1"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <CollectionPage />
                    </ProtectedRoute>
                  }
                />
              }
            />

            {/* ── Sprint 4 ── */}
            <Route
              path="discover"
              element={<SprintRoute id="11.1" element={<DiscoveryFeedPage />} />}
            />
            <Route
              path="collectors/:userId"
              element={<SprintRoute id="11.2" element={<ShowcaseProfilePage />} />}
            />
            <Route
              path="products/:id/review"
              element={
                <SprintRoute
                  id="12.1"
                  element={
                    <ProtectedRoute requiredRole="buyer">
                      <ReviewSubmitPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="products/:id/reviews"
              element={<SprintRoute id="12.2" element={<ReviewsPage />} />}
            />
            <Route
              path="admin/reviews"
              element={
                <SprintRoute
                  id="13.1"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminReviewsPage />
                    </ProtectedRoute>
                  }
                />
              }
            />
            <Route
              path="admin/metrics"
              element={
                <SprintRoute
                  id="13.2"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminMetricsPage />
                    </ProtectedRoute>
                  }
                />
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        <ChatWidget />
      </BrowserRouter>
    </AuthProvider>
  )
}
