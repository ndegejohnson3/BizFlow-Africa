// Batch & FEFO (First-Expiry, First-Out) utilities.
//
// Architecture note: each Product record in this system represents a single
// receivable batch (its own quantity, batch number, expiry date and barcode).
// Adding a "second batch" of an existing product therefore means creating a
// brand new Product row that shares the same product identity (name/SKU
// family, category, supplier, pricing) but has its own stock, batch number
// and expiry date — it is never merged into the original record. These
// helpers group those sibling batches back together for display and
// implement First-Expiry, First-Out (FEFO) handling: among batches that are
// still SELLABLE (not expired), the one expiring soonest is always
// surfaced/selected first. Expired batches are NEVER recommended or
// auto-selected — they are sorted to the end of the list and must be sold
// only through an explicit, blocked-by-default path (see POSScreen).
import { Product } from './types';
import { getDaysRemaining, isBatchExpired } from './dateEngine';

export function normalizeProductKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface BatchGroup {
  key: string;
  name: string;
  batches: Product[]; // sorted FEFO: sellable batches by soonest-expiry first, expired batches last
  totalQuantity: number;
  totalValue: number;
  batchCount: number;
}

/**
 * Sorts a list of batches (Product rows sharing the same product identity)
 * in First-Expiry, First-Out order:
 *   1. Sellable batches (not expired) come first, soonest-expiring first.
 *   2. Batches with no expiry date (non-perishables) come after those,
 *      since there's no urgency to sell them first.
 *   3. Already-EXPIRED batches always sort LAST — they must never be
 *      recommended or auto-selected as "sell this first".
 */
export function sortByFefo(batches: Product[], referenceDate?: Date): Product[] {
  return [...batches].sort((a, b) => {
    const aDays = getDaysRemaining(a.expiryDate, referenceDate);
    const bDays = getDaysRemaining(b.expiryDate, referenceDate);
    const aExpired = aDays !== null && aDays < 0;
    const bExpired = bDays !== null && bDays < 0;

    // Expired batches always sink to the end regardless of how expired they are.
    if (aExpired !== bExpired) return aExpired ? 1 : -1;
    if (aExpired && bExpired) return (aDays as number) - (bDays as number); // still show longest-expired first among expired ones, for visibility/attention

    if (aDays === null && bDays === null) return 0;
    if (aDays === null) return 1;
    if (bDays === null) return -1;
    return aDays - bDays;
  });
}

/**
 * Groups active, stock-tracked products by product identity (normalized
 * name) so that separate batches of the same product are recognised as one
 * family while keeping their individual quantity/expiry/batch data intact.
 * Batches within each group are ordered FEFO (sellable + soonest-expiring
 * first, expired batches last).
 */
export function groupProductBatches(products: Product[], referenceDate?: Date): BatchGroup[] {
  const map = new Map<string, Product[]>();
  products
    .filter((p) => !p.isService)
    .forEach((p) => {
      const key = normalizeProductKey(p.name);
      const arr = map.get(key) || [];
      arr.push(p);
      map.set(key, arr);
    });

  const groups: BatchGroup[] = Array.from(map.entries()).map(([key, batches]) => {
    const sorted = sortByFefo(batches, referenceDate);
    return {
      key,
      name: sorted[0].name,
      batches: sorted,
      totalQuantity: sorted.reduce((a, p) => a + p.quantity, 0),
      totalValue: sorted.reduce((a, p) => a + p.quantity * p.costPrice, 0),
      batchCount: sorted.length,
    };
  });

  return groups.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Returns the batch that should be sold/dispensed next for a given product
 * identity, following FEFO: the SELLABLE (non-expired) batch with the
 * soonest expiry date and available quantity. Expired batches are always
 * excluded — they must never be automatically selected for a sale. Falls
 * back to any sellable batch with stock if none have an expiry date set.
 * Returns undefined if no sellable batch with stock exists (even if
 * expired batches still have physical quantity remaining).
 */
export function getFefoBatch(products: Product[], name: string, referenceDate?: Date): Product | undefined {
  const key = normalizeProductKey(name);
  const candidates = products.filter(
    (p) => normalizeProductKey(p.name) === key && !p.isService && p.quantity > 0 && !isBatchExpired(p.expiryDate, referenceDate)
  );
  if (candidates.length === 0) return undefined;
  return sortByFefo(candidates, referenceDate)[0];
}

/**
 * Returns all sellable (non-expired, in-stock) batches for a product
 * identity in FEFO order — used by the POS to know which batches are
 * actually eligible for a sale, and in what priority order to draw from.
 */
export function getSellableBatches(products: Product[], name: string, referenceDate?: Date): Product[] {
  const key = normalizeProductKey(name);
  const candidates = products.filter(
    (p) => normalizeProductKey(p.name) === key && !p.isService && p.quantity > 0 && !isBatchExpired(p.expiryDate, referenceDate)
  );
  return sortByFefo(candidates, referenceDate);
}

/** Suggests the next batch number for a product family, e.g. BATCH-2, BATCH-3. */
export function suggestNextBatchNumber(existingBatches: Product[]): string {
  const count = existingBatches.length + 1;
  return `BATCH-${count}`;
}
