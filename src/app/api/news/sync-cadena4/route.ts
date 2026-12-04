import { NextResponse } from "next/server";
import { syncCadena4News } from "@/lib/news/cadena4Sync";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 30;

export async function GET() {
  const result = await syncCadena4News();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}

export async function POST() {
  const result = await syncCadena4News();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
