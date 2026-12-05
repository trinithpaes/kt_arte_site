"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownUp,
  Edit3,
  History,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  STOCK_MOVEMENT_LABELS,
  formatBRL,
  formatDateTime,
  formatQty,
} from "@/lib/format";
import type { RawMaterial, StockMovement, Supplier } from "@/types";

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [tab, setTab] = useState<"stock" | "history">("stock");
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Modal Cadastro/Edição
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RawMaterial | null>(null);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("un");
  const [minimumStock, setMinimumStock] = useState("0");
  const [averageCost, setAverageCost] = useState("");
  const [initialStock, setInitialStock] = useState("0");

  // Modal Movimentação
  const [movModal, setMovModal] = useState<RawMaterial | null>(null);
  const [movType, setMovType] = useState<string>("entry");
  const [movQty, setMovQty] = useState("");
  const [movCost, setMovCost] = useState("");
  const [movSupplierId, setMovSupplierId] = useState("");
  const [movNotes, setMovNotes] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (includeInactive) qs.set("include_inactive", "true");
      if (search.trim()) qs.set("search", search.trim());
      const [mats, movs, sups] = await Promise.all([
        apiFetch<RawMaterial[]>(`/api/v1/materials?${qs.toString()}`),
        apiFetch<StockMovement[]>("/api/v1/materials/movements?limit=100"),
        apiFetch<Supplier[]>("/api/v1/suppliers"),
      ]);
      setMaterials(mats);
      setMovements(movs);
      setSuppliers(sups);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao carregar matérias-primas.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [includeInactive]);

  function openNewModal() {
    setEditing(null);
    setName("");
    setUnit("un");
    setMinimumStock("0");
    setAverageCost("");
    setInitialStock("0");
    setModalOpen(true);
  }

  function openEditModal(mat: RawMaterial) {
    setEditing(mat);
    setName(mat.name);
    setUnit(mat.unit);
    setMinimumStock(String(Number(mat.minimum_stock)));
    setAverageCost(mat.average_cost !== null ? String(Number(mat.average_cost)) : "");
    setInitialStock("0");
    setModalOpen(true);
  }

  async function handleSaveMaterial(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      if (editing) {
        await apiFetch(`/api/v1/materials/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name,
            unit,
            minimum_stock: Number(minimumStock || 0),
            average_cost: averageCost === "" ? null : Number(averageCost),
          }),
        });
        setFeedback({ type: "ok", text: "Matéria-prima atualizada com sucesso." });
      } else {
        await apiFetch("/api/v1/materials", {
          method: "POST",
          body: JSON.stringify({
            name,
            unit,
            minimum_stock: Number(minimumStock || 0),
            average_cost: averageCost === "" ? null : Number(averageCost),
            initial_stock: Number(initialStock || 0),
          }),
        });
        setFeedback({ type: "ok", text: "Matéria-prima cadastrada com sucesso." });
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar matéria-prima.",
      });
    }
  }

  async function handleDeactivate(mat: RawMaterial) {
    if (!confirm(`Deseja desativar "${mat.name}"?`)) return;
    try {
      await apiFetch(`/api/v1/materials/${mat.id}`, { method: "DELETE" });
      setFeedback({ type: "ok", text: "Matéria-prima desativada." });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao desativar.",
      });
    }
  }

  async function handleReactivate(mat: RawMaterial) {
    try {
      await apiFetch(`/api/v1/materials/${mat.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: true }),
      });
      setFeedback({ type: "ok", text: "Matéria-prima reativada." });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao reativar.",
      });
    }
  }

  function openMovementModal(mat: RawMaterial) {
    setMovModal(mat);
    setMovType("entry");
    setMovQty("");
    setMovCost(mat.average_cost !== null ? String(Number(mat.average_cost)) : "");
    setMovSupplierId("");
    setMovNotes("");
  }

  async function handleSaveMovement(e: FormEvent) {
    e.preventDefault();
    if (!movModal) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/v1/materials/${movModal.id}/movements`, {
        method: "POST",
        body: JSON.stringify({
          movement_type: movType,
          quantity: Number(movQty),
          unit_cost: movType === "entry" && movCost !== "" ? Number(movCost) : null,
          supplier_id: movSupplierId || null,
          notes: movNotes.trim() || null,
        }),
      });
      setMovModal(null);
      setFeedback({ type: "ok", text: "Movimentação de estoque registrada!" });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao registrar movimentação.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Matérias-Primas &amp; Estoque
          </h1>
          <p className="text-sm text-slate-500">
            Controle de insumos de produção, entradas, saídas, consumo e custo médio
          </p>
        </div>

        <button
          onClick={openNewModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Matéria-Prima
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
          <button onClick={() => setFeedback(null)} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Abas e filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
          <button
            onClick={() => setTab("stock")}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${
              tab === "stock" ? "bg-[#0A143B] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Saldos ({materials.length})
          </button>
          <button
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${
              tab === "history" ? "bg-[#0A143B] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <History className="w-4 h-4" />
            Movimentações ({movements.length})
          </button>
        </div>

        {tab === "stock" && (
          <div className="flex flex-wrap items-center gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAll();
              }}
              className="relative"
            >
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar material..."
                className="pl-9 pr-3 py-2 text-sm rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0095FF]"
              />
            </form>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="rounded"
              />
              Mostrar desativadas
            </label>
          </div>
        )}
      </div>

      {tab === "stock" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Carregando...</p>
          ) : materials.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhuma matéria-prima cadastrada ainda. Clique em &ldquo;Nova Matéria-Prima&rdquo; para começar.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Matéria-Prima</th>
                    <th className="px-4 py-3">Unidade</th>
                    <th className="px-4 py-3 text-right">Saldo Atual</th>
                    <th className="px-4 py-3 text-right">Estoque Mín.</th>
                    <th className="px-4 py-3 text-right">Custo Médio</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {materials.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                      <td className="px-4 py-3 uppercase text-xs text-slate-600">{m.unit}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-slate-900">
                        {formatQty(m.current_stock)} {m.unit}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {formatQty(m.minimum_stock)} {m.unit}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {m.average_cost !== null ? formatBRL(m.average_cost) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {!m.is_active ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-600">
                            Inativa
                          </span>
                        ) : m.is_low_stock ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                            <AlertTriangle className="w-3 h-3" /> Baixo
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                            Normal
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {m.is_active && (
                            <button
                              onClick={() => openMovementModal(m)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer"
                              title="Registrar entrada ou saída"
                            >
                              <ArrowDownUp className="w-3.5 h-3.5" />
                              Movimentar
                            </button>
                          )}
                          <button
                            onClick={() => openEditModal(m)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                            title="Editar"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {m.is_active ? (
                            <button
                              onClick={() => handleDeactivate(m)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                              title="Desativar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleReactivate(m)}
                              className="px-2 py-1 rounded-lg bg-sky-50 text-sky-700 text-xs font-semibold cursor-pointer"
                            >
                              Reativar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {movements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhuma movimentação registrada ainda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3 text-right">Quantidade</th>
                    <th className="px-4 py-3 text-right">Custo Unit.</th>
                    <th className="px-4 py-3">Fornecedor / Observação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((mov) => {
                    const badge = STOCK_MOVEMENT_LABELS[mov.movement_type] || {
                      label: mov.movement_type,
                      color: "bg-slate-100 text-slate-700",
                    };
                    return (
                      <tr key={mov.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDateTime(mov.created_at)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {mov.raw_material_name}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${badge.color}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {formatQty(mov.quantity)} {mov.raw_material_unit}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600">
                          {mov.unit_cost !== null ? formatBRL(mov.unit_cost) : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {mov.supplier_name && (
                            <span className="font-semibold text-slate-800 mr-1.5">
                              [{mov.supplier_name}]
                            </span>
                          )}
                          {mov.notes || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Criar/Editar Matéria-Prima */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? "Editar Matéria-Prima" : "Nova Matéria-Prima"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMaterial} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome da matéria-prima *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Papel Fotográfico Glossy A4"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unidade *
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                  >
                    <option value="un">un (unidade)</option>
                    <option value="folha">folha</option>
                    <option value="m">m (metro)</option>
                    <option value="cm">cm</option>
                    <option value="rolo">rolo</option>
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="l">l (litro)</option>
                    <option value="ml">ml</option>
                    <option value="pct">pct (pacote)</option>
                    <option value="cx">cx (caixa)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estoque mínimo
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={minimumStock}
                    onChange={(e) => setMinimumStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custo médio (R$)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="0"
                    value={averageCost}
                    onChange={(e) => setAverageCost(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                  />
                </div>
                {!editing && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Saldo inicial
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      value={initialStock}
                      onChange={(e) => setInitialStock(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Movimentação de Estoque */}
      {movModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Movimentar Estoque</h2>
                <p className="text-xs text-slate-500">
                  {movModal.name} — Saldo atual:{" "}
                  <strong>
                    {formatQty(movModal.current_stock)} {movModal.unit}
                  </strong>
                </p>
              </div>
              <button
                onClick={() => setMovModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMovement} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tipo de movimentação *
                </label>
                <select
                  value={movType}
                  onChange={(e) => setMovType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                >
                  <option value="entry">Entrada (Compra / Reposição)</option>
                  <option value="exit">Saída manual</option>
                  <option value="production_consumption">Consumo em Produção</option>
                  <option value="adjustment_in">Ajuste de Inventário (+)</option>
                  <option value="adjustment_out">Ajuste de Inventário (-)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantidade ({movModal.unit}) *
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={movQty}
                    onChange={(e) => setMovQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                  />
                </div>
                {movType === "entry" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Custo unitário (R$)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      value={movCost}
                      onChange={(e) => setMovCost(e.target.value)}
                      placeholder="Atualiza custo médio"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                    />
                  </div>
                )}
              </div>

              {movType === "entry" && suppliers.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fornecedor (opcional)
                  </label>
                  <select
                    value={movSupplierId}
                    onChange={(e) => setMovSupplierId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                  >
                    <option value="">Nenhum</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações
                </label>
                <input
                  value={movNotes}
                  onChange={(e) => setMovNotes(e.target.value)}
                  placeholder="Ex: NF 123, reposição mensal..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMovModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                >
                  Confirmar Movimentação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
