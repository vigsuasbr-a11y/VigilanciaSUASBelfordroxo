"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCcw } from "lucide-react";

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
type Ranking = { label: string; total: number };
type Summary = {
  total: number;
  monthly: Array<{ month: number; total: number }>;
  units: Ranking[];
  procedures: Ranking[];
  benefits: Ranking[];
  singlePersonFamilies: number;
  lastUpdatedAt: string | null;
  fetchedAt: string;
};

export function CadastroUnicoDashboard() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState("all");
  const [unit, setUnit] = useState("all");
  const [procedure, setProcedure] = useState("all");
  const [benefit, setBenefit] = useState("all");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [options, setOptions] = useState<{ units: Ranking[]; procedures: Ranking[]; benefits: Ranking[] }>({ units: [], procedures: [], benefits: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ year, month, unit: unit === "all" ? "" : unit, procedure: procedure === "all" ? "" : procedure, benefit: benefit === "all" ? "" : benefit });
      const response = await fetch(`/api/monitoramento/cadastro-unico/summary?${params}`, { cache: "no-store" });
      const payload = await response.json() as Summary & { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Não foi possível carregar os dados.");
      setSummary(payload);
      setOptions((current) => ({
        units: mergeRankings(current.units, payload.units),
        procedures: mergeRankings(current.procedures, payload.procedures),
        benefits: mergeRankings(current.benefits, payload.benefits),
      }));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível carregar os dados.");
    } finally {
      setLoading(false);
    }
  }, [benefit, month, procedure, unit, year]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => { void load(); }, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const maxMonth = useMemo(() => Math.max(1, ...(summary?.monthly.map((item) => item.total) ?? [0])), [summary]);
  const updated = summary?.lastUpdatedAt ? new Date(summary.lastUpdatedAt).toLocaleString("pt-BR") : "Ainda não sincronizado";

  return (
    <div className="space-y-5">
      <header className="rounded-[20px] bg-gradient-to-br from-[#082451] via-[#0d3c83] to-[#1767d5] p-5 text-white shadow-[0_18px_45px_rgba(15,58,120,0.2)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">Cadastro Único · Registro de atendimento</p>
          <button className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-2 text-xs font-bold hover:bg-white/25" onClick={() => void load()} type="button"><RefreshCcw className="h-4 w-4" /> Atualizar</button>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">Painel do Cadastro Único</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Acompanhe os atendimentos registrados na planilha online, com atualização automática.</p>
      </header>

      <section className="grid gap-3 rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-5">
        <Select label="Ano" value={year} onChange={setYear} options={[year, "2026"].filter((item, index, items) => items.indexOf(item) === index).map((item) => [item, item])} />
        <Select label="Competência" value={month} onChange={setMonth} options={[["all", "Todos"], ...MONTHS.map((label, index) => [String(index + 1), label] as [string, string])]} />
        <Select label="Unidade" value={unit} onChange={setUnit} options={[["all", "Todas"], ...options.units.map((item) => [item.label, item.label] as [string, string])]} />
        <Select label="Procedimento" value={procedure} onChange={setProcedure} options={[["all", "Todos"], ...options.procedures.map((item) => [item.label, formatProcedureLabel(item.label)] as [string, string])]} />
        <Select label="Benefício" value={benefit} onChange={setBenefit} options={[["all", "Todos"], ...options.benefits.map((item) => [item.label, formatBenefitLabel(item.label)] as [string, string])]} />
      </section>

      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div> : null}
      <section className="grid gap-3 sm:grid-cols-3">
        <Metric label="Atendimentos no período" value={loading ? "…" : formatNumber(summary?.total ?? 0)} />
        <Metric label="Famílias unipessoais" value={loading ? "…" : formatNumber(summary?.singlePersonFamilies ?? 0)} />
        <Metric label="Última sincronização" value={updated} small />
      </section>

      <section className="rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
        <h2 className="font-bold text-blue-950">Evolução mensal</h2>
        <p className="mt-1 text-sm text-muted-foreground">Registros da aba Registro de atendimento.</p>
        <div className="mt-6 grid h-64 grid-cols-12 items-end gap-1.5 sm:gap-3">
          {(summary?.monthly ?? MONTHS.map((_, index) => ({ month: index + 1, total: 0 }))).map((item) => (
            <div className="flex h-full min-w-0 flex-col items-center justify-end gap-2" key={item.month}>
              <span className="text-[10px] font-semibold text-blue-800 sm:text-xs">{formatNumber(item.total)}</span>
              <div className="w-full rounded-t-md bg-gradient-to-t from-[#1767d5] to-[#6da7ec]" style={{ height: `${Math.max(2, (item.total / maxMonth) * 82)}%` }} title={`${MONTHS[item.month - 1]}: ${formatNumber(item.total)}`} />
              <span className="text-[10px] text-muted-foreground">{MONTHS[item.month - 1]}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <RankingPanel title="Atendimentos por unidade" rows={summary?.units ?? []} />
        <RankingPanel title="Procedimentos registrados" rows={summary?.procedures ?? []} formatLabel={formatProcedureLabel} />
      </div>
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span><select className="h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm text-blue-950 shadow-sm" onChange={(event) => onChange(event.target.value)} value={value}>{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></label>;
}

function Metric({ label, value, small = false }: { label: string; value: string; small?: boolean }) {
  return <article className="rounded-2xl border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)]"><p className="text-sm text-muted-foreground">{label}</p><p className={small ? "mt-2 text-base font-bold text-blue-950" : "mt-2 text-2xl font-extrabold text-blue-950"}>{value}</p></article>;
}

function RankingPanel({ title, rows, formatLabel = (label) => label }: { title: string; rows: Ranking[]; formatLabel?: (label: string) => string }) {
  const max = Math.max(1, ...rows.map((row) => row.total));
  return <section className="rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5"><h2 className="font-bold text-blue-950">{title}</h2><div className="mt-4 space-y-3">{rows.slice(0, 12).map((row) => <div key={row.label}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate text-blue-950">{formatLabel(row.label)}</span><strong className="text-blue-800">{formatNumber(row.total)}</strong></div><div className="h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#2a78d6]" style={{ width: `${(row.total / max) * 100}%` }} /></div></div>)}</div>{rows.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Nenhum registro no filtro atual.</p> : null}</section>;
}

function formatNumber(value: number) { return new Intl.NumberFormat("pt-BR").format(value); }

function mergeRankings(current: Ranking[], incoming: Ranking[]) {
  const labels = new Set(current.map((item) => item.label));
  return [...current, ...incoming.filter((item) => !labels.has(item.label))];
}

function formatProcedureLabel(value: string) {
  const normalized = value.trim().toLocaleLowerCase("pt-BR");
  const labels: Record<string, string> = {
    atualizacao: "Atualização",
    informação: "Informação",
    informacao: "Informação",
    "1° cadastro": "1º Cadastro",
    "1º cadastro": "1º Cadastro",
    "1o cadastro": "1º Cadastro",
    exclusao: "Exclusão",
  };
  return labels[normalized] ?? value;
}

function formatBenefitLabel(value: string) {
  const normalized = value.trim().toLocaleLowerCase("pt-BR");
  const labels: Record<string, string> = {
    liberado: "Liberado",
    "familia nao beneficiaria": "Família não beneficiária",
    "somente solicitacao de reversao": "Somente solicitação de reversão",
    bloqueado: "Bloqueado",
    "sem informacao do beneficio": "Sem informação do benefício",
    cancelado: "Cancelado",
    suspenso: "Suspenso",
  };
  return labels[normalized] ?? value;
}
