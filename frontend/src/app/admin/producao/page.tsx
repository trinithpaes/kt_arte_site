"use client";

import { FormEvent, useEffect, useState } from "react";
import { Boxes, Calendar, Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { PRODUCTION_STATUS_LABELS, formatDate, formatQty } from "@/lib/format";
import type { Customer, ProductionOrder, RawMaterial } from "@/types";

export default function ProductionPage() {
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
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

  // Consumir Matéria-Prima
  const [consumeModal, setConsumeModal] = useState<ProductionOrder | null>(null);
  const [materialId, setMaterialId] = useState("");
  const [qty, setQty] = useState("");
  const [consumeNotes, setConsumeNotes] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : "";
      const [oData, mData, cData] = await Promise.all([
        apiFetch<ProductionOrder[]>(`/api/v1/production${qs}`),
        apiFetch<RawMaterial[]>("/api/v1/materials"),
        apiFetch<Customer[]>("/api/v1/customers"),
      ]);
      setOrders(oData);
      setMaterials(mData);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Controle de Produção
          </h1>
          <p className="text-sm text-slate-500">
            Acompanhe pedidos personalizados e registre o consumo real de matérias-primas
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
                      <span className="font-mono text-xs font-bold text-[#0077E6]">
                        OP #{String(order.order_number).padStart(4, "0")}
                      </span>
                      <h3 className="font-bold text-slate-900 text-base">{order.title}</h3>
                      <p className="text-xs text-slate-600">
                        Cliente: <strong>{order.customer_name}</strong>
                      </p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${st.color}`}>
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
                            className="text-xs flex justify-between bg-amber-50/70 px-2.5 py-1 rounded-lg"
                          >
                            <span className="text-slate-800">{cm.raw_material_name}</span>
                            <strong className="text-amber-900">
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
                    Consumir Material
                  </button>
                </div>
              </div>
            );
          })}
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

      {/* Modal Consumir Material */}
      {consumeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold">Registrar Consumo de Material</h2>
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
