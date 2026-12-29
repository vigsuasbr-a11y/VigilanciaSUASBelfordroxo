import { NextResponse } from "next/server";

import { getSessionContext } from "@/monitoramento/lib/auth/session";
import { createSupabaseAdminClient } from "@/monitoramento/lib/supabase/admin";

export const dynamic = "force-dynamic";

type CadastroRecord = {
  attended_at: string;
  unit_name: string;
  procedure_code: string;
  benefit_status: string;
  single_person_family: boolean | null;
  updated_at: string;
};

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!session.user || !session.profile?.active || !session.permissions.includes("dashboard.view")) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "backend_not_configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const year = parseYear(url.searchParams.get("year"));
  const month = parseMonth(url.searchParams.get("month"));
  const unit = normalizeFilter(url.searchParams.get("unit"));
  const procedure = normalizeFilter(url.searchParams.get("procedure"));
  const benefit = normalizeFilter(url.searchParams.get("benefit"));
  const source = url.searchParams.get("source") === "reversals"
    ? "google_sheets_cadastro_unico_reversoes"
    : "google_sheets_cadastro_unico";

  const startDate = month
    ? new Date(Date.UTC(year, month - 1, 1)).toISOString()
    : `${year}-01-01T00:00:00.000Z`;
  const endDate = month
    ? new Date(Date.UTC(year, month, 1)).toISOString()
    : `${year + 1}-01-01T00:00:00.000Z`;

  // PostgREST commonly caps a response at 1,000 rows. Paginate on the server
  // so dashboards remain complete as the online spreadsheet grows, without
  // sending raw records to the browser.
  const pageSize = 1000;
  const records: CadastroRecord[] = [];
  let pageStart = 0;

  while (true) {
    let query = admin
      .from("cadastro_unico_records")
      .select("attended_at, unit_name, procedure_code, benefit_status, single_person_family, updated_at")
      .eq("source_system", source)
      .gte("attended_at", startDate)
      .lt("attended_at", endDate)
      .order("attended_at", { ascending: true })
      .range(pageStart, pageStart + pageSize - 1);

    if (unit) query = query.eq("unit_name", unit);
    if (procedure) query = query.eq("procedure_code", procedure);
    if (benefit) query = query.eq("benefit_status", benefit);

    const result = await query;
    if (result.error) {
      return NextResponse.json({ ok: false, error: "records_unavailable" }, { status: 503 });
    }

    const page = (result.data ?? []) as CadastroRecord[];
    records.push(...page);
    if (page.length < pageSize) break;
    pageStart += pageSize;
  }
  const monthly = Array.from({ length: 12 }, (_, index) => ({ month: index + 1, total: 0 }));
  const units = new Map<string, number>();
  const procedures = new Map<string, number>();
  const benefits = new Map<string, number>();
  let singlePersonFamilies = 0;
  let lastUpdatedAt: string | null = null;

  for (const record of records) {
    const date = new Date(record.attended_at);
    const index = date.getUTCMonth();
    if (index >= 0 && index < 12) monthly[index].total += 1;
    increment(units, record.unit_name);
    increment(procedures, record.procedure_code);
    increment(benefits, record.benefit_status);
    if (record.single_person_family === true) singlePersonFamilies += 1;
    if (!lastUpdatedAt || record.updated_at > lastUpdatedAt) lastUpdatedAt = record.updated_at;
  }

  return NextResponse.json({
    ok: true,
    year,
    month,
    total: records.length,
    monthly,
    units: toRanking(units),
    procedures: toRanking(procedures),
    benefits: toRanking(benefits),
    singlePersonFamilies,
    lastUpdatedAt,
    fetchedAt: new Date().toISOString(),
  }, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

function increment(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function toRanking(map: Map<string, number>) {
  return [...map.entries()]
    .map(([label, total]) => ({ label, total }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "pt-BR"));
}

function parseYear(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 2020 && parsed <= 2100 ? parsed : new Date().getUTCFullYear();
}

function parseMonth(value: string | null) {
  if (!value || value === "all") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 12 ? parsed : null;
}

function normalizeFilter(value: string | null) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}
