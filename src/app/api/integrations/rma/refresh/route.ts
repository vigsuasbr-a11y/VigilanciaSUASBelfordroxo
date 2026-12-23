import { NextResponse } from "next/server";
import { z } from "zod";

import { createSupabaseAdminClient } from "@/monitoramento/lib/supabase/admin";

export const dynamic = "force-dynamic";

const valueSchema = z.object({
  unit_code: z.string().trim().min(1).max(120),
  reference_year: z.number().int().min(2020).max(2100),
  reference_month: z.literal(12),
  numeric_value: z.number().int().min(0).max(1_000_000),
});

const payloadSchema = z.object({
  schema_version: z.string().min(1).max(20),
  sent_at: z.string().datetime(),
  values: z.array(valueSchema).min(1).max(40),
});

/** Atualiza somente o mês corrente do RMA. O histórico consolidado permanece intocado. */
export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "backend_not_configured" }, { status: 503 });
  }

  let payload: z.infer<typeof payloadSchema>;
  try {
    payload = payloadSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: "invalid_payload",
      details: error instanceof z.ZodError ? error.flatten() : undefined,
    }, { status: 400 });
  }

  const years = [...new Set(payload.values.map((value) => value.reference_year))];
  if (years.length !== 1) {
    return NextResponse.json({ ok: false, error: "one_year_per_request" }, { status: 400 });
  }
  const year = years[0];

  const form = await admin.from("form_versions").select("id").eq("code", `rma-${year}-v1`).maybeSingle();
  const indicator = form.data
    ? await admin.from("indicators").select("id").eq("form_version_id", form.data.id).eq("code", `rma_${year}_quantidade_atendimentos`).maybeSingle()
    : { data: null, error: null };
  if (form.error || indicator.error || !form.data || !indicator.data) {
    return NextResponse.json({ ok: false, error: "rma_catalog_not_found" }, { status: 404 });
  }

  const codes = payload.values.map((value) => value.unit_code);
  const units = await admin.from("units").select("id, code").in("code", codes);
  if (units.error) {
    return NextResponse.json({ ok: false, error: "units_lookup_failed" }, { status: 503 });
  }
  const unitByCode = new Map((units.data ?? []).map((unit) => [unit.code, unit.id]));
  const missingCodes = codes.filter((code) => !unitByCode.has(code));
  if (missingCodes.length > 0) {
    return NextResponse.json({ ok: false, error: "unknown_units", units: missingCodes }, { status: 400 });
  }

  const unitIds = [...new Set([...unitByCode.values()])];
  const competencies = await admin
    .from("competencies")
    .select("id, unit_id")
    .eq("form_version_id", form.data.id)
    .eq("reference_year", year)
    .eq("reference_month", 12)
    .in("unit_id", unitIds);
  if (competencies.error) {
    return NextResponse.json({ ok: false, error: "competencies_lookup_failed" }, { status: 503 });
  }

  const competencyByUnit = new Map((competencies.data ?? []).map((competency) => [competency.unit_id, competency.id]));
  const rows = payload.values.map((value) => ({
    competency_id: competencyByUnit.get(unitByCode.get(value.unit_code)!),
    indicator_id: indicator.data!.id,
    numeric_value: value.numeric_value,
    value_status: "informed",
    informed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));
  if (rows.some((row) => !row.competency_id)) {
    return NextResponse.json({ ok: false, error: "december_competencies_missing" }, { status: 409 });
  }

  const valuesUpsert = await admin.from("indicator_values").upsert(rows, { onConflict: "competency_id,indicator_id" });
  if (valuesUpsert.error) {
    return NextResponse.json({ ok: false, error: "indicator_values_update_failed" }, { status: 503 });
  }

  const competencyIds = rows.map((row) => row.competency_id!);
  const publications = await admin.from("publications").select("id, competency_id").eq("version_number", 1).eq("status", "current").in("competency_id", competencyIds);
  if (publications.error) {
    return NextResponse.json({ ok: false, error: "publications_lookup_failed" }, { status: 503 });
  }

  const publicationByCompetency = new Map((publications.data ?? []).map((publication) => [publication.competency_id, publication.id]));
  const publicationIds = [...publicationByCompetency.values()];
  const snapshots = publicationIds.length
    ? await admin.from("publication_snapshots").select("id, publication_id, competency_id").eq("indicator_id", indicator.data.id).eq("snapshot_kind", "indicator_value").in("publication_id", publicationIds)
    : { data: [], error: null };
  if (snapshots.error) {
    return NextResponse.json({ ok: false, error: "snapshots_lookup_failed" }, { status: 503 });
  }
  const valueByCompetency = new Map(rows.map((row) => [row.competency_id!, row.numeric_value]));
  for (const snapshot of snapshots.data ?? []) {
    const numericValue = valueByCompetency.get(snapshot.competency_id);
    if (numericValue === undefined) continue;
    const update = await admin.from("publication_snapshots").update({ numeric_value: numericValue, value_status: "informed" }).eq("id", snapshot.id);
    if (update.error) return NextResponse.json({ ok: false, error: "snapshots_update_failed" }, { status: 503 });
  }

  return NextResponse.json({ ok: true, year, month: 12, updated: rows.length, snapshots_updated: snapshots.data?.length ?? 0 });
}

function isAuthorized(request: Request) {
  const configured = process.env.CADUNICO_INTEGRATION_TOKEN;
  const received = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  return Boolean(configured && received && received === configured);
}
