import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CreditCard,
  Crown,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  Package,
  Shield,
  ShoppingBag,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { Category, Order, Product, Review, User } from '../types';

type AdminTab = 'dashboard' | 'users' | 'shops' | 'products' | 'orders' | 'payments' | 'subscriptions' | 'reviews';

export const AdminDashboardPage: React.FC = () => {
  const { user, setAuthSession, logout, pushToast } = useApp();
  const [adminStatus, setAdminStatus] = useState<{ hasAdmin: boolean; envConfigured: boolean } | null>(null);
  const [tab, setTab] = useState<AdminTab>('dashboard');

  // Claim / Login state
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [passcode, setPasscode] = useState('');

  // Data state
  const [overview, setOverview] = useState<{
    counts: Record<string, number>;
    popularCategories: { name_en: string; slug: string; product_count: number; total_sales: number }[];
  } | null>(null);
  const [usersList, setUsersList] = useState<
    (User & { verification_status?: string; subscription_plan?: string; shop_name?: string })[]
  >([]);
  const [shopsList, setShopsList] = useState<
    { id: number; name: string; slug: string; district: string; owner_name: string; owner_email: string; approval_status: string; is_featured: number; verification_status: string }[]
  >([]);
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatNe, setNewCatNe] = useState('');
  const [ordersList, setOrdersList] = useState<Order[]>([]);
  const [paymentsList, setPaymentsList] = useState<
    { id: number; payment_code: string; type: string; reference_id: string; shop_name?: string; gateway: string; amount_npr: number; status: string }[]
  >([]);
  const [subsList, setSubsList] = useState<
    { id: number; shop_name?: string; owner_email: string; plan: string; amount_npr: number; gateway: string; expires_at: string }[]
  >([]);
  const [reviewsList, setReviewsList] = useState<Review[]>([]);
  const [userQuery, setUserQuery] = useState('');

  useEffect(() => {
    apiFetch<{ hasAdmin: boolean; envConfigured: boolean }>('/api/admin/status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const loadAdminData = useCallback(async () => {
    try {
      const [ov, us, sh, pr, cat, ord, pay, sub, rev] = await Promise.all([
        apiFetch<NonNullable<typeof overview>>('/api/admin/overview'),
        apiFetch<{ users: typeof usersList }>('/api/admin/users'),
        apiFetch<{ shops: typeof shopsList }>('/api/admin/shops'),
        apiFetch<{ products: Product[] }>('/api/admin/products'),
        apiFetch<{ categories: Category[] }>('/api/categories'),
        apiFetch<{ orders: Order[] }>('/api/admin/orders'),
        apiFetch<{ payments: typeof paymentsList }>('/api/admin/payments'),
        apiFetch<{ subscriptions: typeof subsList }>('/api/admin/subscriptions'),
        apiFetch<{ reviews: Review[] }>('/api/admin/reviews'),
      ]);
      setOverview(ov);
      setUsersList(us.users);
      setShopsList(sh.shops);
      setProductsList(pr.products);
      setCategories(cat.categories);
      setOrdersList(ord.orders);
      setPaymentsList(pay.payments);
      setSubsList(sub.subscriptions);
      setReviewsList(rev.reviews);
    } catch {
      // handled when not admin
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user, loadAdminData]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ fullName: claimName, email: claimEmail, password: claimPassword }),
      });
      setAuthSession(res);
      pushToast('Administrator account created!', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify(adminStatus?.envConfigured ? { passcode } : { email: loginEmail, password: loginPassword }),
      });
      setAuthSession(res);
      pushToast('Signed in to Admin Console.', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-red-700" />
            <h1 className="text-xl font-bold text-zinc-900">Platform Admin Console</h1>
          </div>

          {adminStatus && !adminStatus.hasAdmin && !adminStatus.envConfigured ? (
            <form onSubmit={handleClaimAdmin} className="space-y-3.5">
              <p className="text-xs text-zinc-600 leading-relaxed">
                First-time setup: Create the primary Administrator account for Digital Dukaan Nepal. This setup locks
                automatically once claimed.
              </p>
              <input type="text" required value={claimName} onChange={(e) => setClaimName(e.target.value)} placeholder="Admin Full Name" className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
              <input type="email" required value={claimEmail} onChange={(e) => setClaimEmail(e.target.value)} placeholder="Admin Email" className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
              <input type="password" required minLength={8} value={claimPassword} onChange={(e) => setClaimPassword(e.target.value)} placeholder="Strong Password (min 8 chars)" className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
              <button type="submit" className="w-full py-3 rounded-xl bg-red-700 text-white text-sm font-semibold">
                Claim Admin Console
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-3.5">
              {adminStatus?.envConfigured ? (
                <input type="password" required value={passcode} onChange={(e) => setPasscode(e.target.value)} placeholder="Enter Admin Passcode" className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
              ) : (
                <>
                  <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Admin Email" className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
                  <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="Admin Password" className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
                </>
              )}
              <button type="submit" className="w-full py-3 rounded-xl bg-zinc-900 text-white text-sm font-semibold">
                Sign In as Admin
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const navTabs: { id: AdminTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Reports', icon: LayoutDashboard },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'shops', label: 'Shops', icon: Store },
    { id: 'products', label: 'Products & Categories', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'subscriptions', label: 'Subscriptions', icon: Crown },
    { id: 'reviews', label: 'Reviews', icon: MessageSquareWarning },
  ];

  const filteredUsers = usersList.filter(
    (u) =>
      !userQuery.trim() ||
      u.full_name.toLowerCase().includes(userQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(userQuery.toLowerCase())
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF9F6] flex flex-col lg:flex-row">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-zinc-200 p-4 justify-between shrink-0">
        <div className="space-y-1">
          <div className="px-3 py-2.5 mb-3 rounded-xl bg-zinc-900 text-white">
            <p className="text-xs font-bold">Admin Console</p>
            <p className="text-[11px] text-zinc-300 truncate">{user.email}</p>
          </div>
          {navTabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                  tab === t.id ? 'bg-red-700 text-white' : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </aside>

      <div className="lg:hidden bg-white border-b border-zinc-200 px-3 py-2.5 overflow-x-auto flex gap-1.5">
        {navTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === t.id ? 'bg-red-700 text-white' : 'bg-zinc-100 text-zinc-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        {tab === 'dashboard' && overview && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-zinc-900">Marketplace Reports</h1>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total Users', val: overview.counts.total_users },
                { label: 'Total Shops', val: overview.counts.total_shops },
                { label: 'Total Orders', val: overview.counts.total_orders },
                { label: 'Total Revenue', val: formatNPR(overview.counts.total_revenue) },
                { label: 'Active Sellers', val: overview.counts.active_sellers },
                { label: 'Verified Shops', val: overview.counts.verified_sellers },
              ].map((m) => (
                <div key={m.label} className="p-4 rounded-2xl bg-white border border-zinc-200">
                  <p className="text-xs text-zinc-500">{m.label}</p>
                  <p className="mt-1 text-lg font-bold text-zinc-900 tabular-nums">{m.val}</p>
                </div>
              ))}
            </div>

            <div className="p-6 rounded-2xl bg-white border border-zinc-200">
              <h2 className="text-base font-bold text-zinc-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-red-700" />
                <span>Popular Categories</span>
              </h2>
              <div className="space-y-3">
                {overview.popularCategories.map((c) => (
                  <div key={c.slug} className="flex items-center justify-between text-sm py-1.5 border-b border-zinc-100 last:border-0">
                    <span className="font-medium text-zinc-900">{c.name_en}</span>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {c.product_count} products · {c.total_sales} sales
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-4">
            <input
              type="text"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full max-w-sm px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm"
            />
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                    <th className="py-3 px-4 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-zinc-900">{u.full_name}</p>
                        <p className="text-xs text-zinc-500">{u.email} {u.shop_name ? `· ${u.shop_name}` : ''}</p>
                      </td>
                      <td className="py-3 px-4 text-xs capitalize">
                        {u.role} {u.verification_status ? `(${u.verification_status})` : ''}
                      </td>
                      <td className="py-3 px-4 text-xs capitalize font-semibold">{u.status}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {u.role === 'seller' && u.verification_status !== 'verified' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/users/${u.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ verification_status: 'verified' }),
                              });
                              loadAdminData();
                              pushToast('Seller verified!', 'success');
                            }}
                            className="text-xs font-semibold text-teal-700"
                          >
                            Verify
                          </button>
                        )}
                        {u.id !== user.id && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/users/${u.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ status: u.status === 'active' ? 'suspended' : 'active' }),
                                });
                                loadAdminData();
                              }}
                              className="text-xs font-semibold text-amber-700"
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
                                loadAdminData();
                              }}
                              className="text-xs font-semibold text-red-700"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'shops' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Shop</th>
                  <th className="py-3 px-4 font-medium">Approval</th>
                  <th className="py-3 px-4 font-medium">Verification</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {shopsList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-zinc-900">{s.name}</p>
                      <p className="text-xs text-zinc-500">{s.district} · {s.owner_name}</p>
                    </td>
                    <td className="py-3 px-4 text-xs capitalize font-semibold">{s.approval_status}</td>
                    <td className="py-3 px-4 text-xs capitalize">{s.verification_status}</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/shops/${s.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ approval_status: s.approval_status === 'approved' ? 'suspended' : 'approved' }),
                          });
                          loadAdminData();
                        }}
                        className="text-xs font-semibold text-zinc-800"
                      >
                        {s.approval_status === 'approved' ? 'Suspend' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/shops/${s.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ is_featured: !s.is_featured }),
                          });
                          loadAdminData();
                        }}
                        className="text-xs font-semibold text-amber-700"
                      >
                        {s.is_featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/shops/${s.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ verification_status: s.verification_status === 'verified' ? 'pending' : 'verified' }),
                          });
                          loadAdminData();
                        }}
                        className="text-xs font-semibold text-teal-700"
                      >
                        {s.verification_status === 'verified' ? 'Unverify' : 'Verify'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'products' && (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/admin/categories', {
                  method: 'POST',
                  body: JSON.stringify({ name_en: newCatEn, name_ne: newCatNe }),
                });
                setNewCatEn('');
                setNewCatNe('');
                loadAdminData();
                pushToast('Category added!', 'success');
              }}
              className="p-4 rounded-2xl bg-white border border-zinc-200 flex flex-wrap gap-3 items-center"
            >
              <input type="text" required value={newCatEn} onChange={(e) => setNewCatEn(e.target.value)} placeholder="New Category (English)" className="px-3 py-2 rounded-xl border border-zinc-200 text-sm" />
              <input type="text" required value={newCatNe} onChange={(e) => setNewCatNe(e.target.value)} placeholder="श्रेणी (नेपाली)" className="px-3 py-2 rounded-xl border border-zinc-200 text-sm" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold">
                Add Category
              </button>
              <div className="w-full flex flex-wrap gap-2 pt-2">
                {categories.map((c) => (
                  <span key={c.id} className="inline-flex items-center gap-1.5 text-xs text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded-lg">
                    {c.name_en}
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                        loadAdminData();
                      }}
                      className="text-zinc-400 hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </form>

            <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                    <th className="py-3 px-4 font-medium">Product</th>
                    <th className="py-3 px-4 font-medium">Shop</th>
                    <th className="py-3 px-4 font-medium text-right">Price</th>
                    <th className="py-3 px-4 font-medium text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {productsList.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-medium text-zinc-900">{p.name}</td>
                      <td className="py-3 px-4 text-xs text-zinc-600">{p.shop_name}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatNPR(p.final_price_npr)}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
                            loadAdminData();
                            pushToast('Product removed.', 'info');
                          }}
                          className="text-red-700 hover:underline text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Order ID</th>
                  <th className="py-3 px-4 font-medium">Shop</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {ordersList.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4 font-mono text-xs font-semibold">{o.order_code}</td>
                    <td className="py-3 px-4 text-xs">{o.shop_name}</td>
                    <td className="py-3 px-4 text-xs">{o.customer_name}</td>
                    <td className="py-3 px-4 text-xs font-semibold">{o.status}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold">{formatNPR(o.total_npr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'payments' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-4 font-medium">Type / Ref</th>
                  <th className="py-3 px-4 font-medium">Gateway</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {paymentsList.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-mono text-xs">{p.payment_code}</td>
                    <td className="py-3 px-4 text-xs">{p.type} · {p.reference_id}</td>
                    <td className="py-3 px-4 text-xs uppercase">{p.gateway}</td>
                    <td className="py-3 px-4 text-xs capitalize font-semibold">{p.status}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold">{formatNPR(p.amount_npr)}</td>
                    <td className="py-3 px-4 text-right">
                      {p.status !== 'verified' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/payments/${p.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'verified' }),
                            });
                            loadAdminData();
                          }}
                          className="text-xs font-semibold text-teal-700"
                        >
                          Mark Verified
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'subscriptions' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Shop</th>
                  <th className="py-3 px-4 font-medium">Plan</th>
                  <th className="py-3 px-4 font-medium">Gateway</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {subsList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold text-zinc-900">{s.shop_name || 'Seller'}</p>
                      <p className="text-zinc-500">{s.owner_email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs uppercase font-semibold">{s.plan}</td>
                    <td className="py-3 px-4 text-xs uppercase">{s.gateway}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold">{formatNPR(s.amount_npr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'reviews' && (
          <div className="space-y-3">
            {reviewsList.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-white border border-zinc-200 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-500">{r.shop_name} · Rating: {r.rating}/5 · Status: {r.status}</p>
                  <p className="text-sm font-semibold text-zinc-900 mt-0.5">{r.reviewer_name}</p>
                  <p className="text-sm text-zinc-600 mt-1">{r.comment}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/reviews/${r.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: r.status === 'published' ? 'removed' : 'published' }),
                    });
                    loadAdminData();
                  }}
                  className="text-xs font-semibold text-red-700 shrink-0"
                >
                  {r.status === 'published' ? 'Remove' : 'Restore'}
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
