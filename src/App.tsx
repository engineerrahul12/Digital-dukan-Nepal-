import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { OfflineIndicator, ToastContainer } from './components/MediaFallback';
import { CartDrawer, MobileBottomNav, TopNavbar } from './components/Navigation';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPages } from './pages/AuthPages';
import { CheckoutPage } from './pages/CheckoutPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { ExploreShopsPage } from './pages/ExploreShopsPage';
import { LandingPage } from './pages/LandingPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { SellerDashboardPage } from './pages/SellerDashboardPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

const AppRouter: React.FC = () => {
  const { path } = useApp();
  const cleanPath = path.split('?')[0].replace(/\/+$/, '') || '/';

  const productMatch = cleanPath.match(/^\/shop\/([^/]+)\/product\/(\d+)$/);
  if (productMatch) {
    return (
      <ProductDetailPage
        slug={decodeURIComponent(productMatch[1])}
        productId={Number(productMatch[2])}
      />
    );
  }

  const shopMatch = cleanPath.match(/^\/shop\/([^/]+)$/);
  if (shopMatch) {
    return <StorefrontPage slug={decodeURIComponent(shopMatch[1])} />;
  }

  const trackMatch = cleanPath.match(/^\/track\/([^/]+)$/);
  if (trackMatch) {
    return <TrackOrderPage initialCode={decodeURIComponent(trackMatch[1])} />;
  }

  if (cleanPath === '/track') return <TrackOrderPage />;
  if (cleanPath === '/explore') return <ExploreShopsPage />;
  if (cleanPath === '/checkout') return <CheckoutPage />;
  if (cleanPath === '/login') return <AuthPages initialMode="login" />;
  if (cleanPath === '/register') return <AuthPages initialMode="register" />;
  if (cleanPath === '/seller' || cleanPath.startsWith('/seller/')) return <SellerDashboardPage />;
  if (cleanPath === '/customer' || cleanPath.startsWith('/customer/')) return <CustomerDashboardPage />;
  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) return <AdminDashboardPage />;

  return <LandingPage />;
};

export default function App() {
  return (
    <AppProvider>
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-zinc-900">
        <TopNavbar />
        <div className="flex-1">
          <AppRouter />
        </div>
        <MobileBottomNav />
        <CartDrawer />
        <ToastContainer />
        <OfflineIndicator />
      </div>
    </AppProvider>
  );
}
