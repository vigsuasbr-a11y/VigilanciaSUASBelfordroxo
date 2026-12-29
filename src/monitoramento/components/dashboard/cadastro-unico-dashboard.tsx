"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Ban, Building2, CalendarDays, Check, ChartColumn, CircleCheck, CircleHelp, ClipboardList, Copy, Lightbulb, PauseCircle, RefreshCcw, ShieldCheck, User, Users, XCircle } from "lucide-react";

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const FIRST_YEAR = 2026;
const BAR = "#2a78d6";
const BAR_DARK = "#0d366b";
const BAR_FADED = "#b7d3f6";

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
type Filters = { year: string; month: string; unit: string; procedure: string; benefit: string; source: "attendance" | "reversals" };
/** `selected` respeita a competência; `annual` traz o ano inteiro para o gráfico e as comparações. */
type Loaded = { key: string; selected: Summary; annual: Summary };

export function CadastroUnicoDashboard() {
  const currentYear = new Date().getFullYear();
  const [filters, setFilters] = useState<Filters>({ year: String(currentYear), month: "all", unit: "all", procedure: "all", benefit: "all", source: "attendance" });
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [options, setOptions] = useState<{ units: Ranking[]; procedures: Ranking[]; benefits: Ranking[] }>({ units: [], procedures: [], benefits: [] });
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const key = JSON.stringify(filters);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const setFilter = (name: keyof Filters) => (value: string) => setFilters((current) => ({ ...current, [name]: value }));

  useEffect(() => {
    const timer = window.setInterval(reload, 60_000);
    return () => window.clearInterval(timer);
  }, [reload]);

  useEffect(() => {
    // Cancela a consulta anterior para uma resposta atrasada não sobrescrever o filtro atual.
    const controller = new AbortController();
    const current = JSON.parse(key) as Filters;
    setRefreshing(true);

    Promise.all([
      fetchSummary(current, controller.signal),
      current.month === "all" ? null : fetchSummary({ ...current, month: "all" }, controller.signal),
    ])
      .then(([selected, annual]) => {
        setLoaded({ key, selected, annual: annual ?? selected });
        const all = annual ?? selected;
        setOptions({ units: all.units, procedures: all.procedures, benefits: all.benefits });
        setError(null);
        setRefreshing(false);
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "Não foi possível carregar os dados.");
        setRefreshing(false);
      });

    return () => controller.abort();
  }, [key, tick]);

  // Na atualização automática os números continuam na tela; só somem quando o filtro muda.
  const view = loaded?.key === key ? buildView(loaded, filters) : null;
  const updated = view?.lastUpdatedAt ? new Date(view.lastUpdatedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : null;
  const years = Array.from({ length: Math.max(1, currentYear - FIRST_YEAR + 1) }, (_, index) => String(currentYear - index));

  async function copySummary() {
    if (!view) return;
    const scope = [
      filters.unit !== "all" && `Unidade: ${filters.unit}`,
      filters.procedure !== "all" && `Procedimento: ${formatProcedureLabel(filters.procedure)}`,
      filters.benefit !== "all" && `Benefício: ${formatBenefitLabel(filters.benefit)}`,
    ].filter(Boolean);
    const text = [`Cadastro Único — ${view.periodLabel}`, ...scope, "", ...view.highlights.map((item) => `• ${item.text}`), "", updated ? `Dados atualizados em ${updated}.` : ""].join("\n").trim();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Não foi possível copiar o resumo neste navegador.");
    }
  }

  const reversalView = filters.source === "reversals";
  return (
    <div className="@container space-y-4 sm:space-y-5">
      <header className="rounded-[20px] bg-gradient-to-br from-[#082451] via-[#0d3c83] to-[#1767d5] p-5 text-white shadow-[0_18px_45px_rgba(15,58,120,0.2)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">Cadastro Único · {reversalView ? "Pedidos de reversão" : "Registro de atendimento"}</p>
          <button className="rounded-full bg-white/15 px-3 py-2 hover:bg-white/25" onClick={reload} type="button">
            <span className="flex items-center gap-2 text-xs font-bold"><RefreshCcw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Atualizar</span>
          </button>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight @xl:text-4xl">{reversalView ? "Pedidos de reversão" : "Painel do Cadastro Único"}</h1>
        <p className="mt-2 text-sm leading-6 text-blue-100">{updated ? `Dados atualizados em ${updated}.` : "Atualização automática a cada minuto."}</p>
      </header>

      <section aria-label="Filtros" className="grid grid-cols-2 gap-3 rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)] @4xl:grid-cols-6">
        <Select label="Base" value={filters.source} onChange={(value) => setFilters((current) => ({ ...current, source: value as Filters["source"], unit: "all", procedure: "all", benefit: "all" }))} options={[["attendance", "Atendimentos"], ["reversals", "Pedidos de reversão"]]} />
        <Select label="Ano" value={filters.year} onChange={setFilter("year")} options={years.map((item) => [item, item])} />
        <Select label="Mês" value={filters.month} onChange={setFilter("month")} options={[["all", "Ano todo"], ...MONTHS.map((label, index) => [String(index + 1), label] as [string, string])]} />
        <Select className="col-span-2 @4xl:col-span-1" label="Unidade" value={filters.unit} onChange={setFilter("unit")} options={[["all", "Todas"], ...options.units.map((item) => [item.label, item.label] as [string, string])]} />
        <Select label={reversalView ? "Procedimento" : "Procedimento"} value={filters.procedure} onChange={setFilter("procedure")} options={[["all", "Todos"], ...options.procedures.map((item) => [item.label, reversalView ? "Pedido de reversão" : formatProcedureLabel(item.label)] as [string, string])]} />
        <Select label={reversalView ? "Situação do pedido" : "Benefício"} value={filters.benefit} onChange={setFilter("benefit")} options={[["all", "Todos"], ...options.benefits.map((item) => [item.label, formatBenefitLabel(item.label)] as [string, string])]} />
      </section>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</div>}

      {!view ? (
        !error && <p className="py-16 text-center text-sm text-muted-foreground" role="status">Carregando os dados…</p>
      ) : view.total === 0 ? (
        <Panel icon={<ClipboardList className="h-4 w-4" />} title="Nenhum atendimento encontrado" subtitle={`Não há registros em ${view.periodLabel} com os filtros escolhidos.`} />
      ) : (
        <>
          <Panel
            className="border-blue-200 bg-gradient-to-br from-white to-blue-50"
            icon={<Lightbulb className="h-4 w-4" />}
            title={`Em resumo — ${view.periodLabel}`}
            subtitle="O principal, em poucas frases."
            action={
              <button type="button" className="rounded-xl border border-blue-200 bg-white px-3 py-2 text-blue-800 hover:bg-blue-50" onClick={() => void copySummary()}>
                <span className="flex items-center gap-2 text-sm font-semibold" aria-live="polite">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copiado" : "Copiar resumo"}</span>
              </button>
            }
          >
            <ul className="grid gap-2 @3xl:grid-cols-2">
              {view.highlights.map((item) => (
                <li className="flex items-start gap-3 rounded-xl bg-white p-3 text-[15px] leading-6 text-blue-950 ring-1 ring-blue-100" key={item.text}>
                  <span className={`mt-0.5 shrink-0 ${item.alert ? "text-amber-600" : "text-blue-600"}`}>{item.icon}</span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <section aria-label="Números principais" className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
            <Metric icon={<Users className="h-5 w-5" />} label={reversalView ? "Pedidos registrados" : "Atendimentos"} value={formatNumber(view.total)} note={view.periodLabel} />
            <Metric icon={<CalendarDays className="h-5 w-5" />} label="Média por mês" value={view.average === null ? "—" : formatNumber(view.average)} note="meses já encerrados do ano" />
            <Metric icon={<User className="h-5 w-5" />} label="De famílias unipessoais" value={formatPercent(view.singlePersonFamilies, view.total)} note={`${formatNumber(view.singlePersonFamilies)} atendimentos`} />
            <Metric icon={<AlertTriangle className="h-5 w-5" />} label="Benefício com pendência" value={formatNumber(view.pending)} note="bloqueado, suspenso ou cancelado" alert={view.pending > 0} />
          </section>

          <Panel icon={<ChartColumn className="h-4 w-4" />} title={`Atendimentos mês a mês — ${filters.year}`} subtitle="A linha tracejada é a média dos meses encerrados. Toque em uma barra para ver o número.">
            <div className="h-[250px] @xl:h-[320px] @max-2xl:[&_.recharts-label-list]:hidden" aria-hidden="true">
              <ResponsiveContainer height="100%" width="100%">
                <BarChart data={view.chart} margin={{ top: 24, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e5edf7" vertical={false} />
                  <XAxis dataKey="label" interval="preserveStartEnd" minTickGap={4} tickLine={false} axisLine={{ stroke: "#c3d0e2" }} tick={{ fill: "#52637f", fontSize: 12 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ fill: "#64748b", fontSize: 11 }} tickFormatter={formatNumber} />
                  <Tooltip cursor={{ fill: "#eef5fc" }} formatter={(value) => [formatNumber(Number(value)), "Atendimentos"]} />
                  <Bar dataKey="total" maxBarSize={44} radius={[4, 4, 0, 0]} animationBegin={120} animationDuration={850} animationEasing="ease-out">
                    {view.chart.map((item, index) => (
                      <Cell key={item.label} fill={filters.month === "all" ? (item.partial ? BAR_FADED : BAR) : index === Number(filters.month) - 1 ? BAR_DARK : BAR_FADED} />
                    ))}
                    <LabelList dataKey="total" position="top" fill="#29436d" fontSize={11} fontWeight={700} stroke="#fff" strokeWidth={3} paintOrder="stroke" formatter={(value: unknown) => value == null ? "" : formatNumber(Number(value))} />
                  </Bar>
                  {view.average !== null && <ReferenceLine y={view.average} stroke="#64748b" strokeDasharray="5 4" />}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="sr-only">
              <caption>Atendimentos por mês em {filters.year}</caption>
              <tbody>{view.chart.map((item) => <tr key={item.label}><th scope="row">{item.label}</th><td>{item.total === null ? "Ainda não chegou" : formatNumber(item.total)}</td></tr>)}</tbody>
            </table>
            {view.partialMonth && <p className="mt-3 text-xs text-muted-foreground">{view.partialMonth} ainda está em andamento (barra mais clara) e não entra na média.</p>}
          </Panel>

          <Panel icon={<ShieldCheck className="h-4 w-4" />} title={reversalView ? "Situação dos pedidos" : "Situação do benefício"} subtitle={reversalView ? "Pedidos do período, pela situação registrada." : "Atendimentos do período, pela situação registrada."}>
            <ul className="grid grid-cols-2 gap-2 @lg:gap-3 @5xl:grid-cols-4">
              {view.benefits.map((row) => {
                const status = benefitStatus(row.label);
                return (
                  <li className={`rounded-xl border p-3 ${status.tone}`} key={row.label}>
                    <div className="flex items-start gap-2 text-sm font-semibold"><span className="mt-0.5 shrink-0">{status.icon}</span><span>{row.label}</span></div>
                    <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums text-blue-950">
                      <strong className="text-2xl font-extrabold">{formatNumber(row.total)}</strong>
                      <span className="text-sm font-semibold text-slate-600">{formatPercent(row.total, view.total)}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <div className="grid gap-4 @4xl:grid-cols-2">
            <RankingPanel key={`units-${key}`} icon={<Building2 className="h-4 w-4" />} title="Atendimentos por unidade" rows={view.units} total={view.total} />
            <RankingPanel key={`procedures-${key}`} icon={<ClipboardList className="h-4 w-4" />} title={reversalView ? "Situações dos pedidos" : "O que foi feito"} rows={view.procedures} total={view.total} />
          </div>
        </>
      )}
    </div>
  );
}

function buildView({ selected, annual }: Loaded, filters: Filters) {
  const now = new Date();
  const year = Number(filters.year);
  const month = filters.month === "all" ? null : Number(filters.month) - 1;
  // Último mês encerrado do ano escolhido (-1 = nenhum).
  const lastClosed = year < now.getFullYear() ? 11 : year === now.getFullYear() ? now.getMonth() - 1 : -1;
  const totals = MONTHS.map((_, index) => annual.monthly.find((item) => item.month === index + 1)?.total ?? 0);
  const firstWithData = totals.findIndex((value) => value > 0);
  const chart = MONTHS.map((label, index) => ({
    label,
    total: index <= lastClosed || totals[index] > 0 ? totals[index] : null,
    partial: index > lastClosed,
  }));
  const closed = firstWithData >= 0 ? totals.slice(firstWithData, lastClosed + 1) : [];
  const average = closed.length ? Math.round(closed.reduce((sum, value) => sum + value, 0) / closed.length) : null;
  const inProgress = year === now.getFullYear() ? now.getMonth() : null;
  const periodLabel = month === null ? filters.year : `${MONTH_NAMES[month]} de ${filters.year}`;

  const units = groupRanking(selected.units, (label) => label);
  const procedures = groupRanking(selected.procedures, formatProcedureLabel);
  const benefits = groupRanking(selected.benefits, formatBenefitLabel);
  const pending = benefits.filter((row) => ["Bloqueado", "Suspenso", "Cancelado"].includes(row.label)).reduce((sum, row) => sum + row.total, 0);

  const total = selected.total;
  const highlights: { icon: ReactNode; text: string; alert?: boolean }[] = [];
  const icon = "h-5 w-5";

  highlights.push({ icon: <Users className={icon} />, text: `Foram ${formatNumber(total)} ${plural(total, "atendimento", "atendimentos")} em ${periodLabel}${month !== null && month === inProgress ? " até agora (mês em andamento)" : ""}.` });

  // Compara somente meses encerrados, para não confundir mês incompleto com queda.
  const reference = month ?? lastClosed;
  if (reference > 0 && reference <= lastClosed && totals[reference - 1] > 0) {
    const change = Math.round(((totals[reference] - totals[reference - 1]) / totals[reference - 1]) * 100);
    const trend = change === 0 ? "o mesmo volume de" : `${Math.abs(change)}% ${change > 0 ? "a mais" : "a menos"} que`;
    highlights.push({ icon: <CalendarDays className={icon} />, text: `Em ${MONTH_NAMES[reference]} houve ${formatNumber(totals[reference])} atendimentos: ${trend} ${MONTH_NAMES[reference - 1]}.` });
  }

  if (month === null && total > 0) {
    const peak = totals.indexOf(Math.max(...totals));
    highlights.push({ icon: <ChartColumn className={icon} />, text: `O mês de maior movimento foi ${MONTH_NAMES[peak]}, com ${formatNumber(totals[peak])}.` });
  }
  if (filters.unit === "all" && units[0]) highlights.push({ icon: <Building2 className={icon} />, text: `${units[0].label} foi a unidade que mais atendeu: ${formatNumber(units[0].total)} (${formatPercent(units[0].total, total)}).` });
  if (filters.procedure === "all" && procedures[0]) highlights.push({ icon: <ClipboardList className={icon} />, text: `O procedimento mais comum foi ${procedures[0].label}: ${formatPercent(procedures[0].total, total)} dos atendimentos.` });
  if (pending > 0) highlights.push({ icon: <AlertTriangle className={icon} />, alert: true, text: `Atenção: ${formatNumber(pending)} ${plural(pending, "atendimento tinha", "atendimentos tinham")} benefício bloqueado, suspenso ou cancelado (${formatPercent(pending, total)}).` });

  return {
    total, periodLabel, chart, average, units, procedures, benefits, pending, highlights,
    singlePersonFamilies: selected.singlePersonFamilies,
    lastUpdatedAt: selected.lastUpdatedAt,
    partialMonth: inProgress !== null && totals[inProgress] > 0 ? capitalize(MONTH_NAMES[inProgress]) : null,
  };
}

async function fetchSummary(filters: Filters, signal: AbortSignal): Promise<Summary> {
  const params = new URLSearchParams(Object.entries(filters).map(([name, value]) => [name === "source" ? "source" : name, name === "source" ? (value === "reversals" ? "reversals" : "attendance") : value === "all" && name !== "month" ? "" : value]));
  const response = await fetch(`/api/monitoramento/cadastro-unico/summary?${params}`, { cache: "no-store", signal });
  const payload = await response.json() as Summary & { ok: boolean };
  if (!response.ok || !payload.ok) throw new Error("Não foi possível carregar os dados. Tente atualizar em instantes.");
  return payload;
}

function Select({ label, value, onChange, options, className = "" }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][]; className?: string }) {
  return <label className={`block min-w-0 ${className}`}><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span><select className="h-11 w-full min-w-0 rounded-xl border border-blue-100 bg-white px-3 text-sm text-blue-950 shadow-sm" onChange={(event) => onChange(event.target.value)} value={value}>{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></label>;
}

function Metric({ icon, label, value, note, alert = false }: { icon: ReactNode; label: string; value: string; note: string; alert?: boolean }) {
  return (
    <article className={`min-w-0 rounded-2xl border p-4 shadow-[var(--shadow-card)] ${alert ? "border-amber-300 bg-amber-50" : "border-blue-100 bg-white"}`}>
      <span className={alert ? "text-amber-700" : "text-blue-700"}>{icon}</span>
      <p className="mt-2 text-sm font-semibold leading-5 text-slate-600">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums text-blue-950">{value}</p>
      <p className="mt-1 text-xs leading-4 text-muted-foreground">{note}</p>
    </article>
  );
}

function Panel({ icon, title, subtitle, action, className = "border-blue-100 bg-white", children }: { icon: ReactNode; title: string; subtitle: string; action?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-[18px] border p-4 shadow-[var(--shadow-card)] sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100/70 text-blue-700">{icon}</span>
          <div className="min-w-0"><h2 className="font-bold text-blue-950">{title}</h2><p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p></div>
        </div>
        {action}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}

function RankingPanel({ icon, title, rows, total }: { icon: ReactNode; title: string; rows: Ranking[]; total: number }) {
  const [expanded, setExpanded] = useState(false);
  const max = Math.max(1, ...rows.map((row) => row.total));
  return (
    <Panel icon={icon} title={title} subtitle="Do maior para o menor, com a participação no total.">
      <ol className="space-y-3">
        {(expanded ? rows : rows.slice(0, 8)).map((row) => (
          <li key={row.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 break-words text-blue-950">{row.label}</span>
              <span className="shrink-0 tabular-nums"><strong className="text-blue-950">{formatNumber(row.total)}</strong> <span className="inline-block w-12 text-right text-muted-foreground">{formatPercent(row.total, total)}</span></span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${(row.total / max) * 100}%`, backgroundColor: BAR }} /></div>
          </li>
        ))}
      </ol>
      {rows.length > 8 && <button type="button" className="mt-4 text-blue-700" onClick={() => setExpanded(!expanded)}><span className="text-sm font-semibold">{expanded ? "Mostrar menos" : `Ver todos (${rows.length})`}</span></button>}
    </Panel>
  );
}

function benefitStatus(label: string) {
  const icon = "h-4 w-4";
  if (label === "Liberado") return { tone: "border-emerald-200 bg-emerald-50 text-emerald-800", icon: <CircleCheck className={icon} /> };
  if (label === "Bloqueado") return { tone: "border-amber-300 bg-amber-50 text-amber-800", icon: <Ban className={icon} /> };
  if (label === "Suspenso") return { tone: "border-orange-300 bg-orange-50 text-orange-800", icon: <PauseCircle className={icon} /> };
  if (label === "Cancelado") return { tone: "border-red-200 bg-red-50 text-red-800", icon: <XCircle className={icon} /> };
  return { tone: "border-slate-200 bg-slate-50 text-slate-700", icon: <CircleHelp className={icon} /> };
}

/** Une grafias diferentes do mesmo item (ex.: "informacao" e "informação"). */
function groupRanking(rows: Ranking[], format: (label: string) => string): Ranking[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(format(row.label), (totals.get(format(row.label)) ?? 0) + row.total);
  return [...totals].map(([label, total]) => ({ label, total })).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "pt-BR"));
}

function formatNumber(value: number) { return new Intl.NumberFormat("pt-BR").format(value); }
function formatPercent(part: number, total: number) {
  if (!total) return "—";
  const ratio = part / total;
  return ratio > 0 && ratio < 0.01 ? "<1%" : new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0 }).format(ratio);
}
function plural(count: number, one: string, many: string) { return count === 1 ? one : many; }
function capitalize(value: string) { return value.charAt(0).toUpperCase() + value.slice(1); }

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
