import React, { useEffect, useMemo, useState } from 'react';
import { Store, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NEPAL_LOCATIONS } from '../data/nepalLocations';
import { apiFetch } from '../lib/api';
import { Category, Seller, Shop, User } from '../types';

export const AuthPages: React.FC<{ initialMode: 'login' | 'register' }> = ({ initialMode }) => {
  const { setAuthSession, navigate, pushToast } = useApp();
  const [mode, setMode] = useState<'login' | 'seller-register' | 'customer-register'>(
    initialMode === 'register' ? 'seller-register' : 'login'
  );

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Seller register state
  const [fullName, setFullName] = useState('');
  const [shopName, setShopName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [province, setProvince] = useState(NEPAL_LOCATIONS[0].name);
  const [district, setDistrict] = useState('Kathmandu');
  const [municipality, setMunicipality] = useState('Kathmandu Metropolitan');
  const [businessCategory, setBusinessCategory] = useState('fashion');

  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(initialMode === 'register' ? 'seller-register' : 'login');
  }, [initialMode]);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  const currentProvinceObj = useMemo(
    () => NEPAL_LOCATIONS.find((p) => p.name === province) || NEPAL_LOCATIONS[0],
    [province]
  );
  const districts = useMemo(() => Object.keys(currentProvinceObj.districts), [currentProvinceObj]);
  const municipalities = useMemo(
    () => currentProvinceObj.districts[district] || currentProvinceObj.districts[districts[0]] || [],
    [currentProvinceObj, district, districts]
  );

  const handleProvinceChange = (val: string) => {
    setProvince(val);
    const pObj = NEPAL_LOCATIONS.find((p) => p.name === val) || NEPAL_LOCATIONS[0];
    const firstDist = Object.keys(pObj.districts)[0];
    setDistrict(firstDist);
    setMunicipality(pObj.districts[firstDist][0]);
  };

  const handleDistrictChange = (val: string) => {
    setDistrict(val);
    const list = currentProvinceObj.districts[val] || [];
    if (list[0]) setMunicipality(list[0]);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User; seller?: Seller | null; shop?: Shop | null }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email: loginEmail, password: loginPassword }),
        }
      );
      setAuthSession(res);
      pushToast(`Welcome back, ${res.user.full_name}!`, 'success');
      if (res.user.role === 'admin') navigate('/admin');
      else if (res.user.role === 'seller') navigate('/seller');
      else navigate('/customer');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSellerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User; seller: Seller; shop: Shop }>(
        '/api/auth/register-seller',
        {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            shopName,
            email,
            phone,
            password,
            province,
            district,
            municipality,
            businessCategory,
          }),
        }
      );
      setAuthSession(res);
      pushToast(`Your shop "${res.shop.name}" is now live!`, 'success');
      navigate('/seller');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register-customer', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      setAuthSession(res);
      pushToast('Customer account created!', 'success');
      navigate('/customer');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 pb-24 md:pb-12">
      <div className="rounded-2xl bg-white border border-zinc-200 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-100 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('seller-register')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'seller-register' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Create Shop (Seller)
          </button>
          <button
            type="button"
            onClick={() => setMode('customer-register')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'customer-register' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Buyer Account
          </button>
        </div>

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">Sign in to Digital Dukaan</h1>
              <p className="text-sm text-zinc-600 mt-1">Access your seller storefront dashboard or buyer orders.</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@shop.np"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50 min-h-[48px]"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        )}

        {mode === 'seller-register' && (
          <form onSubmit={handleSellerRegister} className="space-y-4">
            <div className="flex items-start gap-3">
              <Store className="w-6 h-6 text-red-700 shrink-0 mt-1" />
              <div>
                <h1 className="text-2xl font-bold text-zinc-900">Launch Your Online Shop</h1>
                <p className="text-sm text-zinc-600 mt-0.5">
                  Automatically creates your seller profile, public store URL, and shop QR code.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahul Maharjan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Shop Name *</label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Rahul Fashion"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@rahulfashion.np"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9841XXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Business Category *</label>
                <select
                  value={businessCategory}
                  onChange={(e) => setBusinessCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name_en} ({c.name_ne})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Province *</label>
                <select
                  value={province}
                  onChange={(e) => handleProvinceChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white"
                >
                  {NEPAL_LOCATIONS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">District *</label>
                <select
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white"
                >
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Municipality *</label>
                <select
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white"
                >
                  {municipalities.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Password (min 6 characters) *</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50 min-h-[48px]"
            >
              {submitting ? 'Creating Your Shop...' : 'Create My Shop Now'}
            </button>
          </form>
        )}

        {mode === 'customer-register' && (
          <form onSubmit={handleCustomerRegister} className="space-y-4">
            <div className="flex items-start gap-3">
              <UserCheck className="w-6 h-6 text-red-700 shrink-0 mt-1" />
              <div>
                <h1 className="text-2xl font-bold text-zinc-900">Create Buyer Account</h1>
                <p className="text-sm text-zinc-600 mt-0.5">Save delivery addresses, track orders, and manage your wishlist.</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Phone *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Password (min 6 chars) *</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50 min-h-[48px]"
            >
              {submitting ? 'Creating Account...' : 'Create Buyer Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
