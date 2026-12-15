"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Calendar,
  Check,
  CheckCircle2,
  Layers,
  Link2,
  MessageCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { PRODUCTION_STATUS_LABELS, formatDate, formatQty } from "@/lib/format";
import type {
  Customer,
  Product,
  ProductionOrder,
  RawMaterial,
  RecipePreview,
} from "@/types";

interface RecipeApplyDraft {
  raw_material_id: string;
  raw_material_name: string;
  unit: string;
  quantity: string;
  current_stock: number;
}

export default function ProductionPage() {
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Nova OP
  const [modalOpen, setModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  // Consumir Matéria-Prima avulsa
  const [consumeModal, setConsumeModal] = useState<ProductionOrder | null>(null);
  const [materialId, setMaterialId] = useState("");
  const [qty, setQty] = useState("");
  const [consumeNotes, setConsumeNotes] = useState("");

  // Modal Aplicar Ficha Técnica (1 clique com conferência)
  const [recipeModal, setRecipeModal] = useState<ProductionOrder | null>(null);
  const [recipePreview, setRecipePreview] = useState<RecipePreview | null>(null);
  const [recipeDraft, setRecipeDraft] = useState<RecipeApplyDraft[]>([]);
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [manualProductId, setManualProductId] = useState("");
  const [manualProductQty, setManualProductQty] = useState("1");
  const [recipeNotes, setRecipeNotes] = useState("");
  const [allowReapply, setAllowReapply] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : "";
      const [oData, mData, pData, cData] = await Promise.all([
        apiFetch<ProductionOrder[]>(`/api/v1/production${qs}`),
        apiFetch<RawMaterial[]>("/api/v1/materials"),
        apiFetch<Product[]>("/api/v1/products"),
        apiFetch<Customer[]>("/api/v1/customers"),
      ]);
      setOrders(oData);
      setMaterials(mData);
      setProducts(pData);
      setCustomers(cData);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao carregar produção.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  async function openRecipeModal(order: ProductionOrder) {
    setRecipeModal(order);
    setRecipePreview(null);
    setRecipeDraft([]);
    setManualProductId("");
    setManualProductQty("1");
    setRecipeNotes("");
    setAllowReapply(false);
    await fetchRecipePreview(order.id);
  }

  async function fetchRecipePreview(orderId: string, prodId?: string, prodQty?: string) {
    setRecipeLoading(true);
    try {
      const qs = new URLSearchParams();
      if (prodId) {
        qs.set("product_id", prodId);
        qs.set("quantity", prodQty || "1");
      }
      const queryStr = qs.toString() ? `?${qs.toString()}` : "";
      const preview = await apiFetch<RecipePreview>(
        `/api/v1/production/${orderId}/recipe-preview${queryStr}`
      );
      setRecipePreview(preview);
      setRecipeDraft(
        preview.items.map((item) => ({
          raw_material_id: item.raw_material_id,
          raw_material_name: item.raw_material_name,
          unit: item.unit,
          quantity: String(Number(item.required_quantity)),
          current_stock: Number(item.current_stock),
        }))
      );
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao carregar ficha técnica.",
      });
    } finally {
      setRecipeLoading(false);
    }
  }

  async function handleApplyRecipe(e: FormEvent) {
    e.preventDefault();
    if (!recipeModal || recipeDraft.length === 0) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/v1/production/${recipeModal.id}/apply-recipe`, {
        method: "POST",
        body: JSON.stringify({
          items: recipeDraft.map((item) => ({
            raw_material_id: item.raw_material_id,
            quantity: Number(item.quantity),
          })),
          notes: recipeNotes.trim() || null,
          allow_reapply: allowReapply,
        }),
      });
      setRecipeModal(null);
      setFeedback({
        type: "ok",
        text: "Ficha técnica aplicada! Todos os insumos foram debitados do estoque.",
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao aplicar ficha técnica.",
      });
    }
  }

  async function handleCreateOrder(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/production", {
        method: "POST",
        body: JSON.stringify({
          customer_id: customerId || null,
          customer_name: customerName,
          title,
          description: description.trim() || null,
          due_date: dueDate || null,
        }),
      });
      setModalOpen(false);
      setFeedback({ type: "ok", text: "Ordem de produção criada!" });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao criar ordem.",
      });
    }
  }

  async function handleStatusChange(order: ProductionOrder, status: string) {
    try {
      await apiFetch(`/api/v1/production/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao atualizar status.",
      });
    }
  }

  async function handleConsume(e: FormEvent) {
    e.preventDefault();
    if (!consumeModal) return;
    try {
      await apiFetch(`/api/v1/production/${consumeModal.id}/consume`, {
        method: "POST",
        body: JSON.stringify({
          raw_material_id: materialId,
          quantity: Number(qty),
          notes: consumeNotes.trim() || null,
        }),
      });
      setConsumeModal(null);
      setFeedback({
        type: "ok",
        text: "Consumo de matéria-prima registrado e debitado do estoque!",
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao registrar consumo.",
      });
    }
  }

  const productsWithRecipe = products.filter((p) => (p.recipe_items?.length || 0) > 0);
  const hasAnyShortage = recipeDraft.some(
    (item) => Number(item.quantity || 0) > item.current_stock
  );

  function getTrackingUrl(code: string): string {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/acompanhar/${code}`;
    }
    return `https://ktartes.com.br/acompanhar/${code}`;
  }

  async function handleCopyTrackingLink(code: string) {
    const url = getTrackingUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => {
        setCopiedCode((curr) => (curr === code ? null : curr));
      }, 2500);
    } catch {
      window.prompt("Copie o link de acompanhamento:", url);
    }
  }

  function handleSendTrackingWhatsApp(order: ProductionOrder) {
    const url = getTrackingUrl(order.tracking_code);
    const matchedCustomer = order.customer_id
      ? customers.find((c) => c.id === order.customer_id)
      : undefined;
    const rawDigits = (matchedCustomer?.phone || "").replace(/\D/g, "");
    const phone =
      rawDigits.length >= 10 && rawDigits.length <= 11 ? `55${rawDigits}` : rawDigits;
    const statusLabel = PRODUCTION_STATUS_LABELS[order.status]?.label || order.status;
    const lines = [
      `Olá, *${order.customer_name}*! Aqui está o link para acompanhar seu pedido na *KT.artes*:`,
      "",
      `*Pedido:* ${order.title}`,
      `*Código:* ${order.tracking_code}`,
      `*Status atual:* ${statusLabel}`,
      "",
      `Acompanhe em tempo real: ${url}`,
    ];
    const target = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`
      : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(target, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Controle de Produção
          </h1>
          <p className="text-sm text-slate-500">
            Acompanhe pedidos personalizados e baixe os insumos pela ficha técnica em 1 clique
          </p>
        </div>
        <button
          onClick={() => {
            setCustomerId("");
            setCustomerName("");
            setTitle("");
            setDescription("");
            setDueDate("");
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Ordem de Produção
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

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "", label: "Todas" },
          { id: "pending", label: "Pendentes" },
          { id: "in_production", label: "Em Produção" },
          { id: "finished", label: "Finalizadas" },
          { id: "delivered", label: "Entregues" },
        ].map((s) => (
          <button
            key={s.id}
            onClick={() => setStatusFilter(s.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              statusFilter === s.id
                ? "bg-[#0A143B] text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Carregando...</p>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Nenhuma ordem de produção encontrada.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {orders.map((order) => {
            const st = PRODUCTION_STATUS_LABELS[order.status] || {
              label: order.status,
              color: "bg-slate-100 text-slate-700",
            };
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#0077E6]">
                          OP #{String(order.order_number).padStart(4, "0")}
                        </span>
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                          {order.tracking_code}
                        </span>
                        {order.recipe_applied_at && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> Ficha aplicada
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-900 text-base mt-0.5">
                        {order.title}
                      </h3>
                      <p className="text-xs text-slate-600">
                        Cliente: <strong>{order.customer_name}</strong>
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${st.color}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  {order.description && (
                    <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl">
                      {order.description}
                    </p>
                  )}

                  {order.due_date && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-amber-800 font-medium">
                      <Calendar className="w-3.5 h-3.5" />
                      Prazo de entrega: {formatDate(order.due_date)}
                    </p>
                  )}

                  {/* Materiais consumidos */}
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[11px] font-bold uppercase text-slate-500 mb-1.5">
                      Matérias-primas consumidas ({order.consumed_materials.length})
                    </p>
                    {order.consumed_materials.length === 0 ? (
                      <p className="text-xs text-slate-400">Nenhum consumo registrado ainda.</p>
                    ) : (
                      <ul className="space-y-1">
                        {order.consumed_materials.map((cm) => (
                          <li
                            key={cm.movement_id}
                            className="text-xs flex justify-between bg-sky-50/70 px-2.5 py-1 rounded-lg"
                          >
                            <span className="text-slate-800">{cm.raw_material_name}</span>
                            <strong className="text-[#0A143B]">
                              {formatQty(cm.quantity)} {cm.unit}
                            </strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <select
                    value={order.status}
                    onChange={(e) => handleStatusChange(order, e.target.value)}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                  >
                    <option value="pending">Pendente</option>
                    <option value="in_production">Em Produção</option>
                    <option value="finished">Finalizado</option>
                    <option value="delivered">Entregue</option>
                    <option value="cancelled">Cancelado</option>
                  </select>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyTrackingLink(order.tracking_code)}
                      title="Copiar link de acompanhamento do cliente"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      {copiedCode === order.tracking_code ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Link2 className="w-3.5 h-3.5 text-[#0077E6]" />
                          Link
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendTrackingWhatsApp(order)}
                      title="Enviar link de acompanhamento pelo WhatsApp"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </button>
                    <button
                      onClick={() => openRecipeModal(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A143B] hover:bg-[#13225C] text-white text-xs font-bold cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-[#4BE1FF]" />
                      Aplicar Ficha Técnica
                    </button>
                    <button
                      onClick={() => {
                        setConsumeModal(order);
                        setMaterialId(materials[0]?.id || "");
                        setQty("");
                        setConsumeNotes("");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                    >
                      <Boxes className="w-3.5 h-3.5" />
                      Avulso
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Aplicar Ficha Técnica (1 clique com conferência) */}
      {recipeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl p-6 my-8">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Aplicar Ficha Técnica
                </h2>
                <p className="text-xs text-slate-500">
                  OP #{String(recipeModal.order_number).padStart(4, "0")} — {recipeModal.title}
                </p>
              </div>
              <button onClick={() => setRecipeModal(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {recipePreview?.already_applied && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2 mb-4">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  A ficha técnica já foi aplicada nesta OP anteriormente.
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowReapply}
                    onChange={(e) => setAllowReapply(e.target.checked)}
                  />
                  Confirmo que desejo debitar novamente estes materiais
                </label>
              </div>
            )}

            {/* Carregar ficha de produto específico (útil para OPs manuais ou extras) */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 mb-4 space-y-2">
              <p className="text-[11px] font-bold uppercase text-slate-600">
                {recipePreview?.source_description || "Carregar ficha de um produto"}
              </p>
              {productsWithRecipe.length > 0 && (
                <div className="flex flex-wrap gap-2 items-center">
                  <select
                    value={manualProductId}
                    onChange={(e) => setManualProductId(e.target.value)}
                    className="flex-1 min-w-44 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    <option value="">Carregar ficha de outro produto...</option>
                    {productsWithRecipe.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.recipe_items?.length} insumos)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={manualProductQty}
                    onChange={(e) => setManualProductQty(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    placeholder="Qtd"
                  />
                  <button
                    type="button"
                    disabled={!manualProductId}
                    onClick={() =>
                      fetchRecipePreview(recipeModal.id, manualProductId, manualProductQty)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0A143B] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Carregar
                  </button>
                </div>
              )}
            </div>

            {recipeLoading ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Calculando insumos necessários...
              </p>
            ) : recipeDraft.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500 space-y-1">
                <p>Nenhum insumo encontrado na ficha técnica vinculada a esta OP.</p>
                <p className="text-xs text-slate-400">
                  Selecione um produto acima ou vincule matérias-primas no cadastro de Produtos.
                </p>
              </div>
            ) : (
              <form onSubmit={handleApplyRecipe} className="space-y-4">
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {recipeDraft.map((item, idx) => {
                    const reqNum = Number(item.quantity || 0);
                    const ok = reqNum <= item.current_stock;
                    return (
                      <div
                        key={item.raw_material_id}
                        className={`grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl border ${
                          ok
                            ? "bg-emerald-50/40 border-emerald-200"
                            : "bg-rose-50 border-rose-300"
                        }`}
                      >
                        <div className="col-span-6">
                          <p className="text-xs font-bold text-slate-900">
                            {item.raw_material_name}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Saldo atual:{" "}
                            <strong>
                              {formatQty(item.current_stock)} {item.unit}
                            </strong>
                            {!ok && (
                              <span className="text-rose-700 font-bold ml-1.5">
                                (Falta {formatQty(reqNum - item.current_stock)} {item.unit})
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="col-span-4">
                          <input
                            type="number"
                            step="0.001"
                            min="0.001"
                            required
                            value={item.quantity}
                            onChange={(e) =>
                              setRecipeDraft((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, quantity: e.target.value } : r
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                          />
                        </div>
                        <div className="col-span-1 text-[11px] text-slate-600 uppercase">
                          {item.unit}
                        </div>
                        <div className="col-span-1 text-right">
                          {recipeDraft.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setRecipeDraft((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-rose-600 hover:bg-rose-100 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {hasAnyShortage && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Estoque insuficiente:</strong> a baixa é atômica (tudo ou nada).
                      Dê entrada no estoque dos itens em vermelho ou ajuste as quantidades antes
                      de confirmar.
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Observação da baixa (opcional)
                  </label>
                  <input
                    value={recipeNotes}
                    onChange={(e) => setRecipeNotes(e.target.value)}
                    placeholder="Ex: Lote produção manhã, +1 folha de teste..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRecipeModal(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={
                      hasAnyShortage || (recipePreview?.already_applied && !allowReapply)
                    }
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-sm font-bold cursor-pointer"
                  >
                    Confirmar e Debitar Estoque
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Nova OP */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Nova Ordem de Produção</h2>
              <button onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cliente cadastrado (opcional)
                </label>
                <select
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    const c = customers.find((x) => x.id === e.target.value);
                    if (c) setCustomerName(c.name);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="">Avulso</option>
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
                  Título / Produto personalizado *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: 30 Caixas Milk Tema Jardim"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detalhes da arte / acabamento
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prazo de entrega
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
                >
                  Criar Ordem
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Consumir Material Avulso */}
      {consumeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold">Registrar Consumo Avulso</h2>
                <p className="text-xs text-slate-500">
                  OP #{String(consumeModal.order_number).padStart(4, "0")} — {consumeModal.title}
                </p>
              </div>
              <button onClick={() => setConsumeModal(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            {materials.length === 0 ? (
              <p className="text-sm text-rose-600 py-4">
                Cadastre matérias-primas no módulo de Estoque antes de registrar consumo.
              </p>
            ) : (
              <form onSubmit={handleConsume} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Matéria-prima *
                  </label>
                  <select
                    required
                    value={materialId}
                    onChange={(e) => setMaterialId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (Saldo: {formatQty(m.current_stock)} {m.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantidade consumida *
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Observação
                  </label>
                  <input
                    value={consumeNotes}
                    onChange={(e) => setConsumeNotes(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConsumeModal(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold cursor-pointer"
                  >
                    Debitar do Estoque
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
