import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getPrimaryProductImage } from '../data/initialCatalog';
import { formatINR } from '../lib/format';

export const SearchOverlay: React.FC = () => {
  const { searchOpen, setSearchOpen, products, categories, navigate } = useStore();
  const [queryText, setQueryText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQueryText('');
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && searchOpen) setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const active = products.filter((p) => p.active);
    if (!q) return active.slice(0, 6);
    return active.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.categoryCode.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [products, queryText]);

  if (!searchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col" role="dialog" aria-modal="true" aria-label="Search Jewellery">
      <div
        className="fixed inset-0 bg-[#2A201D]/65 backdrop-blur-[2px]"
        onClick={() => setSearchOpen(false)}
      />

      <div className="relative z-10 w-full max-w-3xl mx-auto mt-0 sm:mt-10 bg-[#F8F0E7] border-b sm:border border-[#C98791]/55 sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Search Input Header — Deep Dusty Rose */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#D8B66A]/40 flex items-center gap-3 bg-[#AD707B]">
          <Search className="w-5 h-5 text-[#F3DADD] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by jewellery name, Product ID (e.g. CAT-01-P001), or category..."
            className="w-full bg-transparent text-sm sm:text-base text-[#FFF8F0] placeholder:text-[#F3DADD]/80 focus:outline-none"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              className="text-xs text-[#F3DADD] hover:text-[#FFF8F0] px-2 py-1"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#F3DADD] hover:bg-[#C98791] hover:text-[#FFF8F0] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Category Suggestions when empty */}
        {!queryText.trim() && (
          <div className="px-4 sm:px-6 py-3 border-b border-[#C98791]/30 bg-[#F3DADD]/60 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-xs font-semibold text-[#3B2923] shrink-0">Collections:</span>
            {categories
              .filter((c) => c.active)
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setQueryText(cat.name)}
                  className="text-xs px-3 py-1 rounded-md bg-[#FFF8F0] border border-[#C98791]/55 text-[#3B2923] hover:bg-[#E8C1C2] hover:border-[#AD707B] transition-colors whitespace-nowrap shrink-0 font-medium"
                >
                  {cat.name}
                </button>
              ))}
          </div>
        )}

        {/* Dynamic Results */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <p className="text-xs font-semibold text-[#59443D] mb-3">
            {queryText.trim()
              ? `${results.length} matching design${results.length === 1 ? '' : 's'}`
              : 'Featured Designs'}
          </p>

          {results.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-xl font-semibold text-[#3B2923] mb-1">No matching jewellery found</p>
              <p className="text-sm text-[#59443D]">
                Try searching for Temple, Polki, Kundan, Rani Haar, Kada, or a Product ID like CAT-01-P001.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {results.map((prod) => {
                const img = getPrimaryProductImage(prod);
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => navigate(`/product/${prod.id}`)}
                    className="flex items-center gap-3.5 p-2.5 rounded-xl bg-[#FFF8F0] hover:bg-[#F3DADD]/70 border border-[#C98791]/40 text-left transition-colors shadow-xs"
                  >
                    <div className="w-16 h-20 rounded-lg overflow-hidden bg-[#F8F0E7] shrink-0">
                      {img && (
                        <img
                          src={img}
                          alt={prod.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-[#59443D] tabular-nums">
                        {prod.code} · {prod.categoryName}
                      </p>
                      <p className="text-sm font-semibold text-[#3B2923] line-clamp-2 mt-0.5 leading-snug">
                        {prod.name}
                      </p>
                      <p className="text-xs font-bold text-[#AD707B] mt-1 tabular-nums">
                        {prod.price !== null ? formatINR(prod.price) : 'Price Coming Soon'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
