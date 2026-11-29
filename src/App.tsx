import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { BottomNavBar } from './components/BottomNavBar';
import { SideDrawer } from './components/SideDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { CartDrawer } from './components/CartDrawer';
import { SpinWheelModal } from './components/SpinWheelModal';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CategoryPage } from './pages/CategoryPage';
import { WishlistPage } from './pages/WishlistPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrdersPage } from './pages/OrdersPage';
import { CouponsPage } from './pages/CouponsPage';
import { ContactPage, FaqsPage, PolicyPage } from './pages/InfoPages';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const StorefrontRouter: React.FC = () => {
  const { pathname, toasts } = useStore();

  const renderPage = () => {
    if (pathname === '/' || pathname === '') return <HomePage />;
    if (pathname === '/products') return <CategoryPage mode="all" />;
    if (pathname.startsWith('/product/')) {
      const id = decodeURIComponent(pathname.slice('/product/'.length));
      return <ProductDetailPage productId={id} />;
    }
    if (pathname.startsWith('/category/')) {
      const id = decodeURIComponent(pathname.slice('/category/'.length));
      return <CategoryPage categoryId={id} mode="category" />;
    }
    if (pathname === '/new-arrivals') return <CategoryPage mode="new-arrivals" />;
    if (pathname === '/wishlist') return <WishlistPage />;
    if (pathname === '/cart') return <CartPage />;
    if (pathname === '/orders') return <OrdersPage />;
    if (pathname === '/checkout') return <CheckoutPage />;
    if (pathname === '/coupons') return <CouponsPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/faqs') return <FaqsPage />;
    if (pathname.startsWith('/policy/')) {
      const slug = decodeURIComponent(pathname.slice('/policy/'.length));
      return <PolicyPage slug={slug} />;
    }
    if (pathname === '/admin') return <AdminDashboardPage />;
    return <HomePage />;
  };

  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F5E9D9] text-[#3B2923] ${
        isAdminRoute ? '' : 'pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0'
      }`}
    >
      <Navbar />

      <div key={pathname} className="flex-1 animate-page-enter">
        {renderPage()}
      </div>

      <Footer />

      {/* Mobile Fixed Four-Item Bottom Navigation Bar (Hidden on Desktop lg+) */}
      {!isAdminRoute && <BottomNavBar />}

      {/* Overlays & Drawers */}
      <SideDrawer />
      <SearchOverlay />
      <CartDrawer />
      <SpinWheelModal />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[90vw] max-w-sm pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-medium shadow-xl border text-center ${
                t.tone === 'error'
                  ? 'bg-[#F3DADD] border-[#AD707B] text-[#3B2923]'
                  : 'bg-[#AD707B] border-[#D8B66A]/80 text-[#FFF8F0]'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StorefrontRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
