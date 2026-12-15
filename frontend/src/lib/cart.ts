import type { Product } from "@/types";

export const CART_STORAGE_KEY = "kt_artes_store_cart";

export interface CartItem {
  cartKey?: string;
  product: Product;
  quantity: number;
  customNote: string;
  selectedVariations?: Record<string, string>;
}

export function buildCartKey(
  productId: string,
  selectedVariations?: Record<string, string>
): string {
  if (!selectedVariations) return productId;
  const entries = Object.entries(selectedVariations)
    .filter(([, value]) => Boolean(value && value.trim()))
    .sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
  if (entries.length === 0) return productId;
  return `${productId}::${entries.map(([k, v]) => `${k}=${v}`).join("|")}`;
}

export function getCartItemKey(item: CartItem): string {
  return item.cartKey || buildCartKey(item.product.id, item.selectedVariations);
}

export function formatVariationsSummary(
  selectedVariations?: Record<string, string>
): string {
  if (!selectedVariations) return "";
  return Object.entries(selectedVariations)
    .filter(([, value]) => Boolean(value && value.trim()))
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");
}

export function getMissingVariationNames(
  product: Product,
  selectedVariations: Record<string, string>
): string[] {
  return (product.variations || [])
    .filter((group) => !selectedVariations[group.name]?.trim())
    .map((group) => group.name);
}
