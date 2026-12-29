"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { AppIcon } from "@/monitoramento/components/ui/app-icon";
import { Button } from "@/monitoramento/components/ui/button";
import { EmptyState } from "@/monitoramento/components/ui/empty-state";
import type {
  ProfileWithRoles,
  RoleWithPermissions,
} from "@/monitoramento/services/users";
import type { Permission } from "@/monitoramento/types/domain";

import { RolesMatrix } from "./roles-matrix";
import { UserCreateDrawer } from "./user-create-drawer";
import { UserEditDrawer } from "./user-edit-drawer";
import { fieldClass, normalizeSearch } from "./user-utils";
import { UsersTable } from "./users-table";

type UsersAdminPanelProps = {
  canManage: boolean;
  currentUserId: string | null;
  permissions: Permission[];
  profiles: ProfileWithRoles[];
  roles: RoleWithPermissions[];
};

type StatusFilter = "all" | "active" | "inactive" | "without_role";

const statusFilters: Array<{
  id: StatusFilter;
  label: string;
  matches: (profile: ProfileWithRoles) => boolean;
}> = [
  { id: "all", label: "Todos", matches: () => true },
  { id: "active", label: "Ativos", matches: (profile) => profile.active },
  { id: "inactive", label: "Inativos", matches: (profile) => !profile.active },
  {
    id: "without_role",
    label: "Sem papel",
    matches: (profile) => profile.roles.length === 0,
  },
];

export function UsersAdminPanel({
  canManage,
  currentUserId,
  permissions,
  profiles,
  roles,
}: UsersAdminPanelProps) {
  const router = useRouter();
  const [view, setView] = useState<"users" | "roles">("users");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const editing = profiles.find((profile) => profile.id === editingId);
  const hasFilters = query !== "" || status !== "all" || roleFilter !== "all";

  const filteredProfiles = useMemo(() => {
    const term = normalizeSearch(query);
    const statusMatches = statusFilters.find((item) => item.id === status)!;

    return profiles.filter(
      (profile) =>
        statusMatches.matches(profile) &&
        (roleFilter === "all" ||
          profile.roles.some((role) => role.id === roleFilter)) &&
        (!term ||
          normalizeSearch(
            [
              profile.full_name,
              profile.display_name,
              profile.email,
              ...profile.roles.map((role) => role.name),
            ].join(" "),
          ).includes(term)),
    );
  }, [profiles, query, roleFilter, status]);

  function clearFilters() {
    setQuery("");
    setStatus("all");
    setRoleFilter("all");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-[14px] border border-blue-100 bg-white p-1">
          {(
            [
              ["users", "users", "Usuários"],
              ["roles", "permissions", "Papéis e permissões"],
            ] as const
          ).map(([id, icon, label]) => (
            <button
              aria-pressed={view === id}
              className="flex items-center gap-2 rounded-[11px] px-3 py-2 text-sm font-semibold text-slate-600 hover:text-blue-900 focus:outline-none focus:ring-2 focus:ring-primary aria-pressed:bg-primary aria-pressed:text-white"
              key={id}
              onClick={() => setView(id)}
              type="button"
            >
              <AppIcon name={icon} size="sm" />
              {label}
            </button>
          ))}
        </div>
        {canManage ? (
          <Button onClick={() => setCreating(true)} type="button">
            <AppIcon name="users" size="sm" />
            Novo usuário
          </Button>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <AppIcon name="lock" size="sm" />
            Somente leitura
          </p>
        )}
      </div>

      <section className="surface-card rounded-[var(--radius-xl)]">
        {view === "users" ? (
          <>
            <div className="space-y-3 border-b border-blue-100 p-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação">
                {statusFilters.map((item) => (
                  <button
                    aria-pressed={status === item.id}
                    className="rounded-full border border-blue-100 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-primary aria-pressed:border-primary aria-pressed:bg-blue-50 aria-pressed:text-blue-900"
                    key={item.id}
                    onClick={() => setStatus(item.id)}
                    type="button"
                  >
                    {item.label}
                    <span className="ml-2 font-bold tabular-nums">
                      {profiles.filter(item.matches).length}
                    </span>
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                <div className="relative">
                  <AppIcon
                    className="pointer-events-none absolute left-3 top-[calc(50%+3px)] -translate-y-1/2 text-slate-400"
                    name="search"
                    size="sm"
                  />
                  <input
                    aria-label="Buscar usuários"
                    className={`${fieldClass} pl-9`}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Buscar por nome, e-mail ou papel"
                    type="search"
                    value={query}
                  />
                </div>
                <select
                  aria-label="Filtrar por papel"
                  className={fieldClass}
                  onChange={(event) => setRoleFilter(event.target.value)}
                  value={roleFilter}
                >
                  <option value="all">Todos os papéis</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-h-6 items-center justify-between gap-3 text-xs text-muted-foreground">
                <p aria-live="polite">
                  {filteredProfiles.length} de {profiles.length} usuários
                </p>
                {hasFilters ? (
                  <Button onClick={clearFilters} type="button" variant="link">
                    Limpar filtros
                  </Button>
                ) : null}
              </div>
            </div>

            {filteredProfiles.length > 0 ? (
              <UsersTable
                canManage={canManage}
                currentUserId={currentUserId}
                onEdit={setEditingId}
                profiles={filteredProfiles}
              />
            ) : (
              <EmptyState
                className="border-0 shadow-none"
                description="Altere os filtros ou cadastre uma nova conta autorizada."
                icon="users"
                title="Nenhum usuário encontrado"
              />
            )}
          </>
        ) : (
          <RolesMatrix permissions={permissions} roles={roles} />
        )}
      </section>

      {creating && canManage ? (
        <UserCreateDrawer
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            router.refresh();
          }}
          roles={roles}
        />
      ) : null}

      {editing && canManage ? (
        <UserEditDrawer
          isSelf={editing.id === currentUserId}
          key={editing.id}
          onClose={() => setEditingId(null)}
          onSaved={() => {
            setEditingId(null);
            router.refresh();
          }}
          profile={editing}
          roles={roles}
        />
      ) : null}
    </div>
  );
}

