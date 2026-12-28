"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, ClipboardList, RefreshCw, Save, TriangleAlert } from "lucide-react";

import { PageContainer } from "@/monitoramento/components/ui/page-container";

type Indicator = { id: string; code: string; display_name: string; unit_of_measure: string };
type Unit = { id: string; code: string; name: string; full_name: string; unit_type: string; display_order: number; numeric_value: number | null; value_status: string; status: string };
type Payload = { ok: boolean; closing_month: boolean; indicator: Indicator; indicators: Indicator[]; units: Unit[]; error?: string };

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export function RmaEntryForm() {
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [indicatorId, setIndicatorId] = useState("");
  const [data, setData] = useState<Payload | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async (requestedIndicator = indicatorId) => {
    setLoading(true);
    setMessage("");
    const query = new URLSearchParams({ year: String(year), month: String(month) });
    if (requestedIndicator) query.set("indicator_id", requestedIndicator);
    const response = await fetch(`/api/monitoramento/rma/entry?${query}`, { cache: "no-store" });
    const next = await response.json() as Payload;
    if (!response.ok || !next.ok) {
      setMessage("Não foi possível carregar o lançamento mensal.");
      setLoading(false);
      return;
    }
    setData(next);
    setIndicatorId(next.indicator.id);
    setValues(Object.fromEntries(next.units.map((unit) => [unit.id, unit.numeric_value === null ? "" : String(unit.numeric_value)])));
    setLoading(false);
  }, [indicatorId, month, year]);

  useEffect(() => { void load(); }, [load]);

  const groupedUnits = useMemo(() => {
    if (!data) return [];
    const order = ["cras", "creas", "centro_pop"];
    return order.map((type) => ({ type, units: data.units.filter((unit) => unit.unit_type === type) })).filter((group) => group.units.length > 0);
  }, [data]);

  async function save() {
    if (!data) return;
    setSaving(true);
    setMessage("");
    const response = await fetch("/api/monitoramento/rma/entry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        year,
        month,
        indicator_id: data.indicator.id,
        values: data.units.map((unit) => ({ unit_id: unit.id, numeric_value: values[unit.id] === "" ? null : Number(values[unit.id]) })),
      }),
    });
    const result = await response.json() as { ok?: boolean; error?: string; updated?: number };
    setSaving(false);
    if (!response.ok || !result.ok) {
      setMessage("Não foi possível salvar. Confira se todos os valores são números inteiros.");
      return;
    }
    setMessage(`${result.updated ?? 0} unidades atualizadas e publicadas no dashboard.`);
    await load(data.indicator.id);
  }

  return (
    <PageContainer wide className="space-y-4 sm:space-y-5">
      <header className="rounded-[20px] bg-gradient-to-br from-[#082451] via-[#0d3c83] to-[#1767d5] p-5 text-white shadow-[0_18px_45px_rgba(15,58,120,0.2)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">Gestão da Vigilância · RMA</p>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">Lançamento mensal</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Atualize uma competência por vez. O sistema conserva o histórico e publica a versão revisada no painel Dados RMA.</p>
          </div>
          <Link className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-2 text-sm font-bold hover:bg-white/25" href="/monitoramento/rma"><ArrowLeft className="h-4 w-4" /> Voltar ao dashboard</Link>
        </div>
      </header>

      <section className="rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)]">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ano<select className="mt-1.5 block w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm font-medium text-blue-950 shadow-sm" value={year} onChange={(event) => setYear(Number(event.target.value))}><option value={2026}>2026</option></select></label>
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Competência<select className="mt-1.5 block w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm font-medium text-blue-950 shadow-sm" value={month} onChange={(event) => setMonth(Number(event.target.value))}>{MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}</select></label>
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Indicador<select className="mt-1.5 block w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm font-medium text-blue-950 shadow-sm" value={data?.indicator.id ?? indicatorId} onChange={(event) => { setIndicatorId(event.target.value); void load(event.target.value); }}>{(data?.indicators ?? []).map((indicator) => <option key={indicator.id} value={indicator.id}>{indicator.display_name}</option>)}</select></label>
        </div>
        {data?.closing_month && <p className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"><TriangleAlert className="h-4 w-4 shrink-0" /> Dezembro está em fechamento. O valor pode ser revisado sem perder o histórico desta publicação.</p>}
      </section>

      <section className="overflow-hidden rounded-[18px] border border-blue-100 bg-white shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-50 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3"><span className="icon-surface inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><ClipboardList className="h-4 w-4" /></span><div><h2 className="font-bold text-blue-950">Valores por unidade</h2><p className="text-xs text-muted-foreground">{data?.indicator.display_name ?? "Carregando indicador..."} · números inteiros</p></div></div>
          <div className="flex gap-2"><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-blue-100 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50"><RefreshCw className="h-4 w-4" /> Atualizar</button><button type="button" disabled={saving || loading} onClick={() => void save()} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"><Save className="h-4 w-4" /> {saving ? "Salvando..." : "Salvar e publicar"}</button></div>
        </div>
        {message && <p className="mx-4 mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 sm:mx-6"><Check className="h-4 w-4" /> {message}</p>}
        {loading ? <p className="p-8 text-center text-sm text-muted-foreground">Carregando competência...</p> : <div className="monitoramento-table-scroll p-3 sm:p-5">{groupedUnits.map((group) => <div key={group.type} className="mb-5 last:mb-0"><h3 className="mb-2 px-2 text-xs font-extrabold uppercase tracking-[0.14em] text-blue-700">{typeLabel(group.type)}</h3><table className="w-full min-w-[560px] text-sm"><thead><tr className="border-b border-blue-100 text-left text-xs uppercase text-muted-foreground"><th className="px-3 py-2">Unidade</th><th className="px-3 py-2">Código da fonte</th><th className="w-48 px-3 py-2">Quantidade</th><th className="w-36 px-3 py-2 text-right">Situação</th></tr></thead><tbody>{group.units.map((unit) => <tr className="border-b border-blue-50 last:border-0" key={unit.id}><td className="px-3 py-2 font-bold text-blue-950">{unit.name}</td><td className="px-3 py-2 text-xs text-muted-foreground">{unit.code}</td><td className="px-3 py-2"><input aria-label={`Quantidade ${unit.name}`} className="w-full rounded-lg border border-blue-100 px-3 py-2 text-right font-semibold text-blue-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" inputMode="numeric" min="0" step="1" type="number" value={values[unit.id] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [unit.id]: event.target.value }))} /></td><td className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">{unit.value_status === "informed" ? "Informado" : "Não informado"}</td></tr>)}</tbody></table></div>)}</div>}
      </section>
    </PageContainer>
  );
}

function typeLabel(type: string) {
  return type === "centro_pop" ? "Centro POP" : type.toUpperCase();
}
