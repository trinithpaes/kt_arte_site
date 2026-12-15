import StorefrontClient from "@/components/StorefrontClient";
import {
  SITE_URL,
  fetchPublicCategoriesServer,
  fetchPublicProductsServer,
  fetchStoreInfoServer,
} from "@/lib/server-api";

export const dynamic = "force-dynamic";

export default async function StoreHomePage() {
  const [store, products, categories] = await Promise.all([
    fetchStoreInfoServer(),
    fetchPublicProductsServer(),
    fetchPublicCategoriesServer(),
  ]);

  const instagramClean = (store?.instagram_handle || "").trim().replace(/^@/, "");
  const cleanPhone = (store?.whatsapp_number || "").replace(/\D/g, "");

  const localBusinessJsonLd = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: store?.store_name || "KT.artes",
    description:
      store?.tagline ||
      "Produtos personalizados, papelaria criativa, serviços gráficos e produção sob encomenda.",
    url: SITE_URL,
    logo: `${SITE_URL}/logo-kt-artes.png`,
    image: `${SITE_URL}/logo-kt-artes.png`,
    ...(cleanPhone ? { telephone: `+${cleanPhone}` } : {}),
    ...(store?.email ? { email: store.email } : {}),
    ...(store?.cnpj ? { taxID: store.cnpj } : {}),
    ...(store?.address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: store.address,
            addressLocality: "Macaé",
            addressRegion: "RJ",
            addressCountry: "BR",
          },
        }
      : {}),
    ...(instagramClean ? { sameAs: [`https://instagram.com/${instagramClean}`] } : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(localBusinessJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <StorefrontClient
        initialStore={store}
        initialProducts={products}
        initialCategories={categories}
      />
    </>
  );
}
