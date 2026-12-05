"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRightCircle,
  Edit3,
  FileDown,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, openAuthenticatedPdf } from "@/lib/api";
import {
  QUOTE_STATUS_LABELS,
  formatBRL,
  formatDate,
  formatQty,
} from "@/lib/format";
import type { CashRegister, Customer, Product, Quote } from "@/types";

interface ItemDraft {
  product_id: string;
  description: string;
  quantity: string;
  unit_price: string;
}

export default function QuotesPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cashOpen, setCashOpen] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Modal Criar/Editar Orçamento
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Quote | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [quoteStatus, setQuoteStatus] = useState("draft");
  const [discount, setDiscount] = useState("0");
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ItemDraft[]>([
    { product_id: "", description: "", quantity: "1", unit_price: "0" },
  ]);

  // Modal Converter em Venda
  const [convertModal, setConvertModal] = useState<Quote | null>(null);
  const [convChannel, setConvChannel] = useState("quote");
  const [convPayment, setConvPayment] = useState("pix");
  const [convStatus, setConvStatus] = useState("paid");
  const [convInitialPayment, setConvInitialPayment] = useState("");
  const [convProduction, setConvProduction] = useState(true);
  const [convDueDate, setConvDueDate] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      const [qData, cData, pData, cashData] = await Promise.all([
        apiFetch<Quote[]>(`/api/v1/quotes?${qs.toString()}`),
        apiFetch<Customer[]>("/api/v1/customers"),
        apiFetch<Product[]>("/api/v1/products"),
        apiFetch<CashRegister | null>("/api/v1/cash-register/current"),
      ]);
      setQuotes(qData);
      setCustomers(cData);
      setProducts(pData);
      setCashOpen(Boolean(cashData));
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao carregar orçamentos.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  const draftTotal = useMemo(() => {
    const sum = items.reduce(
      (acc, i) => acc + Number(i.quantity || 0) * Number(i.unit_price || 0),
      0
    );
    return Math.max(0, sum - Number(discount || 0));
  }, [items, discount]);

  function openNew() {
    setEditing(null);
    setCustomerId("");
    setCustomerName("");
    setCustomerPhone("");
    setQuoteStatus("draft");
    setDiscount("0");
    setValidUntil("");
    setNotes("");
    setItems([{ product_id: "", description: "", quantity: "1", unit_price: "0" }]);
    setModalOpen(true);
  }

  function openEdit(q: Quote) {
    setEditing(q);
    setCustomerId(q.customer_id || "");
    setCustomerName(q.customer_name);
    setCustomerPhone(q.customer_phone || "");
    setQuoteStatus(q.status);
    setDiscount(String(Number(q.discount)));
    setValidUntil(q.valid_until || "");
    setNotes(q.notes || "");
    setItems(
      q.items.map((i) => ({
        product_id: i.product_id || "",
        description: i.description,
        quantity: String(Number(i.quantity)),
        unit_price: String(Number(i.unit_price)),
      }))
    );
    setModalOpen(true);
  }

  function handleSelectCustomer(id: string) {
    setCustomerId(id);
    const found = customers.find((c) => c.id === id);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone || "");
    }
  }

  function handleSelectProduct(index: number, prodId: string) {
    const prod = products.find((p) => p.id === prodId);
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              product_id: prodId,
              description: prod ? prod.name : item.description,
              unit_price: prod ? String(Number(prod.price)) : item.unit_price,
            }
          : item
      )
    );
  }

  async function handleSaveQuote(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      customer_id: customerId || null,
      customer_name: customerName,
      customer_phone: customerPhone.trim() || null,
      status: quoteStatus,
      discount: Number(discount || 0),
      valid_until: validUntil || null,
      notes: notes.trim() || null,
      items: items.map((i) => ({
        product_id: i.product_id || null,
        description: i.description,
        quantity: Number(i.quantity),
        unit_price: Number(i.unit_price),
      })),
    };
    try {
      if (editing) {
        await apiFetch(`/api/v1/quotes/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setFeedback({ type: "ok", text: "Orçamento atualizado com sucesso." });
      } else {
        await apiFetch("/api/v1/quotes", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFeedback({ type: "ok", text: "Orçamento criado com sucesso." });
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar orçamento.",
      });
    }
  }

  async function handleQuickStatus(q: Quote, newStatus: string) {
    try {
      await apiFetch(`/api/v1/quotes/${q.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao atualizar status.",
      });
    }
  }

  function handleSendQuoteWhatsApp(q: Quote) {
    const digits = (q.customer_phone || "").replace(/\D/g, "");
    const phone = digits.length >= 10 && digits.length <= 11 ? `55${digits}` : digits;
    const lines = [
      `Olá, *${q.customer_name}*! Segue seu *Orçamento #${String(q.quote_number).padStart(4, "0")}* da *KT.artes*:`,
      "",
      "*Itens:*",
      ...q.items.map(
        (item, idx) =>
          `${idx + 1}. ${formatQty(item.quantity)}x ${item.description} — ${formatBRL(item.subtotal)}`
      ),
      "",
    ];
    if (Number(q.discount) > 0) {
      lines.push(`*Desconto:* -${formatBRL(q.discount)}`);
    }
    lines.push(`*Total:* ${formatBRL(q.total_amount)}`);
    if (q.valid_until) {
      lines.push(`*Validade:* ${formatDate(q.valid_until)}`);
    }
    if (q.notes) {
      lines.push(`*Observações:* ${q.notes}`);
    }
    lines.push("", "Qualquer dúvida ou ajuste na arte, estou à disposição!");
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`
      : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handlePdf(q: Quote) {
    try {
      await openAuthenticatedPdf(
        `/api/v1/quotes/${q.id}/pdf`,
        `orcamento-kt-artes-${String(q.quote_number).padStart(4, "0")}.pdf`
      );
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao gerar PDF.",
      });
    }
  }

  async function handleConvert(e: FormEvent) {
    e.preventDefault();
    if (!convertModal) return;
    try {
      await apiFetch(`/api/v1/quotes/${convertModal.id}/convert-to-sale`, {
        method: "POST",
        body: JSON.stringify({
          channel: convChannel,
          payment_method: convPayment,
          status: convStatus,
          initial_payment:
            convStatus === "partial" && convInitialPayment
              ? Number(convInitialPayment)
              : null,
          create_production_order: convProduction,
          production_due_date: convDueDate || null,
        }),
      });
      setConvertModal(null);
      setFeedback({
        type: "ok",
        text: "Orçamento convertido em venda com sucesso! (Verifique Vendas, Caixa e Produção)",
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao converter orçamento.",
      });
    }
  }

  async function handleDelete(q: Quote) {
    if (!confirm(`Excluir o Orçamento #${String(q.quote_number).padStart(4, "0")}?`)) return;
    try {
      await apiFetch(`/api/v1/quotes/${q.id}`, { method: "DELETE" });
      setFeedback({ type: "ok", text: "Orçamento excluído." });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao excluir orçamento.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Orçamentos</h1>
          <p className="text-sm text-slate-500">
            Crie orçamentos com produtos cadastrados ou itens livres, gere PDF KT.artes e converta em vendas
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Orçamento
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-sm border flex items-center justify-between ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "", label: "Todos" },
            { id: "draft", label: "Rascunho" },
            { id: "sent", label: "Enviado" },
            { id: "approved", label: "Aprovado" },
            { id: "converted", label: "Convertido" },
            { id: "rejected", label: "Recusado" },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setStatusFilter(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                statusFilter === s.id
                  ? "bg-[#0A143B] text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadAll();
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente..."
            className="pl-9 pr-3 py-2 text-sm rounded-xl bg-white border border-slate-200"
          />
        </form>
      </div>

      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-slate-500">Carregando...</p>
        ) : quotes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Nenhum orçamento encontrado.
          </div>
        ) : (
          quotes.map((q) => {
            const st = QUOTE_STATUS_LABELS[q.status] || {
              label: q.status,
              color: "bg-slate-100 text-slate-700",
            };
            return (
              <div
                key={q.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-sm font-bold text-[#0077E6]">
                        #{String(q.quote_number).padStart(4, "0")}
                      </span>
                      <h3 className="font-bold text-slate-900">{q.customer_name}</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${st.color}`}>
                        {st.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Criado em {formatDate(q.created_at)}
                      {q.valid_until ? ` · Válido até ${formatDate(q.valid_until)}` : ""}
                      {q.customer_phone ? ` · Tel: ${q.customer_phone}` : ""}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-extrabold text-slate-900">
                      {formatBRL(q.total_amount)}
                    </p>
                    {Number(q.discount) > 0 && (
                      <p className="text-xs text-emerald-700">
                        Desconto: {formatBRL(q.discount)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Itens resumidos */}
                <div className="bg-slate-50 rounded-xl p-3 space-y-1 text-xs">
                  {q.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2 text-slate-700">
                      <span>
                        <strong>{formatQty(item.quantity)}x</strong> {item.description}
                        {!item.product_id && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            item livre
                          </span>
                        )}
                      </span>
                      <span className="font-semibold">{formatBRL(item.subtotal)}</span>
                    </div>
                  ))}
                </div>

                {/* Ações */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {q.status !== "converted" && (
                      <select
                        value={q.status}
                        onChange={(e) => handleQuickStatus(q, e.target.value)}
                        className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700"
                      >
                        <option value="draft">Rascunho</option>
                        <option value="sent">Enviado</option>
                        <option value="approved">Aprovado</option>
                        <option value="rejected">Recusado</option>
                      </select>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleSendQuoteWhatsApp(q)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold cursor-pointer"
                      title="Enviar resumo do orçamento pelo WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </button>

                    <button
                      onClick={() => handlePdf(q)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      PDF KT.artes
                    </button>

                    {q.status !== "converted" && q.status !== "rejected" && (
                      <button
                        onClick={() => {
                          setConvertModal(q);
                          setConvChannel("quote");
                          setConvPayment("pix");
                          setConvStatus("paid");
                          setConvInitialPayment((Number(q.total_amount) / 2).toFixed(2));
                          setConvProduction(true);
                          setConvDueDate("");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <ArrowRightCircle className="w-3.5 h-3.5" />
                        Converter em Venda
                      </button>
                    )}

                    {q.status !== "converted" && (
                      <>
                        <button
                          onClick={() => openEdit(q)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                          title="Editar"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(q)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Criar/Editar Orçamento */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                {editing ? `Editar Orçamento #${editing.quote_number}` : "Novo Orçamento"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSaveQuote} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cliente cadastrado (opcional)
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => handleSelectCustomer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="">Cliente avulso</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome do cliente *
                  </label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp / Telefone
                  </label>
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {/* Itens do Orçamento */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase">
                    Itens (cadastrados ou livres)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        { product_id: "", description: "", quantity: "1", unit_price: "0" },
                      ])
                    }
                    className="text-xs font-bold text-[#0077E6] hover:underline cursor-pointer"
                  >
                    + Adicionar item
                  </button>
                </div>

                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 items-end"
                  >
                    <div className="col-span-12 sm:col-span-4">
                      <label className="text-[11px] text-slate-500">Produto (opcional)</label>
                      <select
                        value={item.product_id}
                        onChange={(e) => handleSelectProduct(idx, e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        <option value="">-- Item / Serviço livre --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({formatBRL(p.price)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-12 sm:col-span-4">
                      <label className="text-[11px] text-slate-500">Descrição *</label>
                      <input
                        required
                        value={item.description}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, description: e.target.value } : it
                            )
                          )
                        }
                        placeholder="Ex: Arte personalizada + 20 adesivos"
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-1">
                      <label className="text-[11px] text-slate-500">Qtd</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        required
                        value={item.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, quantity: e.target.value } : it
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <label className="text-[11px] text-slate-500">Preço Unit.</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={item.unit_price}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, unit_price: e.target.value } : it
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 text-right">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Desconto (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Validade
                  </label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={quoteStatus}
                    onChange={(e) => setQuoteStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="draft">Rascunho</option>
                    <option value="sent">Enviado</option>
                    <option value="approved">Aprovado</option>
                    <option value="rejected">Recusado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações (aparecem no PDF)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Prazo de entrega, forma de pagamento, sinal de 50%..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <div>
                  <span className="text-xs text-slate-500">Total do orçamento</span>
                  <p className="text-xl font-extrabold text-[#0077E6]">
                    {formatBRL(draftTotal)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
                  >
                    Salvar Orçamento
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Converter Orçamento em Venda */}
      {convertModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold">Converter em Venda</h2>
                <p className="text-xs text-slate-500">
                  Orçamento #{String(convertModal.quote_number).padStart(4, "0")} —{" "}
                  <strong>{formatBRL(convertModal.total_amount)}</strong>
                </p>
              </div>
              <button onClick={() => setConvertModal(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleConvert} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Canal
                  </label>
                  <select
                    value={convChannel}
                    onChange={(e) => setConvChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="quote">Orçamento</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="in_person">Presencial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Forma de pagamento
                  </label>
                  <select
                    value={convPayment}
                    onChange={(e) => setConvPayment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="pix">PIX</option>
                    <option value="cash">Dinheiro</option>
                    <option value="credit_card">Cartão de Crédito</option>
                    <option value="debit_card">Cartão de Débito</option>
                    <option value="transfer">Transferência</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Situação do pagamento
                </label>
                <select
                  value={convStatus}
                  onChange={(e) => setConvStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="paid">Quitada (valor total no caixa aberto)</option>
                  <option value="partial">Sinal / Pagamento parcial (ex: 50% entrada)</option>
                  <option value="pending">Pendente (a receber integral)</option>
                </select>
              </div>

              {convStatus === "partial" && (
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-sky-900">
                      Valor recebido de sinal (R$) *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setConvInitialPayment(
                          (Number(convertModal.total_amount) / 2).toFixed(2)
                        )
                      }
                      className="text-[11px] font-bold text-[#0077E6] hover:underline cursor-pointer"
                    >
                      Usar 50% ({formatBRL(Number(convertModal.total_amount) / 2)})
                    </button>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={Number(convertModal.total_amount)}
                    required
                    value={convInitialPayment}
                    onChange={(e) => setConvInitialPayment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-sky-300 bg-white text-sm"
                  />
                  <p className="text-[11px] text-sky-800">
                    Restante na entrega:{" "}
                    <strong>
                      {formatBRL(
                        Math.max(
                          0,
                          Number(convertModal.total_amount) - Number(convInitialPayment || 0)
                        )
                      )}
                    </strong>
                  </p>
                </div>
              )}

              {!cashOpen && (convStatus === "paid" || convStatus === "partial") && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex gap-2 items-start">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Atenção: o caixa está fechado.</strong> O valor recebido agora será
                    salvo no pedido, mas não será lançado no caixa.{" "}
                    <Link href="/admin/caixa" className="underline font-bold">
                      Abrir caixa agora
                    </Link>
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={convProduction}
                  onChange={(e) => setConvProduction(e.target.checked)}
                />
                Criar Ordem de Produção automaticamente
              </label>

              {convProduction && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prazo de entrega da produção (opcional)
                  </label>
                  <input
                    type="date"
                    value={convDueDate}
                    onChange={(e) => setConvDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConvertModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                >
                  Confirmar Conversão
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
