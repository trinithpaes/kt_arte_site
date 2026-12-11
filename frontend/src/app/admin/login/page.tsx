"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowLeft, Eye, EyeOff, Lock, LogIn, Mail } from "lucide-react";
import { apiFetch, setToken } from "@/lib/api";
import type { User } from "@/types";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ access_token: string; user: User }>(
        "/api/v1/auth/login",
        {
          method: "POST",
          auth: false,
          body: JSON.stringify({ email, password }),
        }
      );
      setToken(data.access_token);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao efetuar login.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen kt-hero-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl p-[1.5px] kt-gradient shadow-2xl shadow-black/40">
        <div className="bg-white rounded-3xl p-8">
          <div className="text-center mb-7">
            <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-[#0A143B] shadow-lg mb-4">
              <img
                src="/logo-kt-artes.png"
                alt="KT.artes"
                width={160}
                height={56}
                className="h-14 w-auto object-contain"
              />
            </div>
            <h1 className="text-2xl font-extrabold text-[#0B1437]">
              Painel Administrativo
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Gestão completa de pedidos, estoque, vendas e caixa
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                E-mail do administrador
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF] focus:ring-2 focus:ring-[#0095FF]/15"
                  placeholder="seu-email@exemplo.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0095FF] focus:ring-2 focus:ring-[#0095FF]/15"
                  placeholder="Digite sua senha"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl kt-gradient kt-gradient-hover disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#0095FF]/20 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {loading ? "Entrando..." : "Entrar no Painel"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center text-xs text-slate-500">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 hover:text-[#0077E6] font-semibold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para a Loja Virtual
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
