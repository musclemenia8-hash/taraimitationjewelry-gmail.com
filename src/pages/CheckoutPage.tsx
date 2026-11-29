import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, MessageCircle, Tag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getPrimaryProductImage } from '../data/initialCatalog';
import { buildWhatsAppOrderUrl, formatINR, updateDocumentMeta } from '../lib/format';
import type { OrderIntentItem } from '../types/store';

export const CheckoutPage: React.FC = () => {
  const {
    buyNowItems,
    cart,
    products,
    settings,
    appliedCoupon,
    applyCouponCode,
    removeAppliedCoupon,
    guestCoupons,
    markCouponRedeemed,
    recordOrderIntent,
    navigate,
  } = useStore();

  const checkoutSource = useMemo(
    () => (buyNowItems && buyNowItems.length > 0 ? buyNowItems : cart),
    [buyNowItems, cart]
  );

  const items: OrderIntentItem[] = useMemo(() => {
    return checkoutSource
      .map((ci) => {
        const prod = products.find((p) => p.id === ci.productId);
        if (!prod || prod.price === null || prod.price <= 0) return null;
        return {
          productId: prod.id,
          code: prod.code,
          name: prod.name,
          price: prod.price,
          quantity: ci.quantity,
          imageUrl: getPrimaryProductImage(prod) || '',
        };
      })
      .filter((x): x is OrderIntentItem => Boolean(x));
  }, [checkoutSource, products]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [handoffInfo, setHandoffInfo] = useState<{ url: string; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    updateDocumentMeta('Order Details & WhatsApp Checkout – Tara Imitation Jewelry');
  }, []);

  useEffect(() => {
    if (appliedCoupon && checkoutSource.length > 0 && appliedCoupon.subtotal !== subtotal) {
      void applyCouponCode(appliedCoupon.code, checkoutSource).then((res) => {
        if (!res.ok) removeAppliedCoupon();
      });
    }
  }, [appliedCoupon, checkoutSource, subtotal, applyCouponCode, removeAppliedCoupon]);

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const finalAmount = Math.max(0, subtotal - discountAmount);

  const usableGuestCoupons = guestCoupons.filter(
    (c) => c.active && !c.used && new Date(c.expiresAt).getTime() > Date.now()
  );

  const handleApplyCoupon = async (overrideCode?: string) => {
    const code = (overrideCode ?? couponInput).trim();
    if (!code) return;
    setCouponError(null);
    setApplyingCoupon(true);
    const res = await applyCouponCode(code, checkoutSource);
    setApplyingCoupon(false);
    if (!res.ok) setCouponError(res.error || 'Coupon could not be applied.');
    else setCouponInput('');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanPhone = mobileNumber.replace(/[^0-9]/g, '');
    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (cleanPhone.length < 10 || cleanPhone.length > 13) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (address.trim().length < 5) {
      setFormError('Please enter your complete delivery address.');
      return;
    }
    if (city.trim().length < 2 || stateName.trim().length < 2) {
      setFormError('Please enter both your City and State.');
      return;
    }
    if (!/^[0-9]{6}$/.test(pinCode.trim())) {
      setFormError('Please enter a valid 6-digit PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      let finalDiscount = 0;
      let verifiedCode: string | null = null;
      let serverFinalAmount = subtotal;

      if (appliedCoupon) {
        const verifyRes = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: appliedCoupon.code,
            items: items.map((i) => ({ productId: i.productId, price: i.price, quantity: i.quantity })),
          }),
        });
        const vData = await verifyRes.json();
        if (!verifyRes.ok || !vData.valid) {
          setFormError(vData.error || 'Your applied coupon is no longer valid. Please remove it and continue.');
          setSubmitting(false);
          return;
        }
        verifiedCode = vData.code;
        finalDiscount = vData.discountAmount;
        serverFinalAmount = vData.finalTotal;
      }

      const { url, message } = buildWhatsAppOrderUrl(
        {
          customerName: fullName.trim(),
          mobileNumber: cleanPhone,
          address: address.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
          items,
          subtotal,
          couponCode: verifiedCode,
          discountAmount: finalDiscount,
          finalAmount: serverFinalAmount,
        },
        settings.whatsappNumber
      );

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await recordOrderIntent({
        id: orderId,
        customerName: fullName.trim(),
        mobileNumber: cleanPhone,
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        items,
        subtotal,
        couponCode: verifiedCode,
        discountAmount: finalDiscount,
        finalAmount: serverFinalAmount,
        status: 'whatsapp_initiated',
        createdAt: new Date().toISOString(),
      });

      if (verifiedCode) {
        await markCouponRedeemed(verifiedCode);
      }

      setHandoffInfo({ url, message });
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0 && !handoffInfo) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-3xl text-[#3B2923] mb-2">No Priced Items Selected</h1>
        <p className="text-sm text-[#59443D] mb-6">
          Please select a priced jewellery piece to proceed with WhatsApp ordering.
        </p>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-6 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors"
        >
          Browse Collection
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-6 py-7 sm:py-11">
      <div className="mb-8 pb-5 border-b border-[#C98791]/40">
        <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
          Direct WhatsApp Ordering
        </p>
        <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
          Order Details
        </h1>
      </div>

      {handoffInfo ? (
        <div className="max-w-2xl mx-auto rounded-2xl bg-[#F8F0E7] border border-[#C98791]/55 p-6 sm:p-8 space-y-5 shadow-[0_14px_34px_rgba(73,57,44,0.12)]">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#AD707B] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#3B2923]">
                One Final Step to Confirm Your Order
              </h2>
              <p className="text-sm text-[#59443D] mt-1.5 leading-relaxed">
                Your order is <strong>not yet confirmed</strong> until you send the prefilled WhatsApp message below to Tara Imitation Jewelry (<strong>{settings.whatsappNumber}</strong>). Click the button below to open WhatsApp and tap Send.
              </p>
            </div>
          </div>

          <a
            href={handoffInfo.url}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-5 rounded-xl bg-[#C98791] text-[#FFF8F0] text-sm font-bold hover:bg-[#AD707B] transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Open WhatsApp &amp; Send Order Message</span>
            <ExternalLink className="w-4 h-4" />
          </a>

          <div className="p-4 rounded-xl bg-[#FFF8F0] border border-[#D8B66A]/45">
            <p className="text-xs font-semibold text-[#AD707B] mb-2">Prefilled WhatsApp Message Preview:</p>
            <pre className="text-xs text-[#3B2923] whitespace-pre-wrap font-sans leading-relaxed">
              {handoffInfo.message}
            </pre>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="w-full py-2.5 rounded-xl bg-[#F3DADD] border border-[#C98791] text-[#AD707B] text-sm font-semibold hover:bg-[#E8C1C2] transition-colors"
            >
              View My Orders
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full py-2.5 rounded-xl bg-[#AD707B] text-[#FFF8F0] text-sm font-semibold hover:bg-[#C98791] transition-colors"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Customer Information Form */}
          <form
            onSubmit={handleSubmitOrder}
            className="lg:col-span-7 rounded-2xl bg-[#F8F0E7] border border-[#C98791]/45 p-5 sm:p-7 space-y-4 shadow-[0_10px_28px_rgba(73,57,44,0.09)]"
          >
            <h2 className="font-serif text-2xl font-semibold text-[#3B2923]">
              Customer &amp; Delivery Information
            </h2>

            {formError && (
              <div className="p-3 rounded-lg bg-[#F3DADD] border border-[#AD707B]/50 text-xs text-[#AD707B] font-semibold">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3B2923] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3B2923] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="10-digit WhatsApp / Mobile"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3B2923] mb-1">
                Complete Delivery Address *
              </label>
              <textarea
                required
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House/Flat No., Street, Locality, Landmark"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3B2923] mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3B2923] mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3B2923] mb-1">PIN Code *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="6-digit PIN"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/50 text-sm text-[#3B2923] tabular-nums focus:outline-none focus:border-[#AD707B]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-3.5 rounded-xl bg-[#C98791] text-[#FFF8F0] text-sm font-bold hover:bg-[#AD707B] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{submitting ? 'Preparing WhatsApp Order...' : 'Final Buy Now via WhatsApp'}</span>
            </button>
            <p className="text-[11px] text-[#59443D] text-center">
              Clicking Final Buy Now generates a prefilled WhatsApp order addressed to Tara Imitation Jewelry ({settings.whatsappNumber}). Send the WhatsApp message to confirm your order.
            </p>
          </form>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-5 rounded-2xl bg-[#F8F0E7] border border-[#C98791]/45 p-5 sm:p-6 space-y-5 shadow-[0_10px_28px_rgba(73,57,44,0.09)]">
            <h2 className="font-serif text-2xl font-semibold text-[#3B2923]">Order Summary</h2>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FFF8F0] border border-[#D8B66A]/35"
                >
                  <div className="w-14 h-16 rounded-lg overflow-hidden bg-[#F8F0E7] shrink-0">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#3B2923] line-clamp-1">{item.name}</p>
                    <p className="text-[11px] text-[#59443D] tabular-nums">
                      ID: {item.code} · Qty: {item.quantity}
                    </p>
                    <p className="text-xs font-bold text-[#AD707B] mt-0.5 tabular-nums">
                      {formatINR(item.price * item.quantity)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon Application */}
            <div className="pt-3 border-t border-[#D8B66A]/35">
              {appliedCoupon ? (
                <div className="p-3 rounded-xl bg-[#FFF8F0] border border-[#D8B66A] flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-[#3B2923]">
                    <Tag className="w-3.5 h-3.5 text-[#AD707B]" />
                    {appliedCoupon.code} ({appliedCoupon.discountPercent}% OFF)
                  </span>
                  <button type="button" onClick={removeAppliedCoupon} className="underline font-semibold text-[#AD707B]">
                    Remove
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Apply coupon code"
                      className="flex-1 px-3 py-2 rounded-lg bg-[#FFF8F0] border border-[#C98791]/55 text-xs text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
                    />
                    <button
                      type="button"
                      disabled={applyingCoupon || !couponInput.trim()}
                      onClick={() => void handleApplyCoupon()}
                      className="px-4 py-2 rounded-lg bg-[#AD707B] text-[#FFF8F0] text-xs font-semibold hover:bg-[#C98791] disabled:opacity-50 transition-colors"
                    >
                      Apply
                    </button>
                  </div>
                  {couponError && <p className="text-xs text-[#AD707B] font-medium">{couponError}</p>}
                  {usableGuestCoupons.length > 0 && (
                    <div className="flex flex-wrap gap-2 text-xs text-[#59443D]">
                      <span>Your coupons:</span>
                      {usableGuestCoupons.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => void handleApplyCoupon(c.code)}
                          className="underline font-semibold text-[#AD707B]"
                        >
                          {c.code} ({c.discountPercent}% OFF)
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2 text-sm pt-2 border-t border-[#D8B66A]/35">
              <div className="flex justify-between text-[#59443D]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium">{formatINR(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#AD707B] font-semibold">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="tabular-nums">− {formatINR(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-[#3B2923] pt-2 border-t border-[#D8B66A]/35">
                <span>Final Total</span>
                <span className="tabular-nums text-[#AD707B]">{formatINR(finalAmount)}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
};
