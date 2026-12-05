"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Lock,
  Plus,
  Unlock,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { PAYMENT_LABELS, formatBRL, formatDateTime } from "@/lib/format";
import type { CashRegister } from "@/types";

export default function CashRegisterPage() {
  const [current, setCurrent] = useState<CashRegister | null>(null);
  const [history, setHistory] = useState<CashRegister[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Abrir caixa
  const [openingBalance, setOpeningBalance] = useState("0");
  const [openNotes, setOpenNotes] = useState("");

  // Nova movimentação
  const [movOpen, setMovOpen] = useState(false);
  const [movType, setMovType] = useState<"inflow" | "outflow">("outflow");
  const [movCategory, setMovCategory] = useState("expense");
  const [movAmount, setMovAmount] = useState("");
  const [movPayment, setMovPayment] = useState("cash");
  const [movDesc, setMovDesc] = useState("");

  // Fechar caixa
  const [closeOpen, setCloseOpen] = useState(false);
  const [countedBalance, setCountedBalance] = useState("");
  const [closingNotes, setClosingNotes] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const [curr, hist] = await Promise.all([
        apiFetch<CashRegister | null>("/api/v1/cash-register/current"),
        apiFetch<CashRegister[]>("/api/v1/cash-register/history"),
      ]);
      setCurrent(curr);
      setHistory(hist);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao carregar caixa.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleOpenRegister(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/cash-register/open", {
        method: "POST",
        body: JSON.stringify({
          opening_balance: Number(openingBalance || 0),
          notes: openNotes.trim() || null,
        }),
      });
      setOpeningBalance("0");
      setOpenNotes("");
      setFeedback({ type: "ok", text: "Caixa aberto com sucesso!" });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao abrir caixa.",
      });
    }
  }

  async function handleAddMovement(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/cash-register/movements", {
        method: "POST",
        body: JSON.stringify({
          movement_type: movType,
          category: movCategory,
          amount: Number(movAmount),
          payment_method: movPayment,
          description: movDesc,
        }),
      });
      setMovOpen(false);
      setMovAmount("");
      setMovDesc("");
      setFeedback({ type: "ok", text: "Movimentação registrada no caixa." });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao registrar movimentação.",
      });
    }
  }

  async function handleCloseRegister(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/cash-register/close", {
        method: "POST",
        body: JSON.stringify({
          counted_closing_balance: Number(countedBalance),
          closing_notes: closingNotes.trim() || null,
        }),
      });
      setCloseOpen(false);
      setCountedBalance("");
      setClosingNotes("");
      setFeedback({ type: "ok", text: "Caixa fechado e conferido com sucesso!" });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao fechar caixa.",
      });
    }
  }

  const diffPreview =
    current && countedBalance !== ""
      ? Number(countedBalance) - Number(current.current_balance)
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Controle de Caixa</h1>
        <p className="text-sm text-slate-500">
          Abertura, entradas, saídas, conferência de fechamento e histórico completo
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

      {loading ? (
        <p className="text-sm text-slate-500">Carregando...</p>
      ) : !current ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg shadow-xs">
          <div className="flex items-center gap-2.5 mb-3">
            <Unlock className="w-5 h-5 text-[#0077E6]" />
            <h2 className="text-lg font-bold text-slate-900">Abrir Caixa</h2>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Nenhum caixa está aberto no momento. Informe o fundo de troco inicial para começar o dia.
          </p>
          <form onSubmit={handleOpenRegister} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Saldo inicial / Fundo de troco (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observações de abertura
              </label>
              <input
                value={openNotes}
                onChange={(e) => setOpenNotes(e.target.value)}
                placeholder="Ex: Turno da manhã"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer"
            >
              Abrir Caixa Agora
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Resumo do caixa aberto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase">Saldo Inicial</p>
              <p className="text-xl font-extrabold text-slate-900 mt-1">
                {formatBRL(current.opening_balance)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Aberto em {formatDateTime(current.opened_at)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-emerald-200 p-4">
              <p className="text-xs font-semibold text-emerald-700 uppercase">Total Entradas</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1">
                + {formatBRL(current.total_inflows)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-rose-200 p-4">
              <p className="text-xs font-semibold text-rose-700 uppercase">Total Saídas</p>
              <p className="text-xl font-extrabold text-rose-700 mt-1">
                - {formatBRL(current.total_outflows)}
              </p>
            </div>
            <div className="bg-[#0A143B] text-white rounded-2xl p-4 shadow-sm">
              <p className="text-xs font-semibold text-sky-200 uppercase">Saldo Esperado Atual</p>
              <p className="text-2xl font-extrabold mt-1">
                {formatBRL(current.current_balance)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setMovType("inflow");
                setMovCategory("manual_inflow");
                setMovOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Registrar Entrada
            </button>
            <button
              onClick={() => {
                setMovType("outflow");
                setMovCategory("expense");
                setMovOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Registrar Saída / Despesa
            </button>
            <button
              onClick={() => {
                setCountedBalance(String(Number(current.current_balance)));
                setClosingNotes("");
                setCloseOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold ml-auto cursor-pointer"
            >
              <Lock className="w-4 h-4" /> Fechar e Conferir Caixa
            </button>
          </div>

          {/* Movimentações do caixa atual */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900 text-sm">
              Movimentações do Caixa Atual ({current.movements.length})
            </div>
            {current.movements.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                Nenhuma movimentação registrada neste caixa ainda.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Hora</th>
                      <th className="px-4 py-2.5">Tipo</th>
                      <th className="px-4 py-2.5">Descrição</th>
                      <th className="px-4 py-2.5">Pagamento</th>
                      <th className="px-4 py-2.5 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {current.movements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {formatDateTime(m.created_at)}
                        </td>
                        <td className="px-4 py-2.5">
                          {m.movement_type === "inflow" ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <ArrowUpCircle className="w-3.5 h-3.5" /> Entrada
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                              <ArrowDownCircle className="w-3.5 h-3.5" /> Saída
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">{m.description}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {PAYMENT_LABELS[m.payment_method] || m.payment_method}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-bold ${
                            m.movement_type === "inflow" ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {m.movement_type === "inflow" ? "+" : "-"} {formatBRL(m.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Histórico de Caixas */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900 text-sm">
          Histórico de Aberturas e Fechamentos
        </div>
        {history.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Sem histórico de caixa ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Abertura</th>
                  <th className="px-4 py-2.5">Fechamento</th>
                  <th className="px-4 py-2.5 text-right">Inicial</th>
                  <th className="px-4 py-2.5 text-right">Esperado</th>
                  <th className="px-4 py-2.5 text-right">Conferido</th>
                  <th className="px-4 py-2.5 text-right">Diferença</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {formatDateTime(h.opened_at)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {h.status === "open" ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                          Aberto
                        </span>
                      ) : (
                        formatDateTime(h.closed_at)
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">{formatBRL(h.opening_balance)}</td>
                    <td className="px-4 py-2.5 text-right">
                      {h.expected_closing_balance !== null
                        ? formatBRL(h.expected_closing_balance)
                        : formatBRL(h.current_balance)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {h.counted_closing_balance !== null
                        ? formatBRL(h.counted_closing_balance)
                        : "—"}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold ${
                        h.difference === null
                          ? "text-slate-400"
                          : Number(h.difference) === 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {h.difference !== null ? formatBRL(h.difference) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Nova Movimentação */}
      {movOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                {movType === "inflow" ? "Registrar Entrada no Caixa" : "Registrar Saída / Despesa"}
              </h2>
              <button onClick={() => setMovOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleAddMovement} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Valor (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={movAmount}
                    onChange={(e) => setMovAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoria
                  </label>
                  <select
                    value={movCategory}
                    onChange={(e) => setMovCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    {movType === "inflow" ? (
                      <>
                        <option value="manual_inflow">Entrada avulsa</option>
                        <option value="supply">Suprimento de troco</option>
                      </>
                    ) : (
                      <>
                        <option value="expense">Despesa / Compra</option>
                        <option value="withdrawal">Sangria / Retirada</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Forma de pagamento
                </label>
                <select
                  value={movPayment}
                  onChange={(e) => setMovPayment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="cash">Dinheiro</option>
                  <option value="pix">PIX</option>
                  <option value="debit_card">Cartão de Débito</option>
                  <option value="credit_card">Cartão de Crédito</option>
                  <option value="transfer">Transferência</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrição *
                </label>
                <input
                  required
                  value={movDesc}
                  onChange={(e) => setMovDesc(e.target.value)}
                  placeholder="Ex: Compra de embalagens, pagamento motoboy..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMovOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0A143B] text-white text-sm font-bold cursor-pointer"
                >
                  Salvar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Fechar Caixa */}
      {closeOpen && current && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">Fechar e Conferir Caixa</h2>
              <button onClick={() => setCloseOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm mb-4">
              Saldo esperado pelo sistema:{" "}
              <strong className="text-[#0077E6]">{formatBRL(current.current_balance)}</strong>
            </div>
            <form onSubmit={handleCloseRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Valor contado na conferência (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={countedBalance}
                  onChange={(e) => setCountedBalance(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                {diffPreview !== null && (
                  <p
                    className={`text-xs font-bold mt-1 ${
                      diffPreview === 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    Diferença: {formatBRL(diffPreview)}{" "}
                    {diffPreview === 0
                      ? "(Caixa batido!)"
                      : diffPreview > 0
                      ? "(Sobra)"
                      : "(Falta)"}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações do fechamento
                </label>
                <textarea
                  rows={2}
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCloseOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
                >
                  Confirmar Fechamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
