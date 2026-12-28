import { RmaEntryForm } from "@/monitoramento/components/dashboard/rma-entry-form";
import { requireActiveSession } from "@/monitoramento/lib/auth/session";
import { hasAnyPermission } from "@/monitoramento/lib/permissions/permissions";
import { redirect } from "next/navigation";

export default async function RmaEntryPage() {
  const context = await requireActiveSession();
  if (!hasAnyPermission(context.permissions, ["competencies.edit_draft", "competencies.publish"])) {
    redirect("/monitoramento/acesso-negado?motivo=sem-permissao-lancamento-rma");
  }
  return <RmaEntryForm />;
}
