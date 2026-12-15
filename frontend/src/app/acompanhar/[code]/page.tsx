import type { Metadata } from "next";
import OrderTrackerClient from "@/components/OrderTrackerClient";

interface PageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  const clean = decodeURIComponent(code).toUpperCase();
  return {
    title: `Pedido ${clean} — Acompanhamento | KT.artes`,
    description: `Acompanhe o status da produção do pedido ${clean} na KT.artes.`,
  };
}

export default async function TrackOrderByCodePage({ params }: PageProps) {
  const { code } = await params;
  return <OrderTrackerClient initialCode={decodeURIComponent(code)} />;
}
