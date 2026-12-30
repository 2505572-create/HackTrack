import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runAllEnabledSources } from "@/lib/ingestion";

async function handler(req: Request) {
  const authHeader = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  const user = await getCurrentUser();
  const authorizedByCron = Boolean(secret && authHeader === `Bearer ${secret}`);
  const authorizedByAdmin = user?.role === "ADMIN";

  if (!authorizedByCron && !authorizedByAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runAllEnabledSources();
  return NextResponse.json({ ok: true, ...result });
}

export const GET = handler;
export const POST = handler;
