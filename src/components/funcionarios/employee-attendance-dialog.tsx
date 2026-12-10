"use client";

import { useState } from "react";
import { Download, Plus, X } from "lucide-react";
import { saveEmployeeLeaveAction } from "@/app/funcionarios/actions";
import { displayCalendarDate } from "@/lib/funcionarios/aniversarios";
import { calendarLabels, leaveLabel, leaveLabels, type EmployeeLeave } from "@/lib/funcionarios/frequencia";
import { DocumentLink as Link } from "@/components/funcionarios/document-link";
import { PendingSubmitButton } from "@/components/funcionarios/pending-submit-button";

const downloadPath = "/api/funcionarios/frequencia";

export function EmployeeAttendanceDialog({ employeeId, name, leaves, currentMonth, canRecord, notice }: {
  employeeId: string;
  name: string;
  leaves: EmployeeLeave[];
  currentMonth: string;
  canRecord: boolean;
  notice: string;
}) {
  const [leaveType, setLeaveType] = useState("ferias");
  const [specialDays, setSpecialDays] = useState<number[]>([]);
  const [nextKey, setNextKey] = useState(1);
  return (
    <dialog className="modal small-modal attendance-dialog" open aria-labelledby="attendance-title">
      <div className="modal-header">
        <div><h2 id="attendance-title">Folha de ponto e afastamentos</h2><p>{name}</p></div>
        <Link className="icon-button" href="/funcionarios?view=employees" aria-label="Fechar"><X size={22} aria-hidden="true" /></Link>
      </div>
      <div className="attendance-body">
        {notice ? <p className="system-notice" role="status">{notice}</p> : null}
        <form method="post" action={downloadPath}>
          <h3>Baixar folha de ponto</h3>
          <input name="id" value={employeeId} type="hidden" />
          <label>Competência<input name="mes" type="month" defaultValue={currentMonth} required /></label>
          {specialDays.map((key) => (
            <div key={key} className="attendance-fields">
              <label>Dia especial<input type="date" name="dia_especial" required /></label>
              <label>Tipo
                <select name="tipo_especial">
                  {Object.entries(calendarLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <button className="ghost-action" type="button" aria-label="Remover dia especial"
                onClick={() => setSpecialDays((days) => days.filter((day) => day !== key))}><X size={17} /></button>
            </div>
          ))}
          <div className="attendance-actions">
            <button type="button" className="ghost-action" disabled={specialDays.length >= 31} onClick={() => {
              setSpecialDays((days) => [...days, nextKey]);
              setNextKey((key) => key + 1);
            }}><Plus size={16} aria-hidden="true" /> Feriado ou ponto facultativo</button>
            <button type="submit" className="primary-action" name="formato" value="pdf"><Download size={16} aria-hidden="true" /> PDF</button>
            <button type="submit" className="primary-action" name="formato" value="docx"><Download size={16} aria-hidden="true" /> Word</button>
          </div>
        </form>
        {canRecord ? (
          <form action={saveEmployeeLeaveAction}>
            <h3>Registrar férias ou licença</h3>
            <input name="funcionario_id" value={employeeId} type="hidden" />
            <label>Tipo de afastamento
              <select name="tipo" value={leaveType} onChange={(event) => setLeaveType(event.target.value)}>
                {Object.entries(leaveLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div className="attendance-fields">
              <label>Início<input type="date" name="inicio" required /></label>
              <label>Fim<input type="date" name="fim" required /></label>
            </div>
            {leaveType === "ferias" ? <div className="attendance-fields">
              <label>Início do período aquisitivo<input type="date" name="aquisitivo_inicio" /></label>
              <label>Fim do período aquisitivo<input type="date" name="aquisitivo_fim" /></label>
            </div> : null}
            <PendingSubmitButton className="primary-action" pendingLabel="Salvando...">Salvar período</PendingSubmitButton>
          </form>
        ) : null}
        <section>
          <h3>Períodos registrados</h3>
          {leaves.length ? <ul className="attendance-periods">{leaves.map((leave) => (
            <li key={leave.id}>
              <span>{leaveLabel(leave.tipo)} · {displayCalendarDate(leave.inicio)} a {displayCalendarDate(leave.fim)}</span>
              {leave.tipo === "ferias" ? <a href={`${downloadPath}?id=${employeeId}&ferias=${leave.id}`}>Pedido de férias em Word</a> : null}
            </li>
          ))}</ul> : <p>Nenhum período registrado.</p>}
        </section>
      </div>
    </dialog>
  );
}
