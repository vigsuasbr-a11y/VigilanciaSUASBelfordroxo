import { Construction, Map, ShieldCheck } from "lucide-react";

import { PageContainer } from "@/monitoramento/components/ui/page-container";
import { requireActiveSession } from "@/monitoramento/lib/auth/session";
import { hasPermission } from "@/monitoramento/lib/permissions/permissions";
import { redirect } from "next/navigation";

export default async function MapaEstatisticoPage() {
  const context = await requireActiveSession();
  if (!hasPermission(context.permissions, "dashboard.executive.view")) {
    redirect("/monitoramento/acesso-negado?motivo=sem-permissao-mapa-estatistico");
  }

  return (
    <PageContainer className="flex min-h-[calc(100vh-8rem)] items-center justify-center py-10">
      <section className="w-full max-w-2xl rounded-[24px] border border-blue-100 bg-white p-8 text-center shadow-[var(--shadow-card)] sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><Map className="h-8 w-8" /></div>
        <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700">Vigilância socioassistencial</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-blue-950 sm:text-4xl">Mapa Estatístico</h1>
        <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-sm font-bold text-amber-900"><Construction className="h-4 w-4" /> Em construção</div>
        <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-muted-foreground">Este espaço será destinado à visualização territorial e comparativa dos indicadores socioassistenciais do município.</p>
        <div className="mt-8 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Módulo reservado para a próxima etapa do sistema</div>
      </section>
    </PageContainer>
  );
}
