export function formatBRL(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "R$ 0,00";
  return num.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatBRLInput(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "0,00";
  return num.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parseBRLInput(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, "").trim();
  if (!cleaned) return 0;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function sanitizeBRLTyping(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  // Evita zeros à esquerda desnecessários como "013" (preservando "0,50" e "0.50")
  if (/^0\d/.test(cleaned)) {
    return cleaned.replace(/^0+(?=\d)/, "");
  }
  return cleaned;
}

export function formatQty(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "0";
  return num.toLocaleString("pt-BR", {
    maximumFractionDigits: 3,
  });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  return date.toLocaleDateString("pt-BR");
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const PAYMENT_LABELS: Record<string, string> = {
  pix: "PIX",
  cash: "Dinheiro",
  credit_card: "Cartão de Crédito",
  debit_card: "Cartão de Débito",
  transfer: "Transferência",
  other: "Outro",
};

export const CHANNEL_LABELS: Record<string, string> = {
  in_person: "Presencial",
  whatsapp: "WhatsApp",
  quote: "Orçamento",
};

export const QUOTE_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft: { label: "Rascunho", color: "bg-slate-100 text-slate-700" },
  sent: { label: "Enviado", color: "bg-sky-100 text-sky-700" },
  approved: { label: "Aprovado", color: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "Recusado", color: "bg-rose-100 text-rose-700" },
  converted: { label: "Convertido", color: "bg-purple-100 text-purple-700" },
};

export const SALE_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  paid: { label: "Quitada", color: "bg-emerald-100 text-emerald-700" },
  partial: { label: "Parcial (Sinal)", color: "bg-sky-100 text-sky-800" },
  pending: { label: "Pendente", color: "bg-amber-100 text-amber-800" },
  cancelled: { label: "Cancelada", color: "bg-rose-100 text-rose-700" },
};

export const PRODUCTION_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: "Pendente", color: "bg-amber-100 text-amber-800" },
  in_production: { label: "Em Produção", color: "bg-sky-100 text-sky-700" },
  finished: { label: "Finalizado", color: "bg-emerald-100 text-emerald-700" },
  delivered: { label: "Entregue", color: "bg-purple-100 text-purple-700" },
  cancelled: { label: "Cancelado", color: "bg-rose-100 text-rose-700" },
};

export const STOCK_MOVEMENT_LABELS: Record<string, { label: string; color: string }> = {
  entry: { label: "Entrada", color: "bg-emerald-100 text-emerald-700" },
  exit: { label: "Saída", color: "bg-rose-100 text-rose-700" },
  production_consumption: { label: "Consumo Produção", color: "bg-amber-100 text-amber-800" },
  adjustment_in: { label: "Ajuste (+)", color: "bg-sky-100 text-sky-700" },
  adjustment_out: { label: "Ajuste (-)", color: "bg-orange-100 text-orange-800" },
};
