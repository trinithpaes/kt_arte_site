"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { resolveImageUrl } from "@/lib/api";

interface ProductGalleryProps {
  images: string[];
  alt: string;
  compact?: boolean;
}

export default function ProductGallery({
  images,
  alt,
  compact = false,
}: ProductGalleryProps) {
  const resolvedImages = useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const raw of images) {
      const url = resolveImageUrl(raw);
      if (url && !seen.has(url)) {
        seen.add(url);
        out.push(url);
      }
    }
    return out;
  }, [images]);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [resolvedImages.join("|")]);

  const total = resolvedImages.length;
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;
  const activeUrl = resolvedImages[safeIndex] || null;

  function goPrev() {
    if (total <= 1) return;
    setActiveIndex((idx) => (idx - 1 + total) % total);
  }

  function goNext() {
    if (total <= 1) return;
    setActiveIndex((idx) => (idx + 1) % total);
  }

  if (!activeUrl) {
    return (
      <div className="w-full h-full flex items-center justify-center py-10">
        <img
          src="/logo-kt-artes.png"
          alt="KT.artes"
          className="h-20 w-auto opacity-85"
        />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center gap-3">
      {/* Foto principal sem cortes */}
      <div className="relative w-full flex items-center justify-center">
        <img
          src={activeUrl}
          alt={`${alt} — foto ${safeIndex + 1}`}
          className={`w-full object-contain rounded-2xl ${
            compact
              ? "max-h-[30vh] md:max-h-[64vh]"
              : "max-h-[460px] sm:max-h-[520px]"
          }`}
        />

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Foto anterior"
              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white text-[#0A143B] shadow-md border border-slate-200/80 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Próxima foto"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white text-[#0A143B] shadow-md border border-slate-200/80 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="absolute bottom-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#0A143B]/85 text-[11px] font-bold text-white backdrop-blur-xs">
              {safeIndex + 1} / {total}
            </span>
          </>
        )}
      </div>

      {/* Miniaturas clicáveis */}
      {total > 1 && (
        <div className="w-full flex items-center justify-center gap-2 overflow-x-auto pb-0.5">
          {resolvedImages.map((url, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Ver foto ${idx + 1}`}
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white p-1 shrink-0 border-2 transition cursor-pointer overflow-hidden ${
                  isActive
                    ? "border-[#0095FF] ring-2 ring-[#0095FF]/25 shadow-xs"
                    : "border-slate-200 opacity-75 hover:opacity-100 hover:border-slate-300"
                }`}
              >
                <img
                  src={url}
                  alt={`${alt} miniatura ${idx + 1}`}
                  className="w-full h-full object-contain rounded-lg"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
