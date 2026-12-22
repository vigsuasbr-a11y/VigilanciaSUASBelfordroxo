import { RmaDashboard } from "@/monitoramento/components/dashboard/rma-dashboard";
import { requireActiveSession } from "@/monitoramento/lib/auth/session";
import { hasPermission } from "@/monitoramento/lib/permissions/permissions";
import { getExecutiveDashboardData } from "@/monitoramento/services/executive-dashboard";
import { redirect } from "next/navigation";

export default async function RmaPage() {
  const context = await requireActiveSession();

  if (!hasPermission(context.permissions, "dashboard.executive.view")) {
    redirect("/monitoramento/acesso-negado?motivo=sem-permissao-rma");
  }

  return <RmaDashboard data={await getExecutiveDashboardData()} />;
}
