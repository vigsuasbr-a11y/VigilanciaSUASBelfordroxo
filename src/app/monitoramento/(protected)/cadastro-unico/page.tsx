import { CadastroUnicoDashboard } from "@/monitoramento/components/dashboard/cadastro-unico-dashboard";
import { requireActiveSession } from "@/monitoramento/lib/auth/session";
import { hasPermission } from "@/monitoramento/lib/permissions/permissions";
import { redirect } from "next/navigation";

export default async function CadastroUnicoPage() {
  const context = await requireActiveSession();

  if (!hasPermission(context.permissions, "dashboard.view")) {
    redirect("/monitoramento/acesso-negado?motivo=sem-permissao-cadastro-unico");
  }

  return <CadastroUnicoDashboard />;
}
