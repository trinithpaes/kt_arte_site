"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  HelpCircle,
  Images,
  Instagram,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Palette,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, resolveImageUrl } from "@/lib/api";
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

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Escolha no catálogo",
    description:
      "Navegue pelos produtos, adicione ao carrinho com os detalhes desejados e envie sua solicitação direto pelo WhatsApp.",
    accent: "from-[#EC2D94] to-[#7C3AED]",
  },
  {
    step: "02",
    title: "Montamos e aprovamos a arte",
    description:
      "Recebemos sua logo, nome, foto ou ideia, preparamos a arte exclusiva e enviamos a prévia para sua aprovação antes de produzir.",
    accent: "from-[#7C3AED] to-[#0095FF]",
  },
  {
    step: "03",
    title: "Produção e entrega",
    description:
      "Após a aprovação da arte e confirmação do pagamento/sinal, produzimos com acabamento artesanal para retirada ou envio combinado.",
    accent: "from-[#0095FF] to-[#06B6D4]",
  },
];

const FAQ_ITEMS = [
  {
    question: "Como envio minha foto, logomarca ou tema para personalizar?",
    answer:
      "É bem simples! Depois de escolher os produtos aqui no site e clicar em enviar pelo WhatsApp, nossa equipe te atende na conversa para receber sua imagem, logo, nome ou referência.",
  },
  {
    question: "Vocês mostram a arte antes de estampar ou imprimir?",
    answer:
      "Sim! Sempre enviamos uma prévia digital da arte pelo WhatsApp para você conferir cores, nomes e detalhes. Só iniciamos a produção após a sua aprovação.",
  },
  {
    question: "Qual é o prazo de produção dos personalizados?",
    answer:
      "Cada produto exibe o prazo estimado na página do catálogo (geralmente de 2 a 5 dias úteis após aprovação da arte). Para pedidos urgentes ou em grande quantidade, consulte nossa agenda pelo WhatsApp.",
  },
  {
    question: "Quais formas de pagamento vocês aceitam? Precisa de sinal?",
    answer:
      "Aceitamos PIX, dinheiro e cartões. Por se tratar de itens feitos sob encomenda e personalizados exclusivamente para você, a produção é iniciada mediante confirmação do sinal ou pagamento combinado no atendimento.",
  },
  {
    question: "Como funciona a retirada ou entrega dos pedidos?",
    answer:
      "Você pode retirar pessoalmente em Macaé-RJ (Barra de Macaé) ou combinar entrega/envio com nossa equipe pelo WhatsApp no momento do orçamento.",
  },
];

interface StorefrontClientProps {
  initialStore: StoreSettings | null;
  initialProducts: Product[];
  initialCategories: string[];
}

