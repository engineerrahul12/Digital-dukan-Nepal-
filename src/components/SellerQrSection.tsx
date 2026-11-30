import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, Printer, Share2 } from 'lucide-react';
import { Shop } from '../types';
import { useApp } from '../context/AppContext';

export const SellerQrSection: React.FC<{ shop: Shop }> = ({ shop }) => {
  const { pushToast } = useApp();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const storeUrl = `${window.location.origin}/shop/${shop.slug}`;

  useEffect(() => {
    QRCode.toDataURL(storeUrl, {
      width: 512,
      margin: 2,
      color: {
        dark: '#18181B',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [storeUrl]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${shop.slug}-qr.png`;
    link.click();
    pushToast('QR Code PNG downloaded!', 'success');
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: shop.name, text: `Scan or visit ${shop.name} online`, url: storeUrl });
      } else {
        await navigator.clipboard.writeText(storeUrl);
        pushToast('Shop URL copied to clipboard!', 'success');
      }
    } catch {
      await navigator.clipboard.writeText(storeUrl).catch(() => {});
      pushToast('Shop URL copied!', 'success');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Printable QR Standee Card */}
      <div className="lg:col-span-6 flex justify-center">
        <div
          className="w-full max-w-sm rounded-3xl bg-white border-2 p-7 text-center shadow-sm"
          style={{ borderColor: shop.primary_color }}
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Digital Dukaan Nepal</p>
          <h2 className="mt-2 text-2xl font-bold text-zinc-900">{shop.name}</h2>
          <p className="text-xs text-zinc-600 mt-1">Scan to visit & order online</p>

          <div className="my-6 p-4 rounded-2xl bg-white border border-zinc-200 inline-block">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={`QR code for ${shop.name}`} className="w-56 h-56 mx-auto" />
            ) : (
              <div className="w-56 h-56 bg-zinc-100 animate-pulse rounded-xl" />
            )}
          </div>

          <p className="font-mono text-xs text-zinc-700 break-all bg-zinc-50 px-3 py-2 rounded-lg border border-zinc-200">
            /shop/{shop.slug}
          </p>
          <p className="mt-3 text-[11px] text-zinc-500">
            {shop.municipality}, {shop.district} · {shop.phone}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="lg:col-span-6 p-6 rounded-2xl bg-white border border-zinc-200 space-y-5 no-print">
        <div>
          <h3 className="text-lg font-bold text-zinc-900">Share & Print Your Shop QR</h3>
          <p className="text-sm text-zinc-600 mt-1">
            Place this QR card at your shop counter, print it on delivery bags, or share it on Viber, WhatsApp, and Instagram.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-3">
          <span className="font-mono text-xs text-zinc-700 truncate">{storeUrl}</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(storeUrl);
              pushToast('Copied link!', 'success');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-800 shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-zinc-200 bg-white text-zinc-900 text-xs font-semibold hover:bg-zinc-50"
          >
            <Printer className="w-4 h-4" />
            <span>Print QR Card</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
          >
            <Share2 className="w-4 h-4" />
            <span>Share Shop</span>
          </button>
        </div>
      </div>
    </div>
  );
};
