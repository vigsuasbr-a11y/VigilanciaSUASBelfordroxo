"use client";

import { useState, type ReactNode } from "react";
import { ValidatedField } from "@/components/funcionarios/validated-field";
import { formatDateForInput } from "@/lib/forms/masks";
import {
  categoriasDeSetor, departamentosPorSetor, isInadh, tiposDeVinculo, type SetorCategoria,
} from "@/lib/funcionarios/lotacao";

export function EmployeeDepartmentFields({ initialGroup, initialDepartment }: {
  initialGroup: SetorCategoria | "";
  initialDepartment: string;
}) {
  const [group, setGroup] = useState(initialGroup);
  const [department, setDepartment] = useState(initialDepartment);
  const options: readonly string[] = group ? departamentosPorSetor[group] : [];
  return (
    <>
      <label>
        Setor
        <select name="setor_categoria" value={group} onChange={(event) => {
          setGroup(event.target.value as SetorCategoria | "");
          setDepartment("");
        }}>
          <option value="">Selecione o setor</option>
          {categoriasDeSetor.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      <label>
        Departamento
        {group ? (
          <select id="employeeSector" name="setor" value={department}
            onChange={(event) => setDepartment(event.target.value)}>
            <option value="">Selecione o departamento</option>
            {group === initialGroup && initialDepartment && !options.includes(initialDepartment) ?
              <option>{initialDepartment}</option> : null}
            {options.map((option) => <option key={option}>{option}</option>)}
          </select>
        ) : (
          <input id="employeeSector" name="setor" value={department} onChange={(event) => setDepartment(event.target.value)} />
        )}
      </label>
    </>
  );
}

export function EmployeeContractFields({ vinculo, admissao, inicio, fim, extended, children }: {
  vinculo: string;
  admissao?: string | null;
  inicio?: string | null;
  fim?: string | null;
  extended: boolean;
  children: ReactNode;
}) {
  const [contract, setContract] = useState(vinculo);
  const showPeriod = extended && isInadh(contract);
  return (
    <>
      <label>
        Tipo de vínculo
        <select id="employeeContract" name="vinculo" value={contract}
          onChange={(event) => setContract(event.target.value)}>
          <option value="">Selecione o vínculo</option>
          {vinculo && !tiposDeVinculo.includes(vinculo) ? <option>{vinculo}</option> : null}
          {tiposDeVinculo.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      {children}
      <EmployeeDateField name="admissao" label="Data de admissão" value={admissao} />
      {extended ? (
        <>
          <div hidden={!showPeriod}><EmployeeDateField name="inadh_inicio" label="Início do contrato INADH" value={inicio} disabled={!showPeriod} /></div>
          <div hidden={!showPeriod}><EmployeeDateField name="inadh_fim" label="Fim do contrato INADH" value={fim} disabled={!showPeriod} /></div>
        </>
      ) : null}
    </>
  );
}

export function EmployeeStatusFields({ initialStatus, exoneracao }: {
  initialStatus: string;
  exoneracao?: string | null;
}) {
  const [status, setStatus] = useState(initialStatus);
  const showDate = status === "Exonerado";
  return (
    <>
      <label>
        Situação funcional
        <select id="employeeStatus" name="status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option>Ativo</option>
          <option>Exonerado</option>
          <option value="Licenca">Licença</option>
          <option>Transferido</option>
          <option>Afastado</option>
          {["Ativo", "Exonerado", "Licenca", "Transferido", "Afastado"].includes(initialStatus) ?
            null : <option>{initialStatus}</option>}
        </select>
      </label>
      <div hidden={!showDate}>
        <EmployeeDateField name="data_exoneracao" label="Data de exoneração" value={exoneracao} disabled={!showDate} />
      </div>
    </>
  );
}

function EmployeeDateField({ name, label, value, disabled }: {
  name: string;
  label: string;
  value?: string | null;
  disabled?: boolean;
}) {
  return <ValidatedField name={name} label={label} mask="date" placeholder="dd/mm/aaaa"
    defaultValue={formatDateForInput(value)} disabled={disabled} />;
}

export function EmployeeSecondmentField({ direction, value }: { direction: "origem" | "destino"; value?: string | null }) {
  const [ceded, setCeded] = useState(Boolean(value));
  return (
    <>
      <label>
        {direction === "origem" ? "Cedido de outra secretaria?" : "Cedido para outra secretaria?"}
        <select name={`confirmar_cessao_${direction}`} value={ceded ? "sim" : "nao"}
          onChange={(event) => setCeded(event.target.value === "sim")}>
          <option value="nao">Não</option>
          <option value="sim">Sim</option>
        </select>
      </label>
      <div hidden={!ceded}>
        <ValidatedField name={`cedido_${direction}`} label={direction === "origem" ? "Secretaria de origem" : "Secretaria de destino"}
          defaultValue={value} disabled={!ceded} required={ceded} />
      </div>
    </>
  );
}
