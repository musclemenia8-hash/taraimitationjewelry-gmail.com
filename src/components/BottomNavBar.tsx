import React from 'react';
import { Heart, LayoutGrid, Package, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const BottomNavBar: React.FC = () => {
  const { pathname, navigate, cartCount, wishlistCount } = useStore();

  const navItems = [
    {
      id: 'orders',
      label: 'Orders',
      Icon: Package,
      active: pathname === '/orders' || pathname === '/checkout',
      badge: 0,
      onClick: () => navigate('/orders'),
    },
    {
      id: 'cart',
      label: 'Cart',
      Icon: ShoppingBag,
      active: pathname === '/cart',
      badge: cartCount,
      onClick: () => navigate('/cart'),
    },
    {
      id: 'wishlist',
      label: 'Wishlist',
      Icon: Heart,
      active: pathname === '/wishlist',
      badge: wishlistCount,
      onClick: () => navigate('/wishlist'),
    },
    {
      id: 'all-products',
      label: 'All Products',
      Icon: LayoutGrid,
      active:
        pathname === '/products' ||
        pathname.startsWith('/category/') ||
        pathname === '/new-arrivals',
      badge: 0,
      onClick: () => navigate('/products'),
    },
  ] as const;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#F1DFC9]/98 backdrop-blur-sm border-t border-[#C98791]/35 shadow-[0_-4px_16px_rgba(73,57,44,0.08)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 h-[62px] items-stretch">
        {navItems.map(({ id, label, Icon, active, badge, onClick }) => (
          <button
            key={id}
            type="button"
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 px-1 transition-colors focus-visible:outline-2 focus-visible:outline-[#C98791] focus-visible:-outline-offset-2 ${
              active
                ? 'bg-[#E8C1C2]/25'
                : 'hover:bg-[#E8C1C2]/15 active:bg-[#E8C1C2]/25'
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 w-9 h-[2px] rounded-full bg-[#C98791]"
              />
            )}
            <span className="relative flex items-center justify-center">
              <Icon
                className={`w-[22px] h-[22px] transition-colors ${
                  active ? 'text-[#C98791]' : 'text-[#59443D]'
                }`}
                strokeWidth={active ? 2 : 1.6}
                fill="none"
              />
              {badge > 0 && (
                <span
                  className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-semibold flex items-center justify-center tabular-nums leading-none text-[#FFF8F0] ${
                    id === 'cart' ? 'bg-[#AD707B]' : 'bg-[#C98791]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </span>
            <span
              className={`text-[11px] leading-none tracking-[0.01em] text-center whitespace-nowrap transition-colors ${
                active ? 'text-[#AD707B] font-semibold' : 'text-[#59443D] font-medium'
              }`}
            >
              {label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
};
