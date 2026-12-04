import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Cpu, Lock, Mail, Scale, ShieldCheck, Store } from "lucide-react";

export const metadata: Metadata = {
  title: "Cumplimiento Legal y Transparencia IA | Nexativa News & Nora IA",
  description:
    "Compendio normativo argentino de Nexativa News y Ecosistema Nora IA: Ley 11.723 (Derecho de Cita), Ley 25.326 (Datos Personales / AAIP), Ley 24.240 (Defensa del Consumidor / DNU 274/2019) y Transparencia Algorítmica.",
  alternates: {
    canonical: "/legal",
  },
};

export default function LegalCompliancePage() {
  return (
    <div className="min-h-screen bg-[#070b11] text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="space-y-3 border-b border-white/10 pb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400 hover:text-amber-300"
          >
            ← Volver a Nexativa News
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ml-3">
            <Scale className="w-3.5 h-3.5" />
            <span>República Argentina · Fe Pública Editorial</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-black text-white tracking-tight">
            Cumplimiento Normativo & Transparencia IA
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Políticas oficiales de Nexativa News y el ecosistema <strong>Nora IA</strong> (<em>Nora Market</em>, <em>Nora Oficios</em>, <em>Nora Alquila</em>, <em>Guía Comercial</em> y canales oficiales) desarrollados por <strong>Nexora One Engine</strong> en Ituzaingó, Corrientes, Argentina.
          </p>
        </header>

        <section className="rounded-2xl border border-white/10 bg-[#0d141e] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#e5b242]">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-lg font-bold text-white">
              1. Propiedad Intelectual y Derecho de Cita Informativa (Ley 11.723 · Art. 28)
            </h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Todas las noticias agregadas o referenciadas en el portal web, Canal Oficial de WhatsApp, señales TV Flash y Hub de Redes Sociales respetan estrictamente el <strong>Artículo 28 de la Ley 11.723</strong> de Propiedad Intelectual:
          </p>
          <ul className="list-disc pl-5 text-xs sm:text-sm text-slate-300 space-y-1.5">
            <li>Se difunde únicamente el <strong>titular informativo</strong> y una <strong>síntesis breve de hasta 180 caracteres</strong>, sin reproducir textos íntegros protegidos de terceros.</li>
            <li>Cada pieza exhibe atribución visible e inequívoca (<code>Fuente: &lt;Medio Original&gt; • Vía Nexativa News</code>) y enlace directo hacia la fuente o nota de origen.</li>
            <li>Todo medio o autor puede solicitar aclaración, rectificación o remoción inmediata escribiendo a{" "}
              <a href="mailto:nexoraone@nexativanews.com.ar" className="text-amber-300 underline">
                nexoraone@nexativanews.com.ar
              </a>.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0d141e] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-emerald-400">
            <Lock className="w-5 h-5" />
            <h2 className="text-lg font-bold text-white">
              2. Protección de Datos Personales (Ley 25.326 · Disposición AAIP)
            </h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Conforme la <strong>Ley 25.326</strong> de Protección de Datos Personales y disposiciones de la Agencia de Acceso a la Información Pública (AAIP):
          </p>
          <ul className="list-disc pl-5 text-xs sm:text-sm text-slate-300 space-y-1.5">
            <li>Los datos comerciales y teléfonos publicados en la Guía, Nora Market, Nora Oficios o Nora Alquila se incorporan exclusivamente mediando <strong>consentimiento expreso e informado</strong> del titular o anunciante al registrarse o publicar vía WhatsApp/Web.</li>
            <li>No se exhiben teléfonos particulares sin autorización previa ni se comercializan bases de datos con terceros.</li>
            <li>En grupos y canales de WhatsApp se respeta estrictamente el esquema de suscripción voluntaria (<em>opt-in</em>) y baja inmediata (<em>opt-out</em> mediante palabra clave <code>BAJA</code> o toma de control humano).</li>
            <li>El titular puede ejercer en cualquier momento sus derechos de <strong>Acceso, Rectificación, Actualización o Supresión (ARCO)</strong> de forma gratuita escribiendo a{" "}
              <a href="mailto:nexoraone@nexativanews.com.ar" className="text-emerald-300 underline">
                nexoraone@nexativanews.com.ar
              </a>.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0d141e] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-sky-400">
            <Store className="w-5 h-5" />
            <h2 className="text-lg font-bold text-white">
              3. Defensa del Consumidor y Lealtad Comercial (Ley 24.240 · DNU 274/2019)
            </h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            <strong>Nexativa News / Nora Market / Nora Oficios / Nora Alquila</strong> operan exclusivamente como <strong>plataforma tecnológica de intermediación, vidriera y difusión comunitaria</strong>. En cumplimiento de la Ley 24.240 y del Decreto de Lealtad Comercial 274/2019:
          </p>
          <ul className="list-disc pl-5 text-xs sm:text-sm text-slate-300 space-y-1.5">
            <li>Nexativa News no vende productos propios, no intermedia cobranzas directas ni garantiza stocks, garantías legales ni condiciones contractuales pactadas entre partes.</li>
            <li>Cada comercio, prestador de oficios, locador o anunciante es <strong>único y exclusivo responsable</strong> por la veracidad de los precios publicados en moneda de curso legal, disponibilidad de stock, habilitaciones municipales/fiscales, calidad, entrega y cumplimiento tributario.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0d141e] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-cyan-300">
            <Cpu className="w-5 h-5" />
            <h2 className="text-lg font-bold text-white">
              4. Transparencia Algorítmica e Inteligencia Artificial (Nora IA)
            </h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            El asistente <strong>Nora IA</strong> colabora en la clasificación temática, síntesis informativa, redacción preliminar de clasificados y generación de piezas gráficas/audiovisuales con supervisión humana operativa (aprobación manual previa en publicaciones grupales y control editorial). Los indicadores económicos y resúmenes automatizados revisten carácter estrictamente orientativo.
          </p>
        </section>

        <footer className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 space-y-1">
              <p className="font-bold text-white">Canal Oficial de Contacto, Baja y Rectificación</p>
              <p>Ituzaingó, Provincia de Corrientes, República Argentina.</p>
            </div>
          </div>
          <a
            href="mailto:nexoraone@nexativanews.com.ar?subject=Solicitud%20Legal%20%2F%20Ley%2025.326%20%2F%20Ley%2011.723"
            className="inline-flex items-center gap-2 rounded-xl bg-[#e5b242] hover:bg-amber-300 text-slate-950 font-bold text-xs px-4 py-2.5 shrink-0 transition"
          >
            <Mail className="w-4 h-4" />
            <span>nexoraone@nexativanews.com.ar</span>
          </a>
        </footer>
      </div>
    </div>
  );
}
