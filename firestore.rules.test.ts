/**
 * Phase 0: Security Rules Specification & Dirty Dozen Verification Suite
 * Describes the 12 adversarial payloads expected to fail with PERMISSION_DENIED
 * against Tara Imitation Jewelry's firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Product Create',
    collectionPath: '/products/CAT-01-P099',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'musclemenia8@gmail.com', email_verified: true },
    payload: {
      id: 'CAT-01-P099',
      code: 'CAT-01-P099',
      name: 'Injected Necklace',
      categoryId: 'CAT-01',
      categoryCode: 'CAT-01',
      categoryName: 'Temple Jewellery',
      description: 'Valid description',
      isBestSeller: false,
      isNewArrival: false,
      active: true,
      sortOrder: 99,
      shadowFlag: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    collectionPath: '/products/CAT-01-P098',
    operation: 'create',
    auth: { uid: 'spoof-1', email: 'musclemenia8@gmail.com', email_verified: false },
    payload: { id: 'CAT-01-P098' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-Approved Public Review',
    collectionPath: '/reviews/rev-spoof-1',
    operation: 'create',
    auth: null,
    payload: {
      id: 'rev-spoof-1',
      customerName: 'Guest',
      rating: 5,
      comment: 'Trying to self approve review.',
      approved: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unapproved Review Scraping via list',
    collectionPath: '/reviews',
    operation: 'list',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'PII Extraction on Order Intents (Non-Admin Read)',
    collectionPath: '/orderIntents/ord-001',
    operation: 'get',
    auth: { uid: 'customer-1', email: 'buyer@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Order Status Spoofing on Create',
    collectionPath: '/orderIntents/ord-spoof',
    operation: 'create',
    auth: null,
    payload: {
      id: 'ord-spoof',
      customerName: 'Asha',
      mobileNumber: '9876543210',
      address: '12 Heritage Lane',
      city: 'Jaipur',
      state: 'Rajasthan',
      pinCode: '302001',
      items: [{ productId: 'CAT-01-P001', quantity: 1 }],
      subtotal: 1200,
      discountAmount: 0,
      finalAmount: 1200,
      status: 'confirmed',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Path ID Poisoning',
    collectionPath: '/reviews/' + 'a'.repeat(200),
    operation: 'create',
    auth: null,
    payload: {
      id: 'a'.repeat(200),
      customerName: 'Attacker',
      rating: 5,
      comment: 'Oversized doc ID payload.',
      approved: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Payload Bloat on Review Comment',
    collectionPath: '/reviews/rev-bloat',
    operation: 'create',
    auth: null,
    payload: {
      id: 'rev-bloat',
      customerName: 'Attacker',
      rating: 5,
      comment: 'x'.repeat(2000),
      approved: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Cross-User Cart Tampering',
    collectionPath: '/users/victim-uid/cart/CAT-01-P001',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { productId: 'CAT-01-P001', quantity: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Self-Promotion to Admin Collection',
    collectionPath: '/admins/attacker-uid',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker-uid', email: 'attacker@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Review Rating',
    collectionPath: '/reviews/rev-val',
    operation: 'create',
    auth: null,
    payload: {
      id: 'rev-val',
      customerName: 'Guest',
      rating: 99,
      comment: 'Invalid out of range rating.',
      approved: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized Order Intent Update',
    collectionPath: '/orderIntents/ord-001',
    operation: 'update',
    auth: { uid: 'customer-1', email: 'buyer@example.com', email_verified: true },
    payload: { status: 'confirmed' },
    expected: 'PERMISSION_DENIED',
  },
];
