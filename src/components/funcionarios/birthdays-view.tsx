import { Download } from "lucide-react";
import { birthdayFilters, birthdayWindows, displayCalendarDate, upcomingBirthdays, type BirthdayEmployee } from "@/lib/funcionarios/aniversarios";
import { categoriasDeSetor } from "@/lib/funcionarios/lotacao";

export function BirthdaysView({ employees, filters }: {
  employees: BirthdayEmployee[];
  filters: ReturnType<typeof birthdayFilters>;
}) {
  const birthdays = upcomingBirthdays(employees, filters);
  const exportUrl = new URLSearchParams({ setor: filters.group, dias: String(filters.days) });
  return (
    <section className="panel dashboard-panel">
      <div className="panel-heading"><h2>Próximos aniversariantes</h2>
        <a className="primary-action" href={`/api/funcionarios/aniversariantes?${exportUrl}`}>
          <Download size={18} aria-hidden="true" /> Baixar PDF
        </a>
      </div>
      <form className="birthday-filters" action="/funcionarios">
        <input type="hidden" name="view" value="birthdays" />
        <label>Setor
          <select name="setor" defaultValue={filters.group}>
            <option value="">Todos os setores</option>
            {categoriasDeSetor.map((group) => <option key={group}>{group}</option>)}
          </select>
        </label>
        <label>Período
          <select name="dias" defaultValue={filters.days}>
            {birthdayWindows.map((days) => <option key={days} value={days}>Próximos {days} dias</option>)}
          </select>
        </label>
        <button className="primary-action" type="submit">Filtrar</button>
      </form>
      {birthdays.length ? (
        <div className="table-wrap">
          <table><thead><tr><th>Funcionário</th><th>Data</th><th>Setor</th><th>Departamento</th></tr></thead>
          <tbody>{birthdays.map((item) => (
            <tr key={item.id}>
              <td>{item.name}</td><td>{displayCalendarDate(item.date)}{item.daysUntil === 0 ? " (hoje)" : ""}</td>
              <td>{item.group || "—"}</td><td>{item.department || "—"}</td>
            </tr>
          ))}</tbody></table>
        </div>
      ) : <p className="empty-state">Nenhum aniversariante encontrado no período.</p>}
    </section>
  );
}
