import type { StatusBadgeTone } from "@/monitoramento/components/ui/status-badge";
import type { ProfileWithRoles } from "@/monitoramento/services/users";

export const fieldClass =
  "mt-1.5 h-11 w-full rounded-[12px] border border-blue-100 bg-white px-3 text-sm font-medium text-slate-900 shadow-sm transition hover:border-blue-200 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

export const labelClass = "block text-sm font-semibold text-slate-800";

const roleToneByCode: Record<string, StatusBadgeTone> = {
  administrator: "danger",
  consulta: "neutral",
  secretario: "warning",
  vigilancia: "info",
};

const moduleLabels: Record<string, string> = {
  audit: "Auditoria",
  competencies: "Competências",
  dashboard: "Dashboard",
  indicators: "Indicadores",
  reports: "Relatórios",
  settings: "Configurações",
  units: "Unidades",
  users: "Usuários",
};

export function roleTone(code: string): StatusBadgeTone {
  return roleToneByCode[code] ?? "info";
}

export function moduleLabel(module: string): string {
  return moduleLabels[module] ?? module;
}

export function displayName(profile: ProfileWithRoles): string {
  return profile.display_name || profile.full_name || profile.email;
}

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "U";
  const second = parts[1]?.[0] ?? parts[0]?.[1] ?? "";

  return `${first}${second}`.toUpperCase();
}

export function generateTemporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  // Descarta valores acima do último múltiplo do alfabeto para não haver viés.
  const limit = 256 - (256 % alphabet.length);
  let random = "";

  while (random.length < 8) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));

    if (byte < limit) {
      random += alphabet.charAt(byte % alphabet.length);
    }
  }

  return `Temp@${new Date().getFullYear()}-${random}!`;
}

