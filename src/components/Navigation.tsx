import React, { useMemo, useState } from 'react';
import {
  Compass,
  Home,
  LayoutDashboard,
  Menu,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNPR } from '../i18n';
import { SmartImage } from './MediaFallback';

export const TopNavbar: React.FC = () => {
  const { user, lang, setLang, t, path, navigate, cart, setCartOpen } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const totalItems = cart.reduce((acc, i) => acc + i.quantity, 0);
  const currentPath = path.split('?')[0];

  const dashboardRoute =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'seller'
      ? '/seller'
      : user?.role === 'customer'
      ? '/customer'
      : '/login';

  const navLinks = [
    { label: t('navExplore'), href: '/explore' },
    { label: t('navFeatures'), href: '/#features' },
    { label: t('navPricing'), href: '/#pricing' },
    { label: t('navTrack'), href: '/track' },
    { label: t('navAbout'), href: '/#about' },
  ];

  const handleLinkClick = (href: string) => {
    setMobileMenuOpen(false);
    if (href.startsWith('/#')) {
      const id = href.slice(2);
      if (currentPath !== '/') {
        navigate('/');
        setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120);
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    navigate(href);
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-zinc-200/80 no-print">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-base sm:text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 font-display flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-red-700"
          >
            <svg className="w-6 h-6 shrink-0" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#B91C1C" />
              <path d="M7 12L9 7H23L25 12" stroke="#FAF9F6" strokeWidth="2" strokeLinecap="round" />
              <path d="M9 14V24H23V14" stroke="#FAF9F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="13.5" y="17.5" width="5" height="6.5" rx="0.8" fill="#F59E0B" />
            </svg>
            <span>{t('brand')}</span>
          </button>

          {/* Zone 2: 4-5 Concise Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-zinc-600">
            {navLinks.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => handleLinkClick(item.href)}
                className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 py-1 ${
                  currentPath === item.href ? 'text-zinc-900 underline underline-offset-4 decoration-red-700' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Utility + Single Primary Action */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}
              aria-label="Switch language between English and Nepali"
              className="hidden sm:inline-flex items-center justify-center px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 border border-zinc-200 rounded-md bg-white whitespace-nowrap shrink-0 min-h-[36px]"
            >
              {lang === 'en' ? 'नेपाली' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open shopping bag"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-700 hover:bg-zinc-100 transition-colors shrink-0"
            >
              <ShoppingBag className="w-5 h-5" />
              {totalItems > 0 && (
                <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-700 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {totalItems}
                </span>
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigate(dashboardRoute)}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>
                  {user.role === 'admin'
                    ? t('adminPanel')
                    : user.role === 'seller'
                    ? t('sellerDashboard')
                    : t('customerDashboard')}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex text-sm font-medium text-zinc-700 hover:text-zinc-900 px-2 py-2 whitespace-nowrap shrink-0"
                >
                  {t('navLogin')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="inline-flex items-center justify-center px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  {t('navCreateShop')}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-700 hover:bg-zinc-100 shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-14 z-40 bg-white border-b border-zinc-200 shadow-lg px-4 py-4 space-y-2 no-print">
          {navLinks.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => handleLinkClick(item.href)}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-800 hover:bg-zinc-100"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}
              className="px-3 py-2 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700"
            >
              {lang === 'en' ? 'नेपाली भाषा' : 'English Language'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate(user ? dashboardRoute : '/login');
              }}
              className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-medium"
            >
              {user ? 'Dashboard' : t('navLogin')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const MobileBottomNav: React.FC = () => {
  const { user, path, navigate, cart, setCartOpen } = useApp();
  const current = path.split('?')[0];

  // Hide global bottom nav inside dedicated seller/admin workspace that has its own mobile drawer
  if (current.startsWith('/seller') || current.startsWith('/admin')) return null;

  const totalItems = cart.reduce((acc, i) => acc + i.quantity, 0);
  const accountTarget = user
    ? user.role === 'seller'
      ? '/seller'
      : user.role === 'admin'
      ? '/admin'
      : '/customer'
    : '/login';

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-zinc-200 grid grid-cols-5 items-center no-print"
    >
      <button
        type="button"
        onClick={() => navigate('/')}
        className={`flex flex-col items-center justify-center h-full ${
          current === '/' ? 'text-red-700' : 'text-zinc-500'
        }`}
      >
        <Home className="w-5 h-5" />
        <span className="text-[10px] font-medium mt-0.5">Home</span>
      </button>
      <button
        type="button"
        onClick={() => navigate('/explore')}
        className={`flex flex-col items-center justify-center h-full ${
          current === '/explore' ? 'text-red-700' : 'text-zinc-500'
        }`}
      >
        <Compass className="w-5 h-5" />
        <span className="text-[10px] font-medium mt-0.5">Explore</span>
      </button>
      <button
        type="button"
        onClick={() => setCartOpen(true)}
        className="relative flex flex-col items-center justify-center h-full text-zinc-500"
      >
        <ShoppingBag className="w-5 h-5" />
        {totalItems > 0 && (
          <span className="absolute top-1.5 right-4 min-w-[16px] h-[16px] px-1 rounded-full bg-red-700 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
            {totalItems}
          </span>
        )}
        <span className="text-[10px] font-medium mt-0.5">Cart</span>
      </button>
      <button
        type="button"
        onClick={() => navigate('/track')}
        className={`flex flex-col items-center justify-center h-full ${
          current.startsWith('/track') ? 'text-red-700' : 'text-zinc-500'
        }`}
      >
        <Package className="w-5 h-5" />
        <span className="text-[10px] font-medium mt-0.5">Orders</span>
      </button>
      <button
        type="button"
        onClick={() => navigate(accountTarget)}
        className={`flex flex-col items-center justify-center h-full ${
          current.startsWith('/customer') || current === '/login' ? 'text-red-700' : 'text-zinc-500'
        }`}
      >
        <UserIcon className="w-5 h-5" />
        <span className="text-[10px] font-medium mt-0.5">{user ? 'Account' : 'Login'}</span>
      </button>
    </nav>
  );
};

export const CartDrawer: React.FC = () => {
  const { cart, cartOpen, setCartOpen, updateCartQty, removeFromCart, navigate, t } = useApp();

  const summary = useMemo(() => {
    const byShop = new Map<number, { shopName: string; subtotal: number; fee: number; threshold: number }>();
    let originalSum = 0;
    let subtotal = 0;

    for (const item of cart) {
      originalSum += item.priceNpr * item.quantity;
      subtotal += item.finalPriceNpr * item.quantity;
      const prev = byShop.get(item.shopId) || {
        shopName: item.shopName,
        subtotal: 0,
        fee: item.deliveryFeeNpr,
        threshold: item.freeDeliveryThresholdNpr,
      };
      prev.subtotal += item.finalPriceNpr * item.quantity;
      byShop.set(item.shopId, prev);
    }

    let deliveryFee = 0;
    for (const s of byShop.values()) {
      if (s.subtotal < s.threshold) deliveryFee += s.fee;
    }

    const discount = Math.max(0, originalSum - subtotal);
    const grandTotal = subtotal + deliveryFee;
    return { subtotal, deliveryFee, discount, grandTotal };
  }, [cart]);

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-zinc-200">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">{t('cartTitle')}</h2>
            <p className="text-xs text-zinc-500 tabular-nums">{cart.length} product(s) selected</p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-12 h-12 text-zinc-300 mb-3" />
              <p className="text-sm font-medium text-zinc-900">Your shopping bag is empty</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                Explore local Nepali shops and add products to place an order.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/explore');
                }}
                className="mt-4 px-4 py-2.5 rounded-lg bg-red-700 text-white text-sm font-medium hover:bg-red-800"
              >
                {t('navExplore')}
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.productId} className="flex gap-3.5 pb-4 border-b border-zinc-100">
                <SmartImage
                  src={item.image}
                  alt={item.name}
                  className="w-20 h-20 rounded-xl object-cover border border-zinc-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-zinc-500 truncate">{item.shopName}</p>
                  <h3 className="text-sm font-semibold text-zinc-900 truncate">{item.name}</h3>
                  <div className="mt-1 flex items-center gap-2 text-sm font-medium text-zinc-900 tabular-nums">
                    <span>{formatNPR(item.finalPriceNpr)}</span>
                    {item.priceNpr > item.finalPriceNpr && (
                      <span className="text-xs text-zinc-400 line-through">{formatNPR(item.priceNpr)}</span>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center border border-zinc-200 rounded-lg">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-50"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-medium tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        className="w-8 h-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label="Remove item"
                      className="text-zinc-400 hover:text-red-700 p-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 border-t border-zinc-200 bg-zinc-50 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>{t('subtotal')}</span>
                <span className="tabular-nums font-medium text-zinc-900">{formatNPR(summary.subtotal)}</span>
              </div>
              {summary.discount > 0 && (
                <div className="flex justify-between text-teal-700">
                  <span>{t('discount')}</span>
                  <span className="tabular-nums font-medium">- {formatNPR(summary.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>{t('deliveryFee')}</span>
                <span className="tabular-nums font-medium text-zinc-900">
                  {summary.deliveryFee === 0 ? t('freeDelivery') : formatNPR(summary.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-200 text-base font-semibold text-zinc-900">
                <span>{t('grandTotal')}</span>
                <span className="tabular-nums">{formatNPR(summary.grandTotal)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('/checkout');
              }}
              className="w-full py-3 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
