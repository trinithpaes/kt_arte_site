import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KT.artes — Personalizados & Serviços Gráficos",
  description:
    "Loja virtual e sistema de gestão KT.artes: produtos personalizados, papelaria criativa, serviços gráficos e produção sob encomenda.",
  icons: {
    icon: "/logo-kt-artes.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased selection:bg-[#ec2d94]/20 selection:text-[#0a143b]">
        {children}
      </body>
    </html>
  );
}
