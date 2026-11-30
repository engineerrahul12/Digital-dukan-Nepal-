import React, { useEffect, useState } from 'react';
import { ArrowLeft, Heart, MessageSquare, Minus, Plus, ShieldCheck, ShoppingBag, Star, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { Product, Review, Shop } from '../types';
import { SmartImage } from '../components/MediaFallback';

interface ProductDetailPageProps {
  slug: string;
  productId: number;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug, productId }) => {
  const { navigate, addToCart, pushToast, user } = useApp();
  const [product, setProduct] = useState<Product | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  const [contactOpen, setContactOpen] = useState(false);
  const [msgName, setMsgName] = useState(user?.full_name || '');
  const [msgPhone, setMsgPhone] = useState(user?.phone || '');
  const [msgBody, setMsgBody] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch<{ product: Product; shop: Shop; related: Product[]; reviews: Review[] }>(`/api/products/${productId}`)
      .then((res) => {
        setProduct(res.product);
        setShop(res.shop);
        setRelated(res.related);
        setReviews(res.reviews);
        setQty(res.product.min_order_qty || 1);
        setActiveImg(0);
        document.title = `${res.product.name} – ${res.shop.name}`;
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [productId]);

  const handleToggleWishlist = async () => {
    if (!user) {
      pushToast('Please sign in to save items to your wishlist.', 'info');
      navigate('/login');
      return;
    }
    try {
      const res = await apiFetch<{ wishlisted: boolean }>('/api/customer/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      pushToast(res.wishlisted ? 'Saved to wishlist!' : 'Removed from wishlist.', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !product) return;
    try {
      await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          shopId: shop.id,
          productId: product.id,
          customerName: msgName,
          customerPhone: msgPhone,
          body: msgBody,
        }),
      });
      pushToast('Inquiry sent to seller!', 'success');
      setMsgBody('');
      setContactOpen(false);
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="aspect-[4/3] rounded-2xl bg-zinc-100 animate-pulse" />
        <div className="h-80 rounded-2xl bg-zinc-100 animate-pulse" />
      </div>
    );
  }

  if (!product || !shop) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-lg font-semibold text-zinc-900">Product not found</p>
        <button type="button" onClick={() => navigate(`/shop/${slug}`)} className="mt-4 px-4 py-2 rounded-lg bg-zinc-900 text-white text-sm">
          Back to Shop
        </button>
      </div>
    );
  }

  const images = product.images.length > 0 ? product.images : [''];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <button
        type="button"
        onClick={() => navigate(`/shop/${shop.slug}`)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to {shop.name}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-stone-100 border border-zinc-200">
            <SmartImage
              src={images[activeImg]}
              alt={product.name}
              className="w-full h-full object-cover"
              fallbackLabel={product.name}
            />
          </div>
          {images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImg(idx)}
                  className={`w-20 h-16 rounded-xl overflow-hidden border-2 shrink-0 ${
                    activeImg === idx ? 'border-red-700' : 'border-zinc-200'
                  }`}
                >
                  <SmartImage src={img} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-6">
          <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <button type="button" onClick={() => navigate(`/shop/${shop.slug}`)} className="font-semibold text-red-700 hover:underline">
                  {shop.name}
                </button>
                {shop.verification_status === 'verified' && (
                  <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified
                  </span>
                )}
                <span>·</span>
                <span className="font-mono">SKU: {product.sku}</span>
              </div>
              <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-zinc-900">{product.name}</h1>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-bold text-zinc-900">{formatNPR(product.final_price_npr)}</span>
              {product.discount_percent > 0 && (
                <>
                  <span className="text-base text-zinc-400 line-through">{formatNPR(product.price_npr)}</span>
                  <span className="text-xs font-semibold text-teal-700">Save {product.discount_percent}%</span>
                </>
              )}
            </div>

            <p className="text-sm text-zinc-600 leading-relaxed">{product.description}</p>

            <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center gap-4 text-xs">
              <span className={`font-semibold ${product.stock_qty > 0 ? 'text-teal-700' : 'text-red-700'}`}>
                {product.stock_qty > 0 ? `Available Stock: ${product.stock_qty} units` : 'Out of Stock'}
              </span>
              {product.min_order_qty > 1 && (
                <span className="text-zinc-500">Minimum order: {product.min_order_qty}</span>
              )}
            </div>

            {/* Quantity + Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-zinc-700">Quantity</span>
                <div className="inline-flex items-center border border-zinc-200 rounded-xl bg-zinc-50">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(product.min_order_qty || 1, q - 1))}
                    className="w-10 h-10 flex items-center justify-center text-zinc-700 hover:bg-white rounded-l-xl"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(product.stock_qty || 1, q + 1))}
                    className="w-10 h-10 flex items-center justify-center text-zinc-700 hover:bg-white rounded-r-xl"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={product.stock_qty <= 0}
                  onClick={() => addToCart(product, shop, qty)}
                  className="py-3 px-5 rounded-xl border border-zinc-900 bg-white text-zinc-900 text-sm font-semibold hover:bg-zinc-50 disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Cart</span>
                </button>
                <button
                  type="button"
                  disabled={product.stock_qty <= 0}
                  onClick={() => {
                    addToCart(product, shop, qty);
                    navigate('/checkout');
                  }}
                  className="py-3 px-5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50 min-h-[48px]"
                >
                  Buy Now
                </button>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 inline-flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <Heart className="w-4 h-4" />
                  <span>Save to Wishlist</span>
                </button>
                <button
                  type="button"
                  onClick={() => setContactOpen(true)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 inline-flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Contact Seller</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews & Related */}
      {reviews.length > 0 && (
        <section className="mt-12 p-6 rounded-2xl bg-white border border-zinc-200">
          <h2 className="text-lg font-bold text-zinc-900 mb-4">Customer Feedback</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.slice(0, 4).map((r) => (
              <div key={r.id} className="p-4 rounded-xl bg-zinc-50 border border-zinc-100">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-900">{r.reviewer_name}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-zinc-600">{r.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-bold text-zinc-900 mb-4">More from {shop.name}</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {related.map((item) => (
              <div
                key={item.id}
                onClick={() => navigate(`/shop/${shop.slug}/product/${item.id}`)}
                className="cursor-pointer rounded-2xl bg-white border border-zinc-200 overflow-hidden hover:shadow-md transition-all"
              >
                <div className="aspect-[4/3] bg-stone-100">
                  <SmartImage src={item.images[0]} alt={item.name} className="w-full h-full object-cover" fallbackLabel={item.name} />
                </div>
                <div className="p-3.5">
                  <h3 className="text-sm font-semibold text-zinc-900 truncate">{item.name}</h3>
                  <p className="mt-1 text-sm font-bold text-zinc-900 tabular-nums">{formatNPR(item.final_price_npr)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {contactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-zinc-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-zinc-900">Ask about {product.name}</h3>
              <button type="button" onClick={() => setContactOpen(false)} className="p-1 text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSendMessage} className="space-y-3">
              <input
                type="text"
                required
                value={msgName}
                onChange={(e) => setMsgName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
              <input
                type="text"
                required
                value={msgPhone}
                onChange={(e) => setMsgPhone(e.target.value)}
                placeholder="Your phone number"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
              <textarea
                required
                rows={3}
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Write your question for the seller..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800">
                Send Inquiry
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
