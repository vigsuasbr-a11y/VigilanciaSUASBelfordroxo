"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Database, Eye, RefreshCcw, SlidersHorizontal, X } from "lucide-react";

type RecordRow = {
  id: string;
  attended_at: string;
  source_system: string;
  source_row: number | null;
  unit_name: string;
  person_name: string | null;
  person_cpf: string | null;
  person_nis: string | null;
  attendant_name: string | null;
  procedure_code: string;
  benefit_status: string;
  reason: string | null;
  single_person_family: boolean | null;
  updated_at: string;
  source: string;
  quality: string[];
};

const MONTHS = ["Todos", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const PROCEDURES = [["all", "Todos"], ["atualizacao", "Atualização"], ["informacao", "Informação"], ["primeiro_cadastro", "1º Cadastro"], ["exclusao", "Exclusão"], ["pedido_reversao", "Pedido de reversão"]];
const STATUS = [["all", "Todas"], ["liberado", "Liberado"], ["bloqueado", "Bloqueado"], ["suspenso", "Suspenso"], ["cancelado", "Cancelado"], ["familia_nao_beneficiaria", "Família não beneficiária"], ["sem_informacao", "Sem informação"]];

export function CadastroUnicoRecords() {
  const year = String(new Date().getFullYear());
  const [source, setSource] = useState<"attendance" | "reversals">("attendance");
  const [filters, setFilters] = useState({ year, month: "0", unit: "all", procedure: "all", status: "all", search: "" });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [allUnits, setAllUnits] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useState<RecordRow | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ source, page: String(page), year: filters.year });
    if (filters.month !== "0") params.set("month", filters.month);
    if (filters.unit !== "all") params.set("unit", filters.unit);
    if (filters.procedure !== "all") params.set("procedure", filters.procedure);
    if (filters.status !== "all") params.set("status", filters.status);
    if (filters.search.trim()) params.set("search", filters.search.trim());
    setLoading(true);
    fetch(`/api/monitoramento/cadastro-unico/records?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok || !payload.ok) throw new Error("Não foi possível carregar os registros.");
        setRows(payload.records);
        setAllUnits(payload.units ?? []);
        setTotal(payload.total);
        setPages(payload.pages);
        setError(null);
      })
      .catch((reason) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Não foi possível carregar os registros."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [source, filters, page, tick]);

  const units = useMemo(() => [...allUnits].sort((a, b) => a.localeCompare(b, "pt-BR")), [allUnits]);
  const setFilter = (name: keyof typeof filters, value: string) => { setPage(1); setFilters((current) => ({ ...current, [name]: value })); };
  const title = source === "reversals" ? "Pedidos de reversão" : "Registro de atendimento";

  return <div className="@container space-y-4 sm:space-y-5">
    <header className="rounded-[20px] bg-gradient-to-br from-[#082451] via-[#0d3c83] to-[#1767d5] p-5 text-white shadow-[0_18px_45px_rgba(15,58,120,0.2)] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">Cadastro Único · conferência integrada</p><button type="button" onClick={() => setTick((value) => value + 1)} className="rounded-full bg-white/15 px-3 py-2 hover:bg-white/25"><span className="flex items-center gap-2 text-xs font-bold"><RefreshCcw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Atualizar</span></button></div>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight @xl:text-4xl">Central de Registros</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-blue-100">Confira os lançamentos do Registro de atendimento e dos Pedidos de reversão em um só lugar.</p>
    </header>

    <section className="grid gap-3 rounded-[18px] border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)] @3xl:grid-cols-6">
      <label className="@3xl:col-span-2"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Base</span><div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"><button type="button" onClick={() => { setSource("attendance"); setPage(1); }} className={`rounded-lg px-3 py-2 text-sm font-semibold ${source === "attendance" ? "bg-white text-blue-800 shadow-sm" : "text-slate-600"}`}>Atendimentos</button><button type="button" onClick={() => { setSource("reversals"); setPage(1); }} className={`rounded-lg px-3 py-2 text-sm font-semibold ${source === "reversals" ? "bg-white text-blue-800 shadow-sm" : "text-slate-600"}`}>Reversões</button></div></label>
      <SelectField label="Ano" value={filters.year} onChange={(value) => setFilter("year", value)}><option>{year}</option></SelectField>
      <SelectField label="Mês" value={filters.month} onChange={(value) => setFilter("month", value)}>{MONTHS.map((month, index) => <option key={month} value={String(index)}>{month}</option>)}</SelectField>
      <SelectField label="Procedimento" value={filters.procedure} onChange={(value) => setFilter("procedure", value)}>{PROCEDURES.filter(([value]) => source === "reversals" ? value === "all" || value === "pedido_reversao" : value !== "pedido_reversao").map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SelectField>
      <SelectField label="Situação" value={filters.status} onChange={(value) => setFilter("status", value)}>{STATUS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SelectField>
      <SelectField className="@3xl:col-span-2" label="Unidade" value={filters.unit} onChange={(value) => setFilter("unit", value)}><option value="all">Todas as unidades</option>{units.map((unit) => <option key={unit}>{unit}</option>)}</SelectField>
      <label className="@3xl:col-span-4"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Busca rápida</span><div className="relative"><SearchIcon /><input value={filters.search} onChange={(event) => setFilter("search", event.target.value)} placeholder="Pesquisar nome, CPF, NIS, unidade ou profissional…" className="h-11 w-full rounded-xl border border-blue-100 bg-white pl-10 pr-3 text-sm text-blue-950 shadow-sm outline-none focus:border-blue-400" /></div></label>
      <button type="button" onClick={() => { setPage(1); setFilters({ year, month: "0", unit: "all", procedure: "all", status: "all", search: "" }); }} className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-sm font-semibold text-blue-800 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-1"><SlidersHorizontal className="h-4 w-4" /> Limpar filtros</button>
    </section>

    <section className="grid grid-cols-2 gap-3 @3xl:grid-cols-3"><Stat icon={<Database className="h-5 w-5" />} label="Registros encontrados" value={formatNumber(total)} note={title} /><Stat icon={<ClipboardCheck className="h-5 w-5" />} label="Página atual" value={`${page} de ${pages}`} note="50 registros por página" /><Stat icon={<AlertTriangle className="h-5 w-5" />} label="Conferência" value="Detalhada" note="clique em um registro para ver o motivo" /></section>

    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</div>}
    <section className="overflow-hidden rounded-[18px] border border-blue-100 bg-white shadow-[var(--shadow-card)]"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 p-4"><div><h2 className="font-bold text-blue-950">{title}</h2><p className="mt-1 text-sm text-muted-foreground">Pessoa atendida, identificação e profissional responsável. Clique em uma linha para abrir os detalhes.</p></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">{loading ? "Atualizando…" : `${formatNumber(total)} registros`}</span></div><div className="overflow-x-auto"><table className="min-w-[1250px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Data e hora</th><th className="px-4 py-3">Pessoa atendida</th><th className="px-4 py-3">CPF</th><th className="px-4 py-3">NIS</th><th className="px-4 py-3">Unidade</th><th className="px-4 py-3">Quem atendeu</th><th className="px-4 py-3">Situação</th><th className="px-4 py-3">Detalhes</th></tr></thead><tbody className="divide-y divide-blue-50">{rows.map((row) => <tr key={row.id} onClick={() => setSelected(row)} className="cursor-pointer hover:bg-blue-50/50"><td className="whitespace-nowrap px-4 py-3 font-medium text-blue-950">{formatDate(row.attended_at)}</td><td className="min-w-52 px-4 py-3 font-semibold text-blue-950">{row.person_name || "Não informado"}</td><td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{row.person_cpf || "—"}</td><td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{row.person_nis || "—"}</td><td className="px-4 py-3 font-semibold text-blue-950">{row.unit_name || "Não informado"}</td><td className="min-w-48 px-4 py-3 text-slate-700">{row.attendant_name || "Não informado"}</td><td className="px-4 py-3">{labelStatus(row.benefit_status)}</td><td className="px-4 py-3"><span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700"><Eye className="h-4 w-4" /> Abrir</span></td></tr>)}{!loading && !rows.length && <tr><td className="px-4 py-12 text-center text-muted-foreground" colSpan={8}>Nenhum registro encontrado com os filtros escolhidos.</td></tr>}</tbody></table></div><div className="flex items-center justify-between gap-3 border-t border-blue-100 p-4"><p className="text-xs text-muted-foreground">Exibindo até 50 registros por página.</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-blue-100 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button><button type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-blue-100 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button></div></div></section>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/30 p-0" role="presentation" onClick={() => setSelected(null)}><aside className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-label="Detalhes do registro" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Detalhes do registro</p><h2 className="mt-2 text-xl font-extrabold text-blue-950">{selected.source}</h2></div><button type="button" onClick={() => setSelected(null)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar"><X className="h-5 w-5" /></button></div><dl className="mt-6 space-y-4 text-sm"><Detail label="Data e hora" value={formatDate(selected.attended_at)} /><Detail label="Pessoa atendida" value={selected.person_name || "Não informado"} /><Detail label="CPF" value={selected.person_cpf || "Não informado"} /><Detail label="NIS" value={selected.person_nis || "Não informado"} /><Detail label="Unidade" value={selected.unit_name || "Não informado"} /><Detail label="Quem atendeu" value={selected.attendant_name || "Não informado"} /><Detail label="Procedimento" value={labelProcedure(selected.procedure_code)} /><Detail label="Situação" value={labelStatus(selected.benefit_status)} /><Detail label="Linha na planilha" value={String(selected.source_row ?? "Não informada")} /></dl><div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-blue-700">Motivo</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-blue-950">{selected.reason?.trim() || "Nenhum motivo informado neste registro."}</p></div>{selected.quality.length > 0 && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Atenção na conferência</p><p className="mt-1">{selected.quality.join(", ")}</p></div>}</aside></div>}
  </div>;
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) { return <label className={`block min-w-0 ${className}`}><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>{children}</label>; }
function SelectField({ label, value, onChange, children, className = "" }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode; className?: string }) {
  const active = value !== "0" && value !== "all";
  return <Field label={label} className={className}><span className="relative block">
    <select value={value} onChange={(event) => onChange(event.target.value)} className={`h-11 w-full cursor-pointer appearance-none rounded-xl border bg-gradient-to-b from-white to-slate-50 px-3 pr-10 text-sm font-medium text-blue-950 shadow-sm outline-none transition hover:border-blue-300 hover:shadow-md focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:ring-offset-1 ${active ? "border-blue-400 bg-blue-50/40" : "border-blue-100"}`}>
      {children}
    </select>
    <ChevronDown aria-hidden="true" className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors ${active ? "text-blue-700" : "text-slate-500"}`} />
  </span></Field>;
}
function Stat({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) { return <article className="min-w-0 rounded-2xl border border-blue-100 bg-white p-4 shadow-[var(--shadow-card)]"><span className="text-blue-700">{icon}</span><p className="mt-2 text-sm font-semibold text-slate-600">{label}</p><p className="mt-1 truncate text-2xl font-extrabold text-blue-950">{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></article>; }
function formatNumber(value: number) { return new Intl.NumberFormat("pt-BR").format(value); }
function formatDate(value: string) { return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }); }
function SearchIcon() { return <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>; }
function Detail({ label, value }: { label: string; value: string }) { return <div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 font-semibold text-blue-950">{value}</dd></div>; }
function labelProcedure(value: string) { const label = ({ atualizacao: "Atualização", informacao: "Informação", primeiro_cadastro: "1º Cadastro", exclusao: "Exclusão", pedido_reversao: "Pedido de reversão" } as Record<string, string>)[value] ?? value; return label || "Não informado"; }
function labelStatus(value: string) { const label = ({ liberado: "Liberado", bloqueado: "Bloqueado", suspenso: "Suspenso", cancelado: "Cancelado", familia_nao_beneficiaria: "Família não beneficiária", sem_informacao: "Sem informação", somente_solicitacao_reversao: "Solicitação de reversão" } as Record<string, string>)[value] ?? value; return label || "Sem informação"; }
