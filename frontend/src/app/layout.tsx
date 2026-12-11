import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://kt-artes.vercel.app"),
  title: "KT.artes — Personalizados & Serviços Gráficos",
  description:
    "Produtos personalizados, papelaria criativa, serviços gráficos e produção sob encomenda com acabamento artesanal. Monte seu pedido e envie direto pelo WhatsApp!",
  icons: {
    icon: "/logo-kt-artes.png",
    apple: "/logo-kt-artes.png",
  },
  openGraph: {
    title: "KT.artes — Personalizados & Serviços Gráficos",
    description:
      "Produtos personalizados, papelaria criativa e serviços gráficos sob encomenda. Veja nosso catálogo e peça pelo WhatsApp.",
    type: "website",
    locale: "pt_BR",
    siteName: "KT.artes",
    images: [
      {
        url: "/logo-kt-artes.png",
        alt: "KT.artes — Personalizados & Serviços Gráficos",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "KT.artes — Personalizados & Serviços Gráficos",
    description:
      "Produtos personalizados, papelaria criativa e serviços gráficos sob encomenda.",
    images: ["/logo-kt-artes.png"],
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
