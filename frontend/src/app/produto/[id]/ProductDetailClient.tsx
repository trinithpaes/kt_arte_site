"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { resolveImageUrl } from "@/lib/api";
import {
  CART_STORAGE_KEY,
  type CartItem,
  buildCartKey,
  formatVariationsSummary,
  getCartItemKey,
  getMissingVariationNames,
  getProductMinQty,
  hasMultipleSizeGroups,
  isSizeVariationGroup,
  selectVariationOption,
} from "@/lib/cart";
import ProductGallery from "@/components/ProductGallery";
import { formatBRL } from "@/lib/format";
import type { Product, StoreSettings } from "@/types";

interface Props {
  product: Product;
  store: StoreSettings | null;
  relatedProducts: Product[];
}

export default function ProductDetailClient({
  product,
  store,
  relatedProducts,
}: Props) {
  const router = useRouter();
  const minQty = getProductMinQty(product);
  const [qty, setQty] = useState<number>(() => getProductMinQty(product));
  const [qtyText, setQtyText] = useState<string>(() => String(getProductMinQty(product)));
  const [customNote, setCustomNote] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [selectedVariations, setSelectedVariations] = useState<Record<string, string>>({});
  const [variationError, setVariationError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);

  const galleryImages =
    product.gallery_images && product.gallery_images.length > 0
      ? product.gallery_images
      : product.image_url
      ? [product.image_url]
      : [];
  const total = Number(product.price) * qty;
  const cleanWhatsApp = (store?.whatsapp_number || "").replace(/\D/g, "");
  const storeName = store?.store_name || "KT.artes";

  function getShareUrl(): string {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/produto/${product.id}`;
    }
    return `https://ktartes.com.br/produto/${product.id}`;
  }

  async function handleShare() {
    const url = getShareUrl();
    const title = `${product.name} — ${storeName}`;
    const text = `Olha esse produto personalizado na ${storeName}: ${product.name} (${formatBRL(product.price)})`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // usuário cancelou ou navegador recusou -> tenta copiar
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copie o link deste produto:", url);
    }
  }

  function ensureVariationsSelected(): boolean {
    const missing = getMissingVariationNames(product, selectedVariations);
    if (missing.length > 0) {
      setVariationError(`Por favor, selecione: ${missing.join(", ")}.`);
      return false;
    }
    setVariationError(null);
    return true;
  }

  function getEffectiveQty(): number {
    const parsed = parseInt(qtyText, 10);
    return !Number.isNaN(parsed) && parsed >= minQty ? parsed : Math.max(minQty, qty);
  }

  function handleAddToCart(goToCatalog = false) {
    if (!ensureVariationsSelected()) return;
    const effectiveQty = getEffectiveQty();
    const cleanVars =
      Object.keys(selectedVariations).length > 0 ? selectedVariations : undefined;
    const key = buildCartKey(product.id, cleanVars);
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      const current: CartItem[] = saved ? JSON.parse(saved) : [];
      const existing = current.find((i) => getCartItemKey(i) === key);
      const next = existing
        ? current.map((i) =>
            getCartItemKey(i) === key
              ? {
                  ...i,
                  cartKey: key,
                  quantity: Math.max(i.quantity + effectiveQty, minQty),
                  customNote: customNote.trim()
                    ? [i.customNote, customNote.trim()].filter(Boolean).join(" | ")
                    : i.customNote,
                }
              : i
          )
        : [
            ...current,
            {
              cartKey: key,
              product,
              quantity: effectiveQty,
              customNote: customNote.trim(),
              selectedVariations: cleanVars,
            },
          ];
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }

    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2500);
    if (goToCatalog) {
      router.push("/#catalogo");
    }
  }

  function handleOrderWhatsApp() {
    if (!ensureVariationsSelected()) return;
    const effectiveQty = getEffectiveQty();
    const effectiveTotal = Number(product.price) * effectiveQty;
    const url = getShareUrl();
    const varsSummary = formatVariationsSummary(selectedVariations);
    const lines: string[] = [
      `Olá, *${storeName}*! Tenho interesse neste produto do site:`,
      "",
    ];
    if (customerName.trim()) {
      lines.push(`*Cliente:* ${customerName.trim()}`);
      lines.push("");
    }
    lines.push(
      `*Produto:* ${product.name}`,
      `*Quantidade:* ${effectiveQty}x ${formatBRL(product.price)} = *${formatBRL(effectiveTotal)}*`
    );
    if (varsSummary) {
      lines.push(`*Opções:* ${varsSummary}`);
    }
    if (customNote.trim()) {
      lines.push(`*Personalização:* ${customNote.trim()}`);
    }
    if (product.variation_note) {
      lines.push("_Gostaria também de confirmar as cores disponíveis!_");
    }
    lines.push(`*Link:* ${url}`);

    const message = encodeURIComponent(lines.join("\n"));
    const targetUrl = cleanWhatsApp
      ? `https://wa.me/${cleanWhatsApp}?text=${message}`
      : `https://wa.me/?text=${message}`;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] text-[#0B1437]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0A143B]/95 backdrop-blur-md border-b border-white/10 shadow-lg shadow-[#0A143B]/10">
        <div className="h-1 w-full kt-gradient" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <img
              src="/logo-kt-artes.png"
              alt={storeName}
              width={132}
              height={44}
              className="h-10 sm:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
            />
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Link copiado!
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#4BE1FF]" />
                  Compartilhar
                </>
              )}
            </button>
            <Link
              href="/#catalogo"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl kt-gradient kt-gradient-hover text-white text-xs font-bold shadow-md transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Ver catálogo
            </Link>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
        <nav className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/" className="hover:text-[#0077E6] font-medium">
            Início
          </Link>
          <span>/</span>
          <Link href="/#catalogo" className="hover:text-[#0077E6] font-medium">
            {product.category}
          </Link>
          <span>/</span>
          <span className="text-slate-700 font-semibold truncate">{product.name}</span>
        </nav>

        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_12px_36px_rgba(10,20,59,0.06)] overflow-hidden grid lg:grid-cols-12">
          {/* Galeria de imagens sem cortes */}
          <div className="lg:col-span-6 bg-gradient-to-br from-[#F8FAFC] via-[#EC2D94]/5 to-[#0095FF]/8 p-5 sm:p-8 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-100">
            <ProductGallery images={galleryImages} alt={product.name} />
          </div>

          {/* Detalhes e ação */}
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-[#0A143B] text-xs font-bold text-white">
                    {product.category}
                  </span>
                  {product.is_customizable && (
                    <span className="px-2.5 py-1 rounded-full bg-[#EC2D94]/10 text-[#EC2D94] text-xs font-bold inline-flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      Personalizável
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#0095FF] hover:text-[#0077E6] text-xs font-semibold text-slate-600 transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Link copiado!
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      Copiar link
                    </>
                  )}
                </button>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1437] leading-tight">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="text-3xl font-extrabold text-[#0A143B]">
                  {formatBRL(product.price)}
                </span>
                <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#0077E6]" />
                  Prazo estimado:{" "}
                  <strong className="text-slate-700">
                    {product.production_days}{" "}
                    {product.production_days === 1 ? "dia" : "dias"}
                  </strong>
                </span>
                {minQty > 1 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold whitespace-nowrap">
                    Pedido mínimo: {minQty} unidades
                  </span>
                )}
              </div>

              {product.description && (
                <div className="pt-3 border-t border-slate-100">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">
                    Sobre o produto
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words">
                    {product.description}
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 space-y-3">
                {product.variations && product.variations.length > 0 && (
                  <div className="space-y-3">
                    {hasMultipleSizeGroups(product.variations) && (
                      <p className="text-[11px] font-semibold text-[#0077E6] bg-sky-50 border border-sky-200 rounded-lg px-2.5 py-1.5">
                        Escolha 1 opção de tamanho abaixo (Adulto <strong>ou</strong> Infantil).
                        Para pedir os dois, adicione um de cada vez ao carrinho.
                      </p>
                    )}
                    {product.variations.map((group) => {
                      const isMutuallyExclusiveSize =
                        hasMultipleSizeGroups(product.variations) &&
                        isSizeVariationGroup(group.name);
                      return (
                        <div key={group.name} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700">
                              {group.name}
                              {!isMutuallyExclusiveSize ? " *" : ""}
                            </span>
                            {selectedVariations[group.name] && (
                              <span className="text-[11px] font-bold text-[#0077E6]">
                                Selecionado: {selectedVariations[group.name]}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {group.options.map((opt) => {
                              const isSelected = selectedVariations[group.name] === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => {
                                    setSelectedVariations((prev) =>
                                      selectVariationOption(product, prev, group.name, opt)
                                    );
                                    setVariationError(null);
                                  }}
                                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                    isSelected
                                      ? "bg-[#0A143B] text-white border-[#0A143B] shadow-xs"
                                      : "bg-white text-slate-700 border-slate-300 hover:border-[#0095FF] hover:text-[#0077E6]"
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {product.variation_note && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
                    <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{product.variation_note}</span>
                  </div>
                )}

                {variationError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {variationError}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-700">Quantidade</span>
                    {minQty > 1 && (
                      <span className="block text-[11px] text-amber-700 font-semibold">
                        Pedido mínimo: {minQty} unidades
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white">
                    <button
                      type="button"
                      disabled={qty <= minQty}
                      onClick={() => {
                        const next = Math.max(minQty, qty - 1);
                        setQty(next);
                        setQtyText(String(next));
                      }}
                      className="p-2 hover:bg-slate-100 rounded-l-xl cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="Quantidade do produto"
                      value={qtyText}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "");
                        setQtyText(digits);
                        const parsed = parseInt(digits, 10);
                        if (!Number.isNaN(parsed) && parsed >= minQty) {
                          setQty(parsed);
                        }
                      }}
                      onBlur={() => {
                        const parsed = parseInt(qtyText, 10);
                        const clamped =
                          !Number.isNaN(parsed) && parsed >= minQty ? parsed : minQty;
                        setQty(clamped);
                        setQtyText(String(clamped));
                      }}
                      className="w-14 text-center text-sm font-bold bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(minQty, qty + 1);
                        setQty(next);
                        setQtyText(String(next));
                      }}
                      className="p-2 hover:bg-slate-100 rounded-r-xl cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Seu nome (opcional)
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Como podemos te chamar?"
                    className="w-full text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0095FF]"
                  />
                </div>

                {product.is_customizable && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Detalhes da personalização (opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="Ex: Nome na estampa, tamanho, cor, tema desejado..."
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0095FF]"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleOrderWhatsApp}
                className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <MessageCircle className="w-5 h-5" />
                Pedir agora pelo WhatsApp · {formatBRL(total)}
              </button>

              <button
                type="button"
                onClick={() => handleAddToCart(true)}
                className="w-full py-3 px-5 rounded-xl kt-gradient kt-gradient-hover text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {addedToCart ? (
                  <>
                    <Check className="w-4 h-4" />
                    Adicionado ao carrinho!
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    Adicionar ao carrinho e continuar vendo a loja
                  </>
                )}
              </button>

              <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0077E6]" />
                Enviamos a prévia da arte para sua aprovação antes de produzir.
              </p>
            </div>
          </div>
        </section>

        {/* Produtos relacionados */}
        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#0B1437]">
                Veja também na {storeName}
              </h2>
              <Link
                href="/#catalogo"
                className="text-xs font-bold text-[#0077E6] hover:underline"
              >
                Ver todos →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {relatedProducts.map((rel) => {
                const relImg = resolveImageUrl(rel.image_url);
                const relMinQty = getProductMinQty(rel);
                return (
                  <Link
                    key={rel.id}
                    href={`/produto/${rel.id}`}
                    className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition flex flex-col"
                  >
                    <div className="relative aspect-square bg-[#F8FAFC] p-2 flex items-center justify-center">
                      {relImg ? (
                        <img
                          src={relImg}
                          alt={rel.name}
                          className="w-full h-full object-contain rounded-xl group-hover:scale-103 transition-transform duration-300"
                        />
                      ) : (
                        <img
                          src="/logo-kt-artes.png"
                          alt={storeName}
                          className="h-12 w-auto opacity-80"
                        />
                      )}
                      <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#0A143B]/90 text-[10px] font-bold text-white">
                        {rel.category}
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                      <p className="font-bold text-sm text-[#0B1437] line-clamp-2 group-hover:text-[#0077E6] transition-colors">
                        {rel.name}
                      </p>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-base font-extrabold text-[#0A143B]">
                          {formatBRL(rel.price)}
                        </span>
                        {relMinQty > 1 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold whitespace-nowrap">
                            Mín.: {relMinQty} un.
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Footer compacto */}
      <footer className="bg-[#070E2B] text-slate-400 border-t border-white/10 mt-12">
        <div className="h-1 w-full kt-gradient" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            © {new Date().getFullYear()} {storeName}
            {store?.cnpj ? ` · CNPJ: ${store.cnpj}` : ""}
          </span>
          <Link href="/" className="text-[#4BE1FF] hover:underline font-semibold">
            Voltar para a página inicial
          </Link>
        </div>
      </footer>
    </div>
  );
}
