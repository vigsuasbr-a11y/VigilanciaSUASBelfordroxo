import { Fragment } from "react";

import { AppIcon } from "@/monitoramento/components/ui/app-icon";
import type { RoleWithPermissions } from "@/monitoramento/services/users";
import type { Permission } from "@/monitoramento/types/domain";

import { moduleLabel } from "./user-utils";

type RolesMatrixProps = {
  permissions: Permission[];
  roles: RoleWithPermissions[];
};

export function RolesMatrix({ permissions, roles }: RolesMatrixProps) {
  const modules = [...new Set(permissions.map((item) => item.module))];
  const granted = new Map(
    roles.map((role) => [
      role.id,
      new Set(role.permissions.map((item) => item.id)),
    ]),
  );

  return (
    <div className="monitoramento-table-scroll">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="border-b border-blue-100 bg-slate-50">
          <tr>
            <th className="sticky left-0 bg-slate-50 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              Permissão
            </th>
            {roles.map((role) => (
              <th className="px-3 py-3 text-center align-top" key={role.id} scope="col">
                <span className="block font-semibold text-blue-950">
                  {role.name}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {role.permissions.length} de {permissions.length}
                  {role.active ? "" : " · inativo"}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modules.map((module) => (
            <Fragment key={module}>
              <tr>
                <th
                  className="bg-blue-50/70 px-4 py-2 text-left text-xs font-semibold text-blue-900"
                  colSpan={roles.length + 1}
                  scope="colgroup"
                >
                  {moduleLabel(module)}
                </th>
              </tr>
              {permissions
                .filter((permission) => permission.module === module)
                .map((permission) => (
                  <tr className="border-b border-blue-50" key={permission.id}>
                    <th
                      className="sticky left-0 bg-white px-4 py-2.5 text-left font-medium text-slate-700"
                      scope="row"
                      title={permission.description ?? permission.code}
                    >
                      {permission.name}
                    </th>
                    {roles.map((role) => {
                      const has = granted.get(role.id)?.has(permission.id);

                      return (
                        <td className="px-3 py-2.5 text-center" key={role.id}>
                          {has ? (
                            <AppIcon
                              className="mx-auto text-emerald-600"
                              name="success"
                              size="sm"
                            />
                          ) : (
                            <span aria-hidden="true" className="text-slate-300">
                              —
                            </span>
                          )}
                          <span className="sr-only">{has ? "Sim" : "Não"}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

