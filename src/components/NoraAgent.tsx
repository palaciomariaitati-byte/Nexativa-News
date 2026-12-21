"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type {
  NoraAction,
  NoraResultItem,
  NoraSessionState,
  NoraSubAgentId,
} from "@/lib/nora/soulEngine";

interface ChatMessage {
  id: string;
  role: "user" | "nora";
  content: string;
  agent?: NoraSubAgentId;
  actions?: NoraAction[];
  items?: NoraResultItem[];
}

interface StoredNoraSession {
  messages: ChatMessage[];
  state: NoraSessionState;
}

const SESSION_STORAGE_KEY = "nora_portal_session_v1";
const PILL_DISMISSED_KEY = "nora_pill_dismissed_v1";

const INITIAL_ACTIONS: NoraAction[] = [
  { id: "init-market", label: "🛍️ Tiendas y productos", type: "navigate", href: "/market", variant: "primary" },
  { id: "init-inmuebles", label: "🏡 Alquileres", type: "navigate", href: "/guia/inmuebles", variant: "secondary" },
  { id: "init-oficios", label: "🛠️ Oficios y empleos", type: "navigate", href: "/empleos", variant: "secondary" },
  { id: "init-clasif", label: "🏷️ Clasificados", type: "navigate", href: "/clasificados", variant: "secondary" },
  { id: "init-news", label: "📰 Noticias", type: "navigate", href: "/noticias", variant: "secondary" },
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: "welcome_nora",
    role: "nora",
    agent: "concierge",
    content:
      "¡Hola! Soy Nora 😊 Qué gusto verte por acá. Contame qué estás buscando hoy en Ituzaingó o elegí directo una sección:",
    actions: INITIAL_ACTIONS,
    items: [],
  };
}

import {
  NORA_AVATAR_DEFAULT,
  NORA_AVATAR_XMAS,
  useHolidayToggle,
} from "@/components/Holiday/HolidayFestiveBanner";

