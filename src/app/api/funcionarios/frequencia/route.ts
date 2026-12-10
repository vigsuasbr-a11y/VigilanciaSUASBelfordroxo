import { getCurrentUser } from "@/lib/auth/session";
import { attendancePdf, attendanceWord, vacationWord } from "@/lib/funcionarios/attendance-documents";
import { privateDownload } from "@/lib/funcionarios/downloads";
import { attendanceRows, calendarLabels, monthDates } from "@/lib/funcionarios/frequencia";
import { canManageFuncionarios } from "@/lib/permissions/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const wordType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const validId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

async function attendanceContext(id: string) {
  const { user, profile } = await getCurrentUser();
  if (!user || !profile?.is_active || !canManageFuncionarios(profile.role)) {
    return { error: new Response("Acesso restrito.", { status: 403 }) };
  }
  if (!validId.test(id)) return { error: new Response("Funcionário inválido.", { status: 400 }) };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: new Response("Banco indisponível.", { status: 503 }) };
  const { data: employee, error } = await supabase.from("funcionarios")
    .select("nome,cargo,matricula,carga_horaria,setor,setor_categoria,vinculo")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (error) return { error: new Response("Não foi possível consultar o funcionário.", { status: 503 }) };
  if (!employee) return { error: new Response("Funcionário não encontrado.", { status: 404 }) };
  return { supabase, employee };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id") ?? "";
  const leaveId = params.get("ferias") ?? "";
  const context = await attendanceContext(id);
  if (context.error) return context.error;
  if (!validId.test(leaveId)) return new Response("Período inválido.", { status: 400 });
  const { data, error } = await context.supabase.from("funcionario_ausencias").select("*")
    .eq("id", leaveId).eq("funcionario_id", id).eq("tipo", "ferias").maybeSingle();
  if (error || !data) return new Response("Férias não encontradas.", { status: error ? 503 : 404 });
  return privateDownload(await vacationWord(context.employee, data), wordType, `pedido-ferias-${data.inicio}.docx`);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const id = String(form.get("id") ?? "");
  const month = String(form.get("mes") ?? "");
  const dates = monthDates(month);
  const context = await attendanceContext(id);
  if (context.error) return context.error;
  if (!dates.length) return new Response("Informe uma competência válida.", { status: 400 });
  const days = form.getAll("dia_especial").map(String);
  const types = form.getAll("tipo_especial").map(String);
  if (days.length !== types.length || days.length > 31) return new Response("Confira as datas especiais.", { status: 400 });
  const specialDays = new Map<string, string>();
  for (const [index, date] of days.entries()) {
    const type = types[index];
    if (!dates.includes(date) || !Object.hasOwn(calendarLabels, type) || specialDays.has(date)) {
      return new Response("Cada dia especial deve ser único e pertencer ao mês da folha.", { status: 400 });
    }
    specialDays.set(date, calendarLabels[type as keyof typeof calendarLabels]);
  }
  const { data: leaves, error } = await context.supabase.from("funcionario_ausencias").select("*")
    .eq("funcionario_id", id).lte("inicio", dates[dates.length - 1]).gte("fim", dates[0]).order("inicio");
  if (error) return new Response("Não foi possível carregar os afastamentos da competência.", { status: 503 });
  const rows = attendanceRows(dates, leaves, specialDays);
  if (form.get("formato") === "docx") {
    return privateDownload(await attendanceWord(context.employee, month, rows), wordType, `folha-de-ponto-${month}.docx`);
  }
  return privateDownload(await attendancePdf(context.employee, month, rows), "application/pdf", `folha-de-ponto-${month}.pdf`);
}
