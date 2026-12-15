"use client";

import { useEffect, useState } from "react";
import { BarChart3, Download, Filter } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { downloadCSV, formatCsvNumber } from "@/lib/csv";
import {
  CHANNEL_LABELS,
  PAYMENT_LABELS,
  formatBRL,
  formatDate,
  formatQty,
} from "@/lib/format";
import type { ReportsOverview } from "@/types";

export default function ReportsPage() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<ReportsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set("start_date", startDate);
      if (endDate) qs.set("end_date", endDate);
      setData(await apiFetch<ReportsOverview>(`/api/v1/reports/overview?${qs.toString()}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar relatórios.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function handleExportCsv() {
    if (!data) return;
    const suffix =
      startDate || endDate
        ? `${startDate || "inicio"}-a-${endDate || "hoje"}`
        : new Date().toISOString().slice(0, 10);
    const rows: (string | number | null)[][] = [
      ["RESUMO GERAL", "", "", ""],
      ["Faturamento Recebido (R$)", formatCsvNumber(data.total_revenue), "", ""],
      ["Quantidade de Vendas", data.sales_count, "", ""],
      ["Ticket Médio (R$)", formatCsvNumber(data.average_ticket), "", ""],
      ["Custo Efetivo de Produção (R$)", formatCsvNumber(data.effective_cost), "", ""],
      ["Lucro Estimado (R$)", formatCsvNumber(data.estimated_profit), "", ""],
      [
        "Margem Estimada (%)",
        data.profit_margin_percent !== null
          ? formatCsvNumber(data.profit_margin_percent)
          : "",
        "",
        "",
      ],
      ["", "", "", ""],
      ["PRODUTOS MAIS VENDIDOS", "Quantidade", "Receita (R$)", "Lucro Est. (R$)"],
      ...data.top_products.map((p) => [
        p.description,
        formatQty(p.quantity),
        formatCsvNumber(p.total_revenue),
        formatCsvNumber(p.estimated_profit),
      ]),
      ["", "", "", ""],
      ["CLIENTES QUE MAIS COMPRAM", "Pedidos", "Total Gasto (R$)", ""],
      ...data.top_customers.map((c) => [
        c.customer_name,
        c.orders_count,
        formatCsvNumber(c.total_spent),
        "",
      ]),
      ["", "", "", ""],
      ["FATURAMENTO DIÁRIO", "Vendas", "Total (R$)", ""],
      ...data.daily_revenue.map((d) => [
        formatDate(d.date),
        d.count,
        formatCsvNumber(d.total),
        "",
      ]),
    ];
    downloadCSV(
      `relatorio-kt-artes-${suffix}.csv`,
      ["Indicador / Item", "Detalhe 1", "Detalhe 2", "Detalhe 3"],
      rows
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Relatórios Gerenciais</h1>
          <p className="text-sm text-slate-500">
            Faturamento, canais de venda, produtos mais vendidos e clientes que mais compram
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex flex-wrap items-end gap-2 bg-white p-3 rounded-2xl border border-slate-200"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-500">De</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500">Até</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A143B] text-white text-xs font-bold cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" /> Filtrar
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#0077E6]" /> CSV
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {loading && !data ? (
        <p className="text-sm text-slate-500">Gerando relatórios...</p>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                Faturamento Recebido
              </p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {formatBRL(data.total_revenue)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {data.sales_count} vendas · Ticket médio {formatBRL(data.average_ticket)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                Custo de Produção
              </p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {formatBRL(data.effective_cost)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Consumido em OP: {formatBRL(data.production_consumed_cost)} · Ficha:{" "}
                {formatBRL(data.estimated_recipe_cost)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                Lucro Estimado &amp; Margem
              </p>
              <p
                className={`text-2xl font-extrabold mt-1 ${
                  data.estimated_profit < 0 ? "text-rose-700" : "text-[#0077E6]"
                }`}
              >
                {formatBRL(data.estimated_profit)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Margem média:{" "}
                <strong>
                  {data.profit_margin_percent !== null
                    ? `${data.profit_margin_percent.toFixed(1)}%`
                    : "—"}
                </strong>
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Top Produtos */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#0077E6]" />
                Produtos / Serviços Mais Vendidos
              </h2>
              {data.top_products.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Sem dados no período selecionado.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="pb-2">Item</th>
                      <th className="pb-2 text-right">Qtd</th>
                      <th className="pb-2 text-right">Receita</th>
                      <th className="pb-2 text-right">Lucro Est.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.top_products.map((p) => (
                      <tr key={p.description}>
                        <td className="py-2.5 font-medium text-slate-800">{p.description}</td>
                        <td className="py-2.5 text-right text-slate-600">
                          {formatQty(p.quantity)}
                        </td>
                        <td className="py-2.5 text-right font-bold text-slate-900">
                          {formatBRL(p.total_revenue)}
                        </td>
                        <td
                          className={`py-2.5 text-right font-bold ${
                            p.estimated_profit < 0 ? "text-rose-700" : "text-emerald-700"
                          }`}
                        >
                          {formatBRL(p.estimated_profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Top Clientes */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 mb-3">Clientes que Mais Compram</h2>
              {data.top_customers.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Sem dados no período selecionado.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="pb-2">Cliente</th>
                      <th className="pb-2 text-right">Pedidos</th>
                      <th className="pb-2 text-right">Total Gasto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.top_customers.map((c) => (
                      <tr key={c.customer_name}>
                        <td className="py-2.5 font-medium text-slate-800">{c.customer_name}</td>
                        <td className="py-2.5 text-right text-slate-600">{c.orders_count}</td>
                        <td className="py-2.5 text-right font-bold text-slate-900">
                          {formatBRL(c.total_spent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Por Forma de Pagamento */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 mb-3">Por Forma de Pagamento</h2>
              {data.by_payment_method.length === 0 ? (
                <p className="text-sm text-slate-400 py-4 text-center">Sem dados.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.by_payment_method.map((pm) => (
                    <div
                      key={pm.payment_method}
                      className="flex items-center justify-between text-sm p-2.5 rounded-xl bg-slate-50"
                    >
                      <span className="font-medium text-slate-700">
                        {PAYMENT_LABELS[pm.payment_method] || pm.payment_method} ({pm.count})
                      </span>
                      <strong className="text-slate-900">{formatBRL(pm.total)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Por Canal e Faturamento Diário */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <h2 className="font-bold text-slate-900 mb-3">Por Canal de Venda</h2>
                {data.by_channel.length === 0 ? (
                  <p className="text-sm text-slate-400">Sem dados.</p>
                ) : (
                  <div className="space-y-2">
                    {data.by_channel.map((ch) => (
                      <div
                        key={ch.channel}
                        className="flex items-center justify-between text-sm p-2.5 rounded-xl bg-slate-50"
                      >
                        <span className="font-medium text-slate-700">
                          {CHANNEL_LABELS[ch.channel] || ch.channel} ({ch.count})
                        </span>
                        <strong className="text-slate-900">{formatBRL(ch.total)}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {data.daily_revenue.length > 0 && (
                <div>
                  <h3 className="font-bold text-slate-900 text-sm mb-2">Faturamento por Dia</h3>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                    {data.daily_revenue.map((d) => (
                      <div
                        key={d.date}
                        className="flex justify-between py-1 border-b border-slate-100"
                      >
                        <span className="text-slate-600">
                          {formatDate(d.date)} ({d.count} vendas)
                        </span>
                        <strong className="text-slate-900">{formatBRL(d.total)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
