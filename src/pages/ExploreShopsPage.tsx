import React, { useEffect, useState } from 'react';
import { MapPin, Search, ShieldCheck, Star, Store } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_DISTRICTS } from '../data/nepalLocations';
import { apiFetch } from '../lib/api';
import { Category, Shop } from '../types';
import { SmartImage } from '../components/MediaFallback';

export const ExploreShopsPage: React.FC = () => {
  const { path, navigate, t, lang } = useApp();
  const initialCategory = new URLSearchParams(path.split('?')[1] || '').get('category') || 'all';

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [district, setDistrict] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [minRating, setMinRating] = useState(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category !== 'all') params.set('category', category);
    if (district !== 'all') params.set('district', district);
    if (verifiedOnly) params.set('verified', 'true');
    if (minRating > 0) params.set('minRating', String(minRating));

    setLoading(true);
    apiFetch<{ shops: Shop[] }>(`/api/shops?${params.toString()}`)
      .then((res) => setShops(res.shops))
      .catch(() => setShops([]))
      .finally(() => setLoading(false));
  }, [query, category, district, verifiedOnly, minRating]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold text-zinc-900">{t('exploreTitle')}</h1>
        <p className="mt-2 text-sm sm:text-base text-zinc-600">{t('exploreSubtitle')}</p>
      </div>

      {/* Search & Filters */}
      <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-red-700"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-red-700"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {lang === 'ne' ? c.name_ne : c.name_en}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              aria-label="Filter by district"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-red-700"
            >
              <option value="all">All Districts</option>
              {ALL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              aria-label="Minimum rating"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-red-700"
            >
              <option value={0}>Any Rating</option>
              <option value={4}>4.0+ Stars</option>
              <option value={4.5}>4.5+ Stars</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-zinc-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="w-4 h-4 accent-red-700 rounded"
            />
            <span>Verified Nepali shops only</span>
          </label>
          <span className="text-xs text-zinc-500 tabular-nums">{shops.length} shop(s) found</span>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-zinc-100 animate-pulse border border-zinc-200" />
          ))}
        </div>
      ) : shops.length === 0 ? (
        <div className="mt-10 p-12 rounded-2xl bg-white border border-zinc-200 text-center">
          <Store className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-zinc-900">No matching shops found</h3>
          <p className="text-sm text-zinc-500 mt-1">Try clearing your district or category filter.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
              setDistrict('all');
              setVerifiedOnly(false);
              setMinRating(0);
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-zinc-900 text-white text-sm font-medium"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {shops.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl bg-white border border-zinc-200 overflow-hidden flex flex-col justify-between hover:shadow-md transition-all"
            >
              <div>
                <div className="h-40 bg-stone-100 relative overflow-hidden">
                  <SmartImage
                    src={s.cover_url || s.logo_url}
                    alt={s.name}
                    className="w-full h-full object-cover"
                    kind="shop"
                    fallbackLabel={s.name}
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="capitalize">{(s.business_category || 'retail').replace('-', ' & ')}</span>
                    {s.verification_status === 'verified' && (
                      <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {t('verified')}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl border border-zinc-200 overflow-hidden shrink-0 bg-stone-50">
                      <SmartImage src={s.logo_url} alt={`${s.name} logo`} className="w-full h-full object-cover" kind="shop" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-zinc-900 truncate">{s.name}</h2>
                      <p className="text-xs text-zinc-500 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>
                          {s.municipality}, {s.district}
                        </span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-zinc-600 line-clamp-2">{s.tagline || s.description}</p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 border-t border-zinc-100 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  {s.avg_rating || 4.8} · {s.product_count || 0} items
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/shop/${s.slug}`)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  {t('visitShop')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
