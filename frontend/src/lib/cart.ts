import type { Product, ProductVariationGroup } from "@/types";

export const CART_STORAGE_KEY = "kt_artes_store_cart";

export interface CartItem {
  cartKey?: string;
  product: Product;
  quantity: number;
  customNote: string;
  selectedVariations?: Record<string, string>;
}

export function getProductMinQty(product: Pick<Product, "min_order_quantity">): number {
  const val = Number(product.min_order_quantity ?? 1);
  return Number.isFinite(val) && val >= 1 ? Math.floor(val) : 1;
}

export function isSizeVariationGroup(name: string): boolean {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return normalized.includes("tamanho");
}

export function hasMultipleSizeGroups(groups?: ProductVariationGroup[]): boolean {
  if (!groups || groups.length < 2) return false;
  return groups.filter((g) => isSizeVariationGroup(g.name)).length >= 2;
}

export function selectVariationOption(
  product: Product,
  current: Record<string, string>,
  groupName: string,
  option: string
): Record<string, string> {
  const next: Record<string, string> = { ...current };
  const groups = product.variations || [];

  // Se houver múltiplos grupos de tamanho (ex.: Tamanho Adulto e Tamanho Infantil),
  // escolher um tamanho limpa o outro grupo de tamanho automaticamente.
  if (isSizeVariationGroup(groupName) && hasMultipleSizeGroups(groups)) {
    groups.forEach((g) => {
      if (isSizeVariationGroup(g.name) && g.name !== groupName) {
        delete next[g.name];
      }
    });
  }

  next[groupName] = option;
  return next;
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
  const groups = product.variations || [];
  const sizeGroups = groups.filter((g) => isSizeVariationGroup(g.name));
  const otherGroups = groups.filter((g) => !isSizeVariationGroup(g.name));

  const missing: string[] = [];

  if (sizeGroups.length >= 2) {
    const anySizeSelected = sizeGroups.some((g) =>
      Boolean(selectedVariations[g.name]?.trim())
    );
    if (!anySizeSelected) {
      missing.push(sizeGroups.map((g) => g.name).join(" ou "));
    }
  } else {
    sizeGroups.forEach((g) => {
      if (!selectedVariations[g.name]?.trim()) {
        missing.push(g.name);
      }
    });
  }

  otherGroups.forEach((g) => {
    if (!selectedVariations[g.name]?.trim()) {
      missing.push(g.name);
    }
  });

  return missing;
}
