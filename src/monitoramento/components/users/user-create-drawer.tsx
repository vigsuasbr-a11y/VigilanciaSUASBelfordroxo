"use client";

import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

import { AppIcon } from "@/monitoramento/components/ui/app-icon";
import { Button } from "@/monitoramento/components/ui/button";
import { createManagedUserAction } from "@/monitoramento/features/users/actions";
import type { RoleWithPermissions } from "@/monitoramento/services/users";

import { Drawer, FormMessage } from "./drawer";
import { RolePicker } from "./role-picker";
import { fieldClass, generateTemporaryPassword, labelClass } from "./user-utils";

type UserCreateDrawerProps = {
  onClose: () => void;
  onCreated: () => void;
  roles: RoleWithPermissions[];
};

export function UserCreateDrawer({
  onClose,
  onCreated,
  roles,
}: UserCreateDrawerProps) {
  const defaultRole =
    roles.find((role) => role.code === "consulta" && role.active) ??
    roles.find((role) => role.active);
  const [form, setForm] = useState({
    active: true,
    displayName: "",
    email: "",
    fullName: "",
    password: "",
    roleIds: defaultRole ? [defaultRole.id] : [],
  });
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [isPending, startTransition] = useTransition();

  function update(changes: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...changes }));
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(form.password);
      setCopied(form.password);
    } catch {
      setError("Não foi possível copiar. Selecione a senha e copie manualmente.");
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const result = await createManagedUserAction(form);

        if (result.ok) {
          toast.success("Usuário criado", { description: result.message });
          onCreated();
        } else {
          setError(result.message);
        }
      } catch {
        setError("O servidor não respondeu. Tente novamente em instantes.");
      }
    });
  }

  return (
    <Drawer
      description="A conta já nasce com e-mail confirmado e os papéis escolhidos."
      onClose={() => {
        if (!isPending) onClose();
      }}
      title="Novo usuário"
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <label className={labelClass}>
          Nome completo
          <input
            autoFocus
            className={fieldClass}
            maxLength={180}
            minLength={3}
            onChange={(event) => update({ fullName: event.target.value })}
            required
            value={form.fullName}
          />
        </label>
        <label className={labelClass}>
          Nome de exibição{" "}
          <span className="font-normal text-muted-foreground">(opcional)</span>
          <input
            className={fieldClass}
            maxLength={120}
            onChange={(event) => update({ displayName: event.target.value })}
            placeholder="Se vazio, usa o primeiro nome"
            value={form.displayName}
          />
        </label>
        <label className={labelClass}>
          E-mail institucional
          <input
            autoComplete="off"
            className={fieldClass}
            maxLength={254}
            onChange={(event) => update({ email: event.target.value })}
            required
            type="email"
            value={form.email}
          />
        </label>
        <div>
          <label className={labelClass}>
            Senha temporária
            <input
              autoComplete="off"
              className={`${fieldClass} font-mono`}
              maxLength={128}
              minLength={8}
              onChange={(event) => update({ password: event.target.value })}
              required
              value={form.password}
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              onClick={() => update({ password: generateTemporaryPassword() })}
              type="button"
              variant="secondary"
            >
              <AppIcon name="refresh" size="sm" />
              Gerar senha
            </Button>
            <Button
              disabled={!form.password}
              onClick={copyPassword}
              type="button"
              variant="ghost"
            >
              {copied && copied === form.password ? "Copiada" : "Copiar"}
            </Button>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
            Copie antes de salvar: a senha não será exibida novamente.
          </p>
        </div>

        <RolePicker
          onChange={(roleIds) => update({ roleIds })}
          roles={roles}
          value={form.roleIds}
        />

        <label className="flex items-center gap-3 text-sm font-semibold text-slate-800">
          <input
            checked={form.active}
            className="h-4 w-4 accent-primary"
            onChange={(event) => update({ active: event.target.checked })}
            type="checkbox"
          />
          Criar usuário ativo
        </label>

        {error ? <FormMessage>{error}</FormMessage> : null}

        <Button
          className="w-full"
          disabled={isPending || form.roleIds.length === 0}
          type="submit"
        >
          {isPending ? "Criando usuário..." : "Criar usuário"}
        </Button>
      </form>
    </Drawer>
  );
}

