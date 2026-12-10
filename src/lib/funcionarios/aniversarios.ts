import { categoriasDeSetor, setorDoFuncionario } from "@/lib/funcionarios/lotacao";

export type BirthdayEmployee = {
  id: string;
  nome: string;
  nascimento: string | null;
  status: string;
  setor?: string | null;
  setor_categoria?: string | null;
  unidade_nome?: string | null;
  unidade_tipo?: string | null;
};

export const birthdayWindows = [30, 60, 90, 365];
const dayMs = 86_400_000;

export function todayInSaoPaulo(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function birthdayFilters(group: string | null, window: string | null) {
  return {
    group: categoriasDeSetor.find((option) => option === group) ?? "",
    days: birthdayWindows.find((option) => option === Number(window)) ?? 30,
  };
}

export function upcomingBirthdays(employees: BirthdayEmployee[], filters: ReturnType<typeof birthdayFilters>, today = todayInSaoPaulo()) {
  const todayMs = Date.parse(today);
  const year = Number(today.slice(0, 4));
  return employees.flatMap((employee) => {
    if (employee.status !== "Ativo" || !employee.nascimento) return [];
    const group = setorDoFuncionario(employee);
    if (filters.group && group !== filters.group) return [];
    const [, month, day] = employee.nascimento.slice(0, 10).split("-").map(Number);
    if (!month || !day) return [];
    const occurrence = (targetYear: number) => Date.UTC(
      targetYear, month - 1, Math.min(day, new Date(Date.UTC(targetYear, month, 0)).getUTCDate()),
    );
    let next = occurrence(year);
    if (next < todayMs) next = occurrence(year + 1);
    const daysUntil = (next - todayMs) / dayMs;
    if (daysUntil > filters.days) return [];
    return [{ id: employee.id, name: employee.nome, group, department: employee.setor || employee.unidade_nome,
      date: new Date(next).toISOString().slice(0, 10), daysUntil }];
  }).sort((left, right) => left.daysUntil - right.daysUntil || left.name.localeCompare(right.name, "pt-BR"));
}

export function displayCalendarDate(value: string) {
  return value.split("-").reverse().join("/");
}