export default function NoraAgent() {
  const { active: isHolidayActive } = useHolidayToggle();
  const noraAvatarSrc = isHolidayActive ? NORA_AVATAR_XMAS : NORA_AVATAR_DEFAULT;
  const pathname = usePathname();
  const router = useRouter();

  // Siempre inicia minimizada en la esquina inferior derecha sin invadir la lectura
  const [isOpen, setIsOpen] = useState(false);
  const [showPill, setShowPill] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([createWelcomeMessage()]);
  const [sessionState, setSessionState] = useState<NoraSessionState>({
    turnCount: 0,
    askedClarification: false,
    askedTopics: [],
  });
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isExcludedPage =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/dashboard");

  // Cargar historial y control de turnos desde sessionStorage
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const dismissed = sessionStorage.getItem(PILL_DISMISSED_KEY);
      if (dismissed === "true") {
        setShowPill(false);
      }

      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed: StoredNoraSession = JSON.parse(raw);
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          setMessages(parsed.messages);
        }
        if (parsed.state) {
          setSessionState({
            turnCount: Number(parsed.state.turnCount || 0),
            askedClarification: Boolean(parsed.state.askedClarification),
            askedTopics: Array.isArray(parsed.state.askedTopics) ? parsed.state.askedTopics : [],
            lastAgent: parsed.state.lastAgent,
          });
        }
      }
    } catch {}

    const handleCustomOpen = () => setIsOpen(true);
    window.addEventListener("open-nora-chat", handleCustomOpen);
    return () => {
      window.removeEventListener("open-nora-chat", handleCustomOpen);
    };
  }, []);

  // Persistir historial y estado anti-bucle en sessionStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const payload: StoredNoraSession = {
        messages: messages.slice(-24),
        state: sessionState,
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }, [messages, sessionState]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isTyping, isOpen]);

  if (isExcludedPage) {
    return null;
  }

  const handleDismissPill = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowPill(false);
    try {
      sessionStorage.setItem(PILL_DISMISSED_KEY, "true");
    } catch {}
  };

  const handleResetSession = () => {
    const freshMsg = createWelcomeMessage();
    const freshState: NoraSessionState = {
      turnCount: 0,
      askedClarification: false,
      askedTopics: [],
    };
    setMessages([freshMsg]);
    setSessionState(freshState);
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {}
  };

  const handleExecuteAction = (action: NoraAction) => {
    if (action.type === "whatsapp") {
      window.open(action.href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(action.href);
    // En móviles minimizamos tras navegar para no tapar la nueva sección
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setIsOpen(false);
    }
  };

  const handleNavigateItem = (href?: string) => {
    if (!href) return;
    router.push(href);
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setIsOpen(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isTyping) return;

    setInput("");
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    const nextTurnState: NoraSessionState = {
      ...sessionState,
      turnCount: sessionState.turnCount + 1,
    };

    try {
      const res = await fetch("/api/nora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          currentPath: pathname || "/",
          sessionState: nextTurnState,
        }),
      });

      const data = await res.json();
      const updatedTopics = [...nextTurnState.askedTopics];
      if (data.clarificationKey && !updatedTopics.includes(data.clarificationKey)) {
        updatedTopics.push(data.clarificationKey);
      }

      setSessionState({
        turnCount: nextTurnState.turnCount,
        askedClarification: Boolean(nextTurnState.askedClarification || data.askedClarification),
        askedTopics: updatedTopics,
        lastAgent: data.agent || nextTurnState.lastAgent,
      });

      const noraReply: ChatMessage = {
        id: `n_${Date.now()}`,
        role: "nora",
        content:
          data.reply ||
          "Acá tenés los accesos directos del portal para encontrar lo que buscás en Ituzaingó:",
        agent: data.agent,
        actions: Array.isArray(data.actions) ? data.actions : [],
        items: Array.isArray(data.items) ? data.items : [],
      };

      setMessages((prev) => [...prev, noraReply]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "nora",
          content:
            "Se me trabó un segundito la conexión 😅 Pero podés entrar directo a cualquiera de nuestras secciones o escribirnos por WhatsApp:",
          actions: [
            { id: "fb-m", label: "🛍️ Ver Nora Market", type: "navigate", href: "/market", variant: "primary" },
            { id: "fb-i", label: "🏡 Alquileres", type: "navigate", href: "/guia/inmuebles", variant: "secondary" },
            {
              id: "fb-w",
              label: "💬 WhatsApp de Nora",
              type: "whatsapp",
              href: "https://wa.me/5493786611250",
              variant: "whatsapp",
            },
          ],
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <>
      {/* Ventana de Chat de Nora (solo se abre por clic del usuario) */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Asistente Nora de Nexativa News"
          className="fixed bottom-20 sm:bottom-24 right-3 sm:right-6 z-50 w-[calc(100vw-24px)] sm:w-[390px] max-h-[72vh] sm:max-h-[540px] rounded-2xl border border-amber-500/30 bg-[#0b1018]/98 backdrop-blur-xl shadow-2xl shadow-black/80 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#e5b242] to-amber-500 px-4 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-full border-2 border-white/70 overflow-hidden bg-slate-900 shrink-0">
                <img
                  src={noraAvatarSrc}
                  alt="Nora"
                  className="w-full h-full object-cover object-top"
                  onError={(e) => {
                    if (e.currentTarget.src.includes("nora-avatar-navidad.png")) {
                      e.currentTarget.src = NORA_AVATAR_DEFAULT;
                    } else {
                      e.currentTarget.style.display = "none";
                    }
                  }}
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#e5b242]" />
              </div>
              <div>
                <h3 className="font-serif font-black text-slate-950 text-base leading-tight">
                  Nora
                </h3>
                <p className="text-[11px] font-bold text-slate-900/80 leading-tight">
                  Tu guía en Ituzaingó • En línea
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetSession}
                title="Reiniciar charla"
                aria-label="Reiniciar conversación"
                className="p-1.5 rounded-full bg-black/10 hover:bg-black/20 text-slate-950 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimizar chat de Nora"
                className="p-1.5 rounded-full bg-black/10 hover:bg-black/20 text-slate-950 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mensajes */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 scroll-smooth">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                    msg.role === "user"
                      ? "bg-[#e5b242] text-slate-950 font-semibold rounded-br-sm"
                      : "bg-[#131a26] border border-white/10 text-slate-100 rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.content}</p>

                  {/* Resultados reales encontrados */}
                  {msg.items && msg.items.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {msg.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl bg-[#0a0e14] border border-white/10 p-2.5 space-y-1.5 hover:border-amber-500/40 transition"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {item.badge && (
                                <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-400 block">
                                  {item.badge}
                                </span>
                              )}
                              <p className="font-bold text-xs text-white line-clamp-1">
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p className="text-[11px] text-slate-400 line-clamp-1">
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                            {item.price && (
                              <span className="text-xs font-mono font-black text-[#e5b242] shrink-0">
                                {item.price}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            {item.href && (
                              <button
                                type="button"
                                onClick={() => handleNavigateItem(item.href)}
                                className="flex-1 py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-[#e5b242] hover:text-slate-950 text-[11px] font-bold text-white flex items-center justify-center gap-1 transition cursor-pointer"
                              >
                                <span>Ir a ver</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            )}
                            {item.whatsappHref && (
                              <a
                                href={item.whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="py-1.5 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 transition"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Acciones ejecutables en 1 clic */}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.actions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => handleExecuteAction(act)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                            act.variant === "whatsapp"
                              ? "bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40"
                              : act.variant === "primary"
                              ? "bg-[#e5b242] hover:bg-amber-400 text-slate-950"
                              : "bg-white/10 hover:bg-white/20 text-slate-100 border border-white/10"
                          }`}
                        >
                          <span>{act.label}</span>
                          {act.type === "whatsapp" ? (
                            <MessageCircle className="w-3 h-3" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-[#131a26] border border-white/10 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#e5b242] animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#e5b242] animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#e5b242] animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSend}
            className="p-3 border-t border-white/10 bg-[#080c12] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej: busco chipá, alquiler, plomero..."
              aria-label="Escribí tu consulta para Nora"
              className="flex-1 bg-white/5 border border-white/10 rounded-full px-4 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#e5b242]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              aria-label="Enviar mensaje"
              className="p-2.5 rounded-full bg-[#e5b242] hover:bg-amber-400 disabled:opacity-40 text-slate-950 transition cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Botón flotante minimizado en esquina inferior derecha */}
      {!isOpen && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-40 flex flex-row-reverse items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            title="¿Buscás tiendas, alquileres, oficios o noticias? Hablá con Nora"
            aria-label="Abrir asistente Nora"
            className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full p-0.5 bg-gradient-to-tr from-[#e5b242] via-amber-500 to-cyan-500 shadow-2xl shadow-black/70 hover:scale-105 active:scale-95 transition-all flex items-center justify-center overflow-hidden border-2 border-white/60 cursor-pointer shrink-0"
          >
            <img
              src={noraAvatarSrc}
              alt="Nora"
              className="w-full h-full object-cover object-top rounded-full"
              onError={(e) => {
                if (e.currentTarget.src.includes("nora-avatar-navidad.png")) {
                  e.currentTarget.src = NORA_AVATAR_DEFAULT;
                } else {
                  e.currentTarget.style.display = "none";
                }
              }}
            />
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-slate-950 rounded-full" />
          </button>

          {showPill && (
            <div
              onClick={() => setIsOpen(true)}
              className="hidden sm:flex items-center gap-2 bg-slate-950/95 hover:bg-slate-900 border border-amber-500/35 hover:border-amber-400/60 py-2 px-3.5 rounded-2xl shadow-xl backdrop-blur-md cursor-pointer transition-all max-w-[260px]"
            >
              <div className="flex flex-col text-left">
                <span className="text-[11px] font-black text-[#e5b242] flex items-center gap-1 leading-tight">
                  <Sparkles className="w-3 h-3" />
                  <span>¡Hola! Soy Nora 👋</span>
                </span>
                <span className="text-[11px] text-slate-200 font-medium leading-tight mt-0.5">
                  ¿Buscás algo en Ituzaingó? Te guío en 1 clic.
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismissPill}
                aria-label="Ocultar aviso"
                className="text-slate-500 hover:text-slate-300 p-1 rounded-full hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
