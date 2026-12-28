import { NextResponse } from "next/server";
import { z } from "zod";

import { getSessionContext } from "@/monitoramento/lib/auth/session";
import { hasAnyPermission } from "@/monitoramento/lib/permissions/permissions";
import { createSupabaseAdminClient } from "@/monitoramento/lib/supabase/admin";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).default(2026),
  month: z.coerce.number().int().min(1).max(12).default(1),
  indicator_id: z.string().uuid().optional(),
});

const valueSchema = z.object({
  unit_id: z.string().uuid(),
  numeric_value: z.number().int().min(0).max(1_000_000).nullable(),
});

const payloadSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
  indicator_id: z.string().uuid(),
  values: z.array(valueSchema).min(1).max(100),
});

type EntryPermissionContext = Awaited<ReturnType<typeof getSessionContext>>;

function canEdit(context: EntryPermissionContext) {
  return Boolean(
    context.user
      && context.profile?.active
      && hasAnyPermission(context.permissions, ["competencies.edit_draft", "competencies.publish"]),
  );
}

async function loadCatalog(admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>, year: number) {
  const form = await admin.from("form_versions").select("id, code, name").eq("code", `rma-${year}-v1`).maybeSingle();
  if (form.error || !form.data) return { error: "rma_catalog_not_found" as const };

  const [indicators, units] = await Promise.all([
    admin.from("indicators")
      .select("id, code, display_name, unit_of_measure, display_order, source_metadata")
      .eq("form_version_id", form.data.id)
      .eq("active", true)
      .eq("is_dashboard_featured", true)
      .order("display_order", { ascending: true }),
    admin.from("units")
      .select("id, code, name, full_name, unit_type, display_order")
      .eq("active", true)
      .in("unit_type", ["cras", "creas", "centro_pop"])
      .order("display_order", { ascending: true }),
  ]);
  if (indicators.error || units.error) return { error: "rma_catalog_query_failed" as const };

  return { form: form.data, indicators: indicators.data ?? [], units: units.data ?? [] };
}

