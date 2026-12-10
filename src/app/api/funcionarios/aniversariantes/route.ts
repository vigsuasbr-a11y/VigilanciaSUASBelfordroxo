import { getCurrentUser } from "@/lib/auth/session";
import { birthdayFilters, displayCalendarDate, todayInSaoPaulo, upcomingBirthdays } from "@/lib/funcionarios/aniversarios";
import { privateDownload, renderPdf } from "@/lib/funcionarios/downloads";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getFuncionariosWorkspaceData, parseFuncionarioFilters } from "@/services/funcionarios";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { user, profile } = await getCurrentUser();
  if (!user || !profile?.is_active) return new Response("Acesso restrito.", { status: 401 });
  const supabase = await createSupabaseServerClient();
  if (!supabase) return new Response("Banco indisponível.", { status: 503 });

  const search = new URL(request.url).searchParams;
  const filters = birthdayFilters(search.get("setor"), search.get("dias"));
  const today = todayInSaoPaulo();
  const data = await getFuncionariosWorkspaceData(supabase, parseFuncionarioFilters(undefined));
  if (data.errors.length && !data.employees.length) return new Response("Não foi possível consultar funcionários.", { status: 503 });
  const birthdays = upcomingBirthdays(data.employees, filters, today);
  const body = await renderPdf((doc) => {
    doc.font("Helvetica-Bold").fontSize(20).text("Próximos aniversariantes");
    doc.font("Helvetica").fontSize(11).text(`${filters.group || "Todos os setores"} – próximos ${filters.days} dias`);
    doc.text(`Emitido em ${displayCalendarDate(today)}`).moveDown();
    if (!birthdays.length) doc.text("Nenhum aniversariante encontrado no período.");
    for (const birthday of birthdays) {
      if (doc.y > doc.page.height - 85) doc.addPage();
      doc.font("Helvetica-Bold").text(`${displayCalendarDate(birthday.date)}  ${birthday.name}`);
      doc.font("Helvetica").text([birthday.group, birthday.department].filter(Boolean).join(" – ") || "Setor não informado").moveDown(0.4);
    }
  });
  return privateDownload(body, "application/pdf", `aniversariantes-${today}.pdf`);
}
