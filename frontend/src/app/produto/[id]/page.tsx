import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatBRL } from "@/lib/format";
import {
  SITE_URL,
  fetchPublicProductServer,
  fetchPublicProductsServer,
  fetchStoreInfoServer,
} from "@/lib/server-api";
import ProductDetailClient from "./ProductDetailClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await fetchPublicProductServer(id);

  if (!product) {
    return {
      title: "Produto não encontrado | KT.artes",
      description: "Veja nosso catálogo completo de personalizados na KT.artes.",
    };
  }

  const priceLabel = formatBRL(product.price);
  const title = `${product.name} — ${priceLabel} | KT.artes`;
  const cleanDesc = (product.description || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 155);
  const description =
    cleanDesc ||
    `${product.name} (${product.category}) por ${priceLabel}. Personalizado sob encomenda na KT.artes!`;

  const imageUrl =
    product.image_url &&
    (product.image_url.startsWith("http://") || product.image_url.startsWith("https://"))
      ? product.image_url
      : `${SITE_URL}/logo-kt-artes.png`;

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/produto/${product.id}`,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/produto/${product.id}`,
      type: "website",
      locale: "pt_BR",
      siteName: "KT.artes",
      images: [
        {
          url: imageUrl,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { id } = await params;
  const [product, store, allProducts] = await Promise.all([
    fetchPublicProductServer(id),
    fetchStoreInfoServer(),
    fetchPublicProductsServer(),
  ]);

  if (!product) {
    notFound();
  }

  const related = allProducts
    .filter((p) => p.id !== product.id)
    .sort((a, b) => {
      const sameCatA = a.category === product.category ? 0 : 1;
      const sameCatB = b.category === product.category ? 0 : 1;
      return sameCatA - sameCatB;
    })
    .slice(0, 4);

  const images =
    product.gallery_images && product.gallery_images.length > 0
      ? product.gallery_images
      : product.image_url
      ? [product.image_url]
      : [`${SITE_URL}/logo-kt-artes.png`];

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description:
      (product.description || "").trim() ||
      `${product.name} personalizado sob encomenda na KT.artes.`,
    image: images,
    category: product.category,
    brand: {
      "@type": "Brand",
      name: store?.store_name || "KT.artes",
    },
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/produto/${product.id}`,
      priceCurrency: "BRL",
      price: Number(product.price).toFixed(2),
      availability: "https://schema.org/InStock",
      seller: {
        "@type": "Organization",
        name: store?.store_name || "KT.artes",
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetailClient
        product={product}
        store={store}
        relatedProducts={related}
      />
    </>
  );
}
