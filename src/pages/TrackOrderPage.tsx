import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Package, Search, Truck, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { Order, OrderItem } from '../types';
import { InvoiceModal } from '../components/InvoiceModal';
import { SmartImage } from '../components/MediaFallback';

const PIPELINE = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered'] as const;

export const TrackOrderPage: React.FC<{ initialCode?: string }> = ({ initialCode = '' }) => {
  const { navigate, t } = useApp();
  const [codeInput, setCodeInput] = useState(initialCode || 'DDN-2026-000101');
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);

  const fetchOrder = async (code: string) => {
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ order: Order; items: OrderItem[] }>(
        `/api/orders/track/${encodeURIComponent(code.trim())}`
      );
      setOrder(res.order);
      setItems(res.items);
    } catch (err) {
      setOrder(null);
      setItems([]);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCodeInput(initialCode);
      fetchOrder(initialCode);
    } else {
      fetchOrder('DDN-2026-000101');
    }
  }, [initialCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    navigate(`/track/${encodeURIComponent(codeInput.trim().toUpperCase())}`);
    fetchOrder(codeInput.trim());
  };

  const currentStepIndex = order ? PIPELINE.indexOf(order.status as (typeof PIPELINE)[number]) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="max-w-xl">
        <h1 className="text-3xl font-bold text-zinc-900">{t('trackOrderTitle')}</h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Enter your Digital Dukaan Order ID (for example, <span className="font-mono">DDN-2026-000101</span> or{' '}
          <span className="font-mono">DDN-2026-000102</span>).
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="DDN-2026-000101"
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-zinc-200 bg-white text-sm font-mono uppercase focus:outline-none focus:border-red-700"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 whitespace-nowrap"
        >
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {error && (
        <div className="mt-6 p-5 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-900">
          {error}
        </div>
      )}

      {order && (
        <div className="mt-6 p-6 rounded-2xl bg-white border border-zinc-200 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-200">
            <div>
              <p className="text-xs text-zinc-500">Order Reference</p>
              <h2 className="font-mono text-xl font-bold text-zinc-900 mt-0.5">{order.order_code}</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Placed on {new Date(order.created_at).toLocaleString()} · Shop:{' '}
                <button
                  type="button"
                  onClick={() => navigate(`/shop/${order.shop_slug}`)}
                  className="font-semibold text-red-700 hover:underline"
                >
                  {order.shop_name}
                </button>
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowInvoice(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                <FileText className="w-4 h-4" />
                <span>View Invoice</span>
              </button>
            </div>
          </div>

          {/* Pipeline Timeline */}
          {order.status === 'Cancelled' ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-900">
              <XCircle className="w-5 h-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Order Cancelled</p>
                {order.tracking_note && <p className="text-xs mt-0.5">{order.tracking_note}</p>}
              </div>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                {PIPELINE.map((step, idx) => {
                  const done = idx <= currentStepIndex;
                  return (
                    <div
                      key={step}
                      className={`p-3 rounded-xl border text-center ${
                        done ? 'border-teal-700 bg-teal-50/60 text-teal-950' : 'border-zinc-200 bg-zinc-50 text-zinc-400'
                      }`}
                    >
                      <CheckCircle2 className={`w-4 h-4 mx-auto mb-1 ${done ? 'text-teal-700' : 'text-zinc-300'}`} />
                      <p className="text-[11px] font-semibold leading-tight">{step}</p>
                    </div>
                  );
                })}
              </div>
              {(order.delivery_partner || order.tracking_note) && (
                <div className="mt-4 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start gap-2.5 text-xs text-zinc-700">
                  <Truck className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                  <div>
                    {order.delivery_partner && (
                      <p className="font-semibold text-zinc-900">Delivery Partner: {order.delivery_partner}</p>
                    )}
                    {order.tracking_note && <p className="mt-0.5">{order.tracking_note}</p>}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Items & Address */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">
            <div className="md:col-span-7 space-y-3">
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-zinc-500" />
                <span>Ordered Products</span>
              </h3>
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 p-3 rounded-xl border border-zinc-100 bg-zinc-50/70">
                  <SmartImage
                    src={item.product_image}
                    alt={item.product_name}
                    className="w-12 h-12 rounded-lg object-cover border border-zinc-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 truncate">{item.product_name}</p>
                    <p className="text-xs text-zinc-500 tabular-nums">
                      {formatNPR(item.unit_price_npr)} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-zinc-900 tabular-nums">{formatNPR(item.line_total_npr)}</p>
                </div>
              ))}
            </div>

            <div className="md:col-span-5 p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3 text-xs">
              <div>
                <p className="text-zinc-500 font-medium">Delivery Address</p>
                <p className="text-sm font-semibold text-zinc-900 mt-0.5">{order.customer_name}</p>
                <p className="text-zinc-600">{order.customer_phone}</p>
                <p className="text-zinc-700 mt-1">
                  {order.delivery_address}, Ward {order.ward}, {order.municipality}, {order.district}
                </p>
              </div>
              <div className="pt-3 border-t border-zinc-200 space-y-1">
                <div className="flex justify-between text-zinc-600">
                  <span>Payment Method</span>
                  <span className="font-semibold uppercase text-zinc-900">{order.payment_method.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Payment Status</span>
                  <span className="font-semibold capitalize text-zinc-900">{order.payment_status.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-zinc-200 text-sm font-bold text-zinc-900">
                  <span>Total</span>
                  <span className="tabular-nums">{formatNPR(order.total_npr)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showInvoice && order && (
        <InvoiceModal order={{ ...order, items }} onClose={() => setShowInvoice(false)} />
      )}
    </div>
  );
};
