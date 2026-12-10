import type { Database } from "@/types/database.types";

export const leaveLabels = {
  ferias: "Férias",
  premio: "Licença-prêmio",
  saude: "Licença para tratamento de saúde",
  sem_vencimentos: "Licença sem vencimentos",
  maternidade: "Licença-maternidade",
  nojo: "Licença-nojo",
  matrimonio: "Licença-matrimônio",
  paternidade: "Licença-paternidade",
  saude_familiar: "Licença para tratamento de pessoa da família",
} as const;

export type LeaveType = keyof typeof leaveLabels;
export type EmployeeLeave = Database["public"]["Tables"]["funcionario_ausencias"]["Row"];

export function isLeaveType(value: string): value is LeaveType {
  return Object.hasOwn(leaveLabels, value);
}

export function leaveLabel(value: string) {
  return isLeaveType(value) ? leaveLabels[value] : value;
}

export const calendarLabels = { feriado: "Feriado", facultativo: "Ponto facultativo" } as const;

export function monthDates(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const [year, part] = month.split("-").map(Number);
  if (year < 1900 || year > 2200) return [];
  const days = new Date(Date.UTC(year, part, 0)).getUTCDate();
  return Array.from({ length: days }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
}

export function attendanceRows(dates: string[], leaves: EmployeeLeave[], specialDays: Map<string, string>) {
  return dates.map((date) => {
    const labels = new Set<string>();
    const special = specialDays.get(date);
    if (special) labels.add(special);
    for (const leave of leaves) if (leave.inicio <= date && date <= leave.fim) labels.add(leaveLabel(leave.tipo));
    return [date.slice(-2), "", "", "", "", "", [...labels].join(" / ")];
  });
}
