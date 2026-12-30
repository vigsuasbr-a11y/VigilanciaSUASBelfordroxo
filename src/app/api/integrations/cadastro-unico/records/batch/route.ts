import { NextResponse } from "next/server";
import { z } from "zod";

import { createSupabaseAdminClient } from "@/monitoramento/lib/supabase/admin";

export const dynamic = "force-dynamic";

const recordSchema = z.object({
  source_id: z.string().trim().min(16).max(128),
  source_system: z.enum(["google_sheets_cadastro_unico", "google_sheets_cadastro_unico_reversoes"]),
  source_row: z.number().int().positive().nullable().optional(),
  source_updated_at: z.string().datetime().nullable().optional(),
  attended_at: z.string().datetime(),
  unit_name: z.string().trim().min(1).max(160),
  person_name: z.string().trim().max(160).nullable().optional(),
  person_cpf: z.string().trim().max(32).nullable().optional(),
  person_nis: z.string().trim().max(32).nullable().optional(),
  attendant_name: z.string().trim().max(160).nullable().optional(),
  procedure: z.string().trim().min(1).max(80),
  benefit_status: z.string().trim().min(1).max(120),
  reason: z.string().trim().max(1000).nullable().optional(),
  single_person_family: z.boolean().nullable(),
  has_personal_data: z.boolean().optional(),
});

const payloadSchema = z.object({
  schema_version: z.string().min(1).max(20),
  sent_at: z.string().datetime(),
  records: z.array(recordSchema).min(1).max(100),
});

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "backend_not_configured" }, { status: 503 });
  }

  let parsed: z.infer<typeof payloadSchema>;
  try {
    parsed = payloadSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: "invalid_payload",
      details: error instanceof z.ZodError ? error.flatten() : undefined,
    }, { status: 400 });
  }

  const batch = await admin
    .from("cadastro_unico_sync_batches")
    .insert({ received_count: parsed.records.length, status: "running" })
    .select("id")
    .single();

  if (batch.error || !batch.data) {
    return NextResponse.json({ ok: false, error: "batch_log_failed" }, { status: 503 });
  }

  const rows = parsed.records.map((record) => ({
    source_id: record.source_id,
    source_system: record.source_system,
    source_row: record.source_row ?? null,
    source_updated_at: record.source_updated_at ?? null,
    attended_at: record.attended_at,
    unit_name: normalizeUnitName(record.unit_name),
    person_name: record.person_name ?? null,
    person_cpf: record.person_cpf ?? null,
    person_nis: record.person_nis ?? null,
    attendant_name: record.attendant_name ?? null,
    procedure_code: record.procedure,
    benefit_status: record.benefit_status,
    reason: record.reason ?? null,
    single_person_family: record.single_person_family,
    last_sync_batch_id: batch.data.id,
  }));

  const upsert = await admin
    .from("cadastro_unico_records")
    .upsert(rows, { onConflict: "source_id", count: "exact" });

  if (upsert.error) {
    await admin.from("cadastro_unico_sync_batches").update({
      status: "failed",
      completed_at: new Date().toISOString(),
      rejected_count: parsed.records.length,
      error_message: upsert.error.message.slice(0, 500),
    }).eq("id", batch.data.id);

    return NextResponse.json({ ok: false, error: "records_upsert_failed" }, { status: 503 });
  }

  await admin.from("cadastro_unico_sync_batches").update({
    status: "completed",
    completed_at: new Date().toISOString(),
    accepted_count: parsed.records.length,
  }).eq("id", batch.data.id);

  return NextResponse.json({
    ok: true,
    batch_id: batch.data.id,
    accepted: parsed.records.length,
    rejected: 0,
    upserted: upsert.count ?? parsed.records.length,
  });
}

function isAuthorized(request: Request) {
  const configured = process.env.CADUNICO_INTEGRATION_TOKEN;
  const received = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  return Boolean(configured && received && received === configured);
}

function normalizeUnitName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
