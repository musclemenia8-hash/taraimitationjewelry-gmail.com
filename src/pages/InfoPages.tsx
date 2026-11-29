import React, { useEffect, useState } from 'react';
import { ChevronDown, Facebook, Instagram, Mail, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_CONTACT } from '../data/initialCatalog';
import { updateDocumentMeta } from '../lib/format';

export const ContactPage: React.FC = () => {
  const { settings } = useStore();

  useEffect(() => {
    updateDocumentMeta('Contact Us – Tara Imitation Jewelry');
  }, []);

  const waNumber = settings.whatsappNumber || BRAND_CONTACT.whatsappNumber;
  const cleanWa = waNumber.replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${cleanWa.length === 10 ? '91' + cleanWa : cleanWa}`;
  const fbHandle = settings.facebookHandle || BRAND_CONTACT.facebookHandle;
  const igHandle = ((settings.instagramHandle || '').trim() || BRAND_CONTACT.instagramHandle).replace(/^@/, '');

  return (
    <main className="max-w-4xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
      <div className="mb-8 pb-5 border-b border-[#C98791]/40">
        <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">Personal Concierge</p>
        <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
          Contact Tara Imitation Jewelry
        </h1>
        <p className="mt-2.5 text-sm text-[#59443D] max-w-xl leading-relaxed">
          Reach out directly for pricing inquiries, bridal styling guidance, custom order confirmation, or product photography details.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="p-6 rounded-2xl bg-[#F8F0E7] border border-[#C98791]/45 hover:border-[#AD707B] hover:-translate-y-0.5 transition-all space-y-2 shadow-[0_8px_24px_rgba(73,57,44,0.08)]"
        >
          <MessageCircle className="w-6 h-6 text-[#AD707B]" />
          <h2 className="font-serif text-xl font-semibold text-[#3B2923]">Mobile &amp; WhatsApp</h2>
          <p className="text-base font-bold text-[#AD707B] tabular-nums">{waNumber}</p>
          <p className="text-xs text-[#59443D]">Tap to message directly on WhatsApp</p>
        </a>

        <a
          href={`mailto:${settings.email || BRAND_CONTACT.email}`}
          className="p-6 rounded-2xl bg-[#F8F0E7] border border-[#C98791]/45 hover:border-[#AD707B] hover:-translate-y-0.5 transition-all space-y-2 shadow-[0_8px_24px_rgba(73,57,44,0.08)]"
        >
          <Mail className="w-6 h-6 text-[#AD707B]" />
          <h2 className="font-serif text-xl font-semibold text-[#3B2923]">Business Email</h2>
          <p className="text-base font-bold text-[#AD707B] break-all">
            {settings.email || BRAND_CONTACT.email}
          </p>
          <p className="text-xs text-[#59443D]">For wholesale, bridal, or order inquiries</p>
        </a>

        <a
          href={`https://www.facebook.com/${encodeURIComponent(fbHandle)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-6 rounded-2xl bg-[#F3DADD]/70 border border-[#C98791]/50 hover:border-[#AD707B] hover:-translate-y-0.5 transition-all space-y-2 shadow-[0_8px_24px_rgba(73,57,44,0.08)]"
        >
          <Facebook className="w-6 h-6 text-[#AD707B]" />
          <h2 className="font-serif text-xl font-semibold text-[#3B2923]">Facebook</h2>
          <p className="text-base font-bold text-[#AD707B]">{fbHandle}</p>
          <p className="text-xs text-[#59443D]">Follow our latest collections on Facebook</p>
        </a>

        <a
          href={`https://www.instagram.com/${encodeURIComponent(igHandle)}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-6 rounded-2xl bg-[#F3DADD]/70 border border-[#C98791]/50 hover:border-[#AD707B] hover:-translate-y-0.5 transition-all space-y-2 shadow-[0_8px_24px_rgba(73,57,44,0.08)]"
        >
          <Instagram className="w-6 h-6 text-[#AD707B]" />
          <h2 className="font-serif text-xl font-semibold text-[#3B2923]">Instagram</h2>
          <p className="text-base font-bold text-[#AD707B]">@{igHandle}</p>
          <p className="text-xs text-[#59443D]">Follow our latest collections on Instagram</p>
        </a>
      </div>
    </main>
  );
};

export const FaqsPage: React.FC = () => {
  const { settings } = useStore();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  useEffect(() => {
    updateDocumentMeta('Frequently Asked Questions – Tara Imitation Jewelry');
  }, []);

  const faqs = settings.policies?.faqs || [];

  return (
    <main className="max-w-3xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
      <div className="mb-8 pb-5 border-b border-[#C98791]/40">
        <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">Customer Support</p>
        <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="space-y-3">
        {faqs.map((faq, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={idx}
              className="rounded-xl bg-[#F8F0E7] border border-[#C98791]/40 overflow-hidden shadow-[0_6px_18px_rgba(73,57,44,0.07)]"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-[#3B2923]"
              >
                <span className="text-sm sm:text-base">{faq.question}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#AD707B] shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4 text-sm text-[#59443D] leading-relaxed border-t border-[#C98791]/30 pt-3">
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
};

const POLICY_META: Record<string, { title: string; key: keyof Omit<import('../types/store').StorePolicies, 'faqs'> }> = {
  shipping: { title: 'Shipping Policy', key: 'shippingPolicy' },
  privacy: { title: 'Privacy Policy', key: 'privacyPolicy' },
  terms: { title: 'Terms and Conditions', key: 'termsAndConditions' },
  return: { title: 'Return Policy', key: 'returnPolicy' },
  exchange: { title: 'Exchange Policy', key: 'exchangePolicy' },
};

export const PolicyPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { settings, navigate } = useStore();
  const meta = POLICY_META[slug] || POLICY_META.terms;

  useEffect(() => {
    updateDocumentMeta(`${meta.title} – Tara Imitation Jewelry`);
  }, [meta.title]);

  const body = settings.policies?.[meta.key] || '';

  return (
    <main className="max-w-3xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
      <div className="mb-6 pb-5 border-b border-[#C98791]/40">
        <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
          Tara Imitation Jewelry Policies
        </p>
        <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
          {meta.title}
        </h1>
      </div>

      <article className="rounded-2xl bg-[#F8F0E7] border border-[#C98791]/45 p-6 sm:p-8 text-sm sm:text-[15px] text-[#3B2923] leading-relaxed whitespace-pre-line shadow-[0_10px_28px_rgba(73,57,44,0.08)]">
        {body}
      </article>

      <div className="mt-6 flex flex-wrap gap-2 text-xs">
        {Object.entries(POLICY_META).map(([key, info]) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate(`/policy/${key}`)}
            className={`px-3.5 py-2 rounded-lg border font-semibold transition-colors ${
              key === slug
                ? 'bg-[#C98791] text-[#FFF8F0] border-[#C98791]'
                : 'bg-[#F0E2D1] text-[#3B2923] border-[#C98791]/45 hover:border-[#AD707B] hover:bg-[#F3DADD]'
            }`}
          >
            {info.title}
          </button>
        ))}
      </div>
    </main>
  );
};
