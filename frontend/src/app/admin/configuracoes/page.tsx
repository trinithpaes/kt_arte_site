"use client";

import { FormEvent, useEffect, useState } from "react";
import { ExternalLink, KeyRound, Save, Store, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { StoreSettings } from "@/types";

export default function SettingsPage() {
  const [storeName, setStoreName] = useState("KT.artes");
  const [cnpj, setCnpj] = useState("");
  const [tagline, setTagline] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [aboutText, setAboutText] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [savingStore, setSavingStore] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const cleanWhatsApp = whatsappNumber.replace(/\D/g, "");
  const cleanInstagram = instagramHandle.trim().replace(/^@/, "");

  useEffect(() => {
    apiFetch<StoreSettings>("/api/v1/store/info", { auth: false })
      .then((s) => {
        setStoreName(s.store_name);
        setCnpj(s.cnpj || "");
        setTagline(s.tagline);
        setWhatsappNumber(s.whatsapp_number);
        setInstagramHandle(s.instagram_handle);
        setEmail(s.email);
        setAddress(s.address);
        setAboutText(s.about_text);
      })
      .catch(() => {});
  }, []);

  async function handleSaveStore(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSavingStore(true);
    try {
      await apiFetch("/api/v1/settings", {
        method: "PUT",
        body: JSON.stringify({
          store_name: storeName.trim(),
          cnpj: cnpj.trim(),
          tagline: tagline.trim(),
          whatsapp_number: cleanWhatsApp,
          instagram_handle: instagramHandle.trim(),
          email: email.trim(),
          address: address.trim(),
          about_text: aboutText.trim(),
        }),
      });
      setWhatsappNumber(cleanWhatsApp);
      setFeedback({
        type: "ok",
        text: "Configurações da loja salvas! A loja virtual e os PDFs já estão atualizados.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar configurações.",
      });
    } finally {
      setSavingStore(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "err", text: "A confirmação da nova senha não confere." });
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch("/api/v1/auth/password", {
        method: "PATCH",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({ type: "ok", text: "Senha do administrador alterada com sucesso!" });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao alterar senha.",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Configurações</h1>
        <p className="text-sm text-slate-500">
          Identidade da KT.artes na loja virtual, número de WhatsApp para pedidos e segurança
        </p>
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

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Store className="w-5 h-5 text-[#0077E6]" />
          Dados da Loja Virtual &amp; PDFs de Orçamento
        </h2>

        <form onSubmit={handleSaveStore} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nome da loja *
              </label>
              <input
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                CNPJ (aparece nos PDFs e rodapé)
              </label>
              <input
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp (DDI + DDD)
              </label>
              <input
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="5522999999999"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {cleanWhatsApp && (
                <a
                  href={`https://wa.me/${cleanWhatsApp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline mt-1 font-medium"
                >
                  Testar link: wa.me/{cleanWhatsApp}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Slogan</label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Instagram</label>
              <input
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="@kt.artes"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {cleanInstagram && (
                <a
                  href={`https://instagram.com/${cleanInstagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#0077E6] hover:underline mt-1 font-medium"
                >
                  Testar perfil: instagram.com/{cleanInstagram}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Endereço</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Cidade / Bairro / Rua (opcional)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Texto de apresentação da loja
            </label>
            <textarea
              rows={3}
              value={aboutText}
              onChange={(e) => setAboutText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingStore}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl kt-gradient kt-gradient-hover disabled:opacity-60 shadow-sm text-white text-sm font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingStore ? "Salvando..." : "Salvar Dados da Loja"}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#0077E6]" />
          Alterar Senha do Administrador
        </h2>
        <form onSubmit={handleChangePassword} className="grid sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Senha atual *
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nova senha (mín. 6) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirmar nova senha *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={savingPassword}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
            >
              {savingPassword ? "Atualizando..." : "Atualizar Senha"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
