import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNPR } from '../i18n';
import { apiFetch } from '../lib/api';
import { Category, Shop } from '../types';
import { PWAInstallButton, SmartImage } from '../components/MediaFallback';

export const LandingPage: React.FC = () => {
  const { navigate, t, lang } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [featuredShops, setFeaturedShops] = useState<Shop[]>([]);
  const [loadingShops, setLoadingShops] = useState(true);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
    apiFetch<{ shops: Shop[] }>('/api/shops?featured=true')
      .then((res) => setFeaturedShops(res.shops.slice(0, 3)))
      .catch(() => {})
      .finally(() => setLoadingShops(false));
  }, []);

  const whyItems = [
    {
      icon: Store,
      title: lang === 'ne' ? 'कोडिङ आवश्यक पर्दैन' : 'No coding required',
      desc: 'Launch your custom online storefront in minutes with ready-made themes, colors, and Nepali NPR pricing.',
    },
    {
      icon: Smartphone,
      title: lang === 'ne' ? 'मोबाइल मैत्री डिजाइन' : 'Mobile friendly',
      desc: 'Designed first for Android smartphones used across Nepal with fast loading and thumb-friendly shopping.',
    },
    {
      icon: ShoppingBag,
      title: lang === 'ne' ? 'सजिलो सामान व्यवस्थापन' : 'Easy product management',
      desc: 'Add multiple photos, discounts, SKUs, and stock alerts from your phone or laptop anytime.',
    },
    {
      icon: CheckCircle2,
      title: lang === 'ne' ? 'अनलाइन अर्डर र बिल' : 'Online orders & invoices',
      desc: 'Receive instant order notifications, confirm deliveries, and generate printable customer invoices.',
    },
    {
      icon: QrCode,
      title: lang === 'ne' ? 'QR पसल सेयरिङ' : 'QR shop sharing',
      desc: 'Every shop gets a printable QR standee card so walk-in buyers can scan and order on WhatsApp or web.',
    },
    {
      icon: Wallet,
      title: lang === 'ne' ? 'नेपाल-केन्द्रित भुक्तानी' : 'Nepal-focused payment options',
      desc: 'Accept Cash on Delivery alongside integration-ready eSewa, Khalti, and Bank Transfer workflows.',
    },
    {
      icon: BarChart3,
      title: lang === 'ne' ? 'बिक्री र आम्दानी विश्लेषण' : 'Sales analytics',
      desc: 'Track daily revenue, weekly orders, best-selling products, and repeat customers in real time.',
    },
  ];

  const steps = [
    { num: '01', title: 'Create account', desc: 'Register with your name, email, phone, and Nepal address.' },
    { num: '02', title: 'Create your shop', desc: 'Get an instant storefront link like /shop/your-shop-name.' },
    { num: '03', title: 'Add products', desc: 'Upload photos, set NPR prices, discounts, and stock levels.' },
    { num: '04', title: 'Share your shop', desc: 'Post your shop link or print your counter QR card.' },
    { num: '05', title: 'Receive orders', desc: 'Confirm orders, track deliveries, and grow repeat sales.' },
  ];

  const plans = [
    {
      id: 'free',
      name: 'Free',
      audience: 'For getting started online',
      price: 0,
      features: ['Up to 15 products', 'Public /shop/slug storefront', 'Order management & invoices', 'Automatic Shop QR code'],
      cta: 'Start Free',
      highlight: false,
    },
    {
      id: 'starter',
      name: 'Starter',
      audience: 'For growing local shops',
      price: 499,
      features: ['Up to 100 products', 'Custom shop colors & layout', 'Sales & customer analytics', 'Customer messaging inbox'],
      cta: 'Choose Starter',
      highlight: false,
    },
    {
      id: 'pro',
      name: 'Pro',
      audience: 'For scaling retail brands',
      price: 1499,
      features: ['Unlimited products', 'Premium artisan & bold themes', 'Advanced revenue reports', 'Priority verification & support'],
      cta: 'Choose Pro',
      highlight: true,
    },
    {
      id: 'business',
      name: 'Business',
      audience: 'For high-volume merchants',
      price: 3499,
      features: ['Unlimited products & staff tools', 'Featured homepage placement', 'Dedicated onboarding support', 'Full analytics & export'],
      cta: 'Choose Business',
      highlight: false,
    },
  ];

  return (
    <div className="pb-16 md:pb-0">
      {/* HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-red-700 tracking-wide">
              {t('brand')} · {t('tagline')}
            </p>
            <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-zinc-900 leading-[1.1] max-w-xl">
              {t('heroTitle')}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-zinc-600 leading-relaxed max-w-xl">
              {t('heroSubtitle')}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 transition-colors min-h-[48px]"
              >
                <span>{t('heroPrimaryCta')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/explore')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-zinc-300 bg-white text-zinc-900 text-sm font-semibold hover:bg-zinc-50 transition-colors min-h-[48px]"
              >
                <span>{t('heroSecondaryCta')}</span>
              </button>
              <PWAInstallButton />
            </div>
            <div className="mt-8 pt-6 border-t border-zinc-200/80 grid grid-cols-3 gap-4 max-w-lg">
              <div>
                <p className="text-xl font-bold text-zinc-900 tabular-nums">7 Provinces</p>
                <p className="text-xs text-zinc-500 mt-0.5">Nationwide delivery fields</p>
              </div>
              <div>
                <p className="text-xl font-bold text-zinc-900 tabular-nums">NPR (Rs.)</p>
                <p className="text-xs text-zinc-500 mt-0.5">COD, eSewa & Khalti ready</p>
              </div>
              <div>
                <p className="text-xl font-bold text-zinc-900 tabular-nums">EN / ने</p>
                <p className="text-xs text-zinc-500 mt-0.5">Bilingual storefront UI</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="h-full min-h-[320px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-zinc-200 bg-stone-100 relative">
              <SmartImage
                src="/src/assets/images/hero_nepal_storefront_1796036512936.jpg"
                alt="Nepali boutique owner managing online storefront on Digital Dukaan Nepal"
                className="w-full h-full object-cover"
                kind="shop"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 sm:p-6 text-white">
                <p className="text-xs text-amber-300 font-medium">Live Storefront · /shop/himalayan-hues-kathmandu</p>
                <div className="mt-1 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-base sm:text-lg font-semibold">Himalayan Hues, Kathmandu</p>
                    <p className="text-xs text-zinc-200">Handwoven Dhaka & Cashmere · Verified Seller</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/shop/himalayan-hues-kathmandu')}
                    className="px-3.5 py-2 rounded-lg bg-white text-zinc-900 text-xs font-semibold hover:bg-zinc-100 whitespace-nowrap shrink-0"
                  >
                    View Live Shop
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED NEPALI SHOPS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-zinc-200/80">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900">{t('featuredShopsTitle')}</h2>
            <p className="text-sm text-zinc-600 mt-1">Real local storefronts live on Digital Dukaan Nepal today.</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="text-sm font-semibold text-red-700 hover:text-red-800 inline-flex items-center gap-1"
          >
            <span>Explore all shops</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loadingShops ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 rounded-2xl bg-zinc-100 animate-pulse border border-zinc-200" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredShops.map((s) => (
              <div
                key={s.id}
                onClick={() => navigate(`/shop/${s.slug}`)}
                className="group cursor-pointer rounded-2xl bg-white border border-zinc-200 overflow-hidden hover:shadow-md transition-all"
              >
                <div className="aspect-[16/9] bg-stone-100 overflow-hidden">
                  <SmartImage
                    src={s.cover_url || s.logo_url}
                    alt={s.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    kind="shop"
                    fallbackLabel={s.name}
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span>{s.district}, {s.municipality}</span>
                    {s.verification_status === 'verified' && (
                      <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-lg font-semibold text-zinc-900">{s.name}</h3>
                  <p className="mt-1 text-sm text-zinc-600 line-clamp-2">{s.tagline}</p>
                  <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-medium text-zinc-700 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      {s.avg_rating || 4.8} ({s.product_count || 0} products)
                    </span>
                    <span className="font-semibold text-red-700 group-hover:underline">{t('visitShop')} →</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* WHY DIGITAL DUKAAN */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-zinc-200/80">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900">{t('whyTitle')}</h2>
          <p className="mt-2 text-base text-zinc-600">{t('whySubtitle')}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {whyItems.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-6 rounded-2xl bg-white border border-zinc-200">
                <Icon className="w-6 h-6 text-red-700" />
                <h3 className="mt-4 text-base font-semibold text-zinc-900">{item.title}</h3>
                <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-zinc-200/80">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900">{t('howTitle')}</h2>
          <p className="mt-2 text-base text-zinc-600">{t('howSubtitle')}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {steps.map((step) => (
            <div key={step.num} className="p-5 rounded-2xl bg-white border border-zinc-200 flex flex-col">
              <span className="font-mono text-xs font-semibold text-red-700 tabular-nums">{step.num}.</span>
              <h3 className="mt-2 text-base font-semibold text-zinc-900">{step.title}</h3>
              <p className="mt-1.5 text-xs sm:text-sm text-zinc-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* POPULAR CATEGORIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-zinc-200/80">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900">{t('categoriesTitle')}</h2>
            <p className="mt-1 text-sm text-zinc-600">{t('categoriesSubtitle')}</p>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => navigate(`/explore?category=${encodeURIComponent(c.slug)}`)}
              className="p-4 rounded-xl bg-white border border-zinc-200 text-left hover:border-red-700/50 hover:shadow-sm transition-all min-h-[76px]"
            >
              <p className="text-sm font-semibold text-zinc-900">{lang === 'ne' ? c.name_ne : c.name_en}</p>
              <p className="text-xs text-zinc-500 mt-1">{lang === 'ne' ? c.name_en : c.name_ne}</p>
            </button>
          ))}
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-zinc-200/80">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900">{t('pricingTitle')}</h2>
          <p className="mt-2 text-base text-zinc-600">{t('pricingSubtitle')}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`p-6 rounded-2xl flex flex-col justify-between bg-white border ${
                plan.highlight ? 'border-red-700 ring-1 ring-red-700' : 'border-zinc-200'
              }`}
            >
              <div>
                <p className="text-xs font-medium text-zinc-500">{plan.audience}</p>
                <h3 className="mt-1 text-xl font-bold text-zinc-900">{plan.name}</h3>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-zinc-900 tabular-nums">
                    {plan.price === 0 ? 'Free' : formatNPR(plan.price)}
                  </span>
                  {plan.price > 0 && <span className="text-xs text-zinc-500">/ month</span>}
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-zinc-700">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/register?plan=${plan.id}`)}
                className={`mt-6 w-full py-2.5 rounded-xl text-sm font-semibold transition-colors min-h-[44px] ${
                  plan.highlight
                    ? 'bg-red-700 text-white hover:bg-red-800'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800'
                }`}
              >
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT & FOOTER */}
      <footer id="about" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-zinc-200">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-zinc-200">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2 font-display font-bold text-lg text-zinc-900">
              <Sparkles className="w-5 h-5 text-red-700" />
              <span>Digital Dukaan Nepal</span>
            </div>
            <p className="mt-2.5 text-sm text-zinc-600 max-w-md leading-relaxed">
              Built for clothing boutiques, electronics stores, organic farms, bakeries, stationery shops, and home
              entrepreneurs across Nepal. Your Shop. Online. Simple.
            </p>
          </div>
          <div className="md:col-span-3 space-y-2 text-sm">
            <p className="font-semibold text-zinc-900">Marketplace</p>
            <button type="button" onClick={() => navigate('/explore')} className="block text-zinc-600 hover:text-zinc-900">
              Explore Shops
            </button>
            <button type="button" onClick={() => navigate('/track')} className="block text-zinc-600 hover:text-zinc-900">
              Track Order
            </button>
            <button type="button" onClick={() => navigate('/register')} className="block text-zinc-600 hover:text-zinc-900">
              Open a Store
            </button>
          </div>
          <div className="md:col-span-4 space-y-2 text-sm">
            <p className="font-semibold text-zinc-900">Portals & Operations</p>
            <button type="button" onClick={() => navigate('/login')} className="block text-zinc-600 hover:text-zinc-900">
              Seller & Customer Login
            </button>
            <button type="button" onClick={() => navigate('/admin')} className="block text-zinc-600 hover:text-zinc-900">
              Platform Admin Console
            </button>
            <a href="/sitemap.xml" className="block text-zinc-600 hover:text-zinc-900">
              XML Sitemap
            </a>
          </div>
        </div>
        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} Digital Dukaan Nepal. Empowering local Nepali commerce.</p>
          <p>Currency: NPR (Rs.) · English & नेपाली</p>
        </div>
      </footer>
    </div>
  );
};
