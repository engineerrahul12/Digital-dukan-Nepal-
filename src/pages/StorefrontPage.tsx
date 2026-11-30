import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { Product, Review, Shop } from '../types';
import { SmartImage } from '../components/MediaFallback';

interface StorefrontPageProps {
  slug: string;
}

export const StorefrontPage: React.FC<StorefrontPageProps> = ({ slug }) => {
  const { navigate, addToCart, pushToast, user, t } = useApp();
  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'popular'>('featured');

  const [contactOpen, setContactOpen] = useState(false);
  const [msgName, setMsgName] = useState(user?.full_name || '');
  const [msgPhone, setMsgPhone] = useState(user?.phone || '');
  const [msgBody, setMsgBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const [revName, setRevName] = useState(user?.full_name || '');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revOrderCode, setRevOrderCode] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    apiFetch<{ shop: Shop; products: Product[]; reviews: Review[] }>(`/api/shops/${encodeURIComponent(slug)}`)
      .then((res) => {
        setShop(res.shop);
        setProducts(res.products);
        setReviews(res.reviews);
        document.title = `${res.shop.name} – Digital Dukaan Nepal`;
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const shopCategories = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.category_slug)));
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (catFilter !== 'all') list = list.filter((p) => p.category_slug === catFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
    }
    if (sortBy === 'price-asc') list.sort((a, b) => a.final_price_npr - b.final_price_npr);
    if (sortBy === 'price-desc') list.sort((a, b) => b.final_price_npr - a.final_price_npr);
    if (sortBy === 'popular') list.sort((a, b) => b.sales_count - a.sales_count);
    return list;
  }, [products, catFilter, search, sortBy]);

  const featuredProducts = useMemo(() => products.filter((p) => p.is_featured === 1).slice(0, 4), [products]);

  const handleShareShop = async () => {
    const shareUrl = `${window.location.origin}/shop/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shop?.name, text: shop?.tagline, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        pushToast('Store link copied to clipboard!', 'success');
      }
    } catch {
      pushToast(`Share link: ${shareUrl}`, 'info');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop) return;
    setSendingMsg(true);
    try {
      await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          shopId: shop.id,
          customerName: msgName,
          customerPhone: msgPhone,
          body: msgBody,
        }),
      });
      pushToast(`Message sent to ${shop.name}!`, 'success');
      setMsgBody('');
      setContactOpen(false);
    } catch (err) {
      pushToast((err as Error).message, 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop) return;
    setSubmittingRev(true);
    try {
      const res = await apiFetch<{ review: Review }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          shopId: shop.id,
          reviewerName: revName,
          rating: revRating,
          comment: revComment,
          orderCode: revOrderCode,
        }),
      });
      setReviews((prev) => [res.review, ...prev]);
      setRevComment('');
      setRevOrderCode('');
      pushToast('Thank you for reviewing this shop!', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    } finally {
      setSubmittingRev(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="h-56 rounded-2xl bg-zinc-100 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-zinc-100 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !shop) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">Storefront Unavailable</h1>
        <p className="mt-2 text-sm text-zinc-600">{error || 'This shop could not be found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/explore')}
          className="mt-6 px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-sm font-medium"
        >
          Browse Other Shops
        </button>
      </div>
    );
  }

  return (
    <div className="pb-20 md:pb-12">
      {/* Shop Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="rounded-2xl overflow-hidden bg-white border border-zinc-200">
          <div className="h-44 sm:h-64 relative bg-stone-100">
            <SmartImage
              src={shop.cover_url || shop.logo_url}
              alt={`${shop.name} banner`}
              className="w-full h-full object-cover"
              kind="shop"
              fallbackLabel={shop.name}
            />
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{ backgroundColor: shop.primary_color }}
            />
          </div>

          <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-white shadow-md overflow-hidden bg-stone-50 -mt-12 relative z-10 shrink-0">
                <SmartImage src={shop.logo_url} alt={shop.name} className="w-full h-full object-cover" kind="shop" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900">{shop.name}</h1>
                  {shop.verification_status === 'verified' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                      <ShieldCheck className="w-4 h-4" />
                      {t('verified')}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-zinc-600">{shop.tagline || shop.description}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {shop.address}, {shop.municipality}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {shop.opening_hours}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    {shop.avg_rating || 4.8} ({reviews.length} reviews)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm font-medium text-zinc-900 hover:bg-zinc-50 min-h-[44px]"
              >
                <MessageSquare className="w-4 h-4" />
                <span>{t('contactSeller')}</span>
              </button>
              <button
                type="button"
                onClick={handleShareShop}
                style={{ backgroundColor: shop.primary_color }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white hover:opacity-90 min-h-[44px]"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Shop</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Products */}
      {featuredProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
          <h2 className="text-lg font-bold text-zinc-900 mb-4">Featured Products</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {featuredProducts.map((p) => (
              <ProductCard key={p.id} product={p} shop={shop} onOpen={() => navigate(`/shop/${shop.slug}/product/${p.id}`)} onAdd={() => addToCart(p, shop, 1)} />
            ))}
          </div>
        </section>
      )}

      {/* Search, Categories & All Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                catFilter === 'all' ? 'bg-zinc-900 text-white' : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              All ({products.length})
            </button>
            {shopCategories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium capitalize whitespace-nowrap shrink-0 transition-colors ${
                  catFilter === c ? 'bg-zinc-900 text-white' : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                {c.replace('-', ' & ')}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search in shop..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort products"
              className="px-3 py-2 rounded-lg border border-zinc-200 bg-white text-sm"
            >
              <option value="featured">Featured</option>
              <option value="popular">Popular</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="mt-8 p-12 rounded-2xl bg-white border border-zinc-200 text-center">
            <p className="text-sm font-medium text-zinc-900">No products match your search.</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {filteredProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                shop={shop}
                onOpen={() => navigate(`/shop/${shop.slug}/product/${p.id}`)}
                onAdd={() => addToCart(p, shop, 1)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Shop Info & Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-zinc-200 h-fit space-y-4">
          <h2 className="text-lg font-bold text-zinc-900">About {shop.name}</h2>
          <p className="text-sm text-zinc-600 leading-relaxed">{shop.description}</p>
          <div className="pt-3 border-t border-zinc-100 space-y-2 text-xs text-zinc-600">
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-zinc-400" />
              <span>{shop.phone}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-zinc-400" />
              <span>{shop.address}, {shop.district}</span>
            </p>
            <p className="text-zinc-500">
              Delivery: {formatNPR(shop.delivery_fee_npr)} · Free over {formatNPR(shop.free_delivery_threshold_npr)}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-zinc-200">
            <h2 className="text-lg font-bold text-zinc-900">Customer Reviews ({reviews.length})</h2>
            <div className="mt-4 space-y-4">
              {reviews.length === 0 ? (
                <p className="text-sm text-zinc-500">No reviews yet. Leave the first review below!</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="pb-4 border-b border-zinc-100 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-zinc-900">{r.reviewer_name}</p>
                      <div className="flex items-center gap-0.5 text-amber-500">
                        {Array.from({ length: r.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-zinc-600">{r.comment}</p>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      {new Date(r.created_at).toLocaleDateString()}
                      {r.order_code ? ` · Order ${r.order_code}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleReviewSubmit} className="mt-6 pt-5 border-t border-zinc-200 space-y-3">
              <h3 className="text-sm font-semibold text-zinc-900">Write a Review</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  placeholder="Your name"
                  className="px-3 py-2 rounded-lg border border-zinc-200 text-sm"
                />
                <input
                  type="text"
                  value={revOrderCode}
                  onChange={(e) => setRevOrderCode(e.target.value)}
                  placeholder="Delivered Order ID (optional)"
                  className="px-3 py-2 rounded-lg border border-zinc-200 text-sm font-mono"
                />
                <select
                  value={revRating}
                  onChange={(e) => setRevRating(Number(e.target.value))}
                  aria-label="Star rating"
                  className="px-3 py-2 rounded-lg border border-zinc-200 text-sm bg-white"
                >
                  <option value={5}>5 Stars — Excellent</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Good</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <textarea
                required
                rows={2}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share your experience with this shop's products or delivery..."
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm"
              />
              <button
                type="submit"
                disabled={submittingRev}
                className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-50"
              >
                {submittingRev ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Contact Seller Modal */}
      {contactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-zinc-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-zinc-900">Message {shop.name}</h3>
              <button type="button" onClick={() => setContactOpen(false)} className="p-1.5 text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSendMessage} className="space-y-3">
              <input
                type="text"
                required
                value={msgName}
                onChange={(e) => setMsgName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
              <input
                type="text"
                required
                value={msgPhone}
                onChange={(e) => setMsgPhone(e.target.value)}
                placeholder="Phone number (e.g. 9841...)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
              <textarea
                required
                rows={3}
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Ask about availability, bulk pricing, or delivery..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
              <button
                type="submit"
                disabled={sendingMsg}
                className="w-full py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50"
              >
                {sendingMsg ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const ProductCard: React.FC<{
  product: Product;
  shop: Shop;
  onOpen: () => void;
  onAdd: () => void;
}> = ({ product, shop, onOpen, onAdd }) => {
  return (
    <div className="group rounded-2xl bg-white border border-zinc-200 overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all">
      <div onClick={onOpen} className="cursor-pointer">
        <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
          <SmartImage
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
            fallbackLabel={product.name}
          />
        </div>
        <div className="p-3.5 sm:p-4">
          <p className="text-[11px] text-zinc-500 uppercase tracking-wide truncate">
            {product.category_slug.replace('-', ' & ')}
            {product.discount_percent > 0 ? ` · ${product.discount_percent}% Off` : ''}
          </p>
          <h3 className="mt-1 text-sm sm:text-base font-semibold text-zinc-900 line-clamp-2 leading-snug">
            {product.name}
          </h3>
          <div className="mt-2 flex items-baseline gap-2 tabular-nums">
            <span className="text-sm sm:text-base font-bold text-zinc-900">
              {formatNPR(product.final_price_npr)}
            </span>
            {product.discount_percent > 0 && (
              <span className="text-xs text-zinc-400 line-through">{formatNPR(product.price_npr)}</span>
            )}
          </div>
          <p className={`mt-1 text-xs font-medium ${product.stock_qty > 0 ? 'text-teal-700' : 'text-red-700'}`}>
            {product.stock_qty > 0 ? `In Stock (${product.stock_qty})` : 'Out of Stock'}
          </p>
        </div>
      </div>

      <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4">
        <button
          type="button"
          disabled={product.stock_qty <= 0}
          onClick={onAdd}
          style={product.stock_qty > 0 ? { backgroundColor: shop.primary_color } : undefined}
          className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-zinc-900 hover:opacity-90 disabled:bg-zinc-200 disabled:text-zinc-500 inline-flex items-center justify-center gap-1.5 min-h-[40px]"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Add to Cart</span>
        </button>
      </div>
    </div>
  );
};
