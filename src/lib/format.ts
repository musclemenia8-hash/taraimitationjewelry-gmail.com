import { BRAND_CONTACT } from '../data/initialCatalog';
import type { OrderIntentItem } from '../types/store';

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getOrCreateGuestId(): string {
  const key = 'tara_guest_id_v1';
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    const nextId = `guest_${randomPart}`;
    localStorage.setItem(key, nextId);
    return nextId;
  } catch {
    return `guest_${Date.now().toString(36)}`;
  }
}

export interface WhatsAppOrderPayload {
  customerName: string;
  mobileNumber: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  items: OrderIntentItem[];
  subtotal: number;
  couponCode?: string | null;
  discountAmount: number;
  finalAmount: number;
}

/**
 * Generates the exact WhatsApp order URL & prefilled message format specified
 * in Master Prompt Part 20 addressed to 9532782198.
 */
export function buildWhatsAppOrderUrl(
  payload: WhatsAppOrderPayload,
  sellerPhone: string = BRAND_CONTACT.whatsappNumber
): { url: string; message: string } {
  const completeAddress = `${payload.address}, ${payload.city}, ${payload.state} - ${payload.pinCode}`;
  const cleanSeller = sellerPhone.replace(/[^0-9]/g, '');
  const fullPhone = cleanSeller.length === 10 ? `91${cleanSeller}` : cleanSeller;

  const isSingleItem = payload.items.length === 1;
  const first = payload.items[0];

  const productBlock = isSingleItem
    ? [
        `Product Name: ${first.name}`,
        '',
        `Product ID: ${first.code}`,
        '',
        `Quantity: ${first.quantity}`,
        '',
        `Product Price: ${formatINR(first.price)}`,
      ].join('\n')
    : [
        'Ordered Products:',
        ...payload.items.map(
          (item, idx) =>
            `${idx + 1}. ${item.name} (ID: ${item.code}) | Qty: ${item.quantity} | Price: ${formatINR(item.price)}`
        ),
        '',
        `Subtotal: ${formatINR(payload.subtotal)}`,
      ].join('\n');

  const message = [
    'Hello Tara Imitation Jewelry,',
    '',
    'I would like to place an order.',
    '',
    `Customer Name: ${payload.customerName}`,
    '',
    `Mobile Number: ${payload.mobileNumber}`,
    '',
    `Delivery Address: ${completeAddress}`,
    '',
    productBlock,
    '',
    `Coupon Code: ${payload.couponCode ? payload.couponCode : 'None'}`,
    '',
    `Discount: ${payload.discountAmount > 0 ? formatINR(payload.discountAmount) : '₹0'}`,
    '',
    `Final Amount: ${formatINR(payload.finalAmount)}`,
    '',
    'Please confirm my order.',
  ].join('\n');

  const url = `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
  return { url, message };
}

export function buildWhatsAppInquiryUrl(
  productName: string,
  productCode: string,
  sellerPhone: string = BRAND_CONTACT.whatsappNumber
): string {
  const cleanSeller = sellerPhone.replace(/[^0-9]/g, '');
  const fullPhone = cleanSeller.length === 10 ? `91${cleanSeller}` : cleanSeller;
  const message = [
    'Hello Tara Imitation Jewelry,',
    '',
    'I would like to inquire about the price and availability of:',
    `Product Name: ${productName}`,
    `Product ID: ${productCode}`,
    '',
    'Please share the latest details.',
  ].join('\n');
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}

export function updateDocumentMeta(title: string, description?: string): void {
  document.title = title;
  if (description) {
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute('content', description);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);
  }
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', title);
}
