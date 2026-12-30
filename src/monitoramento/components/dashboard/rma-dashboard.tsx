"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMemo, useState, type ReactNode } from "react";
import { ChartColumn, Copy, LayoutGrid, Lightbulb, Trophy } from "lucide-react";
import Link from "next/link";

import type { ExecutiveDashboardData } from "@/monitoramento/services/executive-dashboard";
import { PageContainer } from "@/monitoramento/components/ui/page-container";
import { MetricCard } from "@/monitoramento/components/ui/metric-card";
import { cn } from "@/monitoramento/lib/utils/cn";

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const BAR = "#2a78d6";
const BAR_DARK = "#0d366b";
const BAR_FADED = "#b7d3f6";
/** Escala sequencial (claro → escuro) do mapa de calor. */
const HEAT = ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"];
const RED = "#dc2626";
const RED_DARK = "#991b1b";
const RED_FADED = "#fecaca";
const RED_HEAT = ["#fee2e2", "#fecaca", "#fca5a5", "#f87171", "#ef4444", "#dc2626", "#991b1b"];

type Network = "all" | "cras" | "creas" | "centro_pop";
/** `null` = nenhuma informação publicada (diferente de zero). */
type MonthValue = number | null;
type Series = { id: string; name: string; points: MonthValue[] };
type ServiceComparison = { label: string; code: Network; value: number; tone: "blue" | "red" | "amber" | "slate" };
type PressureRow = { name: string; flow: number; families: number; ratio: number };

function indicatorNetwork(code: string): Network {
  if (code.includes("centro_pop")) return "centro_pop";
  if (code.includes("atendimentos_cras")) return "cras";
  if (code.includes("atendimentos_creas")) return "creas";
  if (code.includes("paefi")) return "creas";
  if (code.includes("paif")) return "cras";
  return "all";
}

