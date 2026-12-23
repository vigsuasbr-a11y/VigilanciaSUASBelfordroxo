"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMemo, useState } from "react";
import { Building2, ChartNoAxesCombined, Filter, TrendingUp } from "lucide-react";

import type { ExecutiveDashboardData } from "@/monitoramento/services/executive-dashboard";
import { PageContainer } from "@/monitoramento/components/ui/page-container";
import { PageHeader } from "@/monitoramento/components/ui/page-header";
import { MetricCard } from "@/monitoramento/components/ui/metric-card";
import { cn } from "@/monitoramento/lib/utils/cn";

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const COLORS = ["#2563eb", "#0f766e", "#f59e0b", "#db2777", "#7c3aed", "#0891b2", "#65a30d", "#ea580c", "#4f46e5", "#be123c", "#0284c7", "#16a34a", "#9333ea", "#ca8a04", "#475569"];

export function RmaDashboard({ data }: { data: ExecutiveDashboardData }) {
  const rmaForm = data.formVersions.find((form) => form.code === "rma-2026-v1");
  const rmaIndicators = data.indicators.filter((indicator) => indicator.formVersionId === rmaForm?.id);
  const rmaUnits = data.units.filter((unit) => unit.unitType === "cras" || unit.unitType === "creas");
  const defaultIndicator = rmaIndicators[0]?.id ?? "all";
  const [year, setYear] = useState("2026");
  const [month, setMonth] = useState("all");
  const [indicatorId, setIndicatorId] = useState(defaultIndicator);
  const [unitId, setUnitId] = useState("all");
  const [serviceType, setServiceType] = useState<"all" | "cras" | "creas">("cras");
  const visibleUnits = useMemo(
    () => rmaUnits.filter((unit) => serviceType === "all" || unit.unitType === serviceType),
    [rmaUnits, serviceType],
  );
  const visibleUnitIds = useMemo(() => new Set(visibleUnits.map((unit) => unit.id)), [visibleUnits]);
  const networkLabel = serviceType === "all" ? "CRAS e CREAS" : serviceType.toUpperCase();

  const filtered = useMemo(() => data.snapshots.filter((snapshot) =>
    snapshot.formVersionId === rmaForm?.id
    && snapshot.snapshotKind === "indicator_value"
    && snapshot.valueStatus === "informed"
    && snapshot.numericValue !== null
    && snapshot.referenceYear === Number(year)
    && (serviceType === "all" || visibleUnitIds.has(snapshot.unitId))
    && (month === "all" || snapshot.referenceMonth === Number(month))
    && (indicatorId === "all" || snapshot.indicatorId === indicatorId)
    && (unitId === "all" || snapshot.unitId === unitId),
  ), [data.snapshots, rmaForm?.id, year, month, indicatorId, unitId, serviceType, visibleUnitIds]);

  const monthly = useMemo(() => MONTHS.map((label, index) => ({
    label,
    value: filtered.filter((snapshot) => snapshot.referenceMonth === index + 1).reduce((sum, snapshot) => sum + (snapshot.numericValue ?? 0), 0),
  })), [filtered]);

  const unitSeries = useMemo(() => visibleUnits.map((unit, index) => ({
    unit,
    color: COLORS[index % COLORS.length],
    points: MONTHS.map((label, monthIndex) => ({
      label,
      value: data.snapshots
        .filter((snapshot) => snapshot.formVersionId === rmaForm?.id && snapshot.snapshotKind === "indicator_value" && snapshot.valueStatus === "informed" && snapshot.numericValue !== null && snapshot.referenceYear === Number(year) && snapshot.referenceMonth === monthIndex + 1 && (serviceType === "all" || visibleUnitIds.has(snapshot.unitId)) && (indicatorId === "all" || snapshot.indicatorId === indicatorId) && snapshot.unitId === unit.id)
        .reduce((sum, snapshot) => sum + (snapshot.numericValue ?? 0), 0),
    })),
  })), [data.snapshots, rmaForm?.id, visibleUnits, visibleUnitIds, year, indicatorId, serviceType]);

  const ranking = useMemo(() => unitSeries.map((series) => ({
    ...series,
    total: series.points.reduce((sum, point) => sum + point.value, 0),
    months: series.points.filter((point) => point.value > 0).length,
  })).sort((a, b) => b.total - a.total), [unitSeries]);

  const total = monthly.reduce((sum, point) => sum + point.value, 0);
  const peak = monthly.reduce((best, point) => point.value > best.value ? point : best, monthly[0] ?? { label: "-", value: 0 });
  const activeUnit = rmaUnits.find((unit) => unit.id === unitId);

  return (
    <PageContainer wide>
      <PageHeader
        description="Evolução mensal dos atendimentos do RMA e desempenho comparativo da rede CRAS e CREAS."
        eyebrow="Vigilância socioassistencial"
        icon="indicators"
        title="Dados RMA"
      />

      <section className="rounded-[22px] border border-blue-100 bg-gradient-to-br from-[#082451] via-[#0d3c83] to-[#1767d5] p-5 text-white shadow-[0_18px_45px_rgba(15,58,120,0.2)] sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-100">Análise comparativa</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-5xl">Atendimentos — {networkLabel}</h1>
            <p className="mt-2 max-w-2xl text-sm text-blue-100 sm:text-base">Acompanhe o volume mensal e compare o desempenho das unidades da rede.</p>
          </div>
          <span className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold">RMA {year}</span>
        </div>
      </section>

      <section className="rounded-[20px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-blue-950"><Filter className="h-4 w-4 text-blue-700" /> Filtros de análise</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <FilterSelect label="Ano" value={year} onChange={setYear} options={[{ value: "2026", label: "2026" }]} />
          <FilterSelect label="Indicador" value={indicatorId} onChange={setIndicatorId} options={rmaIndicators.map((indicator) => ({ value: indicator.id, label: indicator.displayName }))} />
          <FilterSelect label="Competência" value={month} onChange={setMonth} options={[{ value: "all", label: "Todos os meses" }, ...MONTHS.map((label, index) => ({ value: String(index + 1), label }))]} />
          <FilterSelect label="Rede" value={serviceType} onChange={(value) => { setServiceType(value as "all" | "cras" | "creas"); setUnitId("all"); }} options={[{ value: "cras", label: "CRAS" }, { value: "creas", label: "CREAS" }, { value: "all", label: "CRAS e CREAS" }]} />
          <FilterSelect label="Unidade em destaque" value={unitId} onChange={setUnitId} options={[{ value: "all", label: `Todos os ${networkLabel}` }, ...visibleUnits.map((unit) => ({ value: unit.id, label: unit.name }))]} />
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <MetricCard icon="indicators" label="Total no período" value={formatNumber(total)} />
        <MetricCard icon="executive" label="Maior mês" value={`${peak.label} · ${formatNumber(peak.value)}`} />
        <MetricCard icon="units" label={`${networkLabel} acompanhados`} value={activeUnit ? activeUnit.name : String(visibleUnits.length)} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.75fr)]">
        <ChartCard icon={<TrendingUp className="h-4 w-4" />} title="Evolução mensal" subtitle="Registros mensais do indicador selecionado.">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart data={monthly} margin={{ bottom: 4, left: 0, right: 12, top: 18 }}>
              <CartesianGrid stroke="#dbeafe" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: "#29436d", fontSize: 12, fontWeight: 700 }} />
              <YAxis tick={{ fill: "#64748b", fontSize: 11 }} width={48} />
              <Tooltip formatter={(value) => formatNumber(Number(value))} />
              <Bar dataKey="value" fill="#1670df" name="Atendimentos" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <div className="rounded-[18px] bg-gradient-to-b from-[#123f86] to-[#082451] p-6 text-white shadow-lg">
          <p className="text-sm font-bold text-blue-100">Total acumulado</p>
          <p className="mt-3 text-4xl font-black">{formatNumber(total)}</p>
          <div className="my-5 h-px bg-white/20" />
          <p className="text-sm font-semibold text-amber-200">Maior valor em {peak.label}</p>
          <p className="mt-1 text-2xl font-black">{formatNumber(peak.value)}</p>
          {month === "all" ? <p className="mt-5 text-xs text-blue-100">Dezembro permanece zerado enquanto o mês não for fechado.</p> : null}
        </div>
      </section>

      <ChartCard contentClassName="h-[400px]" icon={<ChartNoAxesCombined className="h-4 w-4" />} title={`Desempenho — ${networkLabel}`} subtitle="Compare a evolução mensal de todas as unidades. A unidade selecionada fica em destaque.">
        <div className="h-[360px]">
          <ResponsiveContainer height="100%" width="100%">
            <LineChart data={MONTHS.map((label, index) => Object.fromEntries([["label", label], ...unitSeries.map((series) => [series.unit.id, series.points[index]?.value ?? 0])]))} margin={{ bottom: 8, left: 0, right: 18, top: 12 }}>
              <CartesianGrid stroke="#dbeafe" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: "#29436d", fontSize: 12, fontWeight: 700 }} />
              <YAxis tick={{ fill: "#64748b", fontSize: 11 }} width={48} />
              <Tooltip formatter={(value) => formatNumber(Number(value))} />
              {unitSeries.map((series) => <Line dataKey={series.unit.id} dot={false} key={series.unit.id} name={series.unit.name} stroke={unitId === "all" || unitId === series.unit.id ? series.color : `${series.color}55`} strokeWidth={unitId === series.unit.id ? 4 : unitId === "all" ? 2 : 1.5} type="monotone" />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-blue-50 pt-4 text-xs font-semibold text-slate-600">
          {unitSeries.map((series) => <span className="inline-flex items-center gap-1.5" key={series.unit.id}><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: series.color }} />{series.unit.name}</span>)}
        </div>
      </ChartCard>

      <section className="rounded-[18px] border border-blue-100 bg-white shadow-[var(--shadow-card)]">
        <div className="border-b border-blue-100 p-5"><div className="flex items-center gap-2 text-base font-bold text-blue-950"><Building2 className="h-4 w-4 text-blue-700" /> Ranking de desempenho</div><p className="mt-1 text-sm text-muted-foreground">Total acumulado, média mensal e meses com informação publicada.</p></div>
        <div className="monitoramento-table-scroll"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Posição</th><th className="px-5 py-3">{serviceType === "creas" ? "CREAS" : serviceType === "all" ? "Unidade" : "CRAS"}</th><th className="px-5 py-3">Total</th><th className="px-5 py-3">Média mensal</th><th className="px-5 py-3">Meses com dados</th></tr></thead><tbody>{ranking.map((row, index) => <tr className={cn("border-t border-blue-50", row.unit.id === unitId && "bg-blue-50/60")} key={row.unit.id}><td className="px-5 py-3 font-black text-blue-700">{index + 1}º</td><td className="px-5 py-3 font-bold text-blue-950">{row.unit.name}</td><td className="px-5 py-3 font-bold">{formatNumber(row.total)}</td><td className="px-5 py-3">{formatNumber(Math.round(row.total / 12))}</td><td className="px-5 py-3">{row.months}/12</td></tr>)}</tbody></table></div>
      </section>
    </PageContainer>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return <label className="block text-sm font-semibold text-blue-950"><span className="mb-1.5 block text-xs uppercase tracking-wide text-muted-foreground">{label}</span><select className="h-11 w-full rounded-xl border border-blue-100 bg-white px-3 text-sm shadow-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" onChange={(event) => onChange(event.target.value)} value={value}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}

function ChartCard({ icon, title, subtitle, children, contentClassName = "h-[320px]" }: { icon: React.ReactNode; title: string; subtitle: string; children: React.ReactNode; contentClassName?: string }) {
  return <section className="rounded-[18px] border border-blue-100 bg-white p-5 shadow-[var(--shadow-card)]"><div className="mb-4 flex items-start gap-3"><span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">{icon}</span><div><h2 className="font-bold text-blue-950">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{subtitle}</p></div></div><div className={contentClassName}>{children}</div></section>;
}

function formatNumber(value: number) { return new Intl.NumberFormat("pt-BR").format(value); }
