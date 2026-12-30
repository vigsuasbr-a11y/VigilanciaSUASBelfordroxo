import { NextResponse } from "next/server";

import { getSessionContext } from "@/monitoramento/lib/auth/session";
import { createSupabaseAdminClient } from "@/monitoramento/lib/supabase/admin";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const SOURCES = {
  attendance: "google_sheets_cadastro_unico",
  reversals: "google_sheets_cadastro_unico_reversoes",
} as const;

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!session.user || !session.profile?.active || !session.permissions.includes("dashboard.view")) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ ok: false, error: "backend_not_configured" }, { status: 503 });

  const url = new URL(request.url);
  const source = url.searchParams.get("source") === "reversals" ? SOURCES.reversals : SOURCES.attendance;
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const year = parseNumber(url.searchParams.get("year"));
  const month = parseNumber(url.searchParams.get("month"));
  const unit = clean(url.searchParams.get("unit"));
  const procedure = clean(url.searchParams.get("procedure"));
  const status = clean(url.searchParams.get("status"));
  const search = clean(url.searchParams.get("search"));
  const from = year && month ? new Date(Date.UTC(year, month - 1, 1)).toISOString() : year ? new Date(Date.UTC(year, 0, 1)).toISOString() : null;
  const to = year && month ? new Date(Date.UTC(year, month, 1)).toISOString() : year ? new Date(Date.UTC(year + 1, 0, 1)).toISOString() : null;

  let query = admin
    .from("cadastro_unico_records")
    .select("id, attended_at, source_system, source_row, unit_name, person_name, person_cpf, person_nis, attendant_name, procedure_code, benefit_status, reason, single_person_family, updated_at", { count: "exact" })
    .eq("source_system", source)
    .order("attended_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (from) query = query.gte("attended_at", from);
  if (to) query = query.lt("attended_at", to);
  if (unit) query = query.eq("unit_name", unit);
  if (procedure) query = query.eq("procedure_code", procedure);
  if (status) query = query.eq("benefit_status", status);
  if (search) query = query.or(`unit_name.ilike.%${escapeFilter(search)}%,person_name.ilike.%${escapeFilter(search)}%,person_cpf.ilike.%${escapeFilter(search)}%,person_nis.ilike.%${escapeFilter(search)}%,attendant_name.ilike.%${escapeFilter(search)}%,procedure_code.ilike.%${escapeFilter(search)}%,benefit_status.ilike.%${escapeFilter(search)}%,reason.ilike.%${escapeFilter(search)}%`);

  const result = await query;
  if (result.error) return NextResponse.json({ ok: false, error: "records_unavailable" }, { status: 503 });

  const unitsResult = await admin
    .from("cadastro_unico_records")
    .select("unit_name")
    .eq("source_system", source)
    .order("unit_name", { ascending: true });
  if (unitsResult.error) return NextResponse.json({ ok: false, error: "records_unavailable" }, { status: 503 });

  const total = result.count ?? 0;
  const records = (result.data ?? []).map((record) => ({
    ...record,
    source: record.source_system === SOURCES.reversals ? "Pedido de reversão" : "Registro de atendimento",
    quality: qualityFlags(record),
  }));

  const units = [...new Set((unitsResult.data ?? []).map((row) => row.unit_name).filter(Boolean))];
  return NextResponse.json({ ok: true, records, total, units, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), fetchedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

function parseNumber(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

function clean(value: string | null) {
  const text = value?.trim();
  return text && text !== "all" ? text : null;
}

function escapeFilter(value: string) {
  return value.replace(/[(),%]/g, " ").trim();
}

function qualityFlags(record: { unit_name: string; procedure_code: string; benefit_status: string; source_system: string; reason: string | null }) {
  const flags: string[] = [];
  if (!record.unit_name?.trim()) flags.push("unidade ausente");
  if (!record.procedure_code?.trim()) flags.push("procedimento ausente");
  if (!record.benefit_status?.trim()) flags.push("situação ausente");
  if (record.source_system === SOURCES.reversals && !record.reason?.trim()) flags.push("motivo ausente");
  return flags;
}
