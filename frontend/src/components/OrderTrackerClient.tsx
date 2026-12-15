"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  Package,
  PackageCheck,
  Search,
  Sparkles,
  Truck,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import type { PublicOrderTracking } from "@/types";

const TIMELINE_STEPS = [
  {
    key: "pending",
    label: "Pedido Recebido",
    subtitle: "Aguardando início da produção",
    icon: Clock,
  },
  {
    key: "in_production",
    label: "Em Produção",
    subtitle: "Personalizando seu pedido com carinho",
    icon: Sparkles,
  },
  {
    key: "finished",
    label: "Finalizado",
    subtitle: "Pronto para retirada ou envio",
    icon: PackageCheck,
  },
  {
    key: "delivered",
    label: "Entregue",
    subtitle: "Pedido concluído com sucesso",
    icon: Truck,
  },
];

function getStepIndex(status: string): number {
  const idx = TIMELINE_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

interface Props {
  initialCode?: string;
}

export default function OrderTrackerClient({ initialCode = "" }: Props) {
  const [codeInput, setCodeInput] = useState(initialCode.toUpperCase());
  const [order, setOrder] = useState<PublicOrderTracking | null>(null);
  const [loading, setLoading] = useState(Boolean(initialCode.trim()));
  const [error, setError] = useState<string | null>(null);

  async function lookupCode(rawCode: string) {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setError("Digite o código de acompanhamento do seu pedido (ex.: KT-A1B2C3).");
      setOrder(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<PublicOrderTracking>(
        `/api/v1/store/track/${encodeURIComponent(clean)}`,
        { auth: false }
      );
      setOrder(data);
    } catch (err) {
      setOrder(null);
      setError(
        err instanceof Error
          ? err.message
          : "Não encontramos um pedido com esse código."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialCode.trim()) {
      lookupCode(initialCode);
    }
  }, [initialCode]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    lookupCode(codeInput);
  }

  const currentStepIdx = order ? getStepIndex(order.status) : 0;
  const isCancelled = order?.status === "cancelled";
  const cleanWhatsApp = (order?.store_whatsapp || "").replace(/\D/g, "");

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] text-[#0B1437]">
      <header className="sticky top-0 z-30 bg-[#0A143B]/95 backdrop-blur-md border-b border-white/10 shadow-lg shadow-[#0A143B]/10">
        <div className="h-1 w-full kt-gradient" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <img
              src="/logo-kt-artes.png"
              alt="KT.artes"
              width={132}
              height={44}
              className="h-10 sm:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
            />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl kt-gradient kt-gradient-hover text-white text-xs font-bold shadow-md transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar à Loja
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A143B] text-[#4BE1FF] text-xs font-bold">
            <Package className="w-3.5 h-3.5" />
            Acompanhamento de Pedido
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1437]">
            Acompanhe sua produção em tempo real
          </h1>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            Informe o código enviado pela KT.artes no WhatsApp (ex.:{" "}
            <strong className="text-slate-700">KT-A1B2C3</strong>) para consultar o status do
            seu personalizado.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Digite o código do pedido (ex.: KT-A1B2C3)"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold tracking-wide uppercase focus:outline-none focus:border-[#0095FF]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-xl kt-gradient kt-gradient-hover disabled:opacity-60 text-white text-sm font-bold shadow-sm cursor-pointer"
          >
            {loading ? "Buscando..." : "Consultar"}
          </button>
        </form>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium text-center">
            {error}
          </div>
        )}

        {order && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_12px_36px_rgba(10,20,59,0.06)] overflow-hidden">
            <div className="bg-[#0A143B] text-white p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#4BE1FF] uppercase tracking-wider">
                  Código {order.tracking_code} · Ordem #{String(order.order_number).padStart(4, "0")}
                </p>
                <h2 className="text-xl font-extrabold mt-1">{order.title}</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Cliente: <strong className="text-white">{order.customer_name}</strong>
                </p>
              </div>
              {order.due_date && (
                <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-right">
                  <span className="text-[11px] text-slate-300 flex items-center gap-1 justify-end">
                    <Calendar className="w-3.5 h-3.5 text-[#4BE1FF]" />
                    Previsão
                  </span>
                  <strong className="text-base font-extrabold text-white">
                    {formatDate(order.due_date)}
                  </strong>
                </div>
              )}
            </div>
            <div className="h-1 w-full kt-gradient" />

            <div className="p-6 sm:p-8 space-y-6">
              {isCancelled ? (
                <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-800">
                  <XCircle className="w-7 h-7 text-rose-600 shrink-0" />
                  <div>
                    <p className="font-bold">Pedido Cancelado</p>
                    <p className="text-xs mt-0.5">
                      Caso tenha dúvidas, entre em contato com nossa equipe pelo WhatsApp.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid sm:grid-cols-4 gap-4">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const Icon = step.icon;
                    const done = idx <= currentStepIdx;
                    const isCurrent = idx === currentStepIdx;
                    return (
                      <div
                        key={step.key}
                        className={`rounded-2xl p-4 border transition ${
                          isCurrent
                            ? "bg-sky-50/80 border-[#0095FF] ring-2 ring-[#0095FF]/15"
                            : done
                            ? "bg-emerald-50/60 border-emerald-200"
                            : "bg-slate-50 border-slate-200 opacity-60"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                              isCurrent
                                ? "bg-[#0A143B] text-[#4BE1FF]"
                                : done
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-200 text-slate-500"
                            }`}
                          >
                            {done && !isCurrent ? (
                              <CheckCircle2 className="w-5 h-5" />
                            ) : (
                              <Icon className="w-5 h-5" />
                            )}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400">
                            0{idx + 1}
                          </span>
                        </div>
                        <p className="font-bold text-sm text-[#0B1437]">{step.label}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {step.subtitle}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                <span>Última atualização: {formatDateTime(order.updated_at)}</span>
                {cleanWhatsApp && (
                  <a
                    href={`https://wa.me/${cleanWhatsApp}?text=${encodeURIComponent(
                      `Olá, ${order.store_name}! Gostaria de falar sobre o pedido ${order.tracking_code} (${order.title}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Falar no WhatsApp sobre este pedido
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
