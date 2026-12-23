import { NextResponse } from "next/server";

import { createSupabaseAdminClient } from "@/monitoramento/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "backend_not_configured" }, { status: 503 });
  }

  const { error } = await admin
    .from("cadastro_unico_records")
    .select("id", { count: "exact", head: true })
    .limit(1);

  if (error) {
    return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  }

  return NextResponse.json({ ok: true, service: "cadastro-unico-integration" }, {
    headers: { "Cache-Control": "no-store" },
  });
}

function isAuthorized(request: Request) {
  const configured = process.env.CADUNICO_INTEGRATION_TOKEN;
  const received = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  return Boolean(configured && received && received === configured);
}
