"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Images,
  Layers,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { apiFetch, resolveImageUrl } from "@/lib/api";
import {
  formatBRL,
  formatBRLInput,
  parseBRLInput,
  sanitizeBRLTyping,
} from "@/lib/format";
import type { Product, RawMaterial } from "@/types";

const SAVED_CATEGORIES_KEY = "kt_artes_product_categories";
const LAST_CATEGORY_KEY = "kt_artes_last_product_category";
const NEW_CATEGORY_SENTINEL = "__new_category__";
const MAX_GALLERY_IMAGES = 8;
const DEFAULT_COLOR_WHATSAPP_NOTE =
  "Cores disponíveis sob consulta pelo WhatsApp — envie mensagem para conferir as cores em estoque!";

interface VariationDraftGroup {
  name: string;
  optionsText: string;
}

function parseOptionsText(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  text
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((opt) => {
      const key = opt.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(opt);
      }
    });
  return out;
}

interface RecipeDraftItem {
  raw_material_id: string;
  quantity: string;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [storedCategories, setStoredCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Personalizados");
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [extraCost, setExtraCost] = useState("");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [variationDrafts, setVariationDrafts] = useState<VariationDraftGroup[]>([]);
  const [variationNote, setVariationNote] = useState("");
  const [productionDays, setProductionDays] = useState("3");
  const [minOrderQuantity, setMinOrderQuantity] = useState("1");
  const [isCustomizable, setIsCustomizable] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [recipeItems, setRecipeItems] = useState<RecipeDraftItem[]>([]);
  const [desiredMargin, setDesiredMargin] = useState("50");
  const [uploadingLabel, setUploadingLabel] = useState<string | null>(null);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);
  const [replacementCategory, setReplacementCategory] = useState("");
  const [customReplacementCategory, setCustomReplacementCategory] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [deletingCategoryBusy, setDeletingCategoryBusy] = useState(false);
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameCategoryValue, setRenameCategoryValue] = useState("");
  const [renamingCategoryBusy, setRenamingCategoryBusy] = useState(false);

  function persistCategories(list: string[]) {
    try {
      localStorage.setItem(SAVED_CATEGORIES_KEY, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  }

  function mergeAndPersistCategories(names: string[]) {
    setStoredCategories((prev) => {
      const seen = new Map<string, string>();
      [...prev, ...names].forEach((raw) => {
        const clean = raw.trim();
        if (!clean) return;
        const key = clean.toLocaleLowerCase("pt-BR");
        if (!seen.has(key)) seen.set(key, clean);
      });
      const next = Array.from(seen.values()).sort((a, b) =>
        a.localeCompare(b, "pt-BR", { sensitivity: "base" })
      );
      persistCategories(next);
      return next;
    });
  }

  function removePersistedCategory(catName: string) {
    const targetKey = catName.trim().toLocaleLowerCase("pt-BR");
    setStoredCategories((prev) => {
      const next = prev.filter((c) => c.trim().toLocaleLowerCase("pt-BR") !== targetKey);
      persistCategories(next);
      return next;
    });
    try {
      const last = localStorage.getItem(LAST_CATEGORY_KEY)?.trim();
      if (last && last.toLocaleLowerCase("pt-BR") === targetKey) {
        localStorage.removeItem(LAST_CATEGORY_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  function renamePersistedCategory(oldName: string, newName: string) {
    const oldKey = oldName.trim().toLocaleLowerCase("pt-BR");
    const cleanNew = newName.trim();
    if (!cleanNew) return;
    setStoredCategories((prev) => {
      const seen = new Map<string, string>();
      prev
        .filter((c) => c.trim().toLocaleLowerCase("pt-BR") !== oldKey)
        .concat(cleanNew)
        .forEach((raw) => {
          const clean = raw.trim();
          if (!clean) return;
          const key = clean.toLocaleLowerCase("pt-BR");
          if (!seen.has(key)) seen.set(key, clean);
        });
      const next = Array.from(seen.values()).sort((a, b) =>
        a.localeCompare(b, "pt-BR", { sensitivity: "base" })
      );
      persistCategories(next);
      return next;
    });
    try {
      const last = localStorage.getItem(LAST_CATEGORY_KEY)?.trim();
      if (last && last.toLocaleLowerCase("pt-BR") === oldKey) {
        localStorage.setItem(LAST_CATEGORY_KEY, cleanNew);
      }
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_CATEGORIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          mergeAndPersistCategories(
            parsed.filter((item): item is string => typeof item === "string")
          );
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      const key = (p.category || "").trim().toLocaleLowerCase("pt-BR");
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [products]);

  const availableCategories = useMemo(() => {
    const seen = new Map<string, string>();
    const combined = [...storedCategories, ...products.map((p) => p.category)];
    const source = combined.length > 0 ? combined : ["Personalizados"];
    source.forEach((raw) => {
      const clean = (raw || "").trim();
      if (!clean) return;
      const key = clean.toLocaleLowerCase("pt-BR");
      if (!seen.has(key)) seen.set(key, clean);
    });
    return Array.from(seen.values()).sort((a, b) =>
      a.localeCompare(b, "pt-BR", { sensitivity: "base" })
    );
  }, [storedCategories, products]);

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
      mergeAndPersistCategories(prodData.map((p) => p.category));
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

    const extra = parseBRLInput(extraCost);
    const totalCost = materialsCost + extra;
    const salePrice = parseBRLInput(price);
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
    let defaultCat = availableCategories[0] || "Personalizados";
    try {
      const lastCat = localStorage.getItem(LAST_CATEGORY_KEY)?.trim();
      if (lastCat && availableCategories.some((c) => c.toLowerCase() === lastCat.toLowerCase())) {
        defaultCat = lastCat;
      }
    } catch {
      // ignore storage errors
    }
    setEditing(null);
    setName("");
    setCategory(defaultCat);
    setIsCreatingCategory(false);
    setDescription("");
    setPrice("");
    setExtraCost("");
    setGalleryImages([]);
    setNewImageUrl("");
    setVariationDrafts([]);
    setVariationNote("");
    setProductionDays("3");
    setMinOrderQuantity("1");
    setIsCustomizable(true);
    setIsPublished(true);
    setRecipeItems([]);
    setDesiredMargin("50");
    setModalOpen(true);
  }

  function openEdit(p: Product) {
    mergeAndPersistCategories([p.category]);
    const existingGallery =
      p.gallery_images && p.gallery_images.length > 0
        ? p.gallery_images
        : p.image_url
        ? [p.image_url]
        : [];
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setIsCreatingCategory(false);
    setDescription(p.description || "");
    setPrice(formatBRLInput(p.price));
    const extraNum = Number(p.extra_cost ?? 0);
    setExtraCost(extraNum > 0 ? formatBRLInput(extraNum) : "");
    setGalleryImages(existingGallery);
    setNewImageUrl("");
    setVariationDrafts(
      (p.variations || []).map((v) => ({
        name: v.name,
        optionsText: v.options.join(", "),
      }))
    );
    setVariationNote(p.variation_note || "");
    setProductionDays(String(p.production_days));
    setMinOrderQuantity(String(Math.max(1, p.min_order_quantity ?? 1)));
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
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = MAX_GALLERY_IMAGES - galleryImages.length;
    if (remainingSlots <= 0) {
      setFeedback({
        type: "err",
        text: `Limite máximo de ${MAX_GALLERY_IMAGES} fotos por produto atingido.`,
      });
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    setFeedback(null);
    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < toUpload.length; i++) {
        setUploadingLabel(
          toUpload.length > 1 ? `Enviando ${i + 1}/${toUpload.length}...` : "Enviando..."
        );
        const formData = new FormData();
        formData.append("file", toUpload[i]);
        const res = await apiFetch<{ image_url: string }>("/api/v1/products/upload-image", {
          method: "POST",
          body: formData,
        });
        uploadedUrls.push(res.image_url);
      }
      setGalleryImages((prev) => {
        const next = [...prev];
        uploadedUrls.forEach((u) => {
          if (!next.includes(u) && next.length < MAX_GALLERY_IMAGES) {
            next.push(u);
          }
        });
        return next;
      });
      if (files.length > remainingSlots) {
        setFeedback({
          type: "ok",
          text: `${uploadedUrls.length} foto(s) enviada(s). Limite de ${MAX_GALLERY_IMAGES} fotos por produto.`,
        });
      }
    } catch (err) {
      if (uploadedUrls.length > 0) {
        setGalleryImages((prev) => [...prev, ...uploadedUrls].slice(0, MAX_GALLERY_IMAGES));
      }
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao enviar imagem.",
      });
    } finally {
      setUploadingLabel(null);
    }
  }

  function addImageByUrl() {
    const clean = newImageUrl.trim();
    if (!clean) return;
    if (galleryImages.length >= MAX_GALLERY_IMAGES) {
      setFeedback({
        type: "err",
        text: `Limite máximo de ${MAX_GALLERY_IMAGES} fotos por produto atingido.`,
      });
      return;
    }
    if (!galleryImages.includes(clean)) {
      setGalleryImages((prev) => [...prev, clean]);
    }
    setNewImageUrl("");
  }

  function makeCoverImage(index: number) {
    if (index <= 0) return;
    setGalleryImages((prev) => {
      const target = prev[index];
      return [target, ...prev.filter((_, i) => i !== index)];
    });
  }

  function moveGalleryImage(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= galleryImages.length) return;
    setGalleryImages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }

  function removeGalleryImage(index: number) {
    setGalleryImages((prev) => prev.filter((_, i) => i !== index));
  }

  function addVariationPreset(groupName: string, options: string[]) {
    setVariationDrafts((prev) => {
      const existingIdx = prev.findIndex(
        (g) => g.name.trim().toLowerCase() === groupName.trim().toLowerCase()
      );
      if (existingIdx >= 0) {
        const merged = parseOptionsText(
          `${prev[existingIdx].optionsText}, ${options.join(", ")}`
        );
        return prev.map((g, i) =>
          i === existingIdx ? { ...g, optionsText: merged.join(", ") } : g
        );
      }
      if (prev.length >= 5) return prev;
      return [...prev, { name: groupName, optionsText: options.join(", ") }];
    });
  }

  function addBlankVariation() {
    if (variationDrafts.length >= 5) return;
    setVariationDrafts((prev) => [...prev, { name: "", optionsText: "" }]);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const cleanCategory = category.trim();
    if (!cleanCategory) {
      setFeedback({ type: "err", text: "Informe uma categoria para o produto." });
      return;
    }
    const parsedPrice = parseBRLInput(price);
    if (!price.trim() || parsedPrice <= 0) {
      setFeedback({ type: "err", text: "Informe um preço de venda válido em reais." });
      return;
    }
    const parsedMinQty = Math.floor(Number(minOrderQuantity || 1));
    if (!Number.isFinite(parsedMinQty) || parsedMinQty < 1) {
      setFeedback({
        type: "err",
        text: "O pedido mínimo deve ser de pelo menos 1 unidade.",
      });
      return;
    }

    const cleanedRecipe = recipeItems
      .filter((r) => r.raw_material_id && Number(r.quantity) > 0)
      .map((r) => ({
        raw_material_id: r.raw_material_id,
        quantity: Number(r.quantity),
      }));

    const finalGallery = [...galleryImages];
    const pendingUrl = newImageUrl.trim();
    if (pendingUrl && !finalGallery.includes(pendingUrl) && finalGallery.length < MAX_GALLERY_IMAGES) {
      finalGallery.push(pendingUrl);
    }

    const cleanedVariations = variationDrafts
      .map((g) => ({
        name: g.name.trim(),
        options: parseOptionsText(g.optionsText),
      }))
      .filter((g) => g.name && g.options.length > 0);

    const body = {
      name: name.trim(),
      category: cleanCategory,
      description: description.trim() || null,
      price: parsedPrice,
      extra_cost: parseBRLInput(extraCost),
      image_url: finalGallery[0] || null,
      gallery_images: finalGallery,
      variations: cleanedVariations,
      variation_note: variationNote.trim() || null,
      production_days: Number(productionDays || 0),
      min_order_quantity: parsedMinQty,
      is_customizable: isCustomizable,
      is_published: isPublished,
      recipe_items: cleanedRecipe,
    };

    setSaving(true);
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
      mergeAndPersistCategories([cleanCategory]);
      try {
        localStorage.setItem(LAST_CATEGORY_KEY, cleanCategory);
      } catch {
        // ignore storage errors
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar produto.",
      });
    } finally {
      setSaving(false);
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

  async function executeDeleteCategory(catName: string, replacement: string | null) {
    setDeletingCategoryBusy(true);
    setCategoryError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        deleted_category: string;
        reassigned_count: number;
        replacement_category: string | null;
      }>("/api/v1/products/categories/delete", {
        method: "POST",
        body: JSON.stringify({
          category: catName,
          replacement_category: replacement ? replacement.trim() : null,
        }),
      });

      removePersistedCategory(catName);
      if (res.replacement_category) {
        mergeAndPersistCategories([res.replacement_category]);
      }

      const fallbackCat =
        res.replacement_category ||
        availableCategories.find(
          (c) => c.toLocaleLowerCase("pt-BR") !== catName.toLocaleLowerCase("pt-BR")
        ) ||
        "Personalizados";
      if (category.trim().toLocaleLowerCase("pt-BR") === catName.trim().toLocaleLowerCase("pt-BR")) {
        setCategory(fallbackCat);
      }

      setDeletingCategory(null);
      setReplacementCategory("");
      setCustomReplacementCategory("");
      setFeedback({
        type: "ok",
        text:
          res.reassigned_count > 0
            ? `Categoria "${res.deleted_category}" excluída e ${res.reassigned_count} produto(s) movido(s) para "${res.replacement_category}".`
            : `Categoria "${res.deleted_category}" excluída com sucesso.`,
      });
      await loadProducts();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao excluir categoria.";
      const others = availableCategories.filter(
        (c) => c.toLocaleLowerCase("pt-BR") !== catName.trim().toLocaleLowerCase("pt-BR")
      );
      setDeletingCategory(catName);
      setReplacementCategory((curr) => curr || others[0] || "");
      setCategoryModalOpen(true);
      setCategoryError(msg);
    } finally {
      setDeletingCategoryBusy(false);
    }
  }

  function handleRequestDeleteCategory(catName: string) {
    const clean = catName.trim();
    if (!clean) return;
    setRenamingCategory(null);
    const count = categoryCounts.get(clean.toLocaleLowerCase("pt-BR")) || 0;
    const others = availableCategories.filter(
      (c) => c.toLocaleLowerCase("pt-BR") !== clean.toLocaleLowerCase("pt-BR")
    );

    if (count > 0) {
      setCategoryError(null);
      setDeletingCategory(clean);
      setReplacementCategory(others[0] || "");
      setCustomReplacementCategory("");
      setCategoryModalOpen(true);
      return;
    }

    if (!confirm(`Deseja excluir a categoria "${clean}"?`)) return;
    void executeDeleteCategory(clean, null);
  }

  function startRenameCategory(catName: string) {
    setDeletingCategory(null);
    setCategoryError(null);
    setRenamingCategory(catName);
    setRenameCategoryValue(catName);
    setCategoryModalOpen(true);
  }

  async function executeRenameCategory(oldName: string, rawNewName: string) {
    const cleanNew = rawNewName.trim();
    if (!cleanNew) {
      setCategoryError("Informe o novo nome da categoria.");
      return;
    }
    if (cleanNew === oldName.trim()) {
      setCategoryError("Informe um nome diferente para a categoria.");
      return;
    }

    setRenamingCategoryBusy(true);
    setCategoryError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        old_category: string;
        new_category: string;
        updated_count: number;
      }>("/api/v1/products/categories/rename", {
        method: "POST",
        body: JSON.stringify({
          old_category: oldName,
          new_category: cleanNew,
        }),
      });

      renamePersistedCategory(oldName, res.new_category);
      if (
        category.trim().toLocaleLowerCase("pt-BR") ===
        oldName.trim().toLocaleLowerCase("pt-BR")
      ) {
        setCategory(res.new_category);
      }
      setRenamingCategory(null);
      setRenameCategoryValue("");
      setFeedback({
        type: "ok",
        text:
          res.updated_count > 0
            ? `Categoria "${res.old_category}" renomeada para "${res.new_category}" (${res.updated_count} produto(s) atualizado(s)).`
            : `Categoria "${res.old_category}" renomeada para "${res.new_category}".`,
      });
      await loadProducts();
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : "Erro ao renomear categoria."
      );
    } finally {
      setRenamingCategoryBusy(false);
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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDeletingCategory(null);
              setRenamingCategory(null);
              setCategoryError(null);
              setCategoryModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer"
          >
            <Tag className="w-4 h-4 text-[#0077E6]" />
            Categorias ({availableCategories.length})
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl kt-gradient kt-gradient-hover shadow-sm text-white text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo Produto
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
                  const photoCount =
                    p.gallery_images && p.gallery_images.length > 0
                      ? p.gallery_images.length
                      : p.image_url
                      ? 1
                      : 0;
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
                              {(p.min_order_quantity ?? 1) > 1 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold whitespace-nowrap">
                                  Mín.: {p.min_order_quantity} un.
                                </span>
                              )}
                              {photoCount > 1 && (
                                <span className="inline-flex items-center gap-1 text-[#EC2D94] font-medium">
                                  <Images className="w-3 h-3" />
                                  {photoCount} fotos
                                </span>
                              )}
                              {p.variations && p.variations.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-violet-700 font-medium">
                                  <SlidersHorizontal className="w-3 h-3" />
                                  {p.variations
                                    .map((v) => `${v.name}: ${v.options.join("/")}`)
                                    .join(" · ")}
                                </span>
                              )}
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
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-start sm:items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 my-auto">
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
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Categoria *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (isCreatingCategory) {
                          setIsCreatingCategory(false);
                          if (!availableCategories.includes(category.trim())) {
                            setCategory(availableCategories[0] || "Personalizados");
                          }
                        } else {
                          setIsCreatingCategory(true);
                          setCategory("");
                        }
                      }}
                      className="text-[11px] font-bold text-[#0077E6] hover:underline cursor-pointer"
                    >
                      {isCreatingCategory ? "Usar salvas" : "+ Nova"}
                    </button>
                  </div>
                  {isCreatingCategory ? (
                    <input
                      required
                      autoFocus
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="Ex: Canecas, Papelaria"
                      className="w-full px-3 py-2 rounded-xl border border-[#0095FF] text-sm focus:outline-none focus:ring-2 focus:ring-[#0095FF]/15"
                    />
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <select
                        required
                        value={
                          availableCategories.includes(category)
                            ? category
                            : availableCategories[0] || "Personalizados"
                        }
                        onChange={(e) => {
                          if (e.target.value === NEW_CATEGORY_SENTINEL) {
                            setIsCreatingCategory(true);
                            setCategory("");
                          } else {
                            setCategory(e.target.value);
                          }
                        }}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        {availableCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value={NEW_CATEGORY_SENTINEL}>+ Nova categoria...</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          startRenameCategory(
                            availableCategories.includes(category)
                              ? category
                              : availableCategories[0] || ""
                          )
                        }
                        disabled={availableCategories.length === 0}
                        title="Renomear categoria selecionada"
                        aria-label="Renomear categoria selecionada"
                        className="p-2 rounded-xl border border-slate-200 hover:bg-sky-50 hover:border-sky-200 text-[#0077E6] disabled:opacity-35 shrink-0 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleRequestDeleteCategory(
                            availableCategories.includes(category)
                              ? category
                              : availableCategories[0] || ""
                          )
                        }
                        disabled={availableCategories.length === 0}
                        title="Excluir categoria selecionada"
                        aria-label="Excluir categoria selecionada"
                        className="p-2 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 disabled:opacity-35 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço de Venda (R$) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={price}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setPrice(sanitizeBRLTyping(e.target.value))}
                      onBlur={() => {
                        if (price.trim()) {
                          setPrice(formatBRLInput(parseBRLInput(price)));
                        }
                      }}
                      placeholder="0,00"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Outros custos unit. (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={extraCost}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setExtraCost(sanitizeBRLTyping(e.target.value))}
                      onBlur={() => {
                        if (extraCost.trim()) {
                          const parsed = parseBRLInput(extraCost);
                          setExtraCost(parsed > 0 ? formatBRLInput(parsed) : "");
                        }
                      }}
                      placeholder="0,00"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pedido mínimo (un.)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={minOrderQuantity}
                    onChange={(e) => setMinOrderQuantity(e.target.value)}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              {Number(minOrderQuantity) > 1 && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                  Na loja virtual, o cliente só poderá pedir este produto a partir de{" "}
                  <strong>{Math.floor(Number(minOrderQuantity))} unidades</strong>.
                </p>
              )}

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
                            setPrice(formatBRLInput(livePricing.suggestedPrice!))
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

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Galeria de fotos do produto ({galleryImages.length}/{MAX_GALLERY_IMAGES})
                  </label>
                  <span className="text-[11px] text-slate-500">
                    A 1ª foto é a capa na loja e no WhatsApp
                  </span>
                </div>

                {galleryImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {galleryImages.map((url, idx) => {
                      const resolved = resolveImageUrl(url) || url;
                      return (
                        <div
                          key={`${url}-${idx}`}
                          className={`group relative rounded-xl border overflow-hidden bg-slate-50 ${
                            idx === 0
                              ? "border-[#0095FF] ring-2 ring-[#0095FF]/20"
                              : "border-slate-200"
                          }`}
                        >
                          <div className="aspect-square p-1.5 flex items-center justify-center bg-white">
                            <img
                              src={resolved}
                              alt={`Foto ${idx + 1}`}
                              className="w-full h-full object-contain rounded-lg"
                            />
                          </div>
                          {idx === 0 && (
                            <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#0A143B] text-[10px] font-bold text-white shadow-xs">
                              Capa
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeGalleryImage(idx)}
                            title="Remover foto"
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-white/90 hover:bg-rose-50 text-rose-600 shadow-xs cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <div className="flex items-center justify-between px-1.5 py-1 bg-slate-50 border-t border-slate-100">
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveGalleryImage(idx, -1)}
                                title="Mover para esquerda"
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-600 cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === galleryImages.length - 1}
                                onClick={() => moveGalleryImage(idx, 1)}
                                title="Mover para direita"
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-600 cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {idx > 0 ? (
                              <button
                                type="button"
                                onClick={() => makeCoverImage(idx)}
                                title="Definir como capa"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold text-[#0077E6] hover:bg-sky-50 cursor-pointer"
                              >
                                <Star className="w-3 h-3" />
                                Capa
                              </button>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-400 pr-1">
                                #1
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <label
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                      galleryImages.length >= MAX_GALLERY_IMAGES || Boolean(uploadingLabel)
                        ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                        : "bg-[#0A143B] hover:bg-[#162356] text-white cursor-pointer"
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    {uploadingLabel || "Enviar foto(s)"}
                    <input
                      type="file"
                      multiple
                      disabled={
                        galleryImages.length >= MAX_GALLERY_IMAGES || Boolean(uploadingLabel)
                      }
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Ou cole uma URL de imagem (https://...)"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addImageByUrl}
                    disabled={!newImageUrl.trim() || galleryImages.length >= MAX_GALLERY_IMAGES}
                    className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    + URL
                  </button>
                </div>
              </div>

              {/* Variações (Tamanhos, Modelos...) e aviso de cores sob consulta */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-violet-600" />
                    <span className="text-xs font-bold uppercase text-slate-700">
                      Variações na Loja (Tamanhos, Modelos...)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addVariationPreset("Tamanho", ["P", "M", "G", "GG"])}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-violet-400 text-[11px] font-bold text-slate-700 cursor-pointer"
                    >
                      + P / M / G / GG
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addVariationPreset("Tamanho", ["P", "M", "G", "GG", "XGG"])
                      }
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-violet-400 text-[11px] font-bold text-slate-700 cursor-pointer"
                    >
                      + P até XGG
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addVariationPreset("Tamanho Infantil", [
                          "2",
                          "4",
                          "6",
                          "8",
                          "10",
                          "12",
                        ])
                      }
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-violet-400 text-[11px] font-bold text-slate-700 cursor-pointer"
                    >
                      + Infantil
                    </button>
                    <button
                      type="button"
                      onClick={addBlankVariation}
                      disabled={variationDrafts.length >= 5}
                      className="text-xs font-bold text-violet-700 hover:underline disabled:opacity-40 cursor-pointer ml-1"
                    >
                      + Personalizada
                    </button>
                  </div>
                </div>

                {variationDrafts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Nenhuma variação obrigatória. Use os atalhos acima (ex.:{" "}
                    <strong>+ P / M / G / GG</strong>) para o cliente escolher o tamanho na loja
                    antes de enviar pelo WhatsApp.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {variationDrafts.map((group, idx) => {
                      const previewOpts = parseOptionsText(group.optionsText);
                      return (
                        <div
                          key={idx}
                          className="bg-white p-3 rounded-xl border border-slate-200 space-y-2"
                        >
                          <div className="grid sm:grid-cols-12 gap-2 items-center">
                            <div className="sm:col-span-4">
                              <input
                                value={group.name}
                                onChange={(e) =>
                                  setVariationDrafts((prev) =>
                                    prev.map((g, i) =>
                                      i === idx ? { ...g, name: e.target.value } : g
                                    )
                                  )
                                }
                                placeholder="Nome (ex: Tamanho)"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                              />
                            </div>
                            <div className="sm:col-span-7">
                              <input
                                value={group.optionsText}
                                onChange={(e) =>
                                  setVariationDrafts((prev) =>
                                    prev.map((g, i) =>
                                      i === idx ? { ...g, optionsText: e.target.value } : g
                                    )
                                  )
                                }
                                placeholder="Opções separadas por vírgula (ex: P, M, G, GG)"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div className="sm:col-span-1 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setVariationDrafts((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                title="Remover variação"
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {previewOpts.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {previewOpts.map((opt) => (
                                <span
                                  key={opt}
                                  className="px-2 py-0.5 rounded-md bg-violet-50 border border-violet-200 text-[11px] font-bold text-violet-800"
                                >
                                  {opt}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(variationNote.trim())}
                      onChange={(e) =>
                        setVariationNote(
                          e.target.checked ? DEFAULT_COLOR_WHATSAPP_NOTE : ""
                        )
                      }
                    />
                    Avisar cliente para consultar cores disponíveis pelo WhatsApp
                  </label>
                  {Boolean(variationNote.trim()) && (
                    <input
                      value={variationNote}
                      onChange={(e) => setVariationNote(e.target.value)}
                      maxLength={255}
                      placeholder={DEFAULT_COLOR_WHATSAPP_NOTE}
                      className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs text-slate-700"
                    />
                  )}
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
                  disabled={saving}
                  className="px-5 py-2 rounded-xl kt-gradient kt-gradient-hover disabled:opacity-60 shadow-sm text-white text-sm font-bold cursor-pointer"
                >
                  {saving ? "Salvando..." : "Salvar Produto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Gerenciar / Excluir Categorias */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-950/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Tag className="w-5 h-5 text-[#0077E6]" />
                  Gerenciar Categorias
                </h2>
                <p className="text-xs text-slate-500">
                  Renomeie ou exclua categorias; os produtos vinculados são atualizados automaticamente
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCategoryModalOpen(false);
                  setDeletingCategory(null);
                  setRenamingCategory(null);
                  setCategoryError(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {categoryError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {categoryError}
              </div>
            )}

            {deletingCategory && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                <p className="text-xs font-semibold text-amber-950">
                  Para excluir <strong>&ldquo;{deletingCategory}&rdquo;</strong>, escolha para qual
                  categoria os produtos vinculados serão movidos:
                </p>
                {(() => {
                  const otherCats = availableCategories.filter(
                    (c) =>
                      c.toLocaleLowerCase("pt-BR") !==
                      deletingCategory.trim().toLocaleLowerCase("pt-BR")
                  );
                  const targetReplacement =
                    otherCats.length > 0 && replacementCategory !== "__custom__"
                      ? replacementCategory || otherCats[0]
                      : customReplacementCategory.trim();

                  return (
                    <>
                      {otherCats.length > 0 ? (
                        <select
                          value={replacementCategory || otherCats[0]}
                          onChange={(e) => setReplacementCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm"
                        >
                          {otherCats.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                          <option value="__custom__">+ Digitar nova categoria...</option>
                        </select>
                      ) : null}

                      {(otherCats.length === 0 || replacementCategory === "__custom__") && (
                        <input
                          value={customReplacementCategory}
                          onChange={(e) => setCustomReplacementCategory(e.target.value)}
                          placeholder="Digite o nome da nova categoria substituta"
                          className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm"
                        />
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingCategory(null);
                            setCategoryError(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={deletingCategoryBusy || !targetReplacement}
                          onClick={() =>
                            executeDeleteCategory(deletingCategory, targetReplacement)
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                        >
                          {deletingCategoryBusy
                            ? "Movendo..."
                            : "Mover produtos e excluir"}
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto border border-slate-200 rounded-xl">
              {availableCategories.map((cat) => {
                const count = categoryCounts.get(cat.toLocaleLowerCase("pt-BR")) || 0;
                const isRenaming = renamingCategory === cat;
                return (
                  <div
                    key={cat}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50"
                  >
                    {isRenaming ? (
                      <div className="flex-1 flex flex-wrap items-center gap-2">
                        <input
                          autoFocus
                          value={renameCategoryValue}
                          onChange={(e) => setRenameCategoryValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void executeRenameCategory(cat, renameCategoryValue);
                            } else if (e.key === "Escape") {
                              setRenamingCategory(null);
                              setCategoryError(null);
                            }
                          }}
                          maxLength={80}
                          className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-[#0095FF] text-sm focus:outline-none focus:ring-2 focus:ring-[#0095FF]/15"
                        />
                        <button
                          type="button"
                          disabled={renamingCategoryBusy}
                          onClick={() => executeRenameCategory(cat, renameCategoryValue)}
                          className="px-3 py-1.5 rounded-lg bg-[#0A143B] hover:bg-[#13225C] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                        >
                          {renamingCategoryBusy ? "Salvando..." : "Salvar"}
                        </button>
                        <button
                          type="button"
                          disabled={renamingCategoryBusy}
                          onClick={() => {
                            setRenamingCategory(null);
                            setCategoryError(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{cat}</p>
                          <p className="text-[11px] text-slate-500">
                            {count} {count === 1 ? "produto" : "produtos"} na lista atual
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={deletingCategoryBusy || renamingCategoryBusy}
                            onClick={() => startRenameCategory(cat)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-sky-50 hover:border-sky-200 text-[#0077E6] text-xs font-bold disabled:opacity-40 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={deletingCategoryBusy || renamingCategoryBusy}
                            onClick={() => handleRequestDeleteCategory(cat)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
