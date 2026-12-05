"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Boxes,
  FileText,
  Hammer,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { apiFetch, clearToken, getToken } from "@/lib/api";
import type { User } from "@/types";

const NAV_GROUPS = [
  {
    label: "Operação",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/orcamentos", label: "Orçamentos", icon: FileText },
      { href: "/admin/vendas", label: "Vendas", icon: ShoppingCart },
      { href: "/admin/producao", label: "Produção", icon: Hammer },
      { href: "/admin/caixa", label: "Caixa", icon: Wallet },
    ],
  },
  {
    label: "Catálogo & Estoque",
    items: [
      { href: "/admin/materiais", label: "Matérias-Primas", icon: Boxes },
      { href: "/admin/produtos", label: "Produtos (Loja)", icon: Package },
      { href: "/admin/clientes", label: "Clientes", icon: Users },
      { href: "/admin/fornecedores", label: "Fornecedores", icon: Truck },
    ],
  },
  {
    label: "Gestão",
    items: [
      { href: "/admin/relatorios", label: "Relatórios", icon: BarChart3 },
      { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginPage) {
      setChecking(false);
      return;
    }

    const token = getToken();
    if (!token) {
      router.replace("/admin/login");
      return;
    }

    let active = true;
    apiFetch<User>("/api/v1/auth/me")
      .then((me) => {
        if (active) {
          setUser(me);
          setChecking(false);
        }
      })
      .catch(() => {
        if (active) {
          clearToken();
          router.replace("/admin/login");
        }
      });

    return () => {
      active = false;
    };
  }, [isLoginPage, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center kt-hero-bg">
        <div className="text-center space-y-3">
          <img
            src="/logo-kt-artes.png"
            alt="KT.artes"
            width={160}
            height={56}
            className="h-14 w-auto mx-auto animate-pulse"
          />
          <p className="text-sm text-slate-300">Carregando painel KT.artes...</p>
        </div>
      </div>
    );
  }

  function handleLogout() {
    clearToken();
    router.replace("/admin/login");
  }

  function renderNav(onClickItem?: () => void) {
    return (
      <nav className="flex-1 p-3.5 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400/80">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClickItem}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                      active
                        ? "kt-gradient text-white shadow-md shadow-[#0095FF]/20"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F6F8FC] text-[#0B1437]">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#0A143B] text-slate-200 shrink-0 border-r border-white/10">
        <div className="h-1 w-full kt-gradient" />
        <div className="h-18 px-5 flex items-center justify-center border-b border-white/10">
          <Link href="/admin" className="block">
            <img
              src="/logo-kt-artes.png"
              alt="KT.artes"
              width={132}
              height={44}
              className="h-11 w-auto object-contain drop-shadow-[0_4px_12px_rgba(0,149,255,0.3)]"
            />
          </Link>
        </div>

        {renderNav()}

        <div className="p-3.5 border-t border-white/10 space-y-2.5 bg-[#070E2B]/60">
          <Link
            href="/"
            className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#4BE1FF] bg-white/5 hover:bg-white/10 border border-white/10 transition"
          >
            <Store className="w-4 h-4" />
            Abrir Loja Virtual
          </Link>
          <div className="px-2 py-1 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {user?.name || "Administrador"}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sair"
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#FF79C6] hover:bg-white/10 cursor-pointer transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-[#070E2B]/70 backdrop-blur-xs">
          <aside className="w-64 bg-[#0A143B] text-slate-200 flex flex-col h-full">
            <div className="h-1 w-full kt-gradient" />
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <img src="/logo-kt-artes.png" alt="KT.artes" className="h-9 w-auto" />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNav(() => setMobileMenuOpen(false))}
            <div className="p-3 border-t border-white/10 space-y-2">
              <Link
                href="/"
                className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#4BE1FF]"
              >
                <Store className="w-4 h-4" /> Ver Loja Virtual
              </Link>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#FF79C6]"
              >
                <LogOut className="w-4 h-4" /> Sair
              </button>
            </div>
          </aside>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-15 bg-[#0A143B] text-white px-4 flex items-center justify-between sticky top-0 z-20 shadow-md">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white"
          >
            <Menu className="w-5 h-5" />
          </button>
          <img src="/logo-kt-artes.png" alt="KT.artes" className="h-8 w-auto" />
          <Link href="/" className="text-xs font-bold text-[#4BE1FF]">
            Loja
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
