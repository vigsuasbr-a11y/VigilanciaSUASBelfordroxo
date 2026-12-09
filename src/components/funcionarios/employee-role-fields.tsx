"use client";

import { useId, useState } from "react";
import { BriefcaseBusiness } from "lucide-react";
import { ValidatedField } from "@/components/funcionarios/validated-field";
import { cargosSemasc } from "@/lib/funcionarios/cargos-semasc";

const simbolosPorCargo = new Map(
  cargosSemasc.map(([cargo, simbolo]) => [cargo, simbolo]),
);
const simbolosSemasc = [...new Set<string>(simbolosPorCargo.values())].sort();

export function EmployeeRoleFields({
  initialCargo,
  initialDas,
  showDas,
}: {
  initialCargo: string;
  initialDas: string;
  showDas: boolean;
}) {
  const listId = useId();
  const [cargo, setCargo] = useState(initialCargo);
  const [das, setDas] = useState(initialDas);

  function updateCargo(nextCargo: string) {
    const nextSymbol = simbolosPorCargo.get(nextCargo.trim());
    const previousSymbol = simbolosPorCargo.get(cargo.trim());

    setCargo(nextCargo);
    if (nextSymbol) {
      setDas(nextSymbol);
    } else if (das === previousSymbol) {
      setDas("");
    }
  }

  return (
    <>
      <ValidatedField
        id="employeeRole"
        leadingIcon={<BriefcaseBusiness aria-hidden="true" />}
        name="cargo"
        label="Cargo / Profissão"
        placeholder="Selecione ou digite um cargo"
        list={listId}
        defaultValue={initialCargo}
        onChange={(event) => updateCargo(event.target.value)}
      />
      <datalist id={listId}>
        {cargosSemasc.map(([name, symbol]) => (
          <option key={name} value={name} label={symbol} />
        ))}
      </datalist>
      {showDas ? (
        <label>
          Símbolo / Nº DAS
          <select
            id="employeeDas"
            name="das"
            value={das}
            onChange={(event) => setDas(event.target.value)}
          >
            <option value="">Selecione o símbolo</option>
            {initialDas && !simbolosSemasc.includes(initialDas) ? (
              <option value={initialDas}>{initialDas}</option>
            ) : null}
            {simbolosSemasc.map((symbol) => (
              <option key={symbol} value={symbol}>{symbol}</option>
            ))}
          </select>
        </label>
      ) : null}
    </>
  );
}
