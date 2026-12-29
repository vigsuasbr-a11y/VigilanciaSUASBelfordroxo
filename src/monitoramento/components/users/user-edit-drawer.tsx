"use client";

import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/monitoramento/components/ui/button";
import {
  changeManagedUserPasswordAction,
  updateManagedUserAction,
} from "@/monitoramento/features/users/actions";
import type {
  ProfileWithRoles,
  RoleWithPermissions,
} from "@/monitoramento/services/users";

import { Drawer, FormMessage } from "./drawer";
import { RolePicker } from "./role-picker";
import { displayName, fieldClass, labelClass } from "./user-utils";

type UserEditDrawerProps = {
  isSelf: boolean;
  onClose: () => void;
  onSaved: () => void;
  profile: ProfileWithRoles;
  roles: RoleWithPermissions[];
};

type Result = { ok: boolean; message: string };

const unavailable: Result = {
  ok: false,
  message: "O servidor não respondeu. Tente novamente em instantes.",
};

export function UserEditDrawer({
  isSelf,
  onClose,
  onSaved,
  profile,
  roles,
}: UserEditDrawerProps) {
  const activeRoleIds = new Set(
    roles.filter((role) => role.active).map((role) => role.id),
  );
  const inactiveRoles = profile.roles.filter(
    (role) => !activeRoleIds.has(role.id),
  );

  // A própria conta não pode ser editada, só ter a senha trocada.
  const [tab, setTab] = useState<"access" | "password">(
    isSelf ? "password" : "access",
  );
  const [form, setForm] = useState({
    active: profile.active,
    displayName: profile.display_name ?? "",
    fullName: profile.full_name,
    // Papéis inativos são recusados pelo servidor, então não são reenviados.
    roleIds: profile.roles
      .map((role) => role.id)
      .filter((id) => activeRoleIds.has(id)),
  });
  const [password, setPassword] = useState({ value: "", confirmation: "" });
  const [result, setResult] = useState<Result | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);

    startTransition(async () => {
      try {
        const response = await updateManagedUserAction({
          ...form,
          userId: profile.id,
        });

        if (response.ok) {
          toast.success("Acesso atualizado", { description: response.message });
          onSaved();
        } else {
          setResult(response);
        }
      } catch {
        setResult(unavailable);
      }
    });
  }

  function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password.value !== password.confirmation) {
      setResult({ ok: false, message: "A confirmação da senha não confere." });
      return;
    }
    setResult(null);

    startTransition(async () => {
      try {
        const response = await changeManagedUserPasswordAction({
          password: password.value,
          passwordConfirmation: password.confirmation,
          userId: profile.id,
        });

        setResult(response);
        if (response.ok) setPassword({ value: "", confirmation: "" });
      } catch {
        setResult(unavailable);
      }
    });
  }

  return (
    <Drawer
      description={profile.email}
      onClose={() => {
        if (!isPending) onClose();
      }}
      title={displayName(profile)}
    >
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-[14px] bg-slate-100 p-1">
        {(
          [
            ["access", "Dados e acesso"],
            ["password", "Senha"],
          ] as const
        ).map(([id, label]) => (
          <button
            aria-pressed={tab === id}
            className="rounded-[11px] px-3 py-2 text-sm font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-primary aria-pressed:bg-white aria-pressed:text-blue-900 aria-pressed:shadow-sm"
            disabled={isPending}
            key={id}
            onClick={() => {
              setTab(id);
              setResult(null);
            }}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "access" ? (
        <form className="space-y-4" onSubmit={handleAccess}>
          {isSelf ? (
            <p className="rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              Por segurança, sua própria conta deve ser alterada por outro
              administrador.
            </p>
          ) : null}
          <label className={labelClass}>
            Nome completo
            <input
              className={fieldClass}
              disabled={isSelf || isPending}
              maxLength={180}
              minLength={3}
              onChange={(event) =>
                setForm({ ...form, fullName: event.target.value })
              }
              required
              value={form.fullName}
            />
          </label>
          <label className={labelClass}>
            Nome de exibição
            <input
              className={fieldClass}
              disabled={isSelf || isPending}
              maxLength={120}
              onChange={(event) =>
                setForm({ ...form, displayName: event.target.value })
              }
              value={form.displayName}
            />
          </label>
          <RolePicker
            disabled={isSelf || isPending}
            onChange={(roleIds) => setForm({ ...form, roleIds })}
            roles={roles}
            value={form.roleIds}
          />
          {inactiveRoles.length > 0 && !isSelf ? (
            <p className="text-xs leading-5 text-amber-800">
              Ao salvar, serão removidos os papéis inativos:{" "}
              {inactiveRoles.map((role) => role.name).join(", ")}.
            </p>
          ) : null}
          <label className="flex items-center gap-3 text-sm font-semibold text-slate-800">
            <input
              checked={form.active}
              className="h-4 w-4 accent-primary"
              disabled={isSelf || isPending}
              onChange={(event) =>
                setForm({ ...form, active: event.target.checked })
              }
              type="checkbox"
            />
            Perfil ativo
          </label>
          {result ? (
            <FormMessage ok={result.ok}>{result.message}</FormMessage>
          ) : null}
          <Button
            className="w-full"
            disabled={isSelf || isPending || form.roleIds.length === 0}
            type="submit"
          >
            {isPending ? "Salvando..." : "Salvar acesso"}
          </Button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={handlePassword}>
          <p className="text-sm leading-6 text-muted-foreground">
            A senha atual não é exibida. Defina uma nova com pelo menos 8
            caracteres.
          </p>
          <label className={labelClass}>
            Nova senha
            <input
              autoComplete="new-password"
              className={fieldClass}
              disabled={isPending}
              maxLength={128}
              minLength={8}
              onChange={(event) =>
                setPassword({ ...password, value: event.target.value })
              }
              required
              type="password"
              value={password.value}
            />
          </label>
          <label className={labelClass}>
            Confirmar nova senha
            <input
              autoComplete="new-password"
              className={fieldClass}
              disabled={isPending}
              maxLength={128}
              minLength={8}
              onChange={(event) =>
                setPassword({ ...password, confirmation: event.target.value })
              }
              required
              type="password"
              value={password.confirmation}
            />
          </label>
          {result ? (
            <FormMessage ok={result.ok}>{result.message}</FormMessage>
          ) : null}
          <Button className="w-full" disabled={isPending} type="submit">
            {isPending ? "Atualizando senha..." : "Salvar nova senha"}
          </Button>
        </form>
      )}
    </Drawer>
  );
}

