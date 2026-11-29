import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { updateDocumentMeta } from '../lib/format';

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export const CategoryPage: React.FC<{
  categoryId?: string;
  mode?: 'category' | 'new-arrivals' | 'all';
}> = ({ categoryId, mode = 'category' }) => {
  const { categories, products, navigate } = useStore();
  const [visibleCount, setVisibleCount] = useState(mode === 'all' ? 24 : 6);
  const [selectedCatId, setSelectedCatId] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const category = useMemo(() => {
    if (mode !== 'category' || !categoryId) return null;
    return categories.find((c) => c.id === categoryId || c.slug === categoryId) || null;
  }, [categories, categoryId, mode]);

  const items = useMemo(() => {
    const active = products.filter((p) => p.active).sort((a, b) => a.sortOrder - b.sortOrder);
    let filtered = active;
    if (mode === 'new-arrivals') {
      filtered = active.filter((p) => p.isNewArrival);
    } else if (mode === 'all') {
      filtered = selectedCatId === 'ALL' ? active : active.filter((p) => p.categoryId === selectedCatId);
    } else {
      filtered = category ? active.filter((p) => p.categoryId === category.id) : [];
    }

    if (sortBy === 'price-asc') {
      return [...filtered].sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    }
    if (sortBy === 'newest') {
      return [...filtered].sort((a, b) => Number(Boolean(b.isNewArrival)) - Number(Boolean(a.isNewArrival)));
    }
    return filtered;
  }, [products, category, mode, selectedCatId, sortBy]);

  useEffect(() => {
    setVisibleCount(mode === 'all' ? 24 : 6);
    if (mode === 'all') {
      updateDocumentMeta(
        'All Products – Tara Imitation Jewelry',
        'Browse the complete jewellery product catalogue by Tara Imitation Jewelry across all collections.'
      );
    } else if (mode === 'new-arrivals') {
      updateDocumentMeta('New Arrivals – Tara Imitation Jewelry');
    } else if (category) {
      updateDocumentMeta(
        `${category.name} (${category.code}) – Tara Imitation Jewelry`,
        category.description
      );
    }
  }, [category, mode]);

  const pageTitle =
    mode === 'all'
      ? 'All Products'
      : mode === 'new-arrivals'
        ? 'New Arrivals'
        : category?.name || 'Collection Not Found';

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-7 sm:py-11">
      <nav aria-label="Breadcrumb" className="text-xs text-[#59443D] mb-5 flex items-center gap-2">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#AD707B] transition-colors">
          Home
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#3B2923] font-semibold">{pageTitle}</span>
      </nav>

      <div className="mb-7 pb-6 border-b border-[#C98791]/40 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          {mode === 'all' ? (
            <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase">
              Complete Catalogue
            </p>
          ) : category ? (
            <p className="text-xs tracking-[0.22em] text-[#AD707B] font-semibold uppercase tabular-nums">
              {category.code}
            </p>
          ) : null}
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#3B2923]">
            {pageTitle}
          </h1>
          {category?.description && (
            <p className="mt-2.5 text-sm text-[#59443D] max-w-2xl leading-relaxed">{category.description}</p>
          )}
          {mode === 'all' && (
            <p className="mt-2 text-sm text-[#59443D] max-w-2xl leading-relaxed">
              Browse every handcrafted Temple, Kundan &amp; Polki, Rani Haar, Choker, Bangles, and festive piece in our collection.
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <p className="text-xs font-semibold text-[#59443D] tabular-nums">
            {items.length} design{items.length === 1 ? '' : 's'}
          </p>
          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-1.5 rounded-lg bg-[#FFF8F0] border border-[#C98791]/55 text-xs font-semibold text-[#3B2923] focus:outline-none focus:border-[#AD707B]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      {/* Category Filter Strip on All Products Catalogue */}
      {mode === 'all' && activeCategories.length > 0 && (
        <div className="mb-7">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCatId('ALL');
                setVisibleCount(24);
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCatId === 'ALL'
                  ? 'bg-[#C98791] text-[#FFF8F0] shadow-xs'
                  : 'bg-[#F0E2D1] text-[#3B2923] border border-[#C98791]/45 hover:border-[#AD707B] hover:bg-[#F3DADD]'
              }`}
            >
              All ({products.filter((p) => p.active).length})
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCatId(cat.id);
                  setVisibleCount(24);
                }}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedCatId === cat.id
                    ? 'bg-[#C98791] text-[#FFF8F0] shadow-xs'
                    : 'bg-[#F0E2D1] text-[#3B2923] border border-[#C98791]/45 hover:border-[#AD707B] hover:bg-[#F3DADD]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl bg-[#F0E2D1] border border-[#C98791]/40 p-12 text-center">
          <p className="font-serif text-2xl font-semibold text-[#3B2923]">No designs found in this collection</p>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="mt-5 px-6 py-2.5 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors"
          >
            Browse All Collections
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
            {items.slice(0, visibleCount).map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>

          {items.length > visibleCount && (
            <div className="mt-9 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 12)}
                className="px-7 py-3 rounded-lg bg-[#C98791] text-[#FFF8F0] text-sm font-semibold hover:bg-[#AD707B] transition-colors shadow-xs"
              >
                Load More Designs ({items.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
};
