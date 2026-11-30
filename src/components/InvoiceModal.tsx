import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatNPR } from '../i18n';
import { Order } from '../types';

interface InvoiceModalProps {
  order: Order;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between no-print">
          <h3 className="text-base font-semibold text-zinc-900">Order Invoice · {order.order_code}</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-sm text-zinc-800">
          <div className="flex flex-wrap justify-between gap-4 border-b border-zinc-200 pb-5">
            <div>
              <p className="text-xs font-medium text-zinc-500">Issued via Digital Dukaan Nepal</p>
              <h2 className="text-xl font-bold text-zinc-900 mt-1">{order.shop_name || 'Seller Storefront'}</h2>
              {order.shop_address && <p className="text-xs text-zinc-600 mt-0.5">{order.shop_address}</p>}
              {order.shop_phone && <p className="text-xs text-zinc-600">Tel: {order.shop_phone}</p>}
            </div>
            <div className="text-left sm:text-right">
              <p className="font-mono text-base font-semibold text-zinc-900">{order.order_code}</p>
              <p className="text-xs text-zinc-500 mt-1">
                Date: {new Date(order.created_at).toLocaleDateString()}
              </p>
              <p className="text-xs text-zinc-600 mt-0.5">
                Status: <strong className="text-zinc-900">{order.status}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-zinc-50 p-4 rounded-xl border border-zinc-200/80">
            <div>
              <p className="text-xs font-medium text-zinc-500">Billed & Shipped To</p>
              <p className="font-semibold text-zinc-900 mt-1">{order.customer_name}</p>
              <p className="text-xs text-zinc-600">{order.customer_phone}</p>
              <p className="text-xs text-zinc-600 mt-1">
                {order.delivery_address}, Ward {order.ward}
                <br />
                {order.municipality}, {order.district}, {order.province}
              </p>
              {order.landmark && <p className="text-xs text-zinc-500 mt-0.5">Landmark: {order.landmark}</p>}
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-500">Payment & Delivery</p>
              <p className="text-xs text-zinc-700 mt-1">
                Method: <strong className="uppercase">{order.payment_method.replace('_', ' ')}</strong>
              </p>
              <p className="text-xs text-zinc-700 mt-0.5">
                Payment Status: <strong className="capitalize">{order.payment_status.replace('_', ' ')}</strong>
              </p>
              {order.payment_reference && (
                <p className="text-xs font-mono text-zinc-600 mt-0.5">Ref: {order.payment_reference}</p>
              )}
              {order.delivery_partner && (
                <p className="text-xs text-zinc-700 mt-1">Courier: {order.delivery_partner}</p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-2.5 font-medium">Item</th>
                  <th className="py-2.5 font-medium text-right">Unit Price</th>
                  <th className="py-2.5 font-medium text-right">Qty</th>
                  <th className="py-2.5 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {(order.items || []).map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 font-medium text-zinc-900">{item.product_name}</td>
                    <td className="py-3 text-right tabular-nums text-zinc-600">{formatNPR(item.unit_price_npr)}</td>
                    <td className="py-3 text-right tabular-nums text-zinc-600">{item.quantity}</td>
                    <td className="py-3 text-right tabular-nums font-medium text-zinc-900">
                      {formatNPR(item.line_total_npr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-zinc-200 pt-4">
            <div className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatNPR(order.subtotal_npr)}</span>
              </div>
              {order.discount_npr > 0 && (
                <div className="flex justify-between text-teal-700">
                  <span>Product Discount</span>
                  <span className="tabular-nums">- {formatNPR(order.discount_npr)}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>Delivery Fee</span>
                <span className="tabular-nums">
                  {order.delivery_fee_npr === 0 ? 'Free' : formatNPR(order.delivery_fee_npr)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-200 text-base font-bold text-zinc-900">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatNPR(order.total_npr)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
