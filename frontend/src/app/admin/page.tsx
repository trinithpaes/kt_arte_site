"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  FileText,
  Hammer,
  Package,
  RefreshCw,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  CHANNEL_LABELS,
  PAYMENT_LABELS,
  SALE_STATUS_LABELS,
  formatBRL,
  formatDateTime,
  formatQty,
} from "@/lib/format";
import type { DashboardData } from "@/types";

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const resp = await apiFetch<DashboardData>("/api/v1/reports/dashboard");
      setData(resp);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return <p className="text-sm text-slate-500">Carregando indicadores...</p>;
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
        {error}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Dashboard KT.artes</h1>
          <p className="text-sm text-slate-500">
            Resumo em tempo real das vendas, produção, caixa e estoque
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </button>
          <Link
            href="/admin/orcamentos"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A143B] hover:bg-[#13225C] text-white text-xs font-bold shadow-xs transition"
          >
            <FileText className="w-3.5 h-3.5 text-[#4BE1FF]" />
            Novo Orçamento
          </Link>
          <Link
            href="/admin/vendas"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl kt-gradient kt-gradient-hover text-white text-xs font-bold shadow-sm transition"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Nova Venda
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Faturamento Hoje
            </span>
            <DollarSign className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-2">
            {formatBRL(data.revenue_today)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Mês atual: <strong className="text-slate-700">{formatBRL(data.revenue_month)}</strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Vendas no Mês
            </span>
            <ShoppingCart className="w-5 h-5 text-[#0077E6]" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-2">
            {data.sales_month_count}
          </p>
          <p className="text-xs text-amber-700 mt-1">
            Pendentes: <strong>{formatBRL(data.pending_sales_total)}</strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Produção &amp; Orçamentos
            </span>
            <Hammer className="w-5 h-5 text-sky-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-2">
            {data.active_production_count}{" "}
            <span className="text-sm font-medium text-slate-500">em produção</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Orçamentos em aberto: <strong className="text-slate-700">{data.open_quotes_count}</strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Status do Caixa
            </span>
            <Wallet
              className={`w-5 h-5 ${data.cash_register ? "text-emerald-600" : "text-rose-500"}`}
            />
          </div>
          {data.cash_register ? (
            <>
              <p className="text-2xl font-extrabold text-emerald-700 mt-2">
                {formatBRL(data.cash_register.current_balance)}
              </p>
              <Link
                href="/admin/caixa"
                className="text-xs text-emerald-700 font-medium hover:underline inline-flex items-center gap-1 mt-1"
              >
                Caixa aberto — gerenciar <ArrowRight className="w-3 h-3" />
              </Link>
            </>
          ) : (
            <>
              <p className="text-xl font-bold text-rose-600 mt-2">Caixa Fechado</p>
              <Link
                href="/admin/caixa"
                className="text-xs text-[#0077E6] font-semibold hover:underline inline-flex items-center gap-1 mt-1"
              >
                Abrir caixa agora <ArrowRight className="w-3 h-3" />
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Linha 2: Alerta estoque + Vendas recentes */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className={`w-5 h-5 ${data.low_stock_count > 0 ? "text-amber-500" : "text-emerald-500"}`}
              />
              <h2 className="font-bold text-slate-900">
                Estoque de Matérias-Primas ({data.low_stock_count} em alerta)
              </h2>
            </div>
            <Link
              href="/admin/materiais"
              className="text-xs font-semibold text-[#0077E6] hover:underline"
            >
              Ver estoque
            </Link>
          </div>

          {data.low_stock_materials.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-center text-sm text-slate-500">
              Nenhuma matéria-prima abaixo do estoque mínimo.
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.low_stock_materials.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200/80"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{m.name}</p>
                    <p className="text-xs text-amber-800">
                      Mínimo: {formatQty(m.minimum_stock)} {m.unit}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white text-xs font-extrabold text-rose-700 border border-amber-200">
                    {formatQty(m.current_stock)} {m.unit}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-slate-400" />
              <span>
                <strong>{data.published_products_count}</strong> produtos na loja
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-400" />
              <span>
                <strong>{data.customers_count}</strong> clientes ativos
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900">Vendas Recentes</h2>
            <Link
              href="/admin/vendas"
              className="text-xs font-semibold text-[#0077E6] hover:underline"
            >
              Ver todas
            </Link>
          </div>

          {data.recent_sales.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Nenhuma venda registrada ainda. Crie um orçamento ou registre uma venda direta!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                    <th className="pb-2">#</th>
                    <th className="pb-2">Cliente</th>
                    <th className="pb-2">Canal / Pgto</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_sales.map((s) => {
                    const st = SALE_STATUS_LABELS[s.status] || {
                      label: s.status,
                      color: "bg-slate-100 text-slate-700",
                    };
                    return (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-2.5 font-mono text-xs text-slate-500">
                          #{String(s.sale_number).padStart(4, "0")}
                        </td>
                        <td className="py-2.5">
                          <p className="font-medium text-slate-900">{s.customer_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {formatDateTime(s.created_at)}
                          </p>
                        </td>
                        <td className="py-2.5 text-xs text-slate-600">
                          {CHANNEL_LABELS[s.channel] || s.channel} ·{" "}
                          {PAYMENT_LABELS[s.payment_method] || s.payment_method}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${st.color}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-bold text-slate-900">
                          {formatBRL(s.total_amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
