"use client";

import dynamic from "next/dynamic";
import React from "react";

const MotivosNavidadStudio = dynamic(
  () => import("@/components/Holiday/MotivosNavidadStudio"),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto flex min-h-[60vh] max-w-4xl flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
        <p className="text-sm font-semibold text-amber-200">
          Cargando Estudio Navideño 9:16...
        </p>
      </div>
    ),
  }
);

export default function MotivosNavidadClientLoader() {
  return <MotivosNavidadStudio />;
}
