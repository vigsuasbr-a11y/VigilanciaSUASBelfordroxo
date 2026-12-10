"use client";

import { useEffect, useState } from "react";
import { ValidatedField } from "@/components/funcionarios/validated-field";
import { onlyDigits } from "@/lib/forms/masks";

type Address = {
  endereco?: string | null;
  cep?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  numero?: string | null;
  complemento?: string | null;
};

export function EmployeeAddressFields({ initial, extended }: { initial: Address; extended: boolean }) {
  const [cep, setCep] = useState(() => onlyDigits(initial.cep));
  const [address, setAddress] = useState({
    endereco: initial.endereco ?? "",
    bairro: initial.bairro ?? "",
    cidade: initial.cidade ?? "",
    estado: initial.estado ?? "",
  });
  const [lookup, setLookup] = useState({ cep: "", message: "" });

  useEffect(() => {
    if (!extended || cep.length !== 8 || cep === onlyDigits(initial.cep)) return;
    const controller = new AbortController();
    async function lookupAddress() {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: controller.signal });
        if (!response.ok) throw new Error("Consulta indisponível");
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (result.erro) {
          setLookup({ cep, message: "CEP não encontrado. Você pode informar o endereço manualmente." });
          return;
        }
        setAddress((previous) => ({
          endereco: result.logradouro || previous.endereco,
          bairro: result.bairro || previous.bairro,
          cidade: result.localidade || previous.cidade,
          estado: result.uf || previous.estado,
        }));
        setLookup({ cep, message: "Endereço consultado. Confira os dados e informe o número." });
      } catch {
        if (!controller.signal.aborted) {
          setLookup({ cep, message: "Consulta de CEP indisponível. Informe o endereço manualmente." });
        }
      }
    }
    void lookupAddress();
    return () => controller.abort();
  }, [cep, extended, initial.cep]);

  return (
    <>
      {extended ? (
        <div>
          <ValidatedField name="cep" label="CEP" mask="cep" autoComplete="postal-code"
            defaultValue={initial.cep} onChange={(event) => setCep(onlyDigits(event.target.value))} />
          <small role="status" className="employee-field-hint">
            {lookup.cep === cep ? lookup.message : ""}
          </small>
        </div>
      ) : null}
      <label className="employee-notes-field">
        Endereço
        <input name="endereco" autoComplete="address-line1" value={address.endereco}
          onChange={(event) => setAddress({ ...address, endereco: event.target.value })} />
      </label>
      {extended ? (
        <>
          <ValidatedField name="numero" label="Número" defaultValue={initial.numero} />
          <ValidatedField name="complemento" label="Complemento" autoComplete="address-line2" defaultValue={initial.complemento} />
          {(["bairro", "cidade", "estado"] as const).map((field) => (
            <label key={field}>
              {{ bairro: "Bairro", cidade: "Cidade", estado: "Estado" }[field]}
              <input name={field} value={address[field]}
                onChange={(event) => setAddress({ ...address, [field]: event.target.value })} />
            </label>
          ))}
        </>
      ) : null}
    </>
  );
}
