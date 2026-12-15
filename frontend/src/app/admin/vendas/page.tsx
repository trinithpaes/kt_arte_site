"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Download,
  FileDown,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import CurrencyInput from "@/components/CurrencyInput";
import { apiFetch, openAuthenticatedPdf } from "@/lib/api";
import { downloadCSV, formatCsvNumber } from "@/lib/csv";
import {
  CHANNEL_LABELS,
  PAYMENT_LABELS,
  SALE_STATUS_LABELS,
  formatBRL,
  formatBRLInput,
  formatDateTime,
  formatQty,
  parseBRLInput,
} from "@/lib/format";
import type { CashRegister, Customer, Product, Sale } from "@/types";

interface ItemDraft {
  product_id: string;
  description: string;
  quantity: string;
  unit_price: string;
}

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cashOpen, setCashOpen] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [channel, setChannel] = useState("in_person");
  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [saleStatus, setSaleStatus] = useState("paid");
  const [initialPayment, setInitialPayment] = useState("");
  const [discount, setDiscount] = useState("0");
  const [notes, setNotes] = useState("");
  const [createProduction, setCreateProduction] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [items, setItems] = useState<ItemDraft[]>([
    { product_id: "", description: "", quantity: "1", unit_price: "0" },
  ]);

  // Modal Receber Pagamento (Sinal / Restante)
  const [payModal, setPayModal] = useState<Sale | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("pix");
  const [payNotes, setPayNotes] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (channelFilter) qs.set("channel", channelFilter);
      if (search.trim()) qs.set("search", search.trim());
      const [sData, cData, pData, cashData] = await Promise.all([
        apiFetch<Sale[]>(`/api/v1/sales?${qs.toString()}`),
        apiFetch<Customer[]>("/api/v1/customers"),
        apiFetch<Product[]>("/api/v1/products"),
        apiFetch<CashRegister | null>("/api/v1/cash-register/current"),
      ]);
      setSales(sData);
      setCustomers(cData);
      setProducts(pData);
      setCashOpen(Boolean(cashData));
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao carregar vendas.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [statusFilter, channelFilter]);

  const draftTotal = useMemo(() => {
    const sum = items.reduce(
      (acc, i) => acc + Number(i.quantity || 0) * parseBRLInput(i.unit_price),
      0
    );
    return Math.max(0, sum - parseBRLInput(discount));
  }, [items, discount]);

  function openNew() {
    setCustomerId("");
    setCustomerName("");
    setChannel("in_person");
    setPaymentMethod("pix");
    setSaleStatus("paid");
    setInitialPayment("");
    setDiscount("");
    setNotes("");
    setCreateProduction(false);
    setDueDate("");
    setItems([{ product_id: "", description: "", quantity: "1", unit_price: "" }]);
    setModalOpen(true);
  }

  function handleSelectCustomer(id: string) {
    setCustomerId(id);
    const found = customers.find((c) => c.id === id);
    if (found) setCustomerName(found.name);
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
              unit_price: prod ? formatBRLInput(prod.price) : item.unit_price,
            }
          : item
      )
    );
  }

  async function handleSaveSale(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/v1/sales", {
        method: "POST",
        body: JSON.stringify({
          customer_id: customerId || null,
          customer_name: customerName,
          channel,
          payment_method: paymentMethod,
          status: saleStatus,
          initial_payment:
            saleStatus === "partial" && initialPayment.trim()
              ? parseBRLInput(initialPayment)
              : null,
          discount: parseBRLInput(discount),
          notes: notes.trim() || null,
          create_production_order: createProduction,
          production_due_date: dueDate || null,
          items: items.map((i) => ({
            product_id: i.product_id || null,
            description: i.description,
            quantity: Number(i.quantity),
            unit_price: parseBRLInput(i.unit_price),
          })),
        }),
      });
      setModalOpen(false);
      setFeedback({ type: "ok", text: "Venda registrada com sucesso!" });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao registrar venda.",
      });
    }
  }

  async function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    if (!payModal) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/v1/sales/${payModal.id}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount: parseBRLInput(payAmount),
          payment_method: payMethod,
          notes: payNotes.trim() || null,
        }),
      });
      setPayModal(null);
      setFeedback({
        type: "ok",
        text: "Pagamento registrado com sucesso (e lançado no caixa se aberto)!",
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao registrar pagamento.",
      });
    }
  }

  async function handleReceiptPdf(sale: Sale) {
    try {
      await openAuthenticatedPdf(
        `/api/v1/sales/${sale.id}/pdf`,
        `recibo-kt-artes-${String(sale.sale_number).padStart(4, "0")}.pdf`
      );
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao gerar recibo em PDF.",
      });
    }
  }

  async function handleChangeStatus(sale: Sale, newStatus: "paid" | "cancelled") {
    const label = newStatus === "paid" ? "marcar como PAGA" : "CANCELAR";
    if (!confirm(`Deseja ${label} a Venda #${String(sale.sale_number).padStart(4, "0")}?`))
      return;
    try {
      await apiFetch(`/api/v1/sales/${sale.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setFeedback({
        type: "ok",
        text:
          newStatus === "paid"
            ? "Venda marcada como paga (lançada no caixa aberto)."
            : "Venda cancelada (estorno registrado se havia caixa aberto).",
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao alterar status da venda.",
      });
    }
  }

  function handleExportCsv() {
    if (sales.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    downloadCSV(
      `vendas-kt-artes-${today}.csv`,
      [
        "Numero",
        "Data",
        "Cliente",
        "Canal",
        "Forma de Pagamento",
        "Status",
        "Desconto (R$)",
        "Total (R$)",
        "Valor Pago (R$)",
        "Saldo Restante (R$)",
        "Itens",
      ],
      sales.map((s) => [
        `#${String(s.sale_number).padStart(4, "0")}`,
        formatDateTime(s.created_at),
        s.customer_name,
        CHANNEL_LABELS[s.channel] || s.channel,
        PAYMENT_LABELS[s.payment_method] || s.payment_method,
        SALE_STATUS_LABELS[s.status]?.label || s.status,
        formatCsvNumber(s.discount),
        formatCsvNumber(s.total_amount),
        formatCsvNumber(s.amount_paid),
        formatCsvNumber(s.balance_due),
        s.items.map((i) => `${formatQty(i.quantity)}x ${i.description}`).join(" | "),
      ])
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Vendas</h1>
          <p className="text-sm text-slate-500">
            Registro de vendas presenciais, WhatsApp e convertidas de orçamentos (integradas ao caixa)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={sales.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-sm font-bold cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#0077E6]" />
            Exportar CSV
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova Venda
          </button>
        </div>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-white border border-slate-200"
          >
            <option value="">Todos os status</option>
            <option value="paid">Quitadas</option>
            <option value="partial">Parcial (Sinal)</option>
            <option value="pending">Pendentes</option>
            <option value="cancelled">Canceladas</option>
          </select>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-white border border-slate-200"
          >
            <option value="">Todos os canais</option>
            <option value="in_person">Presencial</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="quote">Orçamento</option>
          </select>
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
        ) : sales.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Nenhuma venda encontrada.
          </div>
        ) : (
          sales.map((s) => {
            const st = SALE_STATUS_LABELS[s.status] || {
              label: s.status,
              color: "bg-slate-100 text-slate-700",
            };
            return (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-sm font-bold text-[#0077E6]">
                        #{String(s.sale_number).padStart(4, "0")}
                      </span>
                      <h3 className="font-bold text-slate-900">{s.customer_name}</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${st.color}`}>
                        {st.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-medium">
                        {CHANNEL_LABELS[s.channel] || s.channel} ·{" "}
                        {PAYMENT_LABELS[s.payment_method] || s.payment_method}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {formatDateTime(s.created_at)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-extrabold text-slate-900">
                      {formatBRL(s.total_amount)}
                    </p>
                    {Number(s.balance_due) > 0 && s.status !== "cancelled" && (
                      <p className="text-xs font-semibold text-amber-700">
                        Pago: {formatBRL(s.amount_paid)} · Falta: {formatBRL(s.balance_due)}
                      </p>
                    )}
                    {Number(s.discount) > 0 && (
                      <p className="text-xs text-emerald-700">
                        Desconto: {formatBRL(s.discount)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 space-y-1 text-xs">
                  {s.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2 text-slate-700">
                      <span>
                        <strong>{formatQty(item.quantity)}x</strong> {item.description}
                      </span>
                      <span className="font-semibold">{formatBRL(item.subtotal)}</span>
                    </div>
                  ))}
                </div>

                {s.payments && s.payments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {s.payments.map((p) => (
                      <span
                        key={p.id}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800"
                      >
                        ✓ {formatBRL(p.amount)} ({PAYMENT_LABELS[p.payment_method] || p.payment_method}
                        {p.notes ? ` · ${p.notes}` : ""})
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    onClick={() => handleReceiptPdf(s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A143B] hover:bg-[#13225C] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Recibo PDF
                  </button>
                  {s.status !== "cancelled" && (
                    <>
                      {Number(s.balance_due) > 0 && (
                        <button
                          onClick={() => {
                            setPayModal(s);
                            setPayAmount(formatBRLInput(s.balance_due));
                            setPayMethod(s.payment_method || "pix");
                            setPayNotes(
                              s.status === "partial"
                                ? "Pagamento restante na entrega"
                                : "Pagamento"
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          Receber Pagamento ({formatBRL(s.balance_due)})
                        </button>
                      )}
                      <button
                        onClick={() => handleChangeStatus(s, "cancelled")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancelar Venda
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Nova Venda */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Registrar Nova Venda</h2>
              <button onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSaveSale} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cliente cadastrado (opcional)
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => handleSelectCustomer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="">Cliente avulso / balcão</option>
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
                    placeholder="Ex: Cliente Balcão"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Canal</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="in_person">Presencial</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pagamento
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="pix">PIX</option>
                    <option value="cash">Dinheiro</option>
                    <option value="credit_card">Cartão de Crédito</option>
                    <option value="debit_card">Cartão de Débito</option>
                    <option value="transfer">Transferência</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={saleStatus}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSaleStatus(next);
                      if (next === "partial" && !initialPayment && draftTotal > 0) {
                        setInitialPayment((draftTotal / 2).toFixed(2));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="paid">Quitada (100%)</option>
                    <option value="partial">Sinal / Parcial</option>
                    <option value="pending">Pendente</option>
                  </select>
                </div>
              </div>

              {saleStatus === "partial" && (
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-sky-900">
                      Valor do sinal recebido agora (R$) *
                    </label>
                    {draftTotal > 0 && (
                      <button
                        type="button"
                        onClick={() => setInitialPayment(formatBRLInput(draftTotal / 2))}
                        className="text-[11px] font-bold text-[#0077E6] hover:underline cursor-pointer"
                      >
                        Usar 50% ({formatBRL(draftTotal / 2)})
                      </button>
                    )}
                  </div>
                  <CurrencyInput
                    required
                    value={initialPayment}
                    onChange={setInitialPayment}
                    placeholder="50,00"
                    className="border-sky-300 bg-white"
                  />
                  {draftTotal > 0 && (
                    <p className="text-[11px] text-sky-800">
                      Restante na entrega:{" "}
                      <strong>
                        {formatBRL(Math.max(0, draftTotal - parseBRLInput(initialPayment)))}
                      </strong>
                    </p>
                  )}
                </div>
              )}

              {!cashOpen && (saleStatus === "paid" || saleStatus === "partial") && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex gap-2 items-start">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Atenção: o caixa está fechado.</strong> O valor recebido agora não
                    entrará automaticamente no caixa.{" "}
                    <Link href="/admin/caixa" className="underline font-bold">
                      Abrir caixa agora
                    </Link>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase">Itens</label>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        { product_id: "", description: "", quantity: "1", unit_price: "" },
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
                      <label className="text-[11px] text-slate-500">Produto</label>
                      <select
                        value={item.product_id}
                        onChange={(e) => handleSelectProduct(idx, e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        <option value="">-- Item livre --</option>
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
                      <label className="text-[11px] text-slate-500">Unit. (R$)</label>
                      <CurrencyInput
                        required
                        value={item.unit_price}
                        onChange={(val) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, unit_price: val } : it
                            )
                          )
                        }
                        className="py-1.5 text-xs bg-white rounded-lg"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 text-right">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Desconto (R$)
                  </label>
                  <CurrencyInput value={discount} onChange={setDiscount} />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createProduction}
                    onChange={(e) => setCreateProduction(e.target.checked)}
                  />
                  Gerar Ordem de Produção para este pedido
                </label>
              </div>

              {createProduction && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prazo da produção (opcional)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <div>
                  <span className="text-xs text-slate-500">Total da venda</span>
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
                    Registrar Venda
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Receber Pagamento (Sinal / Restante) */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold">Receber Pagamento</h2>
                <p className="text-xs text-slate-500">
                  Venda #{String(payModal.sale_number).padStart(4, "0")} — {payModal.customer_name}
                </p>
              </div>
              <button onClick={() => setPayModal(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 mb-4">
              <div className="flex justify-between">
                <span>Total do pedido:</span>
                <strong>{formatBRL(payModal.total_amount)}</strong>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Já pago:</span>
                <strong>{formatBRL(payModal.amount_paid)}</strong>
              </div>
              <div className="flex justify-between text-amber-800 pt-1 border-t border-slate-200">
                <span>Saldo restante:</span>
                <strong>{formatBRL(payModal.balance_due)}</strong>
              </div>
            </div>

            {!cashOpen && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex gap-2 items-start mb-4">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Caixa fechado:</strong> o recebimento será salvo na venda, mas não
                  cairá no caixa.{" "}
                  <Link href="/admin/caixa" className="underline font-bold">
                    Abrir caixa
                  </Link>
                </div>
              </div>
            )}

            <form onSubmit={handleAddPayment} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Valor recebido (R$) *
                  </label>
                  <CurrencyInput
                    required
                    value={payAmount}
                    onChange={setPayAmount}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Forma de pagamento
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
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
                  Observação
                </label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Ex: Sinal 50%, Pagamento na entrega..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                >
                  Confirmar Recebimento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
