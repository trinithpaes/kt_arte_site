"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  Edit3,
  Eye,
  EyeOff,
  Layers,
  Package,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { apiFetch, resolveImageUrl } from "@/lib/api";
import { formatBRL, formatQty } from "@/lib/format";
import type { Product, RawMaterial } from "@/types";

interface RecipeDraftItem {
  raw_material_id: string;
  quantity: string;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Personalizados");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [extraCost, setExtraCost] = useState("0");
  const [imageUrl, setImageUrl] = useState("");
  const [productionDays, setProductionDays] = useState("3");
  const [isCustomizable, setIsCustomizable] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [recipeItems, setRecipeItems] = useState<RecipeDraftItem[]>([]);
  const [desiredMargin, setDesiredMargin] = useState("50");
  const [uploading, setUploading] = useState(false);

  async function loadProducts() {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (includeInactive) qs.set("include_inactive", "true");
      if (search.trim()) qs.set("search", search.trim());
      const [prodData, matData] = await Promise.all([
        apiFetch<Product[]>(`/api/v1/products?${qs.toString()}`),
        apiFetch<RawMaterial[]>("/api/v1/materials"),
      ]);
      setProducts(prodData);
      setMaterials(matData);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao carregar produtos.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, [includeInactive]);

  const materialMap = useMemo(() => {
    const map = new Map<string, RawMaterial>();
    materials.forEach((m) => map.set(m.id, m));
    return map;
  }, [materials]);

  // Cálculo ao vivo de custo e margem no modal
  const livePricing = useMemo(() => {
    let materialsCost = 0;
    const missingNames: string[] = [];

    recipeItems.forEach((item) => {
      const mat = materialMap.get(item.raw_material_id);
      if (!mat) return;
      const qty = Number(item.quantity || 0);
      if (mat.average_cost === null) {
        missingNames.push(mat.name);
      } else {
        materialsCost += qty * Number(mat.average_cost);
      }
    });

    const extra = Number(extraCost || 0);
    const totalCost = materialsCost + extra;
    const salePrice = Number(price || 0);
    const profit = salePrice - totalCost;
    const margin = salePrice > 0 ? (profit / salePrice) * 100 : null;
    const targetMargin = Number(desiredMargin || 0);
    const suggestedPrice =
      targetMargin > 0 && targetMargin < 99 && totalCost > 0
        ? totalCost / (1 - targetMargin / 100)
        : null;

    return {
      materialsCost,
      extra,
      totalCost,
      profit,
      margin,
      missingNames,
      suggestedPrice,
    };
  }, [recipeItems, materialMap, extraCost, price, desiredMargin]);

  function openNew() {
    setEditing(null);
    setName("");
    setCategory("Personalizados");
    setDescription("");
    setPrice("");
    setExtraCost("0");
    setImageUrl("");
    setProductionDays("3");
    setIsCustomizable(true);
    setIsPublished(true);
    setRecipeItems([]);
    setDesiredMargin("50");
    setModalOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setDescription(p.description || "");
    setPrice(String(Number(p.price)));
    setExtraCost(String(Number(p.extra_cost ?? 0)));
    setImageUrl(p.image_url || "");
    setProductionDays(String(p.production_days));
    setIsCustomizable(p.is_customizable);
    setIsPublished(p.is_published);
    setRecipeItems(
      (p.recipe_items || []).map((r) => ({
        raw_material_id: r.raw_material_id,
        quantity: String(Number(r.quantity)),
      }))
    );
    setDesiredMargin("50");
    setModalOpen(true);
  }

