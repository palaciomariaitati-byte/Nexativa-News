import { NextRequest, NextResponse } from "next/server";
import { getStaffRole } from "@/app/admin/actions";
import supabaseAdmin from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const { data, error } = await supabaseAdmin
      .from("video_queue")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ ok: true, videos: [] });
    }
    return NextResponse.json({ ok: true, videos: data || [] });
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
