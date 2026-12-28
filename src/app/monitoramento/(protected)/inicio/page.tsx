import type { Route } from "next";
import Link from "next/link";

import { AppIcon, type AppIconName } from "@/monitoramento/components/ui/app-icon";
import { EmptyState } from "@/monitoramento/components/ui/empty-state";
import { MetricCard } from "@/monitoramento/components/ui/metric-card";
import { PageContainer } from "@/monitoramento/components/ui/page-container";
import { SectionCard } from "@/monitoramento/components/ui/section-card";
import { StatusBadge } from "@/monitoramento/components/ui/status-badge";
import { getSessionContext } from "@/monitoramento/lib/auth/session";
import { getPublicEnvStatus } from "@/monitoramento/lib/env";
import {
  hasAnyPermission,
  hasPermission,
  type PermissionCode,
} from "@/monitoramento/lib/permissions/permissions";
import { listUnits } from "@/monitoramento/services/units";

type QuickAction = {
  description: string;
  href: Route;
  icon: AppIconName;
  permissions: PermissionCode[];
  title: string;
};

const quickActions: QuickAction[] = [
  {
    title: "Dados RMA",
    description: "Consulte atendimentos e acompanhamentos por serviço e unidade.",
    href: "/monitoramento/rma",
    icon: "executive",
    permissions: ["dashboard.executive.view"],
  },
  {
    title: "Cadastro Único",
    description: "Acompanhe os registros de atendimento e os indicadores do CadÚnico.",
    href: "/monitoramento/cadastro-unico",
    icon: "users",
    permissions: ["dashboard.executive.view"],
  },
  {
    title: "Dashboard Executivo",
    description: "Leia os resultados consolidados da rede socioassistencial.",
    href: "/monitoramento/executivo",
    icon: "executive",
    permissions: ["dashboard.executive.view"],
  },
  {
    title: "Lançamento mensal",
    description: "Alimente os dados do RMA mês a mês, quando necessário.",
    href: "/monitoramento/rma/lancamento",
    icon: "competencies",
    permissions: ["competencies.view"],
  },
];

export default async function HomePage() {
  const [context, units] = await Promise.all([getSessionContext(), listUnits()]);
  const env = getPublicEnvStatus();
  const activePsb = units.filter(
    (unit) => unit.active && unit.unit_type === "cras",
  ).length;
  const activeCentroPop = units.filter(
    (unit) => unit.active && unit.unit_type === "centro_pop",
  ).length;
  const activePse = units.filter(
    (unit) => unit.active && unit.unit_type === "creas",
  ).length;
  const visibleActions = quickActions.filter((action) =>
    hasAnyPermission(context.permissions, action.permissions),
  );
  const canManageUsers = hasPermission(context.permissions, "users.view");
  const profileName =
    context.profile?.display_name ?? context.profile?.full_name ?? "usuário";
  const roleNames = context.roles.map((role) => role.name).join(", ");

  return (
    <PageContainer wide>
      <section className="relative overflow-hidden rounded-[var(--radius-2xl)] border border-blue-200/25 bg-[radial-gradient(circle_at_78%_18%,rgba(137,189,247,0.34),transparent_18rem),linear-gradient(135deg,#0b6dcf_0%,#0052a3_48%,#062a56_100%)] text-white shadow-[var(--shadow-panel)]">
        <div className="relative p-6 lg:p-8">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-white/10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-[repeating-linear-gradient(105deg,rgba(137,189,247,0.13)_0_1px,transparent_1px_24px)]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute bottom-0 right-8 hidden h-44 w-[520px] rounded-t-full border border-white/10 lg:block"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-4xl">
            <StatusBadge
              className="border-white/20 bg-white text-blue-800"
              icon="monitoring"
              tone="info"
            >
              Sistema de Monitoramento
            </StatusBadge>
            <h1 className="mt-5 max-w-3xl text-3xl font-bold leading-[1.15] sm:text-4xl">
              {greeting()}, {profileName}.
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-white/88">
              Acompanhe o preenchimento mensal, revise pendências e consulte os
              resultados da rede socioassistencial.
            </p>
            {roleNames ? (
              <p className="mt-4 text-sm font-medium text-white/75">
                Perfil de acesso:{" "}
                <span className="font-semibold text-white">{roleNames}</span>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {!env.supabaseConfigured ? (
        <section className="surface-card flex items-start gap-3 rounded-[var(--radius-lg)] border-amber-200 bg-amber-50 p-4 text-amber-950">
          <AppIcon className="mt-0.5" name="alert" size="md" />
          <div>
            <h2 className="font-semibold">Configuração pendente</h2>
            <p className="mt-1 text-sm leading-6">
              O ambiente ainda precisa das configurações de acesso para liberar
              login, permissões e gravação dos dados.
            </p>
          </div>
        </section>
      ) : null}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          description="Proteção Social Básica"
          icon="cras"
          label="PSB"
          tone="info"
          value={activePsb}
        />
        <MetricCard
          description="Proteção Social Especial"
          icon="creas"
          label="PSE"
          tone="success"
          value={activePse}
        />
        <MetricCard
          description="População em situação de rua"
          icon="users"
          label="Centro POP"
          tone="info"
          value={activeCentroPop}
        />
        <MetricCard
          description="RMA, CadÚnico e Executivo"
          icon="executive"
          label="Painéis disponíveis"
          value="3"
        />
      </section>

      <section>
        <SectionCard
          actions={
            canManageUsers ? (
              <Link
                className="inline-flex min-h-10 items-center gap-2 rounded-[12px] border border-blue-100 bg-white/92 px-3 text-sm font-semibold text-blue-800 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-blue-50"
                href="/monitoramento/usuarios"
              >
                Gerenciar usuários
                <AppIcon name="forward" size="sm" />
              </Link>
            ) : null
          }
          className="border-blue-100/90 bg-[linear-gradient(145deg,#ffffff_0%,#f7fbff_100%)]"
          description="Acesse diretamente as áreas que concentram a rotina de monitoramento."
          icon="activity"
          title="Acesso rápido"
        >
          {visibleActions.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {visibleActions.map((action) => (
                <Link
                  className="interactive-card group rounded-[var(--radius-xl)] border border-blue-100 bg-white p-4 text-blue-950 shadow-sm hover:border-blue-300 hover:shadow-md"
                  href={action.href}
                  key={action.href}
                >
                  <div className="flex items-start gap-4">
                    <span className="icon-surface flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] text-blue-800">
                      <AppIcon name={action.icon} size="lg" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">{action.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        {action.description}
                      </p>
                    </div>
                    <AppIcon
                      className="mt-1 transition group-hover:translate-x-1"
                      name="forward"
                      size="sm"
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              description="Seu perfil ainda não possui atalhos liberados para esta central."
              icon="lock"
              title="Nenhuma ação disponível"
            />
          )}
        </SectionCard>
      </section>
    </PageContainer>
  );
}
function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("pt-BR", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
  );

  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

