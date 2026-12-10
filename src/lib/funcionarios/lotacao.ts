export const departamentosPorSetor = {
  "PROTEÇÃO SOCIAL BÁSICA": [
    "A.P.I", "PADARIA ESCOLA", "CRAS I - XAVANTES", "CRAS II - SANTA MARTA",
    "CRAS III - NOVA AURORA", "CRAS IV - LOTE XV", "CRAS V - SHANGRILÁ",
    "CRAS VI - BOM PASTOR", "CRAS VII - SARGENTO RONCALLI", "CRAS VIII - PARQUE SUÉCIA",
    "CRAS IX - JARDIM DO IPÊ", "CRAS X - CENTRO", "CRAS XI - WONA", "CRAS XII - BABI",
    "CRAS XIII - SANTA TEREZA", "CRAS XIV - JARDIM REDENTOR", "CRAS XV - PARQUE SÃO JOSÉ",
  ],
  "PROTEÇÃO SOCIAL ESPECIAL": [
    "CENTRO POP", "CREAS I - CENTRO", "CREAS II - SANTA AMÉLIA", "CREAS III - PARQUE AMORIM",
    "ABRIGO CASA LAR", "ABRIGO LAR DA ESPERANÇA",
  ],
  SEDE: [
    "GABINETE", "RH", "JURÍDICO", "FUNDO", "ALMOXARIFADO/PATRIMÔNIO",
    "COMPLEXO DA CIDADANIA", "SEGURANÇA ALIMENTAR", "FAMÍLIA ACOLHEDORA", "T.I",
    "GESTÃO SUAS", "SUPERINTENDÊNCIA SOCIAL BÁSICA", "CONSELHO MUNICIPAL",
    "COMUNICAÇÃO", "LOGÍSTICA/TRANSPORTE", "SUPERINTENDÊNCIA SOCIAL ESPECIAL",
  ],
  "CONSELHO TUTELAR": ["CONSELHO TUTELAR I", "CONSELHO TUTELAR II"],
};

export type SetorCategoria = keyof typeof departamentosPorSetor;
export const categoriasDeSetor = Object.keys(departamentosPorSetor) as SetorCategoria[];

function assignmentKey(value?: string | null) {
  return (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
}

export function setorDoFuncionario(employee: {
  setor_categoria?: string | null;
  setor?: string | null;
  unidade_nome?: string | null;
  unidade_tipo?: string | null;
}) {
  const explicit = categoriasDeSetor.find((option) => option === employee.setor_categoria);
  if (explicit) return explicit;

  for (const value of [employee.unidade_nome, employee.setor, employee.unidade_tipo]) {
    const key = assignmentKey(value);
    if (!key) continue;
    if (key.startsWith("CRAS")) return "PROTEÇÃO SOCIAL BÁSICA";
    if (/^(CREAS|CENTRO POP|ABRIGO)/.test(key)) return "PROTEÇÃO SOCIAL ESPECIAL";
    if (key.startsWith("CONSELHO TUTELAR")) return "CONSELHO TUTELAR";
    const group = categoriasDeSetor.find((option) =>
      assignmentKey(option) === key ||
      departamentosPorSetor[option].some((department) => assignmentKey(department) === key),
    );
    if (group) return group;
  }
  return "";
}

export const tiposDeVinculo = [
  "Efetivo",
  "Comissionado",
  "Efetivo com cargo em comissão",
  "Cedido com cargo em comissão",
  "Cedido",
  "Contrato INADH",
  "Cedido para outra secretaria",
];

export function isInadh(value?: string | null) {
  return /\bINADH\b/.test(assignmentKey(value));
}
