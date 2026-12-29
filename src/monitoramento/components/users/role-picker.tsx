import type { RoleWithPermissions } from "@/monitoramento/services/users";

type RolePickerProps = {
  disabled?: boolean;
  onChange: (roleIds: string[]) => void;
  roles: RoleWithPermissions[];
  value: string[];
};

export function RolePicker({ disabled, onChange, roles, value }: RolePickerProps) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-slate-800">
        Papéis de acesso
      </legend>
      <div className="mt-1.5 grid gap-2">
        {roles.map((role) => (
          <label
            className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-blue-100 bg-white p-3 transition hover:border-blue-300 has-checked:border-primary has-checked:bg-blue-50/60 has-disabled:cursor-not-allowed has-disabled:opacity-60"
            key={role.id}
          >
            <input
              checked={value.includes(role.id)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              disabled={disabled || !role.active}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...value, role.id]
                    : value.filter((id) => id !== role.id),
                )
              }
              type="checkbox"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-blue-950">
                {role.name}
                {role.active ? "" : " (inativo)"}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                {role.description || `${role.permissions.length} permissões`}
              </span>
            </span>
          </label>
        ))}
      </div>
      {value.length === 0 ? (
        <p className="mt-1.5 text-xs font-medium text-amber-700">
          Selecione ao menos um papel.
        </p>
      ) : null}
    </fieldset>
  );
}

