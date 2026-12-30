import { TerritorialMap } from "@/monitoramento/components/territorio/territorial-map";
import { requireActiveSession } from "@/monitoramento/lib/auth/session";
import { getExecutiveDashboardData } from "@/monitoramento/services/executive-dashboard";

export default async function TerritorioPage() {
  await requireActiveSession();
  return <TerritorialMap data={await getExecutiveDashboardData()} />;
}
