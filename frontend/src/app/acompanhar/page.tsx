import type { Metadata } from "next";
import OrderTrackerClient from "@/components/OrderTrackerClient";

export const metadata: Metadata = {
  title: "Acompanhar Pedido | KT.artes",
  description:
    "Consulte o andamento da produção do seu produto personalizado na KT.artes em tempo real.",
};

interface PageProps {
  searchParams: Promise<{ codigo?: string }>;
}

export default async function TrackOrderPage({ searchParams }: PageProps) {
  const { codigo } = await searchParams;
  return <OrderTrackerClient initialCode={codigo || ""} />;
}
