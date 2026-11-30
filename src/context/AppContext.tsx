import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Lang, TRANSLATIONS } from '../i18n';
import { apiFetch, setMemoryToken } from '../lib/api';
import { CartItem, Product, Seller, Shop, User } from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  user: User | null;
  seller: Seller | null;
  shop: Shop | null;
  authLoading: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  path: string;
  navigate: (to: string) => void;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, shopInfo: { id: number; name: string; slug: string; delivery_fee_npr?: number; free_delivery_threshold_npr?: number }, qty?: number) => void;
  updateCartQty: (productId: number, qty: number) => void;
  removeFromCart: (productId: number) => void;
  clearCart: () => void;
  refreshAuth: () => Promise<void>;
  setAuthSession: (data: { token?: string; user: User; seller?: Seller | null; shop?: Shop | null }) => void;
  logout: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_STORAGE_KEY = 'ddn_cart_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('ddn_lang');
      return saved === 'ne' ? 'ne' : 'en';
    } catch {
      return 'en';
    }
  });
  const [path, setPath] = useState<string>(() => window.location.pathname + window.location.search);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    const onPopState = () => {
      setPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname + window.location.search) return;
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: User | null; seller?: Seller | null; shop?: Shop | null }>('/api/auth/me');
      setUser(res.user);
      setSeller(res.seller || null);
      setShop(res.shop || null);
    } catch {
      setUser(null);
      setSeller(null);
      setShop(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const setAuthSession = useCallback(
    (data: { token?: string; user: User; seller?: Seller | null; shop?: Shop | null }) => {
      if (data.token) setMemoryToken(data.token);
      setUser(data.user);
      setSeller(data.seller || null);
      setShop(data.shop || null);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setMemoryToken(null);
    setUser(null);
    setSeller(null);
    setShop(null);
    pushToast('Signed out successfully.', 'info');
    navigate('/');
  }, [navigate, pushToast]);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      try {
        localStorage.setItem('ddn_lang', next);
      } catch {
        // ignore
      }
      if (user) {
        apiFetch('/api/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLang: next }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const t = useCallback(
    (key: string) => {
      return TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key;
    },
    [lang]
  );

  const addToCart = useCallback(
    (
      product: Product,
      shopInfo: {
        id: number;
        name: string;
        slug: string;
        delivery_fee_npr?: number;
        free_delivery_threshold_npr?: number;
      },
      qty = 1
    ) => {
      if (product.stock_qty <= 0) {
        pushToast('This product is currently out of stock.', 'error');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        const addQty = Math.max(product.min_order_qty || 1, qty);
        if (existing) {
          const nextQty = Math.min(product.stock_qty, existing.quantity + qty);
          return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            productId: product.id,
            shopId: shopInfo.id,
            shopName: shopInfo.name,
            shopSlug: shopInfo.slug,
            name: product.name,
            image: product.images[0] || '',
            priceNpr: product.price_npr,
            finalPriceNpr: product.final_price_npr,
            quantity: Math.min(product.stock_qty, addQty),
            stockQty: product.stock_qty,
            minOrderQty: product.min_order_qty || 1,
            deliveryFeeNpr: shopInfo.delivery_fee_npr ?? 100,
            freeDeliveryThresholdNpr: shopInfo.free_delivery_threshold_npr ?? 2500,
          },
        ];
      });
      pushToast(`Added "${product.name}" to your bag.`, 'success');
    },
    [pushToast]
  );

  const updateCartQty = useCallback((productId: number, qty: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const clamped = Math.min(item.stockQty, Math.max(item.minOrderQty || 1, qty));
          return { ...item, quantity: clamped };
        })
    );
  }, []);

  const removeFromCart = useCallback((productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        seller,
        shop,
        authLoading,
        lang,
        setLang,
        t,
        path,
        navigate,
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        refreshAuth,
        setAuthSession,
        logout,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
