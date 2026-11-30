import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Check,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  FileText,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  QrCode,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { Category, Message, Order, OrderStatus, Product, Shop } from '../types';
import { InvoiceModal } from '../components/InvoiceModal';
import { SmartImage } from '../components/MediaFallback';
import { PopularProductsChart, RevenueBarChart } from '../components/SellerCharts';
import { SellerQrSection } from '../components/SellerQrSection';

type SellerTab =
  | 'dashboard'
  | 'shop'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'inventory'
  | 'payments'
  | 'analytics'
  | 'messages'
  | 'qr'
  | 'settings'
  | 'subscription';

interface OverviewData {
  kpis: {
    total_sales: number;
    today_orders: number;
    pending_orders: number;
    total_customers: number;
    total_products: number;
    low_stock_count: number;
    unread_messages: number;
  };
  lowStockProducts: { id: number; name: string; sku: string; stock_qty: number; final_price_npr: number }[];
  popularProducts: { id: number; name: string; sales_count: number; final_price_npr: number; stock_qty: number }[];
  dailySales: { day: string; orders: number; revenue: number }[];
  recentOrders: Order[];
}

export const SellerDashboardPage: React.FC = () => {
  const { user, seller, shop, refreshAuth, navigate, logout, pushToast, lang, setLang } = useApp();
  const [tab, setTab] = useState<SellerTab>('dashboard');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<
    { customer_name: string; customer_phone: string; district: string; municipality: string; order_count: number; total_spent: number; last_order_at: string }[]
  >([]);
  const [payments, setPayments] = useState<
    { id: number; payment_code: string; reference_id: string; gateway: string; amount_npr: number; status: string; gateway_ref: string; created_at: string }[]
  >([]);
  const [analytics, setAnalytics] = useState<{
    summary: {
      total_revenue: number;
      daily_sales: number;
      weekly_sales: number;
      monthly_sales: number;
      total_orders: number;
      completed_orders: number;
      cancelled_orders: number;
    };
    revenueSeries: { date: string; revenue: number; orders: number }[];
    bestSelling: { id: number; name: string; sales_count: number; final_price_npr: number }[];
  } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [subHistory, setSubHistory] = useState<{ id: number; plan: string; amount_npr: number; gateway: string; created_at: string }[]>([]);

  // Shop Builder state
  const [shopForm, setShopForm] = useState<Partial<Shop>>({});
  const [savingShop, setSavingShop] = useState(false);

  // Product modal/form state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCat, setProdCat] = useState('fashion');
  const [prodPrice, setProdPrice] = useState('1500');
  const [prodDiscount, setProdDiscount] = useState('0');
  const [prodSku, setProdSku] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodMinQty, setProdMinQty] = useState('1');
  const [prodStatus, setProdStatus] = useState<'active' | 'inactive'>('active');
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [prodSearch, setProdSearch] = useState('');
  const [prodFilter, setProdFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Orders search/filter/invoice
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [deliveryInputs, setDeliveryInputs] = useState<Record<number, { partner: string; note: string }>>({});

  // Messages reply state
  const [selectedThreadKey, setSelectedThreadKey] = useState<string>('');
  const [replyText, setReplyText] = useState('');

  // Settings profile
  const [profName, setProfName] = useState(user?.full_name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');

  // Subscription modal/gateway
  const [upgradeGateway, setUpgradeGateway] = useState<'esewa' | 'khalti' | 'bank_transfer'>('esewa');

  const loadAll = useCallback(async () => {
    try {
      const [ov, pr, cat, ord, cust, pay, ana, msg, sub] = await Promise.all([
        apiFetch<OverviewData>('/api/seller/overview'),
        apiFetch<{ products: Product[] }>('/api/seller/products'),
        apiFetch<{ categories: Category[] }>('/api/categories'),
        apiFetch<{ orders: Order[] }>('/api/seller/orders'),
        apiFetch<{ customers: typeof customers }>('/api/seller/customers'),
        apiFetch<{ payments: typeof payments }>('/api/seller/payments'),
        apiFetch<NonNullable<typeof analytics>>('/api/seller/analytics'),
        apiFetch<{ messages: Message[] }>('/api/seller/messages'),
        apiFetch<{ history: typeof subHistory }>('/api/seller/subscription'),
      ]);
      setOverview(ov);
      setProducts(pr.products);
      setCategories(cat.categories);
      setOrders(ord.orders);
      setCustomers(cust.customers);
      setPayments(pay.payments);
      setAnalytics(ana);
      setMessages(msg.messages);
      setSubHistory(sub.history);
    } catch {
      // handled by auth guard
    }
  }, []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== 'seller') {
      navigate(user.role === 'admin' ? '/admin' : '/customer');
      return;
    }
    loadAll();
  }, [user, navigate, loadAll]);

  useEffect(() => {
    if (shop) {
      setShopForm(shop);
    }
  }, [shop]);

  const handleImageFileUpload = async (file: File, onUrl: (url: string) => void) => {
    if (file.size > 3 * 1024 * 1024) {
      pushToast('Please select an image smaller than 3 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiFetch<{ url: string }>('/api/uploads/image', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        onUrl(res.url);
        pushToast('Image uploaded!', 'success');
      } catch (err) {
        pushToast((err as Error).message, 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShop(true);
    try {
      await apiFetch('/api/seller/shop', {
        method: 'PATCH',
        body: JSON.stringify(shopForm),
      });
      await refreshAuth();
      pushToast('Storefront settings saved!', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    } finally {
      setSavingShop(false);
    }
  };

  const openAddProduct = () => {
    setEditingProduct(null);
    setProdName('');
    setProdDesc('');
    setProdCat(categories[0]?.slug || 'fashion');
    setProdPrice('1200');
    setProdDiscount('0');
    setProdSku('');
    setProdStock('15');
    setProdMinQty('1');
    setProdStatus('active');
    setProdFeatured(false);
    setProdImages([]);
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProdName(p.name);
    setProdDesc(p.description);
    setProdCat(p.category_slug);
    setProdPrice(String(p.price_npr));
    setProdDiscount(String(p.discount_percent));
    setProdSku(p.sku);
    setProdStock(String(p.stock_qty));
    setProdMinQty(String(p.min_order_qty));
    setProdStatus(p.status);
    setProdFeatured(p.is_featured === 1);
    setProdImages(p.images || []);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: prodName,
      description: prodDesc,
      category_slug: prodCat,
      price_npr: Number(prodPrice),
      discount_percent: Number(prodDiscount),
      sku: prodSku,
      stock_qty: Number(prodStock),
      min_order_qty: Number(prodMinQty),
      status: prodStatus,
      is_featured: prodFeatured,
      images: prodImages,
    };
    try {
      if (editingProduct) {
        const res = await apiFetch<{ product: Product }>(`/api/seller/products/${editingProduct.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setProducts((prev) => prev.map((item) => (item.id === editingProduct.id ? res.product : item)));
        pushToast('Product updated!', 'success');
      } else {
        const res = await apiFetch<{ product: Product }>('/api/seller/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setProducts((prev) => [res.product, ...prev]);
        pushToast('Product added to your shop!', 'success');
      }
      setProductModalOpen(false);
      loadAll();
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleDuplicateProduct = async (id: number) => {
    try {
      const res = await apiFetch<{ product: Product }>(`/api/seller/products/${id}/duplicate`, { method: 'POST' });
      setProducts((prev) => [res.product, ...prev]);
      pushToast('Product duplicated (saved as inactive draft).', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      await apiFetch(`/api/seller/products/${id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p.id !== id));
      pushToast('Product removed.', 'info');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleQuickStock = async (p: Product, nextQty: number) => {
    try {
      const res = await apiFetch<{ product: Product }>(`/api/seller/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stock_qty: Math.max(0, nextQty) }),
      });
      setProducts((prev) => prev.map((item) => (item.id === p.id ? res.product : item)));
      pushToast(`Stock updated for ${p.name}`, 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleUpdateOrder = async (
    orderId: number,
    updates: { status?: OrderStatus; payment_status?: string; delivery_partner?: string; tracking_note?: string }
  ) => {
    try {
      const res = await apiFetch<{ order: Order }>(`/api/seller/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      pushToast('Order updated!', 'success');
      loadAll();
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (prodFilter !== 'all' && p.status !== prodFilter) return false;
      if (prodSearch.trim()) {
        const q = prodSearch.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      }
      return true;
    });
  }, [products, prodFilter, prodSearch]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        return (
          o.order_code.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.customer_phone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  // Group messages by customer thread
  const threads = useMemo(() => {
    const map = new Map<
      string,
      { key: string; customerName: string; customerPhone: string; customerUserId: number | null; items: Message[] }
    >();
    for (const m of messages) {
      const key = m.customer_phone || m.customer_name;
      const existing = map.get(key) || {
        key,
        customerName: m.customer_name,
        customerPhone: m.customer_phone,
        customerUserId: m.customer_user_id,
        items: [],
      };
      existing.items.push(m);
      map.set(key, existing);
    }
    return Array.from(map.values());
  }, [messages]);

  useEffect(() => {
    if (!selectedThreadKey && threads.length > 0) {
      setSelectedThreadKey(threads[0].key);
    }
  }, [threads, selectedThreadKey]);

  const activeThread = threads.find((t) => t.key === selectedThreadKey);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    try {
      const res = await apiFetch<{ message: Message }>('/api/seller/messages', {
        method: 'POST',
        body: JSON.stringify({
          customerUserId: activeThread.customerUserId,
          customerName: activeThread.customerName,
          customerPhone: activeThread.customerPhone,
          body: replyText,
        }),
      });
      setMessages((prev) => [...prev, res.message]);
      setReplyText('');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleUpgradePlan = async (planId: 'free' | 'starter' | 'pro' | 'business') => {
    try {
      await apiFetch('/api/seller/subscription/upgrade', {
        method: 'POST',
        body: JSON.stringify({ plan: planId, gateway: upgradeGateway }),
      });
      await refreshAuth();
      loadAll();
      pushToast(`Subscribed to ${planId.toUpperCase()} plan!`, 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  if (!user || !shop) return null;

  const sidebarItems: { id: SellerTab; label: string; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'shop', label: 'My Shop', icon: Store },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: overview?.kpis.pending_orders },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'inventory', label: 'Inventory', icon: Boxes, badge: overview?.kpis.low_stock_count },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'messages', label: 'Messages', icon: MessageSquare, badge: overview?.kpis.unread_messages },
    { id: 'qr', label: 'Shop QR', icon: QrCode },
    { id: 'subscription', label: 'Subscription', icon: Crown },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const calculatedFinalPrice = Math.round((Number(prodPrice) || 0) * (1 - (Number(prodDiscount) || 0) / 100));

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF9F6] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-zinc-200 p-4 justify-between shrink-0 no-print">
        <div className="space-y-1">
          <div className="px-3 py-2.5 mb-3 rounded-xl bg-zinc-50 border border-zinc-200">
            <p className="text-xs font-semibold text-zinc-900 truncate">{shop.name}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5 capitalize">
              {seller?.verification_status || 'pending'} · {seller?.subscription_plan || 'free'} plan
            </p>
            <button
              type="button"
              onClick={() => navigate(`/shop/${shop.slug}`)}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:underline"
            >
              <span>View Public Store</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  active ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                      active ? 'bg-red-700 text-white' : 'bg-zinc-200 text-zinc-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={logout}
          className="mt-6 w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </aside>

      {/* Mobile Tab Scroller */}
      <div className="lg:hidden bg-white border-b border-zinc-200 px-3 py-2.5 overflow-x-auto flex items-center gap-1.5 no-print">
        {sidebarItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                active ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              {item.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={logout}
          className="px-3 py-2 rounded-lg text-xs font-semibold bg-red-50 text-red-700 whitespace-nowrap shrink-0"
        >
          Logout
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200 no-print">
          <div>
            <p className="text-xs text-zinc-500">Seller Console / {sidebarItems.find((s) => s.id === tab)?.label}</p>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 mt-0.5">{shop.name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/shop/${shop.slug}`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Visit Store</span>
            </button>
            <button
              type="button"
              onClick={openAddProduct}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        {/* 1. DASHBOARD OVERVIEW */}
        {tab === 'dashboard' && overview && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total Sales', value: formatNPR(overview.kpis.total_sales) },
                { label: "Today's Orders", value: String(overview.kpis.today_orders) },
                { label: 'Total Products', value: String(overview.kpis.total_products) },
                { label: 'Pending Orders', value: String(overview.kpis.pending_orders) },
                { label: 'Customers', value: String(overview.kpis.total_customers) },
                { label: 'Low Stock', value: String(overview.kpis.low_stock_count) },
              ].map((card) => (
                <div key={card.label} className="p-4 rounded-2xl bg-white border border-zinc-200">
                  <p className="text-xs text-zinc-500">{card.label}</p>
                  <p className="mt-1.5 text-lg sm:text-xl font-bold text-zinc-900 tabular-nums">{card.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RevenueBarChart
                title="Sales Revenue (Last 14 Days)"
                data={overview.dailySales.map((d) => ({ label: d.day, revenue: d.revenue, orders: d.orders }))}
              />
              <PopularProductsChart items={overview.popularProducts} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl bg-white border border-zinc-200">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-zinc-900">Recent Orders</h3>
                  <button type="button" onClick={() => setTab('orders')} className="text-xs font-semibold text-red-700">
                    Manage all
                  </button>
                </div>
                {overview.recentOrders.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-6 text-center">No orders yet. Share your shop QR to get your first order!</p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {overview.recentOrders.map((o) => (
                      <div key={o.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-mono font-semibold text-zinc-900">{o.order_code}</p>
                          <p className="text-zinc-500">{o.customer_name} · {o.status}</p>
                        </div>
                        <span className="font-bold text-zinc-900 tabular-nums">{formatNPR(o.total_npr)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 rounded-2xl bg-white border border-zinc-200">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-zinc-900">Low Stock Alerts</h3>
                  <button type="button" onClick={() => setTab('inventory')} className="text-xs font-semibold text-red-700">
                    Update inventory
                  </button>
                </div>
                {overview.lowStockProducts.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-6 text-center">All products have healthy stock levels.</p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {overview.lowStockProducts.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold text-zinc-900">{p.name}</p>
                          <p className="font-mono text-zinc-500">{p.sku}</p>
                        </div>
                        <span className="font-bold text-red-700 tabular-nums">{p.stock_qty} left</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. MY SHOP BUILDER */}
        {tab === 'shop' && (
          <form onSubmit={handleSaveShop} className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">Shop Builder & Customization</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Public Store URL: <span className="font-mono text-zinc-800">/shop/{shop.slug}</span>
                </p>
              </div>
              <button
                type="submit"
                disabled={savingShop}
                className="px-5 py-2.5 rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50"
              >
                {savingShop ? 'Saving...' : 'Save Storefront'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Shop Name</label>
                <input
                  type="text"
                  required
                  value={shopForm.name || ''}
                  onChange={(e) => setShopForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Tagline</label>
                <input
                  type="text"
                  value={shopForm.tagline || ''}
                  onChange={(e) => setShopForm((f) => ({ ...f, tagline: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Shop Description</label>
              <textarea
                rows={3}
                value={shopForm.description || ''}
                onChange={(e) => setShopForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Logo Image (URL or Upload)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={shopForm.logo_url || ''}
                    onChange={(e) => setShopForm((f) => ({ ...f, logo_url: e.target.value }))}
                    placeholder="/uploads/..."
                    className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold cursor-pointer hover:bg-zinc-100">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageFileUpload(file, (url) => setShopForm((f) => ({ ...f, logo_url: url })));
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Cover Banner (URL or Upload)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={shopForm.cover_url || ''}
                    onChange={(e) => setShopForm((f) => ({ ...f, cover_url: e.target.value }))}
                    placeholder="/uploads/..."
                    className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold cursor-pointer hover:bg-zinc-100">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageFileUpload(file, (url) => setShopForm((f) => ({ ...f, cover_url: url })));
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={shopForm.phone || ''}
                  onChange={(e) => setShopForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Email</label>
                <input
                  type="email"
                  value={shopForm.email || ''}
                  onChange={(e) => setShopForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Opening Hours</label>
                <input
                  type="text"
                  value={shopForm.opening_hours || ''}
                  onChange={(e) => setShopForm((f) => ({ ...f, opening_hours: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Store Address</label>
                <input
                  type="text"
                  value={shopForm.address || ''}
                  onChange={(e) => setShopForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Delivery Fee (NPR)</label>
                <input
                  type="number"
                  min={0}
                  value={shopForm.delivery_fee_npr ?? 100}
                  onChange={(e) => setShopForm((f) => ({ ...f, delivery_fee_npr: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Free Delivery Threshold (NPR)</label>
                <input
                  type="number"
                  min={0}
                  value={shopForm.free_delivery_threshold_npr ?? 2500}
                  onChange={(e) => setShopForm((f) => ({ ...f, free_delivery_threshold_npr: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-zinc-100">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Theme Style</label>
                <select
                  value={shopForm.theme || 'minimal'}
                  onChange={(e) => setShopForm((f) => ({ ...f, theme: e.target.value as Shop['theme'] }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm bg-white"
                >
                  <option value="minimal">Minimal</option>
                  <option value="artisan">Artisan Craft</option>
                  <option value="modern">Modern SaaS</option>
                  <option value="bold">Bold Retail</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Layout</label>
                <select
                  value={shopForm.layout_style || 'grid'}
                  onChange={(e) => setShopForm((f) => ({ ...f, layout_style: e.target.value as Shop['layout_style'] }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm bg-white"
                >
                  <option value="grid">Standard Grid</option>
                  <option value="editorial">Editorial Showcase</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Primary Brand Color</label>
                <input
                  type="color"
                  value={shopForm.primary_color || '#B91C1C'}
                  onChange={(e) => setShopForm((f) => ({ ...f, primary_color: e.target.value }))}
                  className="w-full h-10 rounded-xl border border-zinc-200 p-1 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Accent Color</label>
                <input
                  type="color"
                  value={shopForm.accent_color || '#0F766E'}
                  onChange={(e) => setShopForm((f) => ({ ...f, accent_color: e.target.value }))}
                  className="w-full h-10 rounded-xl border border-zinc-200 p-1 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                type="url"
                value={shopForm.facebook_url || ''}
                onChange={(e) => setShopForm((f) => ({ ...f, facebook_url: e.target.value }))}
                placeholder="Facebook URL (https://...)"
                className="px-3 py-2 rounded-xl border border-zinc-200 text-xs"
              />
              <input
                type="url"
                value={shopForm.instagram_url || ''}
                onChange={(e) => setShopForm((f) => ({ ...f, instagram_url: e.target.value }))}
                placeholder="Instagram URL (https://...)"
                className="px-3 py-2 rounded-xl border border-zinc-200 text-xs"
              />
              <input
                type="text"
                value={shopForm.whatsapp_number || ''}
                onChange={(e) => setShopForm((f) => ({ ...f, whatsapp_number: e.target.value }))}
                placeholder="WhatsApp Number"
                className="px-3 py-2 rounded-xl border border-zinc-200 text-xs"
              />
            </div>
          </form>
        )}

        {/* 3. PRODUCTS MANAGEMENT */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-zinc-200">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={prodSearch}
                    onChange={(e) => setProdSearch(e.target.value)}
                    placeholder="Search products or SKU..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-200 text-sm"
                  />
                </div>
                <select
                  value={prodFilter}
                  onChange={(e) => setProdFilter(e.target.value as typeof prodFilter)}
                  className="px-3 py-2 rounded-xl border border-zinc-200 text-sm bg-white"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <button
                type="button"
                onClick={openAddProduct}
                className="px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="p-12 rounded-2xl bg-white border border-zinc-200 text-center">
                <p className="text-sm font-semibold text-zinc-900">No products yet</p>
                <button
                  type="button"
                  onClick={openAddProduct}
                  className="mt-4 px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-semibold"
                >
                  Add First Product
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">SKU</th>
                      <th className="py-3 px-4 font-medium text-right">Final Price</th>
                      <th className="py-3 px-4 font-medium text-right">Stock</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <SmartImage
                              src={p.images[0]}
                              alt={p.name}
                              className="w-10 h-10 rounded-lg object-cover border border-zinc-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-zinc-900 truncate max-w-[200px]">{p.name}</p>
                              <p className="text-xs text-zinc-500 capitalize">{p.category_slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-zinc-600">{p.sku}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold text-zinc-900">
                          {formatNPR(p.final_price_npr)}
                          {p.discount_percent > 0 && (
                            <span className="block text-[11px] text-teal-700">-{p.discount_percent}%</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">{p.stock_qty}</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              apiFetch<{ product: Product }>(`/api/seller/products/${p.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: p.status === 'active' ? 'inactive' : 'active' }),
                              }).then((res) =>
                                setProducts((prev) => prev.map((x) => (x.id === p.id ? res.product : x)))
                              )
                            }
                            className={`text-xs font-semibold ${
                              p.status === 'active' ? 'text-teal-700' : 'text-zinc-400'
                            }`}
                          >
                            {p.status === 'active' ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="text-xs font-semibold text-zinc-800 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateProduct(p.id)}
                            title="Duplicate"
                            className="text-zinc-500 hover:text-zinc-900 inline-flex align-middle"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            title="Delete"
                            className="text-zinc-400 hover:text-red-700 inline-flex align-middle"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 4. CATEGORIES */}
        {tab === 'categories' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((c) => {
              const count = products.filter((p) => p.category_slug === c.slug).length;
              return (
                <div key={c.id} className="p-5 rounded-2xl bg-white border border-zinc-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-zinc-900">{c.name_en}</p>
                    <p className="text-xs text-zinc-500">{c.name_ne}</p>
                  </div>
                  <span className="font-mono text-sm font-bold text-zinc-900 tabular-nums">{count} items</span>
                </div>
              );
            })}
          </div>
        )}

        {/* 5. ORDERS MANAGEMENT */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-zinc-200 flex flex-wrap gap-3 items-center">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search Order ID, customer name, or phone..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-zinc-200 text-sm bg-white"
              >
                <option value="all">All Statuses</option>
                {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white border border-zinc-200 text-center text-sm text-zinc-500">
                No orders found.
              </div>
            ) : (
              filteredOrders.map((o) => {
                const dInput = deliveryInputs[o.id] || {
                  partner: o.delivery_partner || '',
                  note: o.tracking_note || '',
                };
                return (
                  <div key={o.id} className="p-5 rounded-2xl bg-white border border-zinc-200 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-zinc-100">
                      <div>
                        <p className="font-mono text-base font-bold text-zinc-900">{o.order_code}</p>
                        <p className="text-xs text-zinc-600 mt-0.5">
                          {o.customer_name} ({o.customer_phone}) · {o.municipality}, {o.district}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Address: {o.delivery_address}, Ward {o.ward} {o.landmark ? `(${o.landmark})` : ''}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-base font-bold text-zinc-900">{formatNPR(o.total_npr)}</p>
                        <p className="text-xs text-zinc-500 uppercase">
                          {o.payment_method.replace('_', ' ')} · {o.payment_status.replace('_', ' ')}
                        </p>
                        {o.payment_reference && (
                          <p className="text-[11px] font-mono text-zinc-600">Ref: {o.payment_reference}</p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-zinc-700">
                      {(o.items || []).map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>{it.product_name} × {it.quantity}</span>
                          <span className="tabular-nums font-medium">{formatNPR(it.line_total_npr)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-zinc-100 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                      <select
                        value={o.status}
                        onChange={(e) => handleUpdateOrder(o.id, { status: e.target.value as OrderStatus })}
                        className="md:col-span-3 px-3 py-2 rounded-lg border border-zinc-200 text-xs font-semibold bg-white"
                      >
                        {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={dInput.partner}
                        onChange={(e) =>
                          setDeliveryInputs((prev) => ({ ...prev, [o.id]: { ...dInput, partner: e.target.value } }))
                        }
                        placeholder="Delivery Partner (e.g. Pathao)"
                        className="md:col-span-3 px-3 py-2 rounded-lg border border-zinc-200 text-xs"
                      />
                      <input
                        type="text"
                        value={dInput.note}
                        onChange={(e) =>
                          setDeliveryInputs((prev) => ({ ...prev, [o.id]: { ...dInput, note: e.target.value } }))
                        }
                        placeholder="Tracking note..."
                        className="md:col-span-3 px-3 py-2 rounded-lg border border-zinc-200 text-xs"
                      />
                      <div className="md:col-span-3 flex flex-wrap gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateOrder(o.id, {
                              delivery_partner: dInput.partner,
                              tracking_note: dInput.note,
                            })
                          }
                          className="px-3 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
                        >
                          Save Info
                        </button>
                        {o.payment_status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrder(o.id, { payment_status: 'paid' })}
                            className="px-3 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                          >
                            Verify Paid
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder({ ...o, shop_name: shop.name, shop_address: shop.address, shop_phone: shop.phone })}
                          className="px-2.5 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Invoice</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 6. CUSTOMERS */}
        {tab === 'customers' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Location</th>
                  <th className="py-3 px-4 font-medium text-right">Orders</th>
                  <th className="py-3 px-4 font-medium text-right">Total Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-xs text-zinc-500">
                      Customers appear automatically once orders are placed.
                    </td>
                  </tr>
                ) : (
                  customers.map((c, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-zinc-900">{c.customer_name}</p>
                        <p className="text-xs text-zinc-500">{c.customer_phone}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600">{c.municipality}, {c.district}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{c.order_count}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-zinc-900">
                        {formatNPR(c.total_spent)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 7. INVENTORY */}
        {tab === 'inventory' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium text-right">Stock</th>
                  <th className="py-3 px-4 font-medium text-right">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-medium text-zinc-900">{p.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-500">{p.sku}</td>
                    <td className={`py-3 px-4 text-right tabular-nums font-bold ${p.stock_qty <= 5 ? 'text-red-700' : 'text-zinc-900'}`}>
                      {p.stock_qty}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickStock(p, p.stock_qty - 1)}
                        className="px-2.5 py-1 rounded-lg border border-zinc-200 text-xs font-semibold"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickStock(p, p.stock_qty + 5)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
                      >
                        +5
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 8. PAYMENTS */}
        {tab === 'payments' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Payment Code</th>
                  <th className="py-3 px-4 font-medium">Order / Ref</th>
                  <th className="py-3 px-4 font-medium">Gateway</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-zinc-500">No payment records yet.</td>
                  </tr>
                ) : (
                  payments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-3 px-4 font-mono text-xs">{pay.payment_code}</td>
                      <td className="py-3 px-4 font-mono text-xs">{pay.reference_id}</td>
                      <td className="py-3 px-4 text-xs uppercase">{pay.gateway.replace('_', ' ')}</td>
                      <td className="py-3 px-4 text-xs capitalize font-semibold">{pay.status}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold">{formatNPR(pay.amount_npr)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 9. ANALYTICS */}
        {tab === 'analytics' && analytics && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Revenue', val: formatNPR(analytics.summary.total_revenue) },
                { label: 'Daily Sales', val: formatNPR(analytics.summary.daily_sales) },
                { label: 'Weekly Sales', val: formatNPR(analytics.summary.weekly_sales) },
                { label: 'Monthly Sales', val: formatNPR(analytics.summary.monthly_sales) },
                { label: 'Total Orders', val: String(analytics.summary.total_orders) },
                { label: 'Completed Orders', val: String(analytics.summary.completed_orders) },
                { label: 'Cancelled Orders', val: String(analytics.summary.cancelled_orders) },
                { label: 'Unique Customers', val: String(customers.length) },
              ].map((m) => (
                <div key={m.label} className="p-4 rounded-2xl bg-white border border-zinc-200">
                  <p className="text-xs text-zinc-500">{m.label}</p>
                  <p className="mt-1 text-lg font-bold text-zinc-900 tabular-nums">{m.val}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RevenueBarChart
                title="30-Day Revenue Trend"
                data={analytics.revenueSeries.map((d) => ({ label: d.date, revenue: d.revenue, orders: d.orders }))}
              />
              <PopularProductsChart items={analytics.bestSelling} />
            </div>
          </div>
        )}

        {/* 10. MESSAGES */}
        {tab === 'messages' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white rounded-2xl border border-zinc-200 overflow-hidden min-h-[420px]">
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-zinc-200 p-3 space-y-1.5">
              <p className="text-xs font-bold text-zinc-500 px-2 py-1">Conversations</p>
              {threads.length === 0 ? (
                <p className="text-xs text-zinc-500 p-3">No customer messages yet.</p>
              ) : (
                threads.map((th) => (
                  <button
                    key={th.key}
                    type="button"
                    onClick={() => setSelectedThreadKey(th.key)}
                    className={`w-full text-left p-3 rounded-xl text-xs transition-colors ${
                      selectedThreadKey === th.key ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-50 text-zinc-800'
                    }`}
                  >
                    <p className="font-semibold">{th.customerName}</p>
                    <p className={`truncate mt-0.5 ${selectedThreadKey === th.key ? 'text-zinc-300' : 'text-zinc-500'}`}>
                      {th.items[th.items.length - 1]?.body}
                    </p>
                  </button>
                ))
              )}
            </div>
            <div className="lg:col-span-8 flex flex-col justify-between p-4">
              {activeThread ? (
                <>
                  <div className="space-y-3 overflow-y-auto max-h-80 pr-1">
                    {activeThread.items.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-xl text-sm max-w-[85%] ${
                          m.sender_role === 'seller' ? 'ml-auto bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-900'
                        }`}
                      >
                        <p>{m.body}</p>
                        <p className={`text-[10px] mt-1 ${m.sender_role === 'seller' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                          {new Date(m.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendReply} className="mt-4 pt-3 border-t border-zinc-200 flex gap-2">
                    <input
                      type="text"
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Reply to customer..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                    />
                    <button type="submit" className="px-5 py-2.5 rounded-xl bg-red-700 text-white text-xs font-semibold">
                      Send
                    </button>
                  </form>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                  Select a conversation to reply.
                </div>
              )}
            </div>
          </div>
        )}

        {/* 11. SHOP QR */}
        {tab === 'qr' && <SellerQrSection shop={shop} />}

        {/* 12. SUBSCRIPTION */}
        {tab === 'subscription' && (
          <div className="space-y-6">
            <div className="p-5 rounded-2xl bg-white border border-zinc-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-zinc-500">Active Subscription</p>
                <h2 className="text-xl font-bold text-zinc-900 capitalize mt-0.5">
                  {seller?.subscription_plan || 'free'} Plan
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Status: <strong className="text-teal-700 capitalize">{seller?.subscription_status}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-600">Gateway:</span>
                <select
                  value={upgradeGateway}
                  onChange={(e) => setUpgradeGateway(e.target.value as typeof upgradeGateway)}
                  className="px-3 py-2 rounded-lg border border-zinc-200 text-xs bg-white"
                >
                  <option value="esewa">eSewa</option>
                  <option value="khalti">Khalti</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { id: 'free', name: 'Free', price: 0, limit: '15 products · Basic store' },
                { id: 'starter', name: 'Starter', price: 499, limit: '100 products · Analytics' },
                { id: 'pro', name: 'Pro', price: 1499, limit: 'Unlimited products · Themes' },
                { id: 'business', name: 'Business', price: 3499, limit: 'Featured placement · Priority' },
              ].map((pl) => {
                const isCurrent = seller?.subscription_plan === pl.id;
                return (
                  <div key={pl.id} className={`p-5 rounded-2xl bg-white border ${isCurrent ? 'border-red-700' : 'border-zinc-200'}`}>
                    <h3 className="text-base font-bold text-zinc-900">{pl.name}</h3>
                    <p className="text-2xl font-bold text-zinc-900 mt-2 tabular-nums">
                      {pl.price === 0 ? 'Free' : formatNPR(pl.price)}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">{pl.limit}</p>
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => handleUpgradePlan(pl.id as 'free' | 'starter' | 'pro' | 'business')}
                      className={`mt-4 w-full py-2.5 rounded-xl text-xs font-semibold ${
                        isCurrent ? 'bg-zinc-100 text-zinc-500' : 'bg-zinc-900 text-white hover:bg-zinc-800'
                      }`}
                    >
                      {isCurrent ? 'Current Plan' : `Switch to ${pl.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 13. SETTINGS */}
        {tab === 'settings' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/auth/profile', {
                method: 'PATCH',
                body: JSON.stringify({ fullName: profName, phone: profPhone, preferredLang: lang }),
              });
              await refreshAuth();
              pushToast('Settings saved.', 'success');
            }}
            className="max-w-lg p-6 rounded-2xl bg-white border border-zinc-200 space-y-4"
          >
            <h2 className="text-lg font-bold text-zinc-900">Account Settings</h2>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Owner Name</label>
              <input type="text" required value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Phone</label>
              <input type="text" required value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Language</label>
              <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'ne')} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white">
                <option value="en">English</option>
                <option value="ne">नेपाली (Nepali)</option>
              </select>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>Save Settings</span>
            </button>
          </form>
        )}
      </main>

      {/* Product Add/Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white rounded-2xl p-6 shadow-2xl border border-zinc-200 my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-zinc-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button type="button" onClick={() => setProductModalOpen(false)} className="p-1 text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Product Name *</label>
                  <input type="text" required value={prodName} onChange={(e) => setProdName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Category *</label>
                  <select value={prodCat} onChange={(e) => setProdCat(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm bg-white">
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.name_en}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Price (NPR) *</label>
                  <input type="number" min={1} required value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Discount (%) · Final: {formatNPR(calculatedFinalPrice)}</label>
                  <input type="number" min={0} max={90} value={prodDiscount} onChange={(e) => setProdDiscount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">SKU</label>
                  <input type="text" value={prodSku} onChange={(e) => setProdSku(e.target.value)} placeholder="Auto-generated if blank" className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm font-mono" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Stock Qty</label>
                    <input type="number" min={0} required value={prodStock} onChange={(e) => setProdStock(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Min Order</label>
                    <input type="number" min={1} required value={prodMinQty} onChange={(e) => setProdMinQty(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm tabular-nums" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Description</label>
                <textarea rows={2} value={prodDesc} onChange={(e) => setProdDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm" />
              </div>

              {/* Multiple Images */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-700">Product Images ({prodImages.length})</label>
                <div className="flex flex-wrap gap-2">
                  {prodImages.map((img, i) => (
                    <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-zinc-200">
                      <SmartImage src={img} alt="Product preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setProdImages((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center text-[10px]"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <label className="w-16 h-16 rounded-lg border border-dashed border-zinc-300 flex flex-col items-center justify-center text-[10px] text-zinc-500 cursor-pointer hover:bg-zinc-50">
                    <Upload className="w-4 h-4 mb-0.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageFileUpload(file, (url) => setProdImages((prev) => [...prev, url]));
                      }}
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newImageUrl.trim()) {
                        setProdImages((prev) => [...prev, newImageUrl.trim()]);
                        setNewImageUrl('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-zinc-100 text-xs font-semibold text-zinc-800"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                  <input type="checkbox" checked={prodFeatured} onChange={(e) => setProdFeatured(e.target.checked)} className="accent-red-700" />
                  <span>Feature on shop homepage</span>
                </label>
                <select value={prodStatus} onChange={(e) => setProdStatus(e.target.value as 'active' | 'inactive')} className="px-3 py-1.5 rounded-lg border border-zinc-200 text-xs bg-white">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <button type="submit" className="w-full py-3 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800">
                {editingProduct ? 'Save Changes' : 'Create Product'}
              </button>
            </form>
          </div>
        </div>
      )}

      {invoiceOrder && <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />}
    </div>
  );
};
