import React, { useEffect, useMemo, useState } from 'react';
import { Banknote, Building2, CheckCircle2, CreditCard, ShieldCheck, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NEPAL_LOCATIONS } from '../data/nepalLocations';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { SavedAddress } from '../types';
import { SmartImage } from '../components/MediaFallback';

interface CreatedOrderSummary {
  id: number;
  order_code: string;
  shop_id: number;
  shop_name: string;
  total_npr: number;
  payment_method: string;
  payment_status: string;
  gateway_session: {
    gateway: string;
    payment_code: string;
    merchant_ref: string;
    amount_npr: number;
    integration_mode: string;
    instructions: string;
  } | null;
}

export const CheckoutPage: React.FC = () => {
  const { cart, clearCart, user, navigate, pushToast, t } = useApp();

  const [customerName, setCustomerName] = useState(user?.full_name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [province, setProvince] = useState(NEPAL_LOCATIONS[0].name);
  const [district, setDistrict] = useState('Kathmandu');
  const [municipality, setMunicipality] = useState('Kathmandu Metropolitan');
  const [ward, setWard] = useState('10');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'esewa' | 'khalti' | 'bank_transfer'>('cod');

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrders, setPlacedOrders] = useState<CreatedOrderSummary[]>([]);
  const [gatewayRefs, setGatewayRefs] = useState<Record<string, string>>({});
  const [recordedCodes, setRecordedCodes] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (user) {
      apiFetch<{ addresses: SavedAddress[] }>('/api/customer/addresses')
        .then((res) => setSavedAddresses(res.addresses))
        .catch(() => {});
    }
  }, [user]);

  const currentProvinceObj = useMemo(
    () => NEPAL_LOCATIONS.find((p) => p.name === province) || NEPAL_LOCATIONS[0],
    [province]
  );
  const districts = useMemo(() => Object.keys(currentProvinceObj.districts), [currentProvinceObj]);
  const municipalities = useMemo(
    () => currentProvinceObj.districts[district] || currentProvinceObj.districts[districts[0]] || [],
    [currentProvinceObj, district, districts]
  );

  const handleProvinceChange = (nextProv: string) => {
    setProvince(nextProv);
    const pObj = NEPAL_LOCATIONS.find((p) => p.name === nextProv) || NEPAL_LOCATIONS[0];
    const firstDist = Object.keys(pObj.districts)[0];
    setDistrict(firstDist);
    setMunicipality(pObj.districts[firstDist][0]);
  };

  const handleDistrictChange = (nextDist: string) => {
    setDistrict(nextDist);
    const list = currentProvinceObj.districts[nextDist] || [];
    if (list[0]) setMunicipality(list[0]);
  };

  const applySavedAddress = (addr: SavedAddress) => {
    setCustomerName(addr.recipient_name);
    setCustomerPhone(addr.phone);
    setProvince(addr.province);
    setDistrict(addr.district);
    setMunicipality(addr.municipality);
    setWard(addr.ward);
    setDeliveryAddress(addr.full_address);
    setLandmark(addr.landmark || '');
  };

  const summary = useMemo(() => {
    const byShop = new Map<number, { subtotal: number; fee: number; threshold: number }>();
    let originalSum = 0;
    let subtotal = 0;

    for (const item of cart) {
      originalSum += item.priceNpr * item.quantity;
      subtotal += item.finalPriceNpr * item.quantity;
      const prev = byShop.get(item.shopId) || {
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

    return {
      subtotal,
      discount: Math.max(0, originalSum - subtotal),
      deliveryFee,
      grandTotal: subtotal + deliveryFee,
    };
  }, [cart]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ orders: CreatedOrderSummary[] }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          customerName,
          customerPhone,
          customerEmail,
          province,
          district,
          municipality,
          ward,
          deliveryAddress,
          landmark,
          orderNotes,
          paymentMethod,
        }),
      });
      setPlacedOrders(res.orders);
      clearCart();
      pushToast('Order placed successfully!', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitGatewayRef = async (orderCode: string) => {
    const ref = gatewayRefs[orderCode]?.trim();
    if (!ref) {
      pushToast('Enter your transaction or voucher reference ID.', 'error');
      return;
    }
    try {
      await apiFetch('/api/payments/gateway-confirm', {
        method: 'POST',
        body: JSON.stringify({ orderCode, gatewayRef: ref }),
      });
      setRecordedCodes((prev) => ({ ...prev, [orderCode]: true }));
      pushToast('Payment reference recorded for seller verification.', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  if (placedOrders.length > 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 pb-24">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-zinc-200 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-8 h-8 text-teal-700 shrink-0" />
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">Order Placed!</h1>
              <p className="text-sm text-zinc-600 mt-1">
                Thank you, {customerName}. Save your Order ID(s) below to track delivery anytime.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {placedOrders.map((ord) => (
              <div key={ord.order_code} className="p-5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-zinc-500">{ord.shop_name}</p>
                    <p className="font-mono text-lg font-bold text-zinc-900">{ord.order_code}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-base font-bold text-zinc-900">{formatNPR(ord.total_npr)}</p>
                    <p className="text-xs text-zinc-500 uppercase">{ord.payment_method.replace('_', ' ')}</p>
                  </div>
                </div>

                {ord.gateway_session && (
                  <div className="p-4 rounded-xl bg-white border border-zinc-200 space-y-2.5">
                    <p className="text-xs font-semibold text-zinc-900">
                      {ord.gateway_session.gateway === 'esewa'
                        ? 'eSewa Gateway Integration (Reference Recording)'
                        : ord.gateway_session.gateway === 'khalti'
                        ? 'Khalti Gateway Integration (Reference Recording)'
                        : 'Bank Transfer / Fonepay Reference'}
                    </p>
                    <p className="text-xs text-zinc-600 leading-relaxed">{ord.gateway_session.instructions}</p>
                    {recordedCodes[ord.order_code] ? (
                      <p className="text-xs font-semibold text-teal-700">
                        Reference recorded ({gatewayRefs[ord.order_code]}) · Status: Awaiting Seller Verification
                      </p>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={gatewayRefs[ord.order_code] || ''}
                          onChange={(e) => setGatewayRefs((prev) => ({ ...prev, [ord.order_code]: e.target.value }))}
                          placeholder="Enter Transaction / Voucher ID (e.g. ESW-12345)"
                          className="flex-1 px-3 py-2 rounded-lg border border-zinc-200 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitGatewayRef(ord.order_code)}
                          className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 whitespace-nowrap"
                        >
                          Submit Payment Ref
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate(`/track/${ord.order_code}`)}
                    className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
                  >
                    Track Order {ord.order_code}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            ← Continue exploring shops
          </button>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">Your shopping bag is empty</h1>
        <p className="mt-2 text-sm text-zinc-600">Add products from any Nepali storefront before checking out.</p>
        <button
          type="button"
          onClick={() => navigate('/explore')}
          className="mt-6 px-5 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold"
        >
          Explore Shops
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6">{t('checkoutTitle')}</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {savedAddresses.length > 0 && (
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <p className="text-xs font-semibold text-zinc-500 mb-2.5">Use Saved Address</p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => applySavedAddress(addr)}
                    className="px-3 py-2 rounded-xl border border-zinc-200 text-xs font-medium text-zinc-800 hover:border-red-700 text-left"
                  >
                    <span className="font-semibold block">{addr.label}</span>
                    <span className="text-zinc-500">{addr.municipality}, Ward {addr.ward}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer Contact */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <h2 className="text-base font-bold text-zinc-900">1. Customer Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Aarav Thapa"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Email (optional for order updates)</label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>
          </div>

          {/* Delivery Location */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <h2 className="text-base font-bold text-zinc-900">2. Delivery Address in Nepal</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <label className="block text-xs font-medium text-zinc-700 mb-1">Municipality / Metro *</label>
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
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Ward No. *</label>
                <input
                  type="text"
                  required
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  placeholder="e.g. 10"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Full Street / Tole Address *</label>
              <input
                type="text"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="e.g. Shankhamul Marg, House 14"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Nearby Landmark</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g. Near Bhatbhateni / Temple"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Order Notes</label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Call before arriving..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <h2 className="text-base font-bold text-zinc-900">3. Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: 'cod', title: 'Cash on Delivery', desc: 'Pay in cash when parcel arrives', icon: Banknote },
                { id: 'esewa', title: 'eSewa Digital Wallet', desc: 'Integration-ready ePay v2 flow', icon: Smartphone },
                { id: 'khalti', title: 'Khalti Wallet', desc: 'Integration-ready KPG-2 flow', icon: CreditCard },
                { id: 'bank_transfer', title: 'Bank Transfer / Fonepay', desc: 'Direct bank transfer with ref ID', icon: Building2 },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as typeof paymentMethod)}
                    className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                      active ? 'border-red-700 bg-red-50/40 ring-1 ring-red-700' : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${active ? 'text-red-700' : 'text-zinc-500'}`} />
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{m.title}</p>
                      <p className="text-xs text-zinc-500 mt-0.5">{m.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-5">
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 sticky top-20 space-y-4">
            <h2 className="text-base font-bold text-zinc-900">Order Summary</h2>
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.productId} className="flex items-center gap-3 text-sm">
                  <SmartImage
                    src={item.image}
                    alt={item.name}
                    className="w-12 h-12 rounded-lg object-cover border border-zinc-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-zinc-900 truncate">{item.name}</p>
                    <p className="text-xs text-zinc-500">
                      {item.shopName} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-zinc-900 tabular-nums shrink-0">
                    {formatNPR(item.finalPriceNpr * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-zinc-200 space-y-2 text-sm">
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
              <div className="flex justify-between pt-3 border-t border-zinc-200 text-lg font-bold text-zinc-900">
                <span>{t('grandTotal')}</span>
                <span className="tabular-nums">{formatNPR(summary.grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50 min-h-[48px]"
            >
              {submitting ? 'Placing Order...' : t('placeOrder')}
            </button>

            <p className="text-xs text-zinc-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>Order totals verified server-side in NPR</span>
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};
