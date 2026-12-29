import { AppIcon } from "@/monitoramento/components/ui/app-icon";
import { Button } from "@/monitoramento/components/ui/button";
import { StatusBadge } from "@/monitoramento/components/ui/status-badge";
import { formatDateTime } from "@/monitoramento/lib/format";
import type { ProfileWithRoles } from "@/monitoramento/services/users";

import { displayName, initials, roleTone } from "./user-utils";

type UsersTableProps = {
  canManage: boolean;
  currentUserId: string | null;
  onEdit: (profileId: string) => void;
  profiles: ProfileWithRoles[];
};

// Abaixo de "md" cada linha vira um cartão; acima, colunas de tabela.
const rowClass =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.4fr)_90px_130px_100px]";

export function UsersTable({
  canManage,
  currentUserId,
  onEdit,
  profiles,
}: UsersTableProps) {
  return (
    <div role="table" aria-label="Usuários cadastrados">
      <div
        className={`${rowClass} hidden border-b border-blue-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid`}
        role="row"
      >
        <span role="columnheader">Usuário</span>
        <span role="columnheader">Papel</span>
        <span role="columnheader">Status</span>
        <span role="columnheader">Último acesso</span>
        <span className="sr-only" role="columnheader">
          Ações
        </span>
      </div>

      {profiles.map((profile) => (
        <div
          className={`${rowClass} border-b border-blue-50 transition last:border-b-0 hover:bg-blue-50/50`}
          key={profile.id}
          role="row"
        >
          <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1" role="cell">
            <span
              aria-hidden="true"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                profile.active
                  ? "bg-blue-100 text-blue-900"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {initials(displayName(profile))}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-blue-950">
                {displayName(profile)}
                {profile.id === currentUserId ? (
                  <span className="ml-2 text-xs font-medium text-primary">
                    (você)
                  </span>
                ) : null}
              </p>
              <p
                className="truncate text-xs text-muted-foreground"
                title={`${profile.full_name} · ${profile.email}`}
              >
                {profile.email}
              </p>
            </div>
          </div>
          <div className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1" role="cell">
            {profile.roles.length > 0 ? (
              profile.roles.map((role) => (
                <StatusBadge key={role.id} tone={roleTone(role.code)}>
                  {role.name}
                </StatusBadge>
              ))
            ) : (
              <StatusBadge icon="alert" tone="warning">
                Sem papel
              </StatusBadge>
            )}
          </div>
          <div role="cell">
            <StatusBadge
              icon={profile.active ? "success" : "error"}
              tone={profile.active ? "success" : "neutral"}
            >
              {profile.active ? "Ativo" : "Inativo"}
            </StatusBadge>
          </div>
          <p className="text-right text-xs text-slate-600 md:text-left" role="cell">
            <span className="md:hidden">Último acesso: </span>
            {profile.last_login_at
              ? formatDateTime(profile.last_login_at)
              : "Sem registro"}
          </p>
          <div className="col-span-2 md:col-span-1 md:text-right" role="cell">
            {canManage ? (
              <Button
                aria-label={`Editar ${displayName(profile)}`}
                className="w-full md:w-auto"
                onClick={() => onEdit(profile.id)}
                type="button"
                variant="secondary"
              >
                <AppIcon name="edit" size="sm" />
                Editar
              </Button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