export async function GET(request: Request) {
  const context = await getSessionContext();
  if (!canEdit(context)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  const { year, month, indicator_id: requestedIndicator } = parsed.data;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ ok: false, error: "backend_not_configured" }, { status: 503 });
  const catalog = await loadCatalog(admin, year);
  if ("error" in catalog) return NextResponse.json({ ok: false, error: catalog.error }, { status: 404 });

  const indicator = catalog.indicators.find((item) => item.id === requestedIndicator) ?? catalog.indicators[0];
  if (!indicator) return NextResponse.json({ ok: false, error: "rma_indicators_not_found" }, { status: 404 });
  const unitIds = catalog.units.map((unit) => unit.id);
  const competencies = unitIds.length
    ? await admin.from("competencies").select("id, unit_id, status, updated_at").eq("form_version_id", catalog.form.id).eq("reference_year", year).eq("reference_month", month).in("unit_id", unitIds)
    : { data: [], error: null };
  if (competencies.error) return NextResponse.json({ ok: false, error: "competencies_query_failed" }, { status: 503 });
  const competencyIds = (competencies.data ?? []).map((row) => row.id);
  const values = competencyIds.length
    ? await admin.from("indicator_values").select("competency_id, numeric_value, value_status, updated_at").eq("indicator_id", indicator.id).in("competency_id", competencyIds)
    : { data: [], error: null };
  if (values.error) return NextResponse.json({ ok: false, error: "values_query_failed" }, { status: 503 });

  const competencyByUnit = new Map((competencies.data ?? []).map((row) => [row.unit_id, row]));
  const valueByCompetency = new Map((values.data ?? []).map((row) => [row.competency_id, row]));
  return NextResponse.json({
    ok: true,
    year,
    month,
    closing_month: month === 12,
    indicator: { id: indicator.id, code: indicator.code, display_name: indicator.display_name, unit_of_measure: indicator.unit_of_measure },
    indicators: catalog.indicators.map((item) => ({ id: item.id, code: item.code, display_name: item.display_name, unit_of_measure: item.unit_of_measure })),
    units: catalog.units.map((unit) => {
      const competency = competencyByUnit.get(unit.id);
      const value = competency ? valueByCompetency.get(competency.id) : undefined;
      return { ...unit, competency_id: competency?.id ?? null, status: competency?.status ?? "draft", numeric_value: value?.numeric_value ?? null, value_status: value?.value_status ?? "not_informed" };
    }),
  });
}

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!canEdit(context)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid_payload", details: parsed.error.flatten() }, { status: 400 });
  const payload = parsed.data;
  const admin = createSupabaseAdminClient();
  if (!admin || !context.user) return NextResponse.json({ ok: false, error: "backend_not_configured" }, { status: 503 });
  const catalog = await loadCatalog(admin, payload.year);
  if ("error" in catalog) return NextResponse.json({ ok: false, error: catalog.error }, { status: 404 });
  const indicator = catalog.indicators.find((item) => item.id === payload.indicator_id);
  if (!indicator) return NextResponse.json({ ok: false, error: "indicator_not_in_rma" }, { status: 400 });

  const allowedUnits = new Map(catalog.units.map((unit) => [unit.id, unit]));
  if (payload.values.some((value) => !allowedUnits.has(value.unit_id))) return NextResponse.json({ ok: false, error: "unit_not_in_rma" }, { status: 400 });
  const now = new Date().toISOString();
  const competencyRows = payload.values.map((value) => ({
    unit_id: value.unit_id,
    form_version_id: catalog.form.id,
    reference_year: payload.year,
    reference_month: payload.month,
    status: "published",
    completion_percentage: 100,
    updated_by: context.user!.id,
    published_by: context.user!.id,
    published_at: now,
    current_publication_version: 1,
    general_notes: payload.month === 12 ? "Dezembro em fechamento; valor informado pela gestão pode ser revisado." : "Lançamento mensal RMA.",
  }));
  const competencies = await admin.from("competencies").upsert(competencyRows, { onConflict: "unit_id,form_version_id,reference_year,reference_month" }).select("id, unit_id");
  if (competencies.error) return NextResponse.json({ ok: false, error: "competencies_save_failed" }, { status: 503 });
  const competencyByUnit = new Map((competencies.data ?? []).map((row) => [row.unit_id, row.id]));
  const valueRows = payload.values.map((value) => ({
    competency_id: competencyByUnit.get(value.unit_id),
    indicator_id: payload.indicator_id,
    numeric_value: value.numeric_value,
    value_status: value.numeric_value === null ? "not_informed" : "informed",
    informed_by: context.user!.id,
    informed_at: value.numeric_value === null ? null : now,
    updated_by: context.user!.id,
    updated_at: now,
  }));
  if (valueRows.some((row) => !row.competency_id)) return NextResponse.json({ ok: false, error: "competency_mapping_failed" }, { status: 503 });
  const values = await admin.from("indicator_values").upsert(valueRows, { onConflict: "competency_id,indicator_id" }).select("id, competency_id, numeric_value, value_status");
  if (values.error) return NextResponse.json({ ok: false, error: "values_save_failed" }, { status: 503 });

  const publications = await admin.from("publications").upsert((competencies.data ?? []).map((row) => ({ competency_id: row.id, version_number: 1, status: "current", published_by: context.user!.id, published_at: now, publication_reason: "Lançamento mensal pelo painel RMA." })), { onConflict: "competency_id,version_number" }).select("id, competency_id");
  if (publications.error) return NextResponse.json({ ok: false, error: "publication_save_failed" }, { status: 503 });
  const publicationByCompetency = new Map((publications.data ?? []).map((row) => [row.competency_id, row.id]));
  let snapshotsUpdated = 0;
  for (const value of values.data ?? []) {
    const publicationId = publicationByCompetency.get(value.competency_id);
    if (!publicationId) continue;
    const existing = await admin.from("publication_snapshots").select("id").eq("publication_id", publicationId).eq("indicator_id", payload.indicator_id).eq("snapshot_kind", "indicator_value").maybeSingle();
    const snapshot = { numeric_value: value.numeric_value, value_status: value.value_status, source_record_id: value.id };
    const result = existing.data
      ? await admin.from("publication_snapshots").update(snapshot).eq("id", existing.data.id)
      : await admin.from("publication_snapshots").insert({ publication_id: publicationId, competency_id: value.competency_id, indicator_id: payload.indicator_id, snapshot_kind: "indicator_value", ...snapshot });
    if (result.error) return NextResponse.json({ ok: false, error: "snapshot_save_failed" }, { status: 503 });
    snapshotsUpdated += 1;
  }
  return NextResponse.json({ ok: true, year: payload.year, month: payload.month, updated: valueRows.length, snapshots_updated: snapshotsUpdated });
}
