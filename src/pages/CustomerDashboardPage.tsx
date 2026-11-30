import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Heart, LogOut, MapPin, MessageSquare, Package, Trash2, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NEPAL_LOCATIONS } from '../data/nepalLocations';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { Message, NotificationItem, Order, Product, SavedAddress } from '../types';
import { SmartImage } from '../components/MediaFallback';

type CustomerTab = 'orders' | 'wishlist' | 'addresses' | 'messages' | 'notifications' | 'profile';

export const CustomerDashboardPage: React.FC = () => {
  const { user, navigate, logout, pushToast, lang, setLang, refreshAuth } = useApp();
  const [tab, setTab] = useState<CustomerTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Address form
  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [province, setProvince] = useState(NEPAL_LOCATIONS[0].name);
  const [district, setDistrict] = useState('Kathmandu');
  const [municipality, setMunicipality] = useState('Kathmandu Metropolitan');
  const [ward, setWard] = useState('10');
  const [fullAddress, setFullAddress] = useState('');
  const [landmark, setLandmark] = useState('');

  // Profile form
  const [profName, setProfName] = useState(user?.full_name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    apiFetch<{ orders: Order[] }>('/api/customer/orders').then((r) => setOrders(r.orders)).catch(() => {});
    apiFetch<{ wishlist: Product[] }>('/api/customer/wishlist').then((r) => setWishlist(r.wishlist)).catch(() => {});
    apiFetch<{ addresses: SavedAddress[] }>('/api/customer/addresses').then((r) => setAddresses(r.addresses)).catch(() => {});
    apiFetch<{ messages: Message[] }>('/api/messages').then((r) => setMessages(r.messages)).catch(() => {});
    apiFetch<{ notifications: NotificationItem[] }>('/api/notifications').then((r) => setNotifications(r.notifications)).catch(() => {});
  }, [user, navigate]);

  const currentProvinceObj = useMemo(
    () => NEPAL_LOCATIONS.find((p) => p.name === province) || NEPAL_LOCATIONS[0],
    [province]
  );
  const districts = useMemo(() => Object.keys(currentProvinceObj.districts), [currentProvinceObj]);
  const municipalities = useMemo(
    () => currentProvinceObj.districts[district] || currentProvinceObj.districts[districts[0]] || [],
    [currentProvinceObj, district, districts]
  );

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ address: SavedAddress }>('/api/customer/addresses', {
        method: 'POST',
        body: JSON.stringify({ label, recipientName, phone, province, district, municipality, ward, fullAddress, landmark }),
      });
      setAddresses((prev) => [res.address, ...prev]);
      setFullAddress('');
      setLandmark('');
      pushToast('Address saved!', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    await apiFetch(`/api/customer/addresses/${id}`, { method: 'DELETE' });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleRemoveWishlist = async (productId: number) => {
    await apiFetch('/api/customer/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    });
    setWishlist((prev) => prev.filter((p) => p.id !== productId));
  };

  const handleMarkNotificationsRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: profName, phone: profPhone, preferredLang: lang }),
      });
      await refreshAuth();
      pushToast('Profile updated.', 'success');
    } catch (err) {
      pushToast((err as Error).message, 'error');
    }
  };

  if (!user) return null;

  const tabs: { id: CustomerTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'wishlist', label: 'Wishlist', icon: Heart },
    { id: 'addresses', label: 'Addresses', icon: MapPin },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Welcome, {user.full_name}</h1>
          <p className="text-sm text-zinc-500">{user.email} · {user.phone}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>

      <div className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active ? 'bg-zinc-900 text-white' : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white border border-zinc-200 text-center">
                <p className="text-sm font-semibold text-zinc-900">You have not placed any orders yet</p>
                <button
                  type="button"
                  onClick={() => navigate('/explore')}
                  className="mt-4 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold"
                >
                  Browse Shops
                </button>
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="p-5 rounded-2xl bg-white border border-zinc-200 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-sm font-bold text-zinc-900">{o.order_code}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {o.shop_name} · {new Date(o.created_at).toLocaleDateString()} · Status:{' '}
                      <strong className="text-zinc-900">{o.status}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-zinc-900 tabular-nums">{formatNPR(o.total_npr)}</span>
                    <button
                      type="button"
                      onClick={() => navigate(`/track/${o.order_code}`)}
                      className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
                    >
                      Track
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'wishlist' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wishlist.length === 0 ? (
              <div className="sm:col-span-3 p-10 rounded-2xl bg-white border border-zinc-200 text-center text-sm text-zinc-500">
                No saved products in your wishlist yet.
              </div>
            ) : (
              wishlist.map((p) => (
                <div key={p.id} className="rounded-2xl bg-white border border-zinc-200 overflow-hidden flex flex-col">
                  <div className="aspect-[4/3] bg-stone-100">
                    <SmartImage src={p.images[0]} alt={p.name} className="w-full h-full object-cover" fallbackLabel={p.name} />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs text-zinc-500">{p.shop_name}</p>
                      <h3 className="text-sm font-semibold text-zinc-900 mt-0.5">{p.name}</h3>
                      <p className="text-sm font-bold text-zinc-900 mt-1 tabular-nums">{formatNPR(p.final_price_npr)}</p>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/shop/${p.shop_slug}/product/${p.id}`)}
                        className="flex-1 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveWishlist(p.id)}
                        className="p-2 rounded-lg border border-zinc-200 text-zinc-500 hover:text-red-700"
                        aria-label="Remove from wishlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-3">
              {addresses.map((a) => (
                <div key={a.id} className="p-4 rounded-2xl bg-white border border-zinc-200 flex justify-between gap-3">
                  <div className="text-sm">
                    <p className="font-bold text-zinc-900">{a.label} · {a.recipient_name}</p>
                    <p className="text-xs text-zinc-600 mt-0.5">{a.phone}</p>
                    <p className="text-xs text-zinc-600 mt-1">
                      {a.full_address}, Ward {a.ward}, {a.municipality}, {a.district}, {a.province}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(a.id)}
                    className="text-zinc-400 hover:text-red-700 p-1 h-fit"
                    aria-label="Delete address"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {addresses.length === 0 && (
                <div className="p-8 rounded-2xl bg-white border border-zinc-200 text-center text-sm text-zinc-500">
                  No saved addresses yet.
                </div>
              )}
            </div>

            <form onSubmit={handleSaveAddress} className="lg:col-span-6 p-5 rounded-2xl bg-white border border-zinc-200 space-y-3">
              <h3 className="text-base font-bold text-zinc-900">Add Delivery Address</h3>
              <div className="grid grid-cols-2 gap-3">
                <input type="text" required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (Home/Office)" className="px-3 py-2 rounded-lg border border-zinc-200 text-sm" />
                <input type="text" required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient Name" className="px-3 py-2 rounded-lg border border-zinc-200 text-sm" />
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 rounded-lg border border-zinc-200 text-sm" />
                <select
                  value={province}
                  onChange={(e) => {
                    setProvince(e.target.value);
                    const pObj = NEPAL_LOCATIONS.find((p) => p.name === e.target.value) || NEPAL_LOCATIONS[0];
                    const d = Object.keys(pObj.districts)[0];
                    setDistrict(d);
                    setMunicipality(pObj.districts[d][0]);
                  }}
                  className="px-3 py-2 rounded-lg border border-zinc-200 text-sm bg-white"
                >
                  {NEPAL_LOCATIONS.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
                </select>
                <select value={district} onChange={(e) => setDistrict(e.target.value)} className="px-3 py-2 rounded-lg border border-zinc-200 text-sm bg-white">
                  {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={municipality} onChange={(e) => setMunicipality(e.target.value)} className="px-3 py-2 rounded-lg border border-zinc-200 text-sm bg-white">
                  {municipalities.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <input type="text" required value={ward} onChange={(e) => setWard(e.target.value)} placeholder="Ward No." className="px-3 py-2 rounded-lg border border-zinc-200 text-sm" />
                <input type="text" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Landmark" className="px-3 py-2 rounded-lg border border-zinc-200 text-sm" />
              </div>
              <input type="text" required value={fullAddress} onChange={(e) => setFullAddress(e.target.value)} placeholder="Street / Tole Address" className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold">
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === 'messages' && (
          <div className="p-5 rounded-2xl bg-white border border-zinc-200 space-y-3">
            {messages.length === 0 ? (
              <p className="text-sm text-zinc-500">No messages with sellers yet. Visit any shop to send an inquiry.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-100">
                  <div className="flex justify-between text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900">
                      {m.sender_role === 'seller' ? `${m.shop_name} (Seller)` : 'You'}
                    </span>
                    <span>{new Date(m.created_at).toLocaleString()}</span>
                  </div>
                  <p className="text-sm text-zinc-800 mt-1">{m.body}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'notifications' && (
          <div className="p-5 rounded-2xl bg-white border border-zinc-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900">Account Notifications</h3>
              <button type="button" onClick={handleMarkNotificationsRead} className="text-xs font-semibold text-red-700">
                Mark all read
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-zinc-500">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className={`p-3.5 rounded-xl border ${n.is_read ? 'bg-white border-zinc-100' : 'bg-amber-50/40 border-amber-200'}`}>
                  <p className="text-sm font-semibold text-zinc-900">{n.title}</p>
                  <p className="text-xs text-zinc-600 mt-0.5">{n.body}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleProfileSave} className="max-w-lg p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <h3 className="text-base font-bold text-zinc-900">Profile & Preferences</h3>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name</label>
              <input type="text" required value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Phone</label>
              <input type="tel" required value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Interface Language</label>
              <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'ne')} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white">
                <option value="en">English</option>
                <option value="ne">नेपाली (Nepali)</option>
              </select>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-sm font-semibold">
              Save Changes
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
