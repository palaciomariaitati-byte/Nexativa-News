import { NextResponse } from "next/server";
import { getDailyBriefData } from "@/lib/dailyBrief";

export const revalidate = 1800;

export async function GET() {
  const data = await getDailyBriefData();
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=600",
    },
  });
}
