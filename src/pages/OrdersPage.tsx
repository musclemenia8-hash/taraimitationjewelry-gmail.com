import React, { useEffect } from 'react';
import { ExternalLink, MessageCircle, Package, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppOrderUrl, formatINR, updateDocumentMeta } from '../lib/format';
import type { OrderIntent } from '../types/store';

const STATUS_LABELS: Record<OrderIntent['status'], { label: string; style: string }> = {
  whatsapp_initiated: {
    label: 'WhatsApp Order Initiated',
    style: 'bg-[#F3DADD] text-[#AD707B] border-[#C98791]/50',
  },
  confirmed: {
    label: 'Confirmed',
    style: 'bg-[#E8C1C2]/70 text-[#3B2923] border-[#C98791]/60',
  },
  dispatched: {
    label: 'Dispatched',
    style: 'bg-[#F1DFC9] text-[#49392C] border-[#D8B66A]/65',
  },
  cancelled: {
    label: 'Cancelled',
    style: 'bg-[#F8F0E7] text-[#59443D] border-[#D4BFA2]',
  },
};

export const OrdersPage: React.FC = () => {
  const { customerOrders, settings, cartCount, navigate } = useStore();

  useEffect(() => {
    updateDocumentMeta('My Orders – Tara Imitation Jewelry');
  }, []);

  return (
    <main className="max-w-5xl mx-auto px-3 sm:px-6 py-7 sm:py-11">
      <div className="mb-8 pb-5 border-b border-[#C98791]/40 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
            Order History
          </p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
            My Orders
          </h1>
        </div>
        <span className="text-xs font-semibold text-[#59443D] tabular-nums">
          {customerOrders.length} order{customerOrders.length === 1 ? '' : 's'}
        </span>
      </div>

      {customerOrders.length === 0 ? (
        <div className="rounded-2xl bg-[#F0E2D1] border border-[#C98791]/40 p-10 sm:p-12 text-center shadow-[0_8px_24px_rgba(73,57,44,0.08)]">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F3DADD] border border-[#C98791] flex items-center justify-center text-[#AD707B] mb-4">
            <Package className="w-6 h-6" strokeWidth={1.65} />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#3B2923]">No Previous Orders Yet</h2>
          <p className="text-sm text-[#59443D] mt-2 mb-6 max-w-md mx-auto leading-relaxed">
            Your jewellery orders placed with Tara Imitation Jewelry will appear here along with item details and order status.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="px-6 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors shadow-xs"
            >
              Explore All Products
            </button>
            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/cart')}
                className="px-6 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791] text-[#AD707B] text-sm font-semibold hover:bg-[#F3DADD] transition-colors inline-flex items-center gap-1.5"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>View Cart ({cartCount})</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {customerOrders.map((order) => {
            const statusInfo = STATUS_LABELS[order.status] || STATUS_LABELS.whatsapp_initiated;
            const { url: waUrl } = buildWhatsAppOrderUrl(
              {
                customerName: order.customerName,
                mobileNumber: order.mobileNumber,
                address: order.address,
                city: order.city,
                state: order.state,
                pinCode: order.pinCode,
                items: order.items,
                subtotal: order.subtotal,
                couponCode: order.couponCode,
                discountAmount: order.discountAmount,
                finalAmount: order.finalAmount,
              },
              settings.whatsappNumber
            );

            return (
              <article
                key={order.id}
                className="rounded-2xl bg-[#F8F0E7] border border-[#C98791]/45 overflow-hidden shadow-[0_8px_24px_rgba(73,57,44,0.08)]"
              >
                {/* Order Header */}
                <div className="px-4 sm:px-6 py-3.5 bg-[#F0E2D1] border-b border-[#C98791]/30 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#3B2923] tabular-nums">
                      Order ID: <span className="font-mono">{order.id}</span>
                    </p>
                    <p className="text-[11px] text-[#59443D] mt-0.5">
                      {new Date(order.createdAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${statusInfo.style}`}
                  >
                    {statusInfo.label}
                  </span>
                </div>

                {/* Ordered Items */}
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="space-y-2.5">
                    {order.items.map((item) => (
                      <div
                        key={`${order.id}-${item.productId}`}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FFF8F0] border border-[#D8B66A]/35"
                      >
                        <button
                          type="button"
                          onClick={() => navigate(`/product/${item.productId}`)}
                          className="w-14 h-16 rounded-lg overflow-hidden bg-[#F8F0E7] shrink-0"
                        >
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/product/${item.productId}`)}
                            className="text-left text-sm font-semibold text-[#3B2923] hover:text-[#AD707B] line-clamp-1 transition-colors"
                          >
                            {item.name}
                          </button>
                          <p className="text-[11px] text-[#59443D] tabular-nums">
                            {item.code} · Qty: {item.quantity}
                          </p>
                          <p className="text-xs font-bold text-[#AD707B] mt-0.5 tabular-nums">
                            {formatINR(item.price * item.quantity)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Delivery & Totals */}
                  <div className="pt-3 border-t border-[#D8B66A]/35 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1 text-[#59443D]">
                      <p className="font-semibold text-[#3B2923]">Delivery Details</p>
                      <p>{order.customerName} · {order.mobileNumber}</p>
                      <p>
                        {order.address}, {order.city}, {order.state} – {order.pinCode}
                      </p>
                    </div>
                    <div className="space-y-1 sm:text-right">
                      <p className="text-[#59443D] tabular-nums">Subtotal: {formatINR(order.subtotal)}</p>
                      {order.discountAmount > 0 && (
                        <p className="text-[#AD707B] font-semibold tabular-nums">
                          Discount{order.couponCode ? ` (${order.couponCode})` : ''}: − {formatINR(order.discountAmount)}
                        </p>
                      )}
                      <p className="text-base font-bold text-[#3B2923] tabular-nums">
                        Total: <span className="text-[#AD707B]">{formatINR(order.finalAmount)}</span>
                      </p>
                    </div>
                  </div>

                  {/* WhatsApp Follow-Up Action */}
                  <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-lg bg-[#C98791] text-[#FFF8F0] text-xs font-semibold hover:bg-[#AD707B] transition-colors inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Open Order in WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
