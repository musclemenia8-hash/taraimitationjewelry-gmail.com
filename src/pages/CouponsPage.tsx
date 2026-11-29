import React, { useEffect, useState } from 'react';
import { Check, Copy, Gift, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, updateDocumentMeta } from '../lib/format';

export const CouponsPage: React.FC = () => {
  const { guestCoupons, canSpin, setSpinWheelOpen, notify, navigate } = useStore();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    updateDocumentMeta('My Coupons – Tara Imitation Jewelry');
  }, []);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      notify(`Coupon ${code} copied.`);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      notify('Copy code: ' + code);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-3 sm:px-6 py-7 sm:py-11">
      <div className="mb-8 pb-5 border-b border-[#C98791]/40 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">Guest Rewards</p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
            My Coupons
          </h1>
        </div>
        {canSpin && (
          <button
            type="button"
            onClick={() => setSpinWheelOpen(true)}
            className="self-start sm:self-auto px-5 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] inline-flex items-center gap-2 transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4 text-[#F3DADD]" />
            <span>Open Privilege Wheel</span>
          </button>
        )}
      </div>

      {guestCoupons.length === 0 ? (
        <div className="rounded-2xl bg-[#F0E2D1] border border-[#C98791]/40 p-10 sm:p-12 text-center shadow-[0_8px_24px_rgba(73,57,44,0.08)]">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F3DADD] border border-[#C98791] flex items-center justify-center text-[#AD707B] mb-4">
            <Gift className="w-6 h-6" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#3B2923]">
            {canSpin ? 'Unlock a Guest Privilege Coupon' : 'No Active Coupons'}
          </h2>
          <p className="text-sm text-[#59443D] mt-2 mb-6 max-w-md mx-auto">
            {canSpin
              ? 'Try the Tara Privilege Wheel as our guest to win a single-use 5%, 7%, or 10% discount code.'
              : 'You have already used your guest spin. Watch for upcoming seasonal collections from Tara Imitation Jewelry.'}
          </p>
          {canSpin ? (
            <button
              type="button"
              onClick={() => setSpinWheelOpen(true)}
              className="px-6 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors"
            >
              Spin &amp; Win
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="px-6 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors"
            >
              Continue Shopping
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {guestCoupons.map((coupon) => {
            const expired = new Date(coupon.expiresAt).getTime() < Date.now();
            const statusText = coupon.used
              ? 'Redeemed'
              : !coupon.active
                ? 'Inactive'
                : expired
                  ? 'Expired'
                  : 'Available';
            const usable = statusText === 'Available';

            return (
              <div
                key={coupon.code}
                className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_8px_22px_rgba(73,57,44,0.08)] ${
                  usable
                    ? 'bg-[#F8F0E7] border-[#C98791]'
                    : 'bg-[#F3DADD]/75 border-[#C98791]/40 opacity-80'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#59443D]">
                    <span className="font-bold text-[#AD707B]">{coupon.discountPercent}% OFF</span>
                    <span aria-hidden="true">·</span>
                    <span>{statusText}</span>
                    {coupon.singleUse && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Single Use</span>
                      </>
                    )}
                  </div>
                  <p className="font-mono text-xl font-bold tracking-wider text-[#3B2923]">
                    {coupon.code}
                  </p>
                  <p className="text-xs text-[#59443D]">
                    Valid until {new Date(coupon.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {coupon.minOrderAmount > 0 && ` · Min. order ${formatINR(coupon.minOrderAmount)}`}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!usable}
                    onClick={() => void handleCopy(coupon.code)}
                    className="px-4 py-2 rounded-lg bg-[#AD707B] text-[#FFF8F0] text-xs font-semibold hover:bg-[#C98791] disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
                  >
                    {copiedCode === coupon.code ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#F3DADD]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#F3DADD]" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                  {usable && (
                    <button
                      type="button"
                      onClick={() => navigate('/cart')}
                      className="px-4 py-2 rounded-lg bg-[#D8B66A] text-[#3B2923] text-xs font-semibold hover:bg-[#B99146] hover:text-[#FFF8F0] transition-colors"
                    >
                      Use in Cart
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
};
