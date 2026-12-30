import { TerritorialMap } from "@/monitoramento/components/territorio/territorial-map";
import { requireActiveSession } from "@/monitoramento/lib/auth/session";

export default async function TerritorioPage() {
  await requireActiveSession();
  return <TerritorialMap />;
}