export default function StorefrontClient({
  initialStore,
  initialProducts,
  initialCategories,
}: StorefrontClientProps) {
  const hasServerData = initialStore !== null;
  const [store, setStore] = useState<StoreSettings | null>(initialStore);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [selectedCategory, setSelectedCategory] = useState<string>("Todas");
  const [search, setSearch] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(!hasServerData);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [customerName, setCustomerName] = useState<string>("");
  const [generalNotes, setGeneralNotes] = useState<string>("");

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [detailQty, setDetailQty] = useState<number>(1);
  const [detailQtyText, setDetailQtyText] = useState<string>("1");
  const [cartQtyDrafts, setCartQtyDrafts] = useState<Record<string, string>>({});
  const [detailNote, setDetailNote] = useState<string>("");
  const [detailVariations, setDetailVariations] = useState<Record<string, string>>({});
  const [detailVariationError, setDetailVariationError] = useState<string | null>(null);
  const [copiedProductId, setCopiedProductId] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCart(
            parsed.map((item: CartItem) => ({
              ...item,
              quantity: Math.max(
                Number(item.quantity) || 1,
                getProductMinQty(item.product)
              ),
            }))
          );
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage failure
    }
  }, [cart]);

  useEffect(() => {
    if (!selectedProduct) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedProduct(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedProduct]);

  useEffect(() => {
    if (hasServerData && reloadTick === 0) {
      return;
    }
    let active = true;
    async function loadStore() {
      setLoading(true);
      setError(null);
      try {
        const [storeData, prodData, catData] = await Promise.all([
          apiFetch<StoreSettings>("/api/v1/store/info", { auth: false }),
          apiFetch<Product[]>("/api/v1/store/products", { auth: false }),
          apiFetch<string[]>("/api/v1/store/categories", { auth: false }),
        ]);
        if (!active) return;
        setStore(storeData);
        setProducts(prodData);
        setCategories(catData);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar o catálogo. Verifique se o backend está online."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStore();
    return () => {
      active = false;
    };
  }, [hasServerData, reloadTick]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = selectedCategory === "Todas" || p.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, search]);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () => cart.reduce((acc, item) => acc + Number(item.product.price) * item.quantity, 0),
    [cart]
  );

  function addToCart(
    product: Product,
    qty?: number,
    customNote = "",
    selectedVariations?: Record<string, string>
  ) {
    const minQty = getProductMinQty(product);
    const requestedQty = qty && qty >= 1 ? Math.floor(qty) : minQty;
    const effectiveQty = Math.max(requestedQty, minQty);
    const cleanVars =
      selectedVariations && Object.keys(selectedVariations).length > 0
        ? selectedVariations
        : undefined;
    const key = buildCartKey(product.id, cleanVars);
    setCart((prev) => {
      const existing = prev.find((i) => getCartItemKey(i) === key);
      if (existing) {
        return prev.map((i) =>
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
        );
      }
      return [
        ...prev,
        {
          cartKey: key,
          product,
          quantity: effectiveQty,
          customNote: customNote.trim(),
          selectedVariations: cleanVars,
        },
      ];
    });
    setCartOpen(true);
  }

  function openProductDetail(product: Product) {
    const minQty = getProductMinQty(product);
    setSelectedProduct(product);
    setDetailQty(minQty);
    setDetailQtyText(String(minQty));
    setDetailNote("");
    setDetailVariations({});
    setDetailVariationError(null);
  }

  async function handleShareProduct(product: Product) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://ktartes.com.br";
    const url = `${origin}/produto/${product.id}`;
    const storeName = store?.store_name || "KT.artes";
    const title = `${product.name} — ${storeName}`;
    const text = `Olha esse produto personalizado na ${storeName}: ${product.name} (${formatBRL(product.price)})`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // fallback para copiar link
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopiedProductId(product.id);
      setTimeout(() => {
        setCopiedProductId((current) => (current === product.id ? null : current));
      }, 2500);
    } catch {
      window.prompt("Copie o link deste produto:", url);
    }
  }

  function updateQuantity(itemKey: string, delta: number) {
    setCartQtyDrafts((prev) => {
      if (!(itemKey in prev)) return prev;
      const copy = { ...prev };
      delete copy[itemKey];
      return copy;
    });
    setCart((prev) =>
      prev
        .map((item) => {
          if (getCartItemKey(item) !== itemKey) return item;
          const minQty = getProductMinQty(item.product);
          const nextQty = item.quantity + delta;
          if (minQty > 1) {
            return { ...item, quantity: Math.max(minQty, nextQty) };
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function setCartItemQuantity(itemKey: string, rawQty: number) {
    setCart((prev) =>
      prev.map((item) => {
        if (getCartItemKey(item) !== itemKey) return item;
        const minQty = getProductMinQty(item.product);
        const safeQty = Number.isFinite(rawQty) ? Math.floor(rawQty) : minQty;
        return { ...item, quantity: Math.max(minQty, safeQty) };
      })
    );
  }

  function updateCustomNote(itemKey: string, customNote: string) {
    setCart((prev) =>
      prev.map((item) =>
        getCartItemKey(item) === itemKey ? { ...item, customNote } : item
      )
    );
  }

  function removeFromCart(itemKey: string) {
    setCart((prev) => prev.filter((item) => getCartItemKey(item) !== itemKey));
  }

  function handleSendWhatsApp() {
    if (cart.length === 0) return;
    const rawNumber = (store?.whatsapp_number || "").replace(/\D/g, "");
    const lines: string[] = [
      `Olá, *${store?.store_name || "KT.artes"}*! Gostaria de solicitar um pedido pelo catálogo online:`,
      "",
    ];

    if (customerName.trim()) {
      lines.push(`*Cliente:* ${customerName.trim()}`);
      lines.push("");
    }

    lines.push("*Itens escolhidos:*");
    let hasColorConsult = false;
    cart.forEach((item, index) => {
      const subtotal = Number(item.product.price) * item.quantity;
      const varsSummary = formatVariationsSummary(item.selectedVariations);
      if (item.product.variation_note) hasColorConsult = true;
      lines.push(
        `${index + 1}. *${item.product.name}* — ${item.quantity}x ${formatBRL(item.product.price)} = ${formatBRL(subtotal)}`
      );
      if (varsSummary) {
        lines.push(`   _Opções:_ ${varsSummary}`);
      }
      if (item.customNote.trim()) {
        lines.push(`   _Personalização:_ ${item.customNote.trim()}`);
      }
    });

    lines.push("");
    lines.push(`*Total estimado:* ${formatBRL(cartTotal)}`);

    if (hasColorConsult) {
      lines.push("_Gostaria também de confirmar as cores disponíveis!_");
    }

    if (generalNotes.trim()) {
      lines.push(`*Observações:* ${generalNotes.trim()}`);
    }

    const message = encodeURIComponent(lines.join("\n"));
    const targetUrl = rawNumber
      ? `https://wa.me/${rawNumber}?text=${message}`
      : `https://wa.me/?text=${message}`;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  }

  const cleanWhatsApp = (store?.whatsapp_number || "").replace(/\D/g, "");
  const instagramClean = (store?.instagram_handle || "").replace(/^@/, "");

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] text-[#0B1437]">
      {/* Header Premium */}
      <header className="sticky top-0 z-30 bg-[#0A143B]/95 backdrop-blur-md border-b border-white/10 shadow-lg shadow-[#0A143B]/10">
        <div className="h-1 w-full kt-gradient" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <img
              src="/logo-kt-artes.png"
              alt={store?.store_name || "KT.artes"}
              width={140}
              height={48}
              className="h-11 sm:h-12 w-auto object-contain drop-shadow-[0_4px_12px_rgba(0,149,255,0.35)] transition-transform duration-200 group-hover:scale-105"
            />
          </Link>

          <div className="flex-1 max-w-lg hidden md:block">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar canecas, papelaria, brindes personalizados..."
                className="w-full pl-11 pr-4 py-2.5 text-sm rounded-full bg-white/10 text-white placeholder:text-slate-300/70 border border-white/15 focus:outline-none focus:border-[#38BDF8] focus:bg-white/15 transition"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/acompanhar"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white rounded-xl hover:bg-white/10 border border-transparent hover:border-white/15 transition"
            >
              <Package className="w-3.5 h-3.5 text-[#EC2D94]" />
              <span className="hidden lg:inline">Acompanhar Pedido</span>
              <span className="hidden sm:inline lg:hidden">Rastrear</span>
            </Link>

            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white rounded-xl hover:bg-white/10 border border-transparent hover:border-white/15 transition"
            >
              <Lock className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span className="hidden sm:inline">Painel Admin</span>
            </Link>

            <button
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full kt-gradient kt-gradient-hover text-white text-sm font-bold shadow-lg shadow-[#EC2D94]/25 transition cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Carrinho</span>
              {cartCount > 0 && (
                <span className="ml-0.5 px-2 py-0.5 text-xs rounded-full bg-white text-[#0A143B] font-extrabold shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Premium */}
      <section className="kt-hero-bg text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 items-center relative z-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-sky-200 text-xs font-semibold backdrop-blur-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#FF79C6]" />
              Personalização exclusiva &amp; serviços gráficos sob encomenda
            </div>

            <div className="space-y-3">
              <img
                src="/logo-kt-artes.png"
                alt="KT.artes"
                width={260}
                height={96}
                className="h-20 sm:h-24 w-auto object-contain drop-shadow-[0_12px_30px_rgba(236,45,148,0.35)]"
              />
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12]">
                Sua ideia ganha vida com{" "}
                <span className="kt-text-gradient">acabamento profissional</span>
              </h1>
            </div>

            <p className="text-slate-200/90 text-base sm:text-lg max-w-2xl leading-relaxed">
              {store?.about_text ||
                "Criamos produtos personalizados, brindes e materiais gráficos com cores vibrantes, cuidado artesanal e atendimento direto pelo WhatsApp."}
            </p>

            <div className="flex flex-wrap gap-3.5 pt-1">
              <a
                href="#catalogo"
                className="px-6 py-3 rounded-xl kt-gradient kt-gradient-hover text-white font-bold text-sm shadow-lg shadow-[#0095FF]/25 transition"
              >
                Explorar Catálogo
              </a>
              {cleanWhatsApp && (
                <a
                  href={`https://wa.me/${cleanWhatsApp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm backdrop-blur-xs transition"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  Solicitar Orçamento no WhatsApp
                </a>
              )}
            </div>
          </div>

          {/* Card glassmorphism */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl p-[1px] kt-gradient shadow-2xl shadow-black/30">
              <div className="rounded-3xl bg-[#0D1845]/95 backdrop-blur-xl p-6 sm:p-7 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-white text-lg">
                    Como funciona seu pedido
                  </h2>
                  <span className="px-2.5 py-1 rounded-full bg-[#0095FF]/20 text-[#38BDF8] text-[11px] font-bold">
                    Rápido e direto
                  </span>
                </div>

                <ol className="space-y-4 text-sm text-slate-200">
                  <li className="flex gap-3.5 items-start">
                    <span className="w-7 h-7 rounded-xl bg-[#EC2D94]/25 border border-[#EC2D94]/50 text-[#FF88D1] text-xs font-extrabold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <p className="font-bold text-white">Escolha seus produtos</p>
                      <p className="text-xs text-slate-300/80 mt-0.5">
                        Navegue pelas categorias e adicione os itens desejados ao carrinho.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3.5 items-start">
                    <span className="w-7 h-7 rounded-xl bg-[#7C3AED]/25 border border-[#7C3AED]/50 text-purple-300 text-xs font-extrabold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <p className="font-bold text-white">Informe a personalização</p>
                      <p className="text-xs text-slate-300/80 mt-0.5">
                        Escreva o nome, tema, cores ou detalhes da arte direto no carrinho.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3.5 items-start">
                    <span className="w-7 h-7 rounded-xl bg-[#0095FF]/25 border border-[#0095FF]/50 text-[#4BE1FF] text-xs font-extrabold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div>
                      <p className="font-bold text-white">Envie pelo WhatsApp</p>
                      <p className="text-xs text-slate-300/80 mt-0.5">
                        Recebemos seu pedido pronto para aprovar a arte e iniciar a produção!
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Barra de diferenciais */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Palette,
              title: "Arte Personalizada",
              desc: "Criada do seu jeito",
              color: "text-[#EC2D94] bg-[#EC2D94]/10",
            },
            {
              icon: Award,
              title: "Acabamento Premium",
              desc: "Cores vivas e duráveis",
              color: "text-[#0095FF] bg-[#0095FF]/10",
            },
            {
              icon: Clock,
              title: "Produção Sob Encomenda",
              desc: "Acompanhamento de perto",
              color: "text-[#7C3AED] bg-[#7C3AED]/10",
            },
            {
              icon: CheckCircle2,
              title: "Atendimento Direto",
              desc: "Agilidade via WhatsApp",
              color: "text-emerald-600 bg-emerald-50",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#0B1437] truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Catálogo */}
      <main id="catalogo" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0084FF]">
              Vitrine Oficial
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B1437] mt-0.5">
              Catálogo de Produtos
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "produto disponível" : "produtos disponíveis"}
            </p>
          </div>

          {/* Busca mobile */}
          <div className="relative md:hidden">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produtos..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0095FF]"
            />
          </div>
        </div>

        {/* Categorias */}
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {["Todas", ...categories].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                    active
                      ? "kt-gradient text-white shadow-md shadow-[#0095FF]/20"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-[#0095FF]/50 hover:text-[#0A143B]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="h-56 bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-200 rounded w-full" />
                  <div className="h-8 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-xs space-y-3 max-w-lg mx-auto">
            <p className="font-bold text-[#0B1437]">
              Estamos conectando ao catálogo da KT.artes
            </p>
            <p className="text-sm text-slate-500">
              {error} — Tente atualizar novamente em alguns segundos.
            </p>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="px-5 py-2.5 rounded-xl kt-gradient kt-gradient-hover text-white text-sm font-bold shadow-sm cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-3xl p-12 text-center shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-[#0A143B]/5 flex items-center justify-center mx-auto mb-4">
              <Package className="w-8 h-8 text-[#0095FF]" />
            </div>
            <h3 className="text-lg font-bold text-[#0B1437]">
              {products.length === 0
                ? "Nenhum produto publicado no catálogo ainda"
                : "Nenhum produto encontrado para essa busca"}
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              {products.length === 0
                ? "Acesse o Painel Administrativo para cadastrar e publicar os produtos da KT.artes."
                : "Tente buscar por outro termo ou limpe os filtros de categoria."}
            </p>
            {products.length === 0 && (
              <Link
                href="/admin/produtos"
                className="inline-flex items-center gap-2 mt-5 px-5 py-2.5 rounded-xl kt-gradient text-white text-sm font-bold shadow-md"
              >
                Cadastrar primeiro produto
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProducts.map((product) => {
              const gallery =
                product.gallery_images && product.gallery_images.length > 0
                  ? product.gallery_images
                  : product.image_url
                  ? [product.image_url]
                  : [];
              const imgUrl = resolveImageUrl(gallery[0] || product.image_url);
              const photoCount = gallery.length;
              const minQty = getProductMinQty(product);
              return (
                <article
                  key={product.id}
                  className="group bg-white rounded-3xl border border-slate-200/80 shadow-[0_6px_24px_rgba(10,20,59,0.05)] hover:shadow-[0_14px_34px_rgba(10,20,59,0.12)] hover:-translate-y-1 transition-all duration-200 overflow-hidden flex flex-col"
                >
                  <div
                    onClick={() => openProductDetail(product)}
                    className="relative aspect-square bg-gradient-to-br from-[#F8FAFC] via-[#EC2D94]/5 to-[#0095FF]/8 flex items-center justify-center overflow-hidden cursor-pointer p-2"
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={product.name}
                        className="w-full h-full object-contain rounded-2xl transition-transform duration-300 group-hover:scale-103"
                      />
                    ) : (
                      <div className="text-center px-6">
                        <img
                          src="/logo-kt-artes.png"
                          alt="KT.artes"
                          className="h-14 w-auto mx-auto opacity-85"
                        />
                      </div>
                    )}
                    <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#0A143B]/90 backdrop-blur-xs text-[11px] font-bold text-white shadow-sm">
                      {product.category}
                    </span>
                    {product.is_customizable && (
                      <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[11px] font-extrabold text-[#EC2D94] shadow-sm">
                        ✦ Personalizável
                      </span>
                    )}
                    {photoCount > 1 && (
                      <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0A143B]/85 text-[11px] font-bold text-white shadow-sm backdrop-blur-xs">
                        <Images className="w-3 h-3 text-[#4BE1FF]" />
                        {photoCount} fotos
                      </span>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <button
                      type="button"
                      onClick={() => openProductDetail(product)}
                      className="text-left font-bold text-[#0B1437] text-base leading-snug group-hover:text-[#0077E6] transition-colors cursor-pointer"
                    >
                      {product.name}
                    </button>
                    {product.description && (
                      <p className="text-xs text-slate-500 mt-1.5 line-clamp-3 flex-1 leading-relaxed">
                        {product.description}
                      </p>
                    )}
                    {product.variations && product.variations.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {product.variations.map((group) => (
                          <span
                            key={group.name}
                            className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-bold text-slate-700"
                          >
                            {group.name}: {group.options.join(" · ")}
                          </span>
                        ))}
                      </div>
                    )}
                    {minQty > 1 && (
                      <div className="mt-2.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold whitespace-nowrap">
                          Pedido mínimo: {minQty} unidades
                        </span>
                      </div>
                    )}
                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] text-slate-400 block whitespace-nowrap">
                          Prazo: {product.production_days}{" "}
                          {product.production_days === 1 ? "dia" : "dias"}
                        </span>
                        <span className="text-xl font-extrabold text-[#0A143B] block whitespace-nowrap">
                          {formatBRL(product.price)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleShareProduct(product)}
                          title="Compartilhar link do produto"
                          aria-label={`Compartilhar ${product.name}`}
                          className="p-2.5 rounded-xl border border-slate-200 hover:border-[#0095FF] hover:text-[#0077E6] text-slate-500 transition cursor-pointer"
                        >
                          {copiedProductId === product.id ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Share2 className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() =>
                            product.variations && product.variations.length > 0
                              ? openProductDetail(product)
                              : addToCart(product, minQty)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0A143B] hover:bg-[#EC2D94] text-white text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {product.variations && product.variations.length > 0
                            ? "Escolher"
                            : "Adicionar"}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Como Funciona seu Pedido */}
      <section
        id="como-funciona"
        className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-8"
      >
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-[0_10px_30px_rgba(10,20,59,0.04)] p-6 sm:p-10">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#EC2D94]">
              Passo a passo simples
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B1437] mt-1">
              Como funciona seu pedido personalizado
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Atendimento direto, transparente e com aprovação prévia da arte antes de ir para a
              produção.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl bg-[#F6F8FC] border border-slate-200/70 p-6 space-y-3"
              >
                <span
                  className={`inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-gradient-to-br ${item.accent} text-white font-extrabold text-sm shadow-md`}
                >
                  {item.step}
                </span>
                <h3 className="text-base font-extrabold text-[#0B1437]">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dúvidas Frequentes (FAQ) */}
      <section id="duvidas" className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="text-center mb-7">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0077E6]">
            <HelpCircle className="w-3.5 h-3.5" />
            Tire suas dúvidas
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B1437] mt-1">
            Perguntas Frequentes
          </h2>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={faq.question}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-bold text-sm sm:text-base text-[#0B1437] hover:bg-slate-50/70 transition cursor-pointer"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#0077E6] shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {cleanWhatsApp && (
          <div className="mt-7 text-center">
            <a
              href={`https://wa.me/${cleanWhatsApp}?text=${encodeURIComponent(
                `Olá, ${store?.store_name || "KT.artes"}! Tenho uma dúvida sobre um pedido personalizado.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition"
            >
              <MessageCircle className="w-4 h-4" />
              Ainda tem dúvidas? Fale com a gente no WhatsApp
            </a>
          </div>
        )}
      </section>

      {/* Footer Institucional */}
      <footer className="bg-[#070E2B] text-slate-300 mt-16 border-t border-white/10">
        <div className="h-1 w-full kt-gradient" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-10">
          <div className="space-y-3">
            <img
              src="/logo-kt-artes.png"
              alt={store?.store_name || "KT.artes"}
              className="h-12 w-auto object-contain"
            />
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              {store?.tagline || "Personalizados, serviços gráficos e produção sob encomenda."}
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h4 className="font-bold text-white mb-3">Atendimento &amp; Redes</h4>
            {store?.whatsapp_number && (
              <a
                href={`https://wa.me/${cleanWhatsApp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-[#38BDF8] transition"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                WhatsApp: {store.whatsapp_number}
              </a>
            )}
            {store?.instagram_handle && (
              <a
                href={`https://instagram.com/${instagramClean}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-[#FF79C6] transition"
              >
                <Instagram className="w-4 h-4 text-[#EC2D94]" />
                {store.instagram_handle}
              </a>
            )}
            {store?.email && (
              <div className="flex items-center gap-2.5 text-slate-400">
                <Mail className="w-4 h-4 text-[#38BDF8]" />
                {store.email}
              </div>
            )}
            {store?.address && (
              <div className="flex items-center gap-2.5 text-slate-400">
                <MapPin className="w-4 h-4 text-[#38BDF8]" />
                {store.address}
              </div>
            )}
          </div>

          <div className="text-sm sm:text-right flex flex-col justify-between">
            <div>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-semibold transition"
              >
                <Lock className="w-3.5 h-3.5 text-[#38BDF8]" />
                Acesso restrito ao administrador
              </Link>
            </div>
            <div className="text-xs text-slate-500 mt-6 space-y-1">
              {store?.cnpj && <p className="text-slate-400">CNPJ: {store.cnpj}</p>}
              <p>
                © {new Date().getFullYear()} {store?.store_name || "KT.artes"}. Todos os direitos
                reservados.
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* Botão flutuante de WhatsApp */}
      {cleanWhatsApp && !cartOpen && (
        <a
          href={`https://wa.me/${cleanWhatsApp}?text=${encodeURIComponent(
            `Olá, ${store?.store_name || "KT.artes"}! Vim pelo site e gostaria de tirar uma dúvida.`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          title="Atendimento no WhatsApp"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-xl shadow-emerald-900/25 transition hover:scale-105"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="hidden sm:inline">Fale no WhatsApp</span>
        </a>
      )}

      {/* Modal de Detalhes do Produto */}
      {selectedProduct && (
        <div
          onClick={() => setSelectedProduct(null)}
          className="fixed inset-0 z-50 bg-[#070E2B]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col md:flex-row overflow-hidden"
          >
            {/* Galeria de fotos sem cortes */}
            <div className="relative md:w-[46%] shrink-0 bg-gradient-to-br from-[#F8FAFC] via-[#EC2D94]/6 to-[#0095FF]/8 flex items-center justify-center p-4 sm:p-5 border-b md:border-b-0 md:border-r border-slate-100">
              <ProductGallery
                images={
                  selectedProduct.gallery_images && selectedProduct.gallery_images.length > 0
                    ? selectedProduct.gallery_images
                    : selectedProduct.image_url
                    ? [selectedProduct.image_url]
                    : []
                }
                alt={selectedProduct.name}
                compact
              />
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Fechar detalhes do produto"
                className="md:hidden absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white text-slate-600 shadow-sm cursor-pointer z-10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Coluna de informações com cabeçalho/botão fixos e descrição com rolagem suave */}
            <div className="md:w-[54%] flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 shrink-0 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#0A143B] text-[11px] font-bold text-white">
                        {selectedProduct.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleShareProduct(selectedProduct)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-slate-200 hover:border-[#0095FF] hover:text-[#0077E6] text-[11px] font-semibold text-slate-600 transition cursor-pointer"
                      >
                        {copiedProductId === selectedProduct.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            Link copiado!
                          </>
                        ) : (
                          <>
                            <Share2 className="w-3 h-3" />
                            Compartilhar
                          </>
                        )}
                      </button>
                      <Link
                        href={`/produto/${selectedProduct.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-slate-200 hover:border-[#0095FF] hover:text-[#0077E6] text-[11px] font-semibold text-slate-600 transition"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Página do produto
                      </Link>
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-[#0B1437] leading-snug break-words">
                      {selectedProduct.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    aria-label="Fechar detalhes do produto"
                    className="hidden md:inline-flex p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-2xl font-extrabold text-[#0A143B]">
                    {formatBRL(selectedProduct.price)}
                  </span>
                  {selectedProduct.is_customizable && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EC2D94]/10 text-[#EC2D94] text-xs font-bold">
                      ✦ Personalizável
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    · Prazo:{" "}
                    <strong className="text-slate-700">
                      {selectedProduct.production_days}{" "}
                      {selectedProduct.production_days === 1 ? "dia" : "dias"}
                    </strong>
                  </span>
                  {getProductMinQty(selectedProduct) > 1 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold whitespace-nowrap">
                      Mín.: {getProductMinQty(selectedProduct)} un.
                    </span>
                  )}
                </div>
              </div>

              <div className="px-5 sm:px-6 py-4 overflow-y-auto flex-1 min-h-0 space-y-4">
                {selectedProduct.description && (
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words">
                    {selectedProduct.description}
                  </p>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-3">
                  {selectedProduct.variations && selectedProduct.variations.length > 0 && (
                    <div className="space-y-3">
                      {hasMultipleSizeGroups(selectedProduct.variations) && (
                        <p className="text-[11px] font-semibold text-[#0077E6] bg-sky-50 border border-sky-200 rounded-lg px-2.5 py-1.5">
                          Escolha 1 opção de tamanho abaixo (Adulto <strong>ou</strong> Infantil).
                          Para pedir os dois, adicione um de cada vez ao carrinho.
                        </p>
                      )}
                      {selectedProduct.variations.map((group) => {
                        const isMutuallyExclusiveSize =
                          hasMultipleSizeGroups(selectedProduct.variations) &&
                          isSizeVariationGroup(group.name);
                        return (
                          <div key={group.name} className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-700">
                                {group.name}
                                {!isMutuallyExclusiveSize ? " *" : ""}
                              </span>
                              {detailVariations[group.name] && (
                                <span className="text-[11px] font-bold text-[#0077E6]">
                                  Selecionado: {detailVariations[group.name]}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {group.options.map((opt) => {
                                const isSelected = detailVariations[group.name] === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                      setDetailVariations((prev) =>
                                        selectVariationOption(
                                          selectedProduct,
                                          prev,
                                          group.name,
                                          opt
                                        )
                                      );
                                      setDetailVariationError(null);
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

                  {selectedProduct.variation_note && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
                      <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{selectedProduct.variation_note}</span>
                    </div>
                  )}

                  {detailVariationError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                      {detailVariationError}
                    </div>
                  )}

                  {(() => {
                    const selectedMinQty = getProductMinQty(selectedProduct);
                    return (
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-slate-700">Quantidade</span>
                          {selectedMinQty > 1 && (
                            <span className="block text-[11px] text-amber-700 font-semibold">
                              Pedido mínimo: {selectedMinQty} unidades
                            </span>
                          )}
                        </div>
                        <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white">
                          <button
                            type="button"
                            disabled={detailQty <= selectedMinQty}
                            onClick={() => {
                              const next = Math.max(selectedMinQty, detailQty - 1);
                              setDetailQty(next);
                              setDetailQtyText(String(next));
                            }}
                            className="p-2 hover:bg-slate-100 rounded-l-xl cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label="Quantidade do produto"
                            value={detailQtyText}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, "");
                              setDetailQtyText(digits);
                              const parsed = parseInt(digits, 10);
                              if (!Number.isNaN(parsed) && parsed >= selectedMinQty) {
                                setDetailQty(parsed);
                              }
                            }}
                            onBlur={() => {
                              const parsed = parseInt(detailQtyText, 10);
                              const clamped =
                                !Number.isNaN(parsed) && parsed >= selectedMinQty
                                  ? parsed
                                  : selectedMinQty;
                              setDetailQty(clamped);
                              setDetailQtyText(String(clamped));
                            }}
                            className="w-14 text-center text-sm font-bold bg-transparent focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = Math.max(selectedMinQty, detailQty + 1);
                              setDetailQty(next);
                              setDetailQtyText(String(next));
                            }}
                            className="p-2 hover:bg-slate-100 rounded-r-xl cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {selectedProduct.is_customizable && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Detalhes da personalização (opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={detailNote}
                        onChange={(e) => setDetailNote(e.target.value)}
                        placeholder="Ex: Nome na estampa, tema, cores desejadas..."
                        className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0095FF]"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/80 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const missing = getMissingVariationNames(
                      selectedProduct,
                      detailVariations
                    );
                    if (missing.length > 0) {
                      setDetailVariationError(
                        `Por favor, selecione: ${missing.join(", ")}.`
                      );
                      return;
                    }
                    const selectedMinQty = getProductMinQty(selectedProduct);
                    const parsedTyped = parseInt(detailQtyText, 10);
                    const finalQty =
                      !Number.isNaN(parsedTyped) && parsedTyped >= selectedMinQty
                        ? parsedTyped
                        : Math.max(selectedMinQty, detailQty);
                    addToCart(selectedProduct, finalQty, detailNote, detailVariations);
                    setSelectedProduct(null);
                  }}
                  className="w-full py-3 px-4 rounded-xl kt-gradient kt-gradient-hover text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Adicionar ao carrinho ·{" "}
                  {formatBRL(Number(selectedProduct.price) * detailQty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer do Carrinho */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#070E2B]/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 bg-[#0A143B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#4BE1FF]" />
                <h2 className="font-bold text-lg">Seu Carrinho</h2>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-1 w-full kt-gradient" />

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-14 text-slate-400">
                  <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-35 text-[#0095FF]" />
                  <p className="font-bold text-slate-700">Seu carrinho está vazio</p>
                  <p className="text-xs mt-1">
                    Adicione produtos do catálogo para enviar seu pedido pelo WhatsApp.
                  </p>
                </div>
              ) : (
                <>
                  {cart.map((item) => {
                    const itemKey = getCartItemKey(item);
                    const varsSummary = formatVariationsSummary(item.selectedVariations);
                    const minQty = getProductMinQty(item.product);
                    const qtyInputVal =
                      itemKey in cartQtyDrafts
                        ? cartQtyDrafts[itemKey]
                        : String(item.quantity);
                    return (
                      <div
                        key={itemKey}
                        className="border border-slate-200 rounded-2xl p-3.5 space-y-2.5 bg-slate-50/40"
                      >
                        <div className="flex justify-between gap-2">
                          <div>
                            <p className="font-bold text-sm text-[#0B1437]">
                              {item.product.name}
                            </p>
                            {varsSummary && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#0A143B]/10 text-[#0A143B] text-[11px] font-bold">
                                {varsSummary}
                              </span>
                            )}
                            {minQty > 1 && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold whitespace-nowrap">
                                Pedido mínimo: {minQty} un.
                              </span>
                            )}
                            <p className="text-xs text-[#0077E6] font-bold mt-0.5">
                              {formatBRL(item.product.price)} cada
                            </p>
                          </div>
                          <button
                            onClick={() => removeFromCart(itemKey)}
                            className="text-slate-400 hover:text-[#EC2D94] p-1 cursor-pointer"
                            title="Remover"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl">
                            <button
                              type="button"
                              disabled={minQty > 1 && item.quantity <= minQty}
                              onClick={() => updateQuantity(itemKey, -1)}
                              title={
                                minQty > 1 && item.quantity <= minQty
                                  ? "Quantidade mínima atingida. Use a lixeira para remover."
                                  : "Diminuir quantidade"
                              }
                              className="p-1.5 hover:bg-slate-100 rounded-l-xl cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Quantidade de ${item.product.name}`}
                              value={qtyInputVal}
                              onChange={(e) => {
                                const digits = e.target.value.replace(/\D/g, "");
                                setCartQtyDrafts((prev) => ({ ...prev, [itemKey]: digits }));
                                const parsed = parseInt(digits, 10);
                                if (!Number.isNaN(parsed) && parsed >= minQty) {
                                  setCartItemQuantity(itemKey, parsed);
                                }
                              }}
                              onBlur={() => {
                                const raw = cartQtyDrafts[itemKey];
                                if (raw !== undefined) {
                                  const parsed = parseInt(raw, 10);
                                  setCartItemQuantity(
                                    itemKey,
                                    !Number.isNaN(parsed) && parsed >= minQty ? parsed : minQty
                                  );
                                  setCartQtyDrafts((prev) => {
                                    const copy = { ...prev };
                                    delete copy[itemKey];
                                    return copy;
                                  });
                                }
                              }}
                              className="w-12 text-center text-sm font-bold bg-transparent focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateQuantity(itemKey, 1)}
                              className="p-1.5 hover:bg-slate-100 rounded-r-xl cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-extrabold text-[#0B1437]">
                            {formatBRL(Number(item.product.price) * item.quantity)}
                          </span>
                        </div>

                        <input
                          type="text"
                          value={item.customNote}
                          onChange={(e) => updateCustomNote(itemKey, e.target.value)}
                          placeholder="Detalhes da personalização (nome, cor, tema...)"
                          className="w-full text-xs px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0095FF]"
                        />
                      </div>
                    );
                  })}

                  <div className="pt-2 space-y-2.5 border-t border-slate-200">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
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
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Observações gerais (prazo desejado, entrega...)
                      </label>
                      <textarea
                        rows={2}
                        value={generalNotes}
                        onChange={(e) => setGeneralNotes(e.target.value)}
                        placeholder="Ex: Preciso para sexta-feira"
                        className="w-full text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0095FF]"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 font-semibold">Total estimado</span>
                  <span className="text-xl font-extrabold text-[#0A143B]">
                    {formatBRL(cartTotal)}
                  </span>
                </div>
                <button
                  onClick={handleSendWhatsApp}
                  className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5" />
                  Enviar pedido pelo WhatsApp
                </button>
                <button
                  onClick={() => setCart([])}
                  className="w-full py-1.5 text-xs text-slate-500 hover:text-[#EC2D94] font-medium cursor-pointer"
                >
                  Limpar carrinho
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
