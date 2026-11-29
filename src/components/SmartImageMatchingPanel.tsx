import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  ImagePlus,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type {
  SmartMatchImageType,
  SmartMatchResultItem,
  SmartMatchUploadedItem,
} from '../types/store';

type ResultFilterView = 'all' | 'matched' | 'pending' | 'unmatched' | 'duplicate';

const TYPE_LABEL: Record<SmartMatchImageType, string> = {
  ai_generated: 'Image 1 · AI Generated',
  real_product: 'Image 2 · Real Product',
  model_wearing: 'Image 3 · Model Wearing',
};

const TYPE_TO_SLOT: Record<SmartMatchImageType, 'studioImage' | 'realImage' | 'modelImage'> = {
  ai_generated: 'studioImage',
  real_product: 'realImage',
  model_wearing: 'modelImage',
};

export const SmartImageMatchingPanel: React.FC = () => {
  const { products, getAdminToken, applyBatchProductImages, notify } = useStore();

  const [uploadedQueue, setUploadedQueue] = useState<SmartMatchUploadedItem[]>([]);
  const [results, setResults] = useState<SmartMatchResultItem[]>([]);
  const [activeView, setActiveView] = useState<ResultFilterView>('all');

  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const catalogCoverage = useMemo(() => {
    const total = products.length;
    const withAi = products.filter((p) => Boolean(p.studioImage)).length;
    const withReal = products.filter((p) => Boolean(p.realImage)).length;
    const withModel = products.filter((p) => Boolean(p.modelImage)).length;
    return { total, withAi, withReal, withModel };
  }, [products]);

  const counts = useMemo(() => {
    return {
      all: results.length,
      matched: results.filter((r) => r.status === 'matched' || r.status === 'assigned').length,
      pending: results.filter((r) => r.status === 'pending_confirmation').length,
      unmatched: results.filter((r) => r.status === 'unmatched').length,
      duplicate: results.filter((r) => r.status === 'duplicate').length,
      readyToAssign: results.filter(
        (r) => r.confirmed && r.matchedProductId && r.status !== 'duplicate' && r.status !== 'assigned'
      ).length,
    };
  }, [results]);

  const visibleResults = useMemo(() => {
    switch (activeView) {
      case 'matched':
        return results.filter((r) => r.status === 'matched' || r.status === 'assigned');
      case 'pending':
        return results.filter((r) => r.status === 'pending_confirmation');
      case 'unmatched':
        return results.filter((r) => r.status === 'unmatched');
      case 'duplicate':
        return results.filter((r) => r.status === 'duplicate');
      default:
        return results;
    }
  }, [results, activeView]);

  const handleMultiUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const token = await getAdminToken();
    if (!token) {
      notify('Please sign in again as owner.', 'error');
      return;
    }

    setErrorBanner(null);
    setUploading(true);
    try {
      const fd = new FormData();
      const selected = Array.from(fileList).slice(0, 20);
      selected.forEach((f) => fd.append('files', f));
      fd.append(
        'existingProducts',
        JSON.stringify(
          products.map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            categoryName: p.categoryName,
            studioImage: p.studioImage,
            realImage: p.realImage,
            modelImage: p.modelImage,
          }))
        )
      );

      const res = await fetch('/api/admin/smart-match/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || 'Could not upload selected images.');
        return;
      }

      const incoming = Array.isArray(data.uploaded) ? (data.uploaded as SmartMatchUploadedItem[]) : [];
      setUploadedQueue((prev) => [...prev, ...incoming]);
      const dupCount = incoming.filter((u) => u.isDuplicate).length;
      notify(
        dupCount > 0
          ? `Uploaded ${incoming.length} image(s) (${dupCount} exact duplicate flagged). Click Analyze Images to match.`
          : `Uploaded ${incoming.length} image(s). Click Analyze Images to run AI matching.`
      );
    } catch {
      setErrorBanner('Network error while uploading images. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyzeImages = async () => {
    if (uploadedQueue.length === 0) return;
    const token = await getAdminToken();
    if (!token) {
      notify('Please sign in again as owner.', 'error');
      return;
    }

    setErrorBanner(null);
    setAnalyzing(true);
    try {
      const res = await fetch('/api/admin/smart-match/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          uploads: uploadedQueue,
          products: products.map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            categoryName: p.categoryName,
            description: p.description,
            specifications: p.specifications,
            studioImage: p.studioImage,
            realImage: p.realImage,
            modelImage: p.modelImage,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || 'AI visual analysis could not complete.');
        return;
      }

      const analyzed = Array.isArray(data.results) ? (data.results as SmartMatchResultItem[]) : [];
      setResults((prev) => [...analyzed, ...prev]);
      setUploadedQueue([]);
      setActiveView('all');
      notify(`AI analyzed ${analyzed.length} jewellery photograph(s) against your existing catalogue.`);
    } catch {
      setErrorBanner('Unable to reach AI analysis service. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const updateResultItem = (uploadId: string, patch: Partial<SmartMatchResultItem>) => {
    setResults((prev) =>
      prev.map((item) => {
        if (item.uploadId !== uploadId) return item;
        const next = { ...item, ...patch };
        if (patch.matchedProductId !== undefined) {
          const matchedProd = products.find((p) => p.id === patch.matchedProductId);
          next.matchedProductName = matchedProd?.name || null;
          if (matchedProd && item.status === 'unmatched') {
            next.status = 'pending_confirmation';
          }
          if (!matchedProd) {
            next.status = 'unmatched';
            next.confirmed = false;
          }
        }
        return next;
      })
    );
  };

  const handleApproveRow = (uploadId: string) => {
    setResults((prev) =>
      prev.map((item) => {
        if (item.uploadId !== uploadId || !item.matchedProductId) return item;
        return {
          ...item,
          confirmed: !item.confirmed,
          status: !item.confirmed ? 'matched' : 'pending_confirmation',
        };
      })
    );
  };

  const handleFinalizeAssignments = async () => {
    const confirmedItems = results.filter(
      (r) => r.confirmed && r.matchedProductId && r.status !== 'duplicate' && r.status !== 'assigned'
    );
    if (confirmedItems.length === 0) {
      notify('Confirm at least one matched photograph before finalizing.', 'error');
      return;
    }

    setFinalizing(true);
    try {
      const payload = confirmedItems.map((item) => ({
        productId: item.matchedProductId!,
        slot: TYPE_TO_SLOT[item.detectedType],
        imageUrl: item.url,
      }));
      await applyBatchProductImages(payload);
      const assignedIds = new Set(confirmedItems.map((c) => c.uploadId));
      setResults((prev) =>
        prev.map((item) =>
          assignedIds.has(item.uploadId) ? { ...item, status: 'assigned' } : item
        )
      );
    } finally {
      setFinalizing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview & Mandatory Sequence Banner */}
      <section className="rounded-2xl bg-[#F6EFE3] border border-[#C3A477]/70 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.16em] text-[#8C6A34] font-semibold">
              SMART PRODUCT IMAGE MATCHING
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#49392C]">
              Intelligent AI Jewellery Photo Matcher
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#796750] max-w-3xl leading-relaxed">
              Upload AI product images, real jewellery photographs, or model-wearing shots in any random order.
              Our vision engine analyzes stones, pearls, Kundan/Meenakari motifs, and pendant structure against your
              existing catalogue—never creating duplicates or changing Product IDs and prices.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0 text-center">
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F1E8D9] border border-[#DCCBB1]">
              <p className="text-lg font-semibold text-[#49392C] tabular-nums">
                {catalogCoverage.withAi}/{catalogCoverage.total}
              </p>
              <p className="text-[11px] text-[#796750]">1. AI Images</p>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F1E8D9] border border-[#DCCBB1]">
              <p className="text-lg font-semibold text-[#49392C] tabular-nums">
                {catalogCoverage.withReal}/{catalogCoverage.total}
              </p>
              <p className="text-[11px] text-[#796750]">2. Real Photos</p>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F1E8D9] border border-[#DCCBB1]">
              <p className="text-lg font-semibold text-[#49392C] tabular-nums">
                {catalogCoverage.withModel}/{catalogCoverage.total}
              </p>
              <p className="text-[11px] text-[#796750]">3. Model Photos</p>
            </div>
          </div>
        </div>

        {/* Step 1 & Step 2 Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-[#E4D4BC]">
          {/* 1. Upload Multiple Images */}
          <label className="md:col-span-7 flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border-2 border-dashed border-[#C3A477] bg-[#EDE2CF]/70 hover:bg-[#EDE2CF] cursor-pointer transition-colors">
            <div className="flex items-center gap-3 text-left">
              <div className="w-11 h-11 rounded-full bg-[#E4D4BC] text-[#49392C] flex items-center justify-center shrink-0">
                {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-[#49392C]">
                  1. Upload Multiple Images (Random Order Supported)
                </p>
                <p className="text-xs text-[#796750]">
                  Select up to 20 JPG, PNG, or WebP photos — AI, Real Product, or Model Wearing
                </p>
              </div>
            </div>
            <span className="px-4 py-2 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs font-semibold shrink-0">
              {uploading ? 'Uploading...' : 'Select Photos'}
            </span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploading || analyzing}
              onChange={(e) => {
                void handleMultiUpload(e.target.files);
                e.target.value = '';
              }}
            />
          </label>

          {/* 2. Analyze Images */}
          <div className="md:col-span-5 flex flex-col justify-between p-4 rounded-xl bg-[#F1E8D9] border border-[#DCCBB1] gap-3">
            <div>
              <p className="text-sm font-semibold text-[#49392C]">2. Analyze Images with Vision AI</p>
              <p className="text-xs text-[#796750] mt-0.5">
                {uploadedQueue.length > 0
                  ? `${uploadedQueue.length} photo${uploadedQueue.length === 1 ? '' : 's'} queued and ready for design matching.`
                  : 'Upload one or more photos first to begin visual comparison.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploadedQueue.length === 0 || analyzing}
                onClick={() => void handleAnalyzeImages()}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#695441] text-[#F6EFE3] text-xs sm:text-sm font-semibold hover:bg-[#554233] disabled:opacity-45 transition-colors inline-flex items-center justify-center gap-2"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing Jewellery Designs...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#C3A477]" />
                    <span>Analyze Images ({uploadedQueue.length})</span>
                  </>
                )}
              </button>
              {uploadedQueue.length > 0 && !analyzing && (
                <button
                  type="button"
                  onClick={() => setUploadedQueue([])}
                  aria-label="Clear upload queue"
                  className="p-2.5 rounded-lg border border-[#DCCBB1] text-[#796750] hover:text-[#49392C] hover:bg-[#E4D4BC]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Queued Preview Strip */}
        {uploadedQueue.length > 0 && (
          <div className="pt-2">
            <p className="text-xs font-medium text-[#796750] mb-2">
              Queued Batch Preview ({uploadedQueue.length} uploaded — not assigned yet):
            </p>
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {uploadedQueue.map((item) => (
                <div
                  key={item.uploadId}
                  className="relative w-20 shrink-0 rounded-lg overflow-hidden border border-[#DCCBB1] bg-[#F6EFE3]"
                >
                  <img src={item.url} alt={item.originalName} className="w-20 h-20 object-cover" />
                  {item.isDuplicate && (
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#7D3B2E] text-[#F6EFE3] text-[9px] font-semibold">
                      Duplicate
                    </span>
                  )}
                  <p className="px-1 py-0.5 text-[10px] text-[#796750] truncate">{item.originalName}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {errorBanner && (
          <div className="p-3.5 rounded-xl bg-[#F1E8D9] border border-[#B0614E] text-xs text-[#7D3B2E] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
        )}
      </section>

      {/* Filter Views + Finalize Action Bar */}
      <section className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E4D4BC] bg-[#F1E8D9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 3-7 Views: All Matching Results, Matched Products, Pending Confirmation, Unmatched Images, Duplicate Images */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: `Matching Results (${counts.all})` },
                { id: 'matched', label: `Matched Products (${counts.matched})` },
                { id: 'pending', label: `Pending Confirmation (${counts.pending})` },
                { id: 'unmatched', label: `Unmatched Images (${counts.unmatched})` },
                { id: 'duplicate', label: `Duplicate Images (${counts.duplicate})` },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveView(v.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeView === v.id
                    ? 'bg-[#695441] text-[#F6EFE3]'
                    : 'bg-[#F6EFE3] text-[#796750] border border-[#DCCBB1] hover:border-[#C3A477] hover:text-[#49392C]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* 8. Finalize Image Assignment */}
          <button
            type="button"
            disabled={counts.readyToAssign === 0 || finalizing}
            onClick={() => void handleFinalizeAssignments()}
            className="px-5 py-2.5 rounded-xl bg-[#695441] text-[#F6EFE3] text-xs sm:text-sm font-semibold hover:bg-[#554233] disabled:opacity-45 transition-colors inline-flex items-center justify-center gap-2 shrink-0"
          >
            {finalizing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#C3A477]" />
            )}
            <span>
              Finalize Image Assignment ({counts.readyToAssign})
            </span>
          </button>
        </div>

        {/* Organized Matching Results Table */}
        {visibleResults.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Layers className="w-8 h-8 text-[#C3A477] mx-auto" strokeWidth={1.5} />
            <p className="font-serif text-xl text-[#49392C]">
              {results.length === 0
                ? 'Ready for Your Next Batch of Jewellery Photographs'
                : 'No images in this status view'}
            </p>
            <p className="text-xs text-[#796750] max-w-md mx-auto">
              All 21 existing products are already synced with their matched AI, Real, and Model photographs.
              Whenever you upload new photographs above, AI matching results will appear here for confirmation.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F1E8D9] border-b border-[#DCCBB1] text-[#796750]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Uploaded Image</th>
                  <th className="py-3 px-4 font-semibold">Matched Product ID</th>
                  <th className="py-3 px-4 font-semibold">Detected Type &amp; Slot</th>
                  <th className="py-3 px-4 font-semibold">Status &amp; Visual Reasoning</th>
                  <th className="py-3 px-4 font-semibold text-right">Confirm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4D4BC]">
                {visibleResults.map((row) => {
                  const isAssigned = row.status === 'assigned';
                  const isDup = row.status === 'duplicate';

                  return (
                    <tr key={row.uploadId} className="hover:bg-[#F1E8D9]/60 align-top">
                      {/* Uploaded Image */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-3">
                          <img
                            src={row.url}
                            alt={row.originalName}
                            className="w-16 h-20 rounded-lg object-cover bg-[#E4D4BC] border border-[#DCCBB1] shrink-0"
                          />
                          <div className="min-w-0 max-w-[160px]">
                            <p className="font-medium text-[#49392C] truncate">{row.originalName}</p>
                            {row.extractedTraits?.jewelleryType && (
                              <p className="text-[11px] text-[#796750] mt-1 line-clamp-2">
                                {row.extractedTraits.jewelleryType}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Matched Product ID (with Manual Override) */}
                      <td className="py-3.5 px-4 min-w-[210px]">
                        <select
                          disabled={isAssigned}
                          value={row.matchedProductId || ''}
                          onChange={(e) =>
                            updateResultItem(row.uploadId, {
                              matchedProductId: e.target.value || null,
                            })
                          }
                          className="w-full px-2.5 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-xs font-medium text-[#49392C] disabled:opacity-60"
                        >
                          <option value="">— Unmatched (Select Existing Product) —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} – {p.name}
                            </option>
                          ))}
                        </select>
                        {row.matchedProductName && (
                          <p className="text-[11px] text-[#796750] mt-1 line-clamp-1">
                            {row.matchedProductName}
                          </p>
                        )}
                      </td>

                      {/* Detected Type (Mandatory 1-AI, 2-Real, 3-Model) */}
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <select
                          disabled={isAssigned}
                          value={row.detectedType}
                          onChange={(e) =>
                            updateResultItem(row.uploadId, {
                              detectedType: e.target.value as SmartMatchImageType,
                            })
                          }
                          className="w-full px-2.5 py-2 rounded-lg bg-[#EDE2CF] border border-[#D4BFA2] text-xs font-medium text-[#49392C] disabled:opacity-60"
                        >
                          {(['ai_generated', 'real_product', 'model_wearing'] as const).map((t) => (
                            <option key={t} value={t}>
                              {TYPE_LABEL[t]}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Status & Reasoning */}
                      <td className="py-3.5 px-4 max-w-[290px]">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          {row.status === 'assigned' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#49392C] text-[#F6EFE3] text-[11px] font-semibold">
                              <Check className="w-3 h-3" /> Assigned
                            </span>
                          )}
                          {row.status === 'matched' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E4D4BC] text-[#49392C] text-[11px] font-semibold">
                              <CheckCircle2 className="w-3 h-3 text-[#695441]" /> High Confidence ({row.confidenceScore}%)
                            </span>
                          )}
                          {row.status === 'pending_confirmation' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1E8D9] border border-[#C3A477] text-[#695441] text-[11px] font-semibold">
                              <HelpCircle className="w-3 h-3" /> Pending Confirmation ({row.confidenceScore}%)
                            </span>
                          )}
                          {row.status === 'unmatched' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1E8D9] border border-[#B0614E]/60 text-[#7D3B2E] text-[11px] font-semibold">
                              <AlertTriangle className="w-3 h-3" /> Unmatched
                            </span>
                          )}
                          {row.status === 'duplicate' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1E8D9] border border-[#B0614E] text-[#7D3B2E] text-[11px] font-semibold">
                              <Copy className="w-3 h-3" /> Duplicate Skipped
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#796750] leading-relaxed">{row.reasoning}</p>
                      </td>

                      {/* Owner Approval Toggle */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isAssigned ? (
                          <span className="text-xs font-semibold text-[#695441]">Saved ✓</span>
                        ) : isDup ? (
                          <span className="text-[11px] text-[#7D3B2E]">Protected</span>
                        ) : (
                          <button
                            type="button"
                            disabled={!row.matchedProductId}
                            onClick={() => handleApproveRow(row.uploadId)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                              row.confirmed
                                ? 'bg-[#695441] text-[#F6EFE3]'
                                : 'border border-[#695441] text-[#695441] hover:bg-[#E4D4BC]'
                            }`}
                          >
                            {row.confirmed ? 'Confirmed ✓' : 'Approve Match'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Live Catalogue 3-Slot Visual Verification Grid */}
      <section className="rounded-2xl bg-[#F6EFE3] border border-[#DCCBB1] p-5 space-y-4">
        <div>
          <h3 className="font-serif text-xl font-semibold text-[#49392C]">
            Current Catalogue Photo Sequence Verification (1. AI → 2. Real → 3. Model)
          </h3>
          <p className="text-xs text-[#796750] mt-0.5">
            Verify all 3 ordered slots across your existing products at a glance.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {products.map((prod) => (
            <div
              key={prod.id}
              className="p-3 rounded-xl bg-[#F1E8D9] border border-[#DCCBB1] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#8C6A34] tabular-nums">
                  {prod.code}
                </span>
                <span className="text-[11px] text-[#796750] truncate">{prod.categoryName}</span>
              </div>
              <p className="text-xs font-semibold text-[#49392C] line-clamp-1">{prod.name}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { label: '1. AI', url: prod.studioImage },
                    { label: '2. Real', url: prod.realImage },
                    { label: '3. Model', url: prod.modelImage },
                  ] as const
                ).map((slot) => (
                  <div key={slot.label} className="text-center">
                    <div className="aspect-square rounded-lg overflow-hidden bg-[#E4D4BC] border border-[#DCCBB1] flex items-center justify-center">
                      {slot.url ? (
                        <img
                          src={slot.url}
                          alt={`${prod.code} ${slot.label}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] text-[#796750]">Pending</span>
                      )}
                    </div>
                    <span className="block text-[10px] font-medium text-[#796750] mt-1">
                      {slot.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
