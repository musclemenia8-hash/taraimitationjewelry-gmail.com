import React, { useMemo } from 'react';
import { Facebook, Instagram, Mail, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_CONTACT } from '../data/initialCatalog';
import { BrandLogoMark } from './JewelryIcons';
import { LuxuryVideoPlayer } from './LuxuryVideoPlayer';
import { isSafeMediaUrl } from '../lib/format';

export const Footer: React.FC = () => {
  const { settings, navigate } = useStore();
  const currentYear = new Date().getFullYear();

  // Video Placement B (Footer): strictly uses the second Hero video so Placements A & B never duplicate
  const footerVideo = useMemo(() => {
    const validVideos = (settings.heroVideos || [])
      .filter((v) => isSafeMediaUrl(v.url))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return validVideos.length >= 2 ? validVideos[1] : null;
  }, [settings.heroVideos]);

  const cleanWa = (settings.whatsappNumber || BRAND_CONTACT.whatsappNumber).replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${cleanWa.length === 10 ? '91' + cleanWa : cleanWa}`;
  const fbHandle = settings.facebookHandle || BRAND_CONTACT.facebookHandle;
  const igHandle = ((settings.instagramHandle || '').trim() || BRAND_CONTACT.instagramHandle).replace(/^@/, '');

  return (
    <footer className="bg-[#F1DFC9] text-[#3B2923] border-t border-[#C98791]/35 mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Information */}
          <div className={footerVideo ? 'lg:col-span-4 space-y-4' : 'lg:col-span-5 space-y-4'}>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-3.5 text-left group"
            >
              <BrandLogoMark logoUrl={settings.logoUrl} size="lg" />
              <div className="leading-none">
                <p className="font-serif text-2xl font-semibold tracking-[0.16em] text-[#3B2923] group-hover:text-[#AD707B] transition-colors">
                  TARA
                </p>
                <p className="text-[10px] tracking-[0.22em] text-[#59443D] mt-1">
                  IMITATION JEWELRY
                </p>
              </div>
            </button>
            <p className="text-sm text-[#59443D] leading-relaxed max-w-sm">
              Handpicked Indian artificial and imitation jewellery crafted to bring timeless heritage,
              bridal grace, and refined metallic elegance to every celebration.
            </p>

            {/* Social Media & Direct Contact */}
            <div className="pt-1 space-y-2.5 text-sm">
              <a
                href={`https://www.facebook.com/${encodeURIComponent(fbHandle)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 text-[#3B2923] hover:text-[#AD707B] transition-colors"
              >
                <Facebook className="w-4 h-4 text-[#AD707B] shrink-0" />
                <span>Facebook: {fbHandle}</span>
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 text-[#3B2923] hover:text-[#AD707B] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#AD707B] shrink-0" />
                <span className="tabular-nums">WhatsApp / Mobile: {settings.whatsappNumber || BRAND_CONTACT.whatsappNumber}</span>
              </a>
              <a
                href={`mailto:${settings.email || BRAND_CONTACT.email}`}
                className="flex items-center gap-2.5 text-[#3B2923] hover:text-[#AD707B] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#AD707B] shrink-0" />
                <span>{settings.email || BRAND_CONTACT.email}</span>
              </a>
              <a
                href={`https://www.instagram.com/${encodeURIComponent(igHandle)}/`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Follow @${igHandle} on Instagram`}
                className="flex items-center gap-2.5 text-[#3B2923] hover:text-[#AD707B] transition-colors"
              >
                <Instagram className="w-4 h-4 text-[#AD707B] shrink-0" />
                <span>Instagram: @{igHandle}</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className={footerVideo ? 'lg:col-span-2' : 'lg:col-span-3'}>
            <h3 className="font-serif text-lg font-semibold text-[#3B2923] mb-4">Quick Links</h3>
            <ul className="space-y-2.5 text-sm text-[#59443D]">
              {[
                { label: 'Home', path: '/' },
                { label: 'All Products', path: '/products' },
                { label: 'Best Sellers', path: '/', hash: 'best-sellers' },
                { label: 'Categories', path: '/', hash: 'shop-by-categories' },
                { label: 'Wishlist', path: '/wishlist' },
                { label: 'Cart', path: '/cart' },
                { label: 'Contact Us', path: '/contact' },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => {
                      if (link.hash) {
                        if (window.location.pathname !== '/') {
                          navigate(link.path);
                          window.setTimeout(() => {
                            document.getElementById(link.hash!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 80);
                        } else {
                          document.getElementById(link.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                      } else {
                        navigate(link.path);
                      }
                    }}
                    className="hover:text-[#AD707B] transition-colors"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Support */}
          <div className={footerVideo ? 'lg:col-span-3' : 'lg:col-span-4'}>
            <h3 className="font-serif text-lg font-semibold text-[#3B2923] mb-4">Customer Support</h3>
            <ul className="space-y-2.5 text-sm text-[#59443D]">
              {[
                { label: 'FAQs', path: '/faqs' },
                { label: 'Shipping Policy', path: '/policy/shipping' },
                { label: 'Privacy Policy', path: '/policy/privacy' },
                { label: 'Terms and Conditions', path: '/policy/terms' },
                { label: 'Return Policy', path: '/policy/return' },
                { label: 'Exchange Policy', path: '/policy/exchange' },
                { label: 'Contact Information', path: '/contact' },
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => navigate(item.path)}
                    className="hover:text-[#AD707B] transition-colors"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Video Placement B – Brand Film */}
          {footerVideo && (
            <div className="lg:col-span-3">
              <h3 className="font-serif text-lg font-semibold text-[#3B2923] mb-4">Brand Film</h3>
              <div className="rounded-xl overflow-hidden border border-[#C98791]/45 bg-[#1E1816]">
                <LuxuryVideoPlayer
                  src={footerVideo.url}
                  poster={footerVideo.posterUrl}
                  title={footerVideo.title || 'Tara Imitation Jewelry Brand Film'}
                  autoPlay
                  muted
                  loop
                  compact
                  lazyLoad
                  showNativeControls
                  preload="metadata"
                  fitMode="cover-upper"
                  className="w-full !aspect-[2/1]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Copyright */}
        <div className="mt-10 pt-6 border-t border-[#C98791]/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#59443D]">
          <p>© {currentYear} Tara Imitation Jewelry. All Rights Reserved.</p>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="text-[#AD707B] hover:text-[#3B2923] transition-colors font-medium"
          >
            Owner Dashboard
          </button>
        </div>
      </div>
    </footer>
  );
};
