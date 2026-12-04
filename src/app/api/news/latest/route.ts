import { NextResponse } from "next/server";
import supabaseAdmin from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number.parseInt(searchParams.get("limit") || "10", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 30) : 10;

    const rawHours = Number.parseInt(searchParams.get("hours") || "0", 10);
    let query = supabaseAdmin
      .from("articles")
      .select("id, title, excerpt, image_url, category, created_at, external_url")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (Number.isFinite(rawHours) && rawHours > 0) {
      const cutoffIso = new Date(Date.now() - rawHours * 60 * 60 * 1000).toISOString();
      query = query.gte("created_at", cutoffIso);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message, articles: [] },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      count: data?.length || 0,
      articles: data || [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado";
    return NextResponse.json(
      { ok: false, error: message, articles: [] },
      { status: 500 }
    );
  }
}