  function addRecipeRow() {
    const usedIds = new Set(recipeItems.map((r) => r.raw_material_id));
    const available = materials.find((m) => !usedIds.has(m.id)) || materials[0];
    setRecipeItems((prev) => [
      ...prev,
      { raw_material_id: available?.id || "", quantity: "1" },
    ]);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch<{ image_url: string }>("/api/v1/products/upload-image", {
        method: "POST",
        body: formData,
      });
      setImageUrl(res.image_url);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao enviar imagem.",
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const cleanedRecipe = recipeItems
      .filter((r) => r.raw_material_id && Number(r.quantity) > 0)
      .map((r) => ({
        raw_material_id: r.raw_material_id,
        quantity: Number(r.quantity),
      }));

    const body = {
      name,
      category,
      description: description.trim() || null,
      price: Number(price),
      extra_cost: Number(extraCost || 0),
      image_url: imageUrl.trim() || null,
      production_days: Number(productionDays || 0),
      is_customizable: isCustomizable,
      is_published: isPublished,
      recipe_items: cleanedRecipe,
    };

    try {
      if (editing) {
        await apiFetch(`/api/v1/products/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setFeedback({ type: "ok", text: "Produto e ficha técnica atualizados com sucesso." });
      } else {
        await apiFetch("/api/v1/products", {
          method: "POST",
          body: JSON.stringify(body),
        });
        setFeedback({ type: "ok", text: "Produto cadastrado com sucesso." });
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar produto.",
      });
    }
  }

  async function togglePublish(p: Product) {
    try {
      await apiFetch(`/api/v1/products/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !p.is_published }),
      });
      await loadProducts();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao alterar publicação.",
      });
    }
  }

  async function handleDeactivate(p: Product) {
    if (
      !confirm(
        `Deseja desativar "${p.name}"? Ele sairá da loja virtual preservando o histórico de vendas.`
      )
    )
      return;
    try {
      const res = await apiFetch<{ message: string }>(`/api/v1/products/${p.id}`, {
        method: "DELETE",
      });
      setFeedback({ type: "ok", text: res.message });
      await loadProducts();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao desativar produto.",
      });
    }
  }

  async function handleReactivate(p: Product) {
    try {
      await apiFetch(`/api/v1/products/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: true }),
      });
      setFeedback({ type: "ok", text: "Produto reativado." });
      await loadProducts();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao reativar.",
      });
    }
  }

  function marginBadgeClass(margin: number | null) {
    if (margin === null) return "bg-slate-100 text-slate-600";
    if (margin <= 0) return "bg-rose-100 text-rose-700";
    if (margin < 20) return "bg-amber-100 text-amber-800";
    return "bg-emerald-100 text-emerald-700";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Produtos, Ficha Técnica &amp; Margem
          </h1>
          <p className="text-sm text-slate-500">
            Gerencie o catálogo da loja, vincule matérias-primas e acompanhe custo e margem real
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Produto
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadProducts();
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto ou categoria..."
            className="pl-9 pr-3 py-2 text-sm rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0095FF]"
          />
        </form>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
          />
          Mostrar desativados
        </label>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Carregando...</p>
        ) : products.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum produto cadastrado ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3 text-right">Preço</th>
                  <th className="px-4 py-3 text-right">Custo Unit.</th>
                  <th className="px-4 py-3 text-right">Lucro / Margem</th>
                  <th className="px-4 py-3">Loja</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const img = resolveImageUrl(p.image_url);
                  const marginNum =
                    p.profit_margin_percent !== null && p.profit_margin_percent !== undefined
                      ? Number(p.profit_margin_percent)
                      : null;
                  const recipeCount = p.recipe_items?.length || 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200">
                            {img ? (
                              <img
                                src={img}
                                alt={p.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{p.name}</p>
                            <p className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                              <span>Prazo: {p.production_days}d</span>
                              {recipeCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[#0077E6] font-medium">
                                  <Layers className="w-3 h-3" />
                                  {recipeCount} {recipeCount === 1 ? "insumo" : "insumos"}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{p.category}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatBRL(p.price)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-col items-end">
                          <span className="font-semibold text-slate-700">
                            {formatBRL(p.unit_cost ?? 0)}
                          </span>
                          {p.has_incomplete_cost && (
                            <span
                              title={`Sem custo médio: ${(p.missing_cost_materials || []).join(", ")}`}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700"
                            >
                              <AlertTriangle className="w-3 h-3" /> Custo incompleto
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-col items-end gap-0.5">
                          <span className="font-bold text-slate-900">
                            {formatBRL(p.profit_amount ?? p.price)}
                          </span>
                          {marginNum !== null && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${marginBadgeClass(
                                marginNum
                              )}`}
                            >
                              {marginNum.toFixed(1)}%
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {!p.is_active ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-600">
                            Desativado
                          </span>
                        ) : (
                          <button
                            onClick={() => togglePublish(p)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                              p.is_published
                                ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            {p.is_published ? (
                              <>
                                <Eye className="w-3.5 h-3.5" /> Publicado
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" /> Oculto
                              </>
                            )}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                            title="Editar produto e ficha técnica"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {p.is_active ? (
                            <button
                              onClick={() => handleDeactivate(p)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                              title="Desativar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleReactivate(p)}
                              className="px-2 py-1 rounded-lg bg-sky-50 text-sky-700 text-xs font-semibold cursor-pointer"
                            >
                              Reativar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Produto + Ficha Técnica */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? "Editar Produto & Ficha Técnica" : "Novo Produto"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome do produto *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Caneca de Porcelana Personalizada"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoria *
                  </label>
                  <input
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Ex: Canecas, Papelaria"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço de Venda (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Outros custos unit. (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={extraCost}
                    onChange={(e) => setExtraCost(e.target.value)}
                    placeholder="Tinta, energia, mão de obra"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prazo (dias)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={productionDays}
                    onChange={(e) => setProductionDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {/* Ficha Técnica (Receita) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#0077E6]" />
                    <span className="text-xs font-bold uppercase text-slate-700">
                      Ficha Técnica (Matérias-Primas por unidade)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={materials.length === 0}
                    onClick={addRecipeRow}
                    className="text-xs font-bold text-[#0077E6] hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    + Adicionar insumo
                  </button>
                </div>

                {materials.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Cadastre matérias-primas em &ldquo;Matérias-Primas&rdquo; para montar a ficha
                    técnica.
                  </p>
                ) : recipeItems.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Nenhum insumo vinculado. Clique em &ldquo;+ Adicionar insumo&rdquo; para calcular
                    o custo real e habilitar a baixa em 1 clique na Produção.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recipeItems.map((row, idx) => {
                      const mat = materialMap.get(row.raw_material_id);
                      const lineCost =
                        mat && mat.average_cost !== null
                          ? Number(row.quantity || 0) * Number(mat.average_cost)
                          : null;
                      return (
                        <div
                          key={idx}
                          className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200"
                        >
                          <div className="col-span-6">
                            <select
                              value={row.raw_material_id}
                              onChange={(e) =>
                                setRecipeItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, raw_material_id: e.target.value } : r
                                  )
                                )
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                            >
                              {materials.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name} ({m.unit}
                                  {m.average_cost !== null
                                    ? ` · ${formatBRL(m.average_cost)}`
                                    : " · sem custo"}
                                  )
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="col-span-3">
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              required
                              value={row.quantity}
                              onChange={(e) =>
                                setRecipeItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, quantity: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="Qtd"
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                          <div className="col-span-2 text-right text-xs font-semibold text-slate-700">
                            {lineCost !== null ? (
                              formatBRL(lineCost)
                            ) : (
                              <span className="text-amber-700">s/ custo</span>
                            )}
                          </div>
                          <div className="col-span-1 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setRecipeItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {livePricing.missingNames.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>Custo incompleto:</strong> informe o custo médio de{" "}
                      {livePricing.missingNames.join(", ")} no estoque.
                    </span>
                  </div>
                )}

                {/* Painel ao vivo de Custo, Lucro e Simulador */}
                <div className="grid sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-xs">
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                    <span className="text-slate-500 block">Custo Total Unit.</span>
                    <strong className="text-sm text-slate-900">
                      {formatBRL(livePricing.totalCost)}
                    </strong>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                    <span className="text-slate-500 block">Lucro Unitário</span>
                    <strong
                      className={`text-sm ${
                        livePricing.profit <= 0 ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      {formatBRL(livePricing.profit)}
                    </strong>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                    <span className="text-slate-500 block">Margem sobre Venda</span>
                    <strong
                      className={`text-sm ${
                        livePricing.margin === null
                          ? "text-slate-500"
                          : livePricing.margin <= 0
                          ? "text-rose-700"
                          : livePricing.margin < 20
                          ? "text-amber-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {livePricing.margin !== null ? `${livePricing.margin.toFixed(1)}%` : "—"}
                    </strong>
                  </div>
                </div>

                {/* Simulador de preço */}
                {livePricing.totalCost > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50 border border-sky-200 rounded-xl p-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-[#0077E6]" />
                      <span className="text-slate-700 font-medium">Simular margem (%):</span>
                      <input
                        type="number"
                        min="1"
                        max="95"
                        value={desiredMargin}
                        onChange={(e) => setDesiredMargin(e.target.value)}
                        className="w-16 px-2 py-1 rounded-lg border border-sky-300 bg-white text-xs font-bold"
                      />
                    </div>
                    {livePricing.suggestedPrice !== null && (
                      <div className="flex items-center gap-2">
                        <span className="text-sky-900">
                          Preço sugerido:{" "}
                          <strong>{formatBRL(livePricing.suggestedPrice)}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPrice(livePricing.suggestedPrice!.toFixed(2))
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#0A143B] text-white font-bold cursor-pointer"
                        >
                          Aplicar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrição (aparece na loja virtual)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalhes do material, medidas, personalização..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Imagem do produto (upload ou URL)
                </label>
                <div className="flex gap-2">
                  <input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... ou faça upload ao lado"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    {uploading ? "Enviando..." : "Upload"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCustomizable}
                    onChange={(e) => setIsCustomizable(e.target.checked)}
                  />
                  Personalizável
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                  />
                  Publicar na loja virtual
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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
                  Salvar Produto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
