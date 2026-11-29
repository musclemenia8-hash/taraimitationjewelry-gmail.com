import React from 'react';
import { Heart, Menu, Search, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogoMark, CategoryJewelryIcon } from './JewelryIcons';

export const Navbar: React.FC = () => {
  const {
    pathname,
    navigate,
    categories,
    settings,
    cartCount,
    wishlistCount,
    setDrawerOpen,
    setCartDrawerOpen,
    setSearchOpen,
  } = useStore();

  const activeCategories = categories.filter((c) => c.active);
  const showCategoryStrip = !pathname.startsWith('/admin');

  const scrollToSection = (sectionId: string) => {
    if (window.location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const desktopNavItems: Array<{ label: string; isActive: boolean; onClick: () => void }> = [
    { label: 'Home', isActive: pathname === '/', onClick: () => navigate('/') },
    {
      label: 'Shop',
      isActive: pathname === '/products' || pathname.startsWith('/product/'),
      onClick: () => scrollToSection('explore-all-products'),
    },
    {
      label: 'Categories',
      isActive: pathname.startsWith('/category/'),
      onClick: () => scrollToSection('shop-by-categories'),
    },
    {
      label: 'Best Sellers',
      isActive: false,
      onClick: () => scrollToSection('best-sellers'),
    },
    {
      label: 'About Us',
      isActive: false,
      onClick: () => scrollToSection('craftsmanship-film'),
    },
    {
      label: 'Contact',
      isActive: pathname === '/contact',
      onClick: () => navigate('/contact'),
    },
  ];

  return (
    <>
      {/* Sticky Main Navigation Bar — Warm Champagne Beige (#F1DFC9) with Dark Brown & Dusty Rose Accents */}
      <header className="sticky top-0 z-40 bg-[#F1DFC9] border-b border-[#C98791]/35 shadow-[0_2px_10px_rgba(73,57,44,0.06)] transition-shadow">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 sm:h-[66px] flex items-center justify-between gap-3">
          {/* Left: Hamburger Menu + Original Circular Logo + Brand Name */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="w-10 h-10 -ml-1.5 rounded-full flex items-center justify-center text-[#49392C] hover:text-[#AD707B] hover:bg-[#E8C1C2]/40 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#C98791]"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0 group focus-visible:outline-2 focus-visible:outline-[#C98791] rounded-lg"
              aria-label="Tara Imitation Jewelry Home"
            >
              <BrandLogoMark logoUrl={settings.logoUrl} size="md" />
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-serif text-lg sm:text-[23px] font-semibold tracking-[0.16em] text-[#3B2923] group-hover:text-[#AD707B] transition-colors whitespace-nowrap">
                  TARA
                </span>
                <span className="text-[9px] sm:text-[10px] font-medium tracking-[0.22em] text-[#59443D] mt-0.5 whitespace-nowrap">
                  IMITATION JEWELRY
                </span>
              </div>
            </button>
          </div>

          {/* Center: Clean Single-Line Desktop Navigation Links */}
          {!pathname.startsWith('/admin') && (
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-6 xl:gap-7"
            >
              {desktopNavItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className={`relative py-1 text-[13.5px] font-medium tracking-[0.03em] whitespace-nowrap shrink-0 transition-colors after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:bg-[#C98791] after:transition-all after:duration-200 ${
                    item.isActive
                      ? 'text-[#AD707B] font-semibold after:w-full'
                      : 'text-[#3B2923] hover:text-[#AD707B] after:w-0 hover:after:w-full'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}

          {/* Right: Wishlist Heart, Shopping Bag, Search Icons */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/wishlist')}
              aria-label={`Wishlist (${wishlistCount} saved items)`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#49392C] hover:text-[#AD707B] hover:bg-[#E8C1C2]/40 transition-colors focus-visible:outline-2 focus-visible:outline-[#C98791]"
            >
              <Heart
                className="w-[19px] h-[19px]"
                strokeWidth={1.7}
                fill={wishlistCount > 0 ? '#C98791' : 'none'}
                color={wishlistCount > 0 ? '#AD707B' : 'currentColor'}
              />
              {wishlistCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C98791] text-[#FFF8F0] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Shopping bag (${cartCount} items)`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#49392C] hover:text-[#AD707B] hover:bg-[#E8C1C2]/40 transition-colors focus-visible:outline-2 focus-visible:outline-[#C98791]"
            >
              <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={1.7} />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#AD707B] text-[#FFF8F0] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search jewellery"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#49392C] hover:text-[#AD707B] hover:bg-[#E8C1C2]/40 transition-colors focus-visible:outline-2 focus-visible:outline-[#C98791]"
            >
              <Search className="w-[19px] h-[19px]" strokeWidth={1.7} />
            </button>
          </div>
        </div>
      </header>

      {/* Category Icon Strip — Soft Dusty Rose (#E8C1C2) with Dusty Rose Circular Icons (#F3DADD / #C98791 / #AD707B) */}
      {showCategoryStrip && activeCategories.length > 0 && (
        <nav
          aria-label="Jewellery categories"
          className="bg-[#E8C1C2] border-b border-[#C98791]/45"
        >
          <div className="max-w-7xl mx-auto px-2 sm:px-6">
            <div className="flex items-center md:justify-center gap-1.5 sm:gap-5 overflow-x-auto no-scrollbar py-2.5">
              {activeCategories.map((cat) => {
                const isActive = pathname === `/category/${cat.id}`;
                const shortLabel = cat.name
                  .replace(' & Long Sets', '')
                  .replace(' & Heritage Necklaces', '')
                  .replace(' Jewellery', '');
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate(`/category/${cat.id}`)}
                    className={`group flex flex-col items-center justify-center min-w-[74px] sm:min-w-[88px] px-1.5 py-1 rounded-lg transition-colors duration-200 shrink-0 focus-visible:outline-2 focus-visible:outline-[#AD707B] ${
                      isActive ? 'text-[#3B2923]' : 'text-[#49392C] hover:text-[#3B2923]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-200 group-hover:-translate-y-0.5 bg-[#F3DADD] text-[#AD707B] ${
                        isActive
                          ? 'border-[#AD707B] ring-1 ring-[#AD707B]/50'
                          : 'border-[#C98791] group-hover:border-[#AD707B]'
                      }`}
                    >
                      <CategoryJewelryIcon iconKey={cat.iconKey} className="w-[18px] h-[18px]" />
                    </span>
                    <span
                      className={`mt-1 text-[11px] leading-tight text-center whitespace-nowrap max-w-[86px] truncate ${
                        isActive ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      )}
    </>
  );
};