export function RmaDashboard({ data }: { data: ExecutiveDashboardData }) {
  const rmaForm = data.formVersions.find((form) => form.code === "rma-2026-v1");
  const rmaIndicators = data.indicators.filter((indicator) => indicator.formVersionId === rmaForm?.id);
  const defaultIndicator = rmaIndicators.find((indicator) => indicatorNetwork(indicator.code) === "cras") ?? rmaIndicators[0];
  const [year, setYear] = useState("2026");
  const [month, setMonth] = useState("all");
  const [indicatorId, setIndicatorId] = useState(defaultIndicator?.id ?? "all");
  const [unitId, setUnitId] = useState("all");
  const [view, setView] = useState<"cards" | "heatmap">("cards");

  const selectedIndicator = rmaIndicators.find((indicator) => indicator.id === indicatorId);
  const effectiveServiceType = selectedIndicator ? indicatorNetwork(selectedIndicator.code) : "all";
  const indicatorOptions = rmaIndicators.map((indicator) => ({ value: indicator.id, label: indicator.displayName }));
  const isPaif = selectedIndicator?.code === "rma_2026_familias_paif";
  const isPaefi = selectedIndicator?.code === "rma_2026_familias_paefi";
  const isFamilyFollowUp = isPaif || isPaefi;
  const chartBar = isPaefi ? RED : BAR;
  const chartBarDark = isPaefi ? RED_DARK : BAR_DARK;
  const chartBarFaded = isPaefi ? RED_FADED : BAR_FADED;
  const heatScale = isPaefi ? RED_HEAT : HEAT;

  const visibleUnits = useMemo(
    () => data.units.filter((unit) =>
      (unit.unitType === "cras" || unit.unitType === "creas" || unit.unitType === "centro_pop")
      && (effectiveServiceType === "all" || unit.unitType === effectiveServiceType)),
    [data.units, effectiveServiceType],
  );

  /** Uma única passada pelos snapshots: unidade → 12 meses. */
  const series = useMemo<Series[]>(() => {
    const byUnit = new Map<string, MonthValue[]>(visibleUnits.map((unit) => [unit.id, Array<MonthValue>(12).fill(null)]));

    for (const snapshot of data.snapshots) {
      const points = byUnit.get(snapshot.unitId);
      if (
        !points
        || snapshot.formVersionId !== rmaForm?.id
        || snapshot.snapshotKind !== "indicator_value"
        || snapshot.valueStatus !== "informed"
        || snapshot.numericValue === null
        || snapshot.referenceYear !== Number(year)
        || (indicatorId !== "all" && snapshot.indicatorId !== indicatorId)
      ) continue;
      const index = snapshot.referenceMonth - 1;
      points[index] = (points[index] ?? 0) + snapshot.numericValue;
    }

    return visibleUnits.map((unit) => ({ id: unit.id, name: unit.name, points: byUnit.get(unit.id)! }));
  }, [data.snapshots, visibleUnits, rmaForm?.id, year, indicatorId]);

  const selectedMonth = month === "all" ? null : Number(month) - 1;
  const activeUnit = series.find((row) => row.id === unitId);
  const networkLabel = effectiveServiceType === "all" ? "CRAS, CREAS e Centro POP" : effectiveServiceType === "centro_pop" ? "Centro POP" : effectiveServiceType.toUpperCase();
  const unitNoun = effectiveServiceType === "all" ? "unidades" : networkLabel;

  const monthly = useMemo(() => {
    const scope = activeUnit ? [activeUnit] : series;
    return MONTHS.map((label, index) => {
      const informed = scope.map((row) => row.points[index]).filter((value): value is number => value !== null);
      return {
        label,
        value: informed.length ? informed.reduce((sum, value) => sum + value, 0) : null,
        reporting: informed.length,
        expected: scope.length,
      };
    });
  }, [series, activeUnit]);

  const period = monthly.filter((point, index) => point.value !== null && (selectedMonth === null || index === selectedMonth));
  const total = period.reduce((sum, point) => sum + (point.value ?? 0), 0);
  const average = period.length ? Math.round(total / period.length) : null;
  const periodLabel = selectedMonth === null ? year : `${MONTHS[selectedMonth]}/${year}`;
  const latestInformed = [...monthly].reverse().find((point) => point.value !== null) ?? null;
  const familyFollowUpPoint = selectedMonth === null ? latestInformed : period[0] ?? null;
  const summaryValue = isFamilyFollowUp ? familyFollowUpPoint?.value ?? null : period.length ? total : null;
  const summaryLabel = isFamilyFollowUp
    ? selectedMonth === null ? "Último valor informado" : `Valor de ${periodLabel}`
    : `Total em ${periodLabel}`;
  const summaryDescription = isFamilyFollowUp && familyFollowUpPoint
    ? `${familyFollowUpPoint.label}/${year}`
    : undefined;
  const peak = monthly.reduce<(typeof monthly)[number] | null>(
    (best, point) => point.value !== null && (best === null || point.value > (best.value ?? 0)) ? point : best,
    null,
  );
  const emptyMonths = monthly.filter((point) => point.value === null).map((point) => point.label);
  const reportingUnits = (activeUnit ? [activeUnit] : series).filter((row) =>
    row.points.some((value, index) => value !== null && (selectedMonth === null || index === selectedMonth))).length;

  const ranking = useMemo(() => series.map((row) => {
    const values = row.points.filter((value, index): value is number => value !== null && (selectedMonth === null || index === selectedMonth));
    const rowTotal = values.reduce((sum, value) => sum + value, 0);
    return { ...row, total: rowTotal, months: values.length, average: values.length ? Math.round(rowTotal / values.length) : null };
  }).sort((a, b) => b.total - a.total), [series, selectedMonth]);

  const maxCell = Math.max(1, ...series.flatMap((row) => row.points.map((value) => value ?? 0)));
  const maxRank = Math.max(1, ...ranking.map((row) => row.total));
  const maxMonthly = Math.max(1, ...monthly.map((point) => point.value ?? 0));
  const toggleUnit = (id: string) => setUnitId((current) => current === id ? "all" : id);

  const pointsByIndicator = useMemo(() => {
    const result = new Map<string, Map<string, MonthValue[]>>();
    for (const indicator of rmaIndicators) {
      result.set(indicator.id, new Map(visibleUnits.map((unit) => [unit.id, Array<MonthValue>(12).fill(null)])));
    }
    for (const snapshot of data.snapshots) {
      if (
        snapshot.formVersionId !== rmaForm?.id
        || snapshot.snapshotKind !== "indicator_value"
        || snapshot.valueStatus !== "informed"
        || snapshot.numericValue === null
        || snapshot.referenceYear !== Number(year)
        || !snapshot.indicatorId
      ) continue;
      const unitPoints = result.get(snapshot.indicatorId)?.get(snapshot.unitId);
      if (unitPoints) unitPoints[snapshot.referenceMonth - 1] = (unitPoints[snapshot.referenceMonth - 1] ?? 0) + snapshot.numericValue;
    }
    return result;
  }, [data.snapshots, rmaForm?.id, rmaIndicators, visibleUnits, year]);

  const serviceComparison = useMemo<ServiceComparison[]>(() => {
    const definitions: Array<[Network, string, ServiceComparison["tone"]]> = [
      ["cras", "CRAS", "blue"],
      ["creas", "CREAS", "red"],
      ["centro_pop", "Centro POP", "amber"],
    ];
    return definitions.map(([code, label, tone]) => {
      const indicators = rmaIndicators.filter((indicator) => indicatorNetwork(indicator.code) === code);
      const values = indicators.flatMap((indicator) => Array.from(pointsByIndicator.get(indicator.id)?.values() ?? []).flatMap((points) =>
        selectedMonth === null ? points.filter((value): value is number => value !== null) : [points[selectedMonth] ?? null].filter((value): value is number => value !== null),
      ));
      return { code, label, tone, value: values.reduce((sum, value) => sum + value, 0) };
    }).filter((item) => item.value > 0);
  }, [pointsByIndicator, rmaIndicators, selectedMonth]);

  const pressureRows = useMemo<PressureRow[]>(() => {
    const attendanceCode = effectiveServiceType === "cras" ? "rma_2026_quantidade_atendimentos_cras" : effectiveServiceType === "creas" ? "rma_2026_quantidade_atendimentos_creas" : null;
    const familyCode = effectiveServiceType === "cras" ? "rma_2026_familias_paif" : effectiveServiceType === "creas" ? "rma_2026_familias_paefi" : null;
    const attendance = rmaIndicators.find((indicator) => indicator.code === attendanceCode);
    const family = rmaIndicators.find((indicator) => indicator.code === familyCode);
    if (!attendance || !family) return [];

    return visibleUnits
      .filter((unit) => unit.unitType === effectiveServiceType)
      .map((unit) => {
        const flow = pointsByIndicator.get(attendance.id)?.get(unit.id) ?? [];
        const families = pointsByIndicator.get(family.id)?.get(unit.id) ?? [];
        const monthIndex = selectedMonth ?? latestCommonMonth(flow, families);
        const flowValue = monthIndex < 0 ? 0 : flow[monthIndex] ?? 0;
        const familyValue = monthIndex < 0 ? 0 : families[monthIndex] ?? 0;
        return { name: unit.name, flow: flowValue, families: familyValue, ratio: familyValue > 0 ? flowValue / familyValue : 0 };
      })
      .filter((row) => row.flow > 0 || row.families > 0)
      .sort((a, b) => b.ratio - a.ratio);
  }, [effectiveServiceType, pointsByIndicator, rmaIndicators, selectedMonth, visibleUnits]);

  const recentMonths = monthly.filter((point): point is typeof point & { value: number } => point.value !== null).slice(-2);
  const recentChange = recentMonths.length === 2 && recentMonths[0].value > 0
    ? ((recentMonths[1].value - recentMonths[0].value) / recentMonths[0].value) * 100
    : null;
  const topUnit = ranking[0] ?? null;
  const summaryPeriod = selectedMonth === null ? `em ${year}` : `em ${periodLabel}`;
  const summaryLines = [
    isFamilyFollowUp
      ? familyFollowUpPoint
        ? `O último valor informado foi ${formatNumber(familyFollowUpPoint.value ?? 0)} em ${familyFollowUpPoint.label}/${year}.`
        : "Ainda não há valor informado para este indicador."
      : total > 0
        ? `Foram ${formatNumber(total)} registros ${summaryPeriod}.`
        : "Ainda não há registros publicados para o período selecionado.",
    peak
      ? `O maior movimento ocorreu em ${peak.label}, com ${formatNumber(peak.value ?? 0)} registros.`
      : "Não foi possível identificar o mês de maior movimento.",
    topUnit && topUnit.total > 0
      ? `${topUnit.name} apresentou o maior volume no período, com ${formatNumber(topUnit.total)} registros.`
      : "Nenhuma unidade possui dados suficientes para comparação.",
    `Há dados publicados para ${reportingUnits} de ${activeUnit ? 1 : series.length} ${unitNoun}.`,
  ];
  const summaryText = `Em resumo — ${year}\n${summaryLines.join("\n")}`;
  const [summaryCopied, setSummaryCopied] = useState(false);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText);
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 1800);
    } catch {
      setSummaryCopied(false);
    }
  }

  return (
    <PageContainer wide className="@container space-y-4 sm:space-y-5">
      <header className="rounded-[20px] bg-gradient-to-br from-[#082451] via-[#0d3c83] to-[#1767d5] p-5 text-white shadow-[0_18px_45px_rgba(15,58,120,0.2)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">Dados RMA · Vigilância socioassistencial</p>
          <div className="flex items-center gap-2"><Link className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold hover:bg-white/25" href="/monitoramento/rma/lancamento">Lançamento mensal</Link><span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">RMA {year}</span></div>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight @xl:text-4xl">Atendimentos — {activeUnit?.name ?? networkLabel}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Acompanhe o volume mensal e compare o desempenho das unidades da rede.</p>
      </header>

      <section aria-label="Filtros de análise" className="rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)]">
        <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-[90px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <FilterSelect label="Ano" value={year} onChange={setYear} options={[{ value: "2026", label: "2026" }]} />
          <FilterSelect
            className="order-last col-span-2 @4xl:order-none @4xl:col-span-1"
            label="Indicador"
            value={indicatorId}
            onChange={(value) => {
              setIndicatorId(value);
              setUnitId("all");
            }}
            options={indicatorOptions}
          />
          <FilterSelect label="Competência" value={month} onChange={setMonth} options={[{ value: "all", label: "Todos" }, ...MONTHS.map((label, index) => ({ value: String(index + 1), label }))]} />
          <FilterSelect className="order-last col-span-2 @4xl:order-none @4xl:col-span-1" label="Unidade em destaque" value={unitId} onChange={setUnitId} options={[{ value: "all", label: "Todas" }, ...visibleUnits.map((unit) => ({ value: unit.id, label: unit.name }))]} />
        </div>
      </section>

      <section aria-labelledby="rma-summary-title" className="rounded-[18px] border border-blue-200 bg-[linear-gradient(135deg,#f7fbff_0%,#eef6ff_100%)] p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <Lightbulb className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 id="rma-summary-title" className="font-bold text-blue-950">Em resumo — {year}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">O principal, em poucas frases.</p>
            </div>
          </div>
          <button
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-700 shadow-sm transition hover:border-blue-400 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-300"
            onClick={copySummary}
            type="button"
          >
            <Copy className="h-4 w-4" />
            {summaryCopied ? "Copiado" : "Copiar resumo"}
          </button>
        </div>
        <ul className="mt-4 grid gap-2 md:grid-cols-2" aria-live="polite">
          {summaryLines.map((line, index) => (
            <li className="rounded-xl border border-blue-100 bg-white/80 px-3 py-2.5 text-sm leading-6 text-blue-950" key={`${index}-${line}`}>
              {line}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Resumo" className="grid grid-cols-2 gap-3 @5xl:grid-cols-4 [&_.icon-surface]:hidden @3xl:[&_.icon-surface]:inline-flex">
        <MetricCard icon="indicators" label={summaryLabel} value={summaryValue === null ? "—" : formatNumber(summaryValue)} description={summaryDescription} />
        <MetricCard icon="executive" label={selectedMonth === null ? "Média mensal" : "Média do mês"} value={average === null ? "—" : formatNumber(average)} description={selectedMonth === null ? `${period.length} meses com dados` : undefined} />
        <MetricCard icon="indicators" label="Maior mês do ano" value={peak ? formatNumber(peak.value ?? 0) : "—"} description={peak ? `${peak.label}/${year}` : undefined} />
        <MetricCard icon="units" label="Unidades com dados" value={`${reportingUnits} de ${activeUnit ? 1 : series.length}`} description={activeUnit?.name ?? networkLabel} />
      </section>

      <section aria-label="Leitura da Vigilância" className="grid gap-3 @5xl:grid-cols-[1.25fr_1fr]">
        <Panel icon={<Lightbulb className="h-4 w-4" />} title="Leitura da Vigilância" subtitle="Indicadores derivados para apoiar a análise da gestão.">
          <div className="grid gap-3 sm:grid-cols-2">
            <InsightCard
              label="Tendência recente"
              value={recentChange === null ? "Sem comparação" : `${recentChange >= 0 ? "+" : ""}${recentChange.toFixed(1).replace(".", ",")}%`}
              description={recentMonths.length === 2 ? `${recentMonths[0].label} → ${recentMonths[1].label}` : "Aguardando dois meses publicados"}
              tone={recentChange !== null && recentChange < 0 ? "green" : "blue"}
            />
            <InsightCard
              label="Prioridade de análise"
              value={topUnit?.name ?? "Sem dados"}
              description={topUnit ? `${formatNumber(topUnit.total)} no período · maior volume` : "Nenhuma unidade comparável"}
              tone="amber"
            />
          </div>
          <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/45 p-3 text-sm leading-6 text-blue-950">
            <span className="font-bold">Leitura sugerida: </span>
            {recentChange === null
              ? "a Vigilância precisa de pelo menos dois meses publicados para avaliar a tendência."
              : recentChange >= 0
                ? `a demanda cresceu ${Math.abs(recentChange).toFixed(1).replace(".", ",")}% no último intervalo comparável; vale verificar se há mudança territorial ou aumento de procura.`
                : `a demanda caiu ${Math.abs(recentChange).toFixed(1).replace(".", ",")}% no último intervalo comparável; confirme se a queda é real ou se existe subregistro.`}
          </div>
        </Panel>

        <Panel icon={<LayoutGrid className="h-4 w-4" />} title="Comparação entre serviços" subtitle="Volume agregado dos serviços publicados no período.">
          <div className="space-y-3">
            {serviceComparison.length === 0 ? <Empty /> : serviceComparison.map((item) => {
              const maximum = Math.max(1, ...serviceComparison.map((row) => row.value));
              const color = item.tone === "red" ? "#dc2626" : item.tone === "amber" ? "#d97706" : item.tone === "slate" ? "#64748b" : "#2a78d6";
              return (
                <div key={item.code}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-blue-950">{item.label}</span>
                    <span className="font-bold tabular-nums text-blue-950">{formatNumber(item.value)}</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                    <span className="block h-full rounded-full transition-[width] duration-700 ease-out" style={{ backgroundColor: color, width: `${(item.value / maximum) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        {pressureRows.length > 0 ? (
          <Panel icon={<Trophy className="h-4 w-4" />} title={`Pressão sobre ${effectiveServiceType === "cras" ? "o CRAS" : "o CREAS"}`} subtitle="Atendimentos registrados por família em acompanhamento no último mês comum disponível.">
            <div className="monitoramento-table-scroll">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="border-b border-blue-100 text-left text-xs uppercase text-muted-foreground">
                  <tr><th className="px-2 py-2">Unidade</th><th className="px-2 py-2 text-right">Atendimentos</th><th className="px-2 py-2 text-right">Famílias</th><th className="px-2 py-2 text-right">Pressão</th></tr>
                </thead>
                <tbody>{pressureRows.slice(0, 8).map((row) => <tr className="border-b border-blue-50 last:border-0" key={row.name}><th className="px-2 py-2.5 text-left font-semibold text-blue-950">{row.name}</th><td className="px-2 py-2.5 text-right tabular-nums">{formatNumber(row.flow)}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatNumber(row.families)}</td><td className="px-2 py-2.5 text-right font-bold tabular-nums text-blue-800">{row.ratio.toFixed(1).replace(".", ",")}x</td></tr>)}</tbody>
              </table>
            </div>
          </Panel>
        ) : null}

        <Panel icon={<Trophy className="h-4 w-4" />} title="Prioridades para análise" subtitle="Unidades que concentram maior volume no recorte selecionado.">
          <ol className="space-y-2">
            {ranking.slice(0, 5).map((row, index) => <li className="flex items-center gap-3 rounded-xl border border-blue-100 bg-white px-3 py-2.5" key={row.id}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-extrabold text-blue-700">{index + 1}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold text-blue-950">{row.name}</span><span className="text-sm font-bold tabular-nums text-blue-900">{formatNumber(row.total)}</span></li>)}
            {ranking.length === 0 ? <li className="text-sm text-muted-foreground">Nenhuma unidade encontrada para análise.</li> : null}
          </ol>
        </Panel>
      </section>

      <Panel icon={<ChartColumn className="h-4 w-4" />} title="Evolução mensal" subtitle={`${activeUnit?.name ?? `Soma de todos os ${unitNoun}`}. A linha tracejada é a média mensal do ano.`}>
        <div className="h-[260px] @xl:h-[340px] @max-2xl:[&_.recharts-label-list]:hidden" aria-hidden="true">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart data={monthly} margin={{ bottom: 0, left: 0, right: 4, top: 24 }}>
              <CartesianGrid stroke="#e5edf7" vertical={false} />
              <XAxis axisLine={{ stroke: "#c3d0e2" }} dataKey="label" interval="preserveStartEnd" minTickGap={4} tick={{ fill: "#52637f", fontSize: 12 }} tickLine={false} />
              <YAxis axisLine={false} tick={{ fill: "#64748b", fontSize: 11 }} tickFormatter={formatCompact} tickLine={false} width={40} />
              <Tooltip content={<MonthTooltip />} cursor={{ fill: "#eef5fc" }} />
              <Bar dataKey="value" maxBarSize={44} radius={[4, 4, 0, 0]} animationBegin={120} animationDuration={850} animationEasing="ease-out">
                {monthly.map((point, index) => <Cell key={point.label} fill={isPaefi ? scaleColor(point.value, maxMonthly, heatScale) : selectedMonth === null ? chartBar : index === selectedMonth ? chartBarDark : chartBarFaded} />)}
                <LabelList dataKey="value" position="top" fill="#29436d" fontSize={11} fontWeight={700} stroke="#fff" strokeWidth={3} paintOrder="stroke" formatter={(value: unknown) => value === null || value === undefined ? "" : formatNumber(Number(value))} />
              </Bar>
              {peak && <ReferenceLine y={Math.round(monthly.reduce((sum, point) => sum + (point.value ?? 0), 0) / (12 - emptyMonths.length))} stroke="#64748b" strokeDasharray="5 4" />}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="sr-only">
          <caption>Atendimentos por mês em {year}</caption>
          <tbody>{monthly.map((point) => <tr key={point.label}><th scope="row">{point.label}</th><td>{point.value === null ? "Sem dados" : formatNumber(point.value)}</td></tr>)}</tbody>
        </table>
        {emptyMonths.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Sem dados publicados: {emptyMonths.join(", ")}.</p>}
      </Panel>

      <Panel
        icon={<LayoutGrid className="h-4 w-4" />}
        title={`Desempenho por unidade — ${networkLabel}`}
        subtitle={view === "cards" ? "Todas na mesma escala. Toque em uma barra para ver o valor, ou no nome para destacar a unidade." : "Quanto mais escura a célula, maior o volume. “–” indica sem dados."}
        action={<Segmented label="Forma de visualização" value={view} onChange={setView} options={[{ value: "cards", label: "Gráficos" }, { value: "heatmap", label: "Mapa de calor" }]} />}
      >
        {series.length === 0 ? <Empty /> : view === "cards" ? (
          <div className="grid grid-cols-2 gap-2 @lg:gap-3 @4xl:grid-cols-3 @7xl:grid-cols-4">
            {series.map((row) => <UnitChart key={row.id} row={row} max={maxCell} selected={row.id === unitId} selectedMonth={selectedMonth} colors={isPaefi ? RED_HEAT : HEAT} bar={chartBar} barDark={chartBarDark} barFaded={chartBarFaded} onSelect={() => toggleUnit(row.id)} />)}
          </div>
        ) : (
          <div className="monitoramento-table-scroll">
            <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-0.5 text-center text-xs tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="sticky left-0 z-10 w-32 bg-white py-1 text-left font-semibold @3xl:w-52">Unidade</th>
                  {MONTHS.map((label, index) => <th className={cn("py-1 font-semibold", index === selectedMonth && "text-blue-950 underline underline-offset-4")} key={label}>{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {series.map((row) => (
                  <tr key={row.id}>
                    <th className="sticky left-0 z-10 bg-white text-left" scope="row">
                      <button type="button" aria-pressed={row.id === unitId} className={cn("w-full rounded-md px-2 py-2 text-left text-blue-950", row.id === unitId && "bg-blue-100")} onClick={() => toggleUnit(row.id)} title={row.name}><span className="block truncate text-xs font-semibold">{row.name}</span></button>
                    </th>
                    {row.points.map((value, index) => {
                      const step = value === null || value === 0 ? -1 : Math.min(heatScale.length - 1, Math.floor((value / maxCell) * heatScale.length));
                      return (
                        <td
                          className={cn("h-9 rounded-[4px] font-semibold", value === null && "bg-slate-50 text-slate-400", value === 0 && "bg-slate-100 text-slate-600", step >= 0 && (step >= 4 ? "text-white" : "text-[#0b1f3f]"))}
                          key={MONTHS[index]}
                          style={step >= 0 ? { backgroundColor: heatScale[step] } : undefined}
                          title={`${row.name} · ${MONTHS[index]}: ${value === null ? "sem dados" : formatNumber(value)}`}
                        >
                          {value === null ? "–" : formatCompact(value)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel icon={<Trophy className="h-4 w-4" />} title={`Ranking de desempenho — ${periodLabel}`} subtitle="Total no período, média por mês com dados e meses publicados.">
        {ranking.length === 0 ? <Empty /> : (
          <>
            <div className="hidden grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1.6fr)_5rem_6rem_5rem] gap-3 border-b border-blue-100 px-2 pb-2 text-xs font-semibold uppercase text-muted-foreground @3xl:grid" aria-hidden="true">
              <span>Pos.</span><span>Unidade</span><span>Comparativo</span><span className="text-right">Total</span><span className="text-right">Média/mês</span><span className="text-right">Meses</span>
            </div>
            <ol>
              {ranking.map((row, index) => (
                <li className="border-b border-blue-50 last:border-0" key={row.id}>
                  <button type="button" aria-pressed={row.id === unitId} onClick={() => toggleUnit(row.id)} className={cn("grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-3 text-left tabular-nums hover:bg-slate-50 @3xl:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1.6fr)_5rem_6rem_5rem]", row.id === unitId && "bg-blue-50 hover:bg-blue-50")}>
                    <span className="text-sm font-extrabold text-blue-700">{index + 1}º</span>
                    <span className="text-sm truncate font-bold text-blue-950">{row.name}</span>
                    <span className="col-span-2 col-start-2 row-start-2 h-2 rounded-full bg-slate-100 @3xl:col-span-1 @3xl:col-start-3 @3xl:row-start-1">
                      <span className="block h-full rounded-full" style={{ width: `${(row.total / maxRank) * 100}%`, backgroundColor: chartBar }} />
                    </span>
                    <span className="col-start-3 row-start-1 text-right text-sm font-bold text-blue-950 @3xl:col-start-4">{row.months ? formatNumber(row.total) : "—"}</span>
                    <span className="col-span-2 col-start-2 text-xs text-muted-foreground @3xl:col-span-1 @3xl:col-start-5 @3xl:row-start-1 @3xl:text-right @3xl:text-sm">
                      <span className="@3xl:hidden">Média/mês: </span>{row.average === null ? "—" : formatNumber(row.average)}
                      <span className="@3xl:hidden"> · {row.months} {row.months === 1 ? "mês" : "meses"} com dados</span>
                    </span>
                    <span className="hidden text-right text-sm @3xl:col-start-6 @3xl:row-start-1 @3xl:block">{row.months}/{selectedMonth === null ? 12 : 1}</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </Panel>
    </PageContainer>
  );
}

function scaleColor(value: number | null, max: number, colors: string[]) {
  if (value === null || value <= 0) return colors[0];
  return colors[Math.min(colors.length - 1, Math.floor((value / max) * colors.length))];
}

function UnitChart({ row, max, selected, selectedMonth, colors, bar, barDark, barFaded, onSelect }: { row: Series; max: number; selected: boolean; selectedMonth: number | null; colors: string[]; bar: string; barDark: string; barFaded: string; onSelect: () => void }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const informed = row.points.filter((value): value is number => value !== null);
  const focus = hovered ?? selectedMonth;
  const focusValue = focus === null ? null : row.points[focus];
  const readout = focus !== null
    ? `${MONTHS[focus]}: ${focusValue === null ? "sem dados" : formatNumber(focusValue!)}`
    : informed.length ? `Total: ${formatNumber(informed.reduce((sum, value) => sum + value, 0))}` : "Sem dados";

  return (
    <article className={cn("min-w-0 rounded-2xl border p-3 transition", selected ? "border-blue-500 bg-blue-50/60 ring-2 ring-blue-200" : "border-blue-100 bg-white")}>
      <button type="button" aria-pressed={selected} className="block w-full text-left text-blue-950" onClick={onSelect} title={row.name}><span className="block truncate text-sm font-bold">{row.name}</span></button>
      <p className="mt-0.5 text-xs font-semibold tabular-nums text-muted-foreground" aria-live="polite">{readout}</p>
      <div className="mt-3 flex h-20 items-stretch gap-0.5 border-b border-slate-300" onPointerLeave={(event) => { if (event.pointerType === "mouse") setHovered(null); }}>
        {row.points.map((value, index) => (
          <div aria-label={`${MONTHS[index]}: ${value === null ? "sem dados" : formatNumber(value)}`} className={cn("flex flex-1 cursor-pointer items-end rounded-t", hovered === index && "bg-blue-100/70")} key={MONTHS[index]} onClick={() => setHovered(index)} onPointerEnter={() => setHovered(index)} role="img">
            {value !== null && <div className="w-full rounded-t-[3px]" style={{ height: `${Math.max(2, (value / max) * 100)}%`, backgroundColor: colors === HEAT || colors === RED_HEAT ? scaleColor(value, max, colors) : focus === null ? bar : focus === index ? barDark : barFaded }} />}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 text-center text-[10px] text-slate-500" aria-hidden="true">
        {MONTHS.map((label) => <span className="flex-1" key={label}>{label[0]}</span>)}
      </div>
    </article>
  );
}

function MonthTooltip({ active, payload }: { active?: boolean; payload?: { payload: { label: string; value: MonthValue; reporting: number; expected: number } }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-muted-foreground">{point.label}</p>
      <p className="text-base font-extrabold text-blue-950">{point.value === null ? "Sem dados" : formatNumber(point.value)}</p>
      <p className="text-muted-foreground">{point.reporting} de {point.expected} unidade(s) informaram</p>
    </div>
  );
}

function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex h-11 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label={label}>
      {options.map((option) => (
        <button type="button" aria-pressed={option.value === value} className={cn("flex-1 whitespace-nowrap rounded-lg px-3", option.value === value ? "bg-white text-blue-800 shadow-sm" : "text-slate-600 hover:text-blue-950")} key={option.value} onClick={() => onChange(option.value)}>
          <span className="text-sm font-semibold">{option.label}</span>
        </button>
      ))}
    </div>
  );
}

function FilterSelect({ label, value, onChange, options, className }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <select className="h-11 w-full min-w-0 rounded-xl border border-blue-100 bg-white px-3 text-sm text-blue-950 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" onChange={(event) => onChange(event.target.value)} value={value}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

function Panel({ icon, title, subtitle, action, children }: { icon: ReactNode; title: string; subtitle: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">{icon}</span>
          <div className="min-w-0">
            <h2 className="font-bold text-blue-950">{title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function InsightCard({ label, value, description, tone }: { label: string; value: string; description: string; tone: "blue" | "green" | "amber" }) {
  const styles = {
    blue: "border-blue-100 bg-blue-50/45 text-blue-800",
    green: "border-emerald-100 bg-emerald-50/55 text-emerald-800",
    amber: "border-amber-100 bg-amber-50/65 text-amber-800",
  }[tone];

  return (
    <div className={cn("min-w-0 rounded-xl border p-3", styles)}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-75">{label}</p>
      <p className="mt-1 truncate text-lg font-extrabold">{value}</p>
      <p className="mt-1 truncate text-xs text-slate-600">{description}</p>
    </div>
  );
}

function Empty() {
  return <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma unidade encontrada para esta rede.</p>;
}

function formatNumber(value: number) { return new Intl.NumberFormat("pt-BR").format(value); }
function formatCompact(value: number) { return value < 10000 ? formatNumber(value) : new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value); }

function latestCommonMonth(first: MonthValue[], second: MonthValue[]): number {
  for (let index = Math.min(first.length, second.length) - 1; index >= 0; index -= 1) {
    if (first[index] !== null && second[index] !== null) return index;
  }
  return -1;
}
