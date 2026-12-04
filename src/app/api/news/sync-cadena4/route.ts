import { NextResponse } from "next/server";
import { syncCadena4News } from "@/lib/news/cadena4Sync";
import { assertAdminOrInternalAuth } from "@/lib/securityHardening";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 30;

export async function GET() {
  const result = await syncCadena4News();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}

export async function POST(req: Request) {
  const denied = await assertAdminOrInternalAuth(req);
  if (denied) return denied;
  const result = await syncCadena4News();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
