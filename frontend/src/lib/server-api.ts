import type { Product, StoreSettings } from "@/types";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://ktartes.com.br";

function getServerApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_ENV === "production") {
    return SITE_URL;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:8000";
}

export async function fetchPublicProductServer(id: string): Promise<Product | null> {
  try {
    const res = await fetch(`${getServerApiBase()}/api/v1/store/products/${id}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as Product;
  } catch {
    return null;
  }
}

export async function fetchPublicProductsServer(): Promise<Product[]> {
  try {
    const res = await fetch(`${getServerApiBase()}/api/v1/store/products`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    return (await res.json()) as Product[];
  } catch {
    return [];
  }
}

export async function fetchPublicCategoriesServer(): Promise<string[]> {
  try {
    const res = await fetch(`${getServerApiBase()}/api/v1/store/categories`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    return (await res.json()) as string[];
  } catch {
    return [];
  }
}

export async function fetchStoreInfoServer(): Promise<StoreSettings | null> {
  try {
    const res = await fetch(`${getServerApiBase()}/api/v1/store/info`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as StoreSettings;
  } catch {
    return null;
  }
}
