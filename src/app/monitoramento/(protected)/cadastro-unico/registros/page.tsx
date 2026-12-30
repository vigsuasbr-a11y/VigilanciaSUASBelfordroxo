import { CadastroUnicoRecords } from "@/monitoramento/components/dashboard/cadastro-unico-records";
import { requireActiveSession } from "@/monitoramento/lib/auth/session";
import { hasPermission } from "@/monitoramento/lib/permissions/permissions";
import { redirect } from "next/navigation";

export default async function CadastroUnicoRecordsPage() {
  const context = await requireActiveSession();
  if (!hasPermission(context.permissions, "dashboard.view")) {
    redirect("/monitoramento/acesso-negado?motivo=sem-permissao-cadastro-unico");
  }
  return <CadastroUnicoRecords />;
}
