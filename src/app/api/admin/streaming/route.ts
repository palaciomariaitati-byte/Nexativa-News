import { NextRequest, NextResponse } from "next/server";
import { getStaffRole } from "@/app/admin/actions";
import supabaseAdmin from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_CADENA4_RADIO_URL = "https://ohradio.cc/cp/widgets/player/dj/?p=9402";
const DEFAULT_CADENA4_RADIO_NAME = "Cadena 4 • FM En Vivo";

function detectVideoType(url: string): "youtube" | "twitch" | "custom" {
  const lower = (url || "").toLowerCase();
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "youtube";
  if (lower.includes("twitch.tv")) return "twitch";
  return "custom";
}

export async function GET() {
  const role = await getStaffRole();
  if (!role) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  try {
    const [{ data: videos }, { data: settingsRows }] = await Promise.all([
      supabaseAdmin
        .from("video_queue")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
      supabaseAdmin
        .from("settings")
        .select("key, value")
        .in("key", ["radio_url", "radio_name"]),
    ]);

    const radioUrlRow = (settingsRows || []).find((r: any) => r.key === "radio_url");
    const radioNameRow = (settingsRows || []).find((r: any) => r.key === "radio_name");

    return NextResponse.json({
      ok: true,
      videos: videos || [],
      radioUrl: radioUrlRow?.value || DEFAULT_CADENA4_RADIO_URL,
      radioName: radioNameRow?.value || DEFAULT_CADENA4_RADIO_NAME,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error cargando videos" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const role = await getStaffRole();
  if (!role) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || "publish_live");

    if (action === "publish_live") {
      const title = String(body.title || "").trim();
      const videoUrl = String(body.video_url || body.url || "").trim();
      if (!title || !videoUrl) {
        return NextResponse.json(
          { ok: false, error: "Título y enlace (YouTube, Twitch o Stream) son obligatorios." },
          { status: 400 }
        );
      }

      // Pasar cualquier video actualmente playing a queued
      await supabaseAdmin
        .from("video_queue")
        .update({ status: "queued" })
        .eq("status", "playing");

      const { data, error } = await supabaseAdmin
        .from("video_queue")
        .insert([
          {
            title,
            video_url: videoUrl,
            type: detectVideoType(videoUrl),
            status: "playing",
            position: 0,
          },
        ])
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }

      return NextResponse.json({ ok: true, video: data });
    }

    if (action === "set_playing" && body.id) {
      await supabaseAdmin.from("video_queue").update({ status: "queued" }).eq("status", "playing");
      await supabaseAdmin.from("video_queue").update({ status: "playing" }).eq("id", body.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "save_radio") {
      const radioUrl = String(body.radioUrl || body.radio_url || "").trim() || DEFAULT_CADENA4_RADIO_URL;
      const radioName = String(body.radioName || body.radio_name || "").trim() || DEFAULT_CADENA4_RADIO_NAME;

      await supabaseAdmin.from("settings").upsert(
        [
          { key: "radio_url", value: radioUrl },
          { key: "radio_name", value: radioName },
        ],
        { onConflict: "key" }
      );

      return NextResponse.json({ ok: true, radioUrl, radioName });
    }

    if (action === "delete" && body.id) {
      await supabaseAdmin.from("video_queue").delete().eq("id", body.id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Acción no reconocida." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error gestionando streaming" },
      { status: 500 }
    );
  }
}
