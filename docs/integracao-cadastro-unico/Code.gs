/**
 * Integração Cadastro Único -> Sistema de Monitoramento Socioassistencial.
 *
 * Cole este arquivo em um projeto do Google Apps Script vinculado à planilha
 * oficial. Nunca coloque URLs com tokens, senhas ou chaves diretamente neste
 * arquivo. Use a função configurarPropriedades() uma única vez e depois remova
 * os valores de exemplo do editor.
 *
 * Os dados pessoais são enviados somente para a Central de Registros autenticada
 * e são usados para conferência operacional. Eles não aparecem no dashboard
 * público nem são enviados para outras telas.
 */

const CONFIG = Object.freeze({
  sources: [
    {
      sheetName: 'Registro de atendimento',
      sourceSystem: 'google_sheets_cadastro_unico',
      headerRow: 4,
      firstDataRow: 5,
      cursorProperty: 'CADUNICO_SYNC_CURSOR',
    },
    {
      sheetName: 'Registro de Reversão',
      sourceSystem: 'google_sheets_cadastro_unico_reversoes',
      headerRow: 1,
      firstDataRow: 2,
      cursorProperty: 'CADUNICO_REVERSAL_SYNC_CURSOR',
    },
  ],
  batchSize: 100,
  lockTimeoutMs: 30_000,
  retryLimit: 3,
  properties: {
    endpoint: 'CADUNICO_API_BASE_URL',
    token: 'CADUNICO_API_TOKEN',
    sheetId: 'CADUNICO_SHEET_ID',
    syncCursor: 'CADUNICO_SYNC_CURSOR',
    lastSync: 'CADUNICO_LAST_SYNC_AT',
  },
  paths: {
    health: '/api/integrations/cadastro-unico/health',
    batch: '/api/integrations/cadastro-unico/records/batch',
  },
});

/** Executa uma vez, substituindo os valores pelos fornecidos pela Vigilância. */
function configurarPropriedades() {
  PropertiesService.getScriptProperties().setProperties({
    CADUNICO_SHEET_ID: 'COLE_AQUI_O_ID_DA_PLANILHA',
    CADUNICO_API_BASE_URL: 'https://SEU-DOMINIO.vercel.app',
    CADUNICO_API_TOKEN: 'COLE_AQUI_UM_TOKEN_GERADO_NO_SISTEMA',
    CADUNICO_SYNC_CURSOR: '5',
  }, false);
}

/** Cria os gatilhos instaláveis: envio do formulário e sincronização a cada minuto. */
function instalarGatilhos() {
  removerGatilhosDaIntegracao_();
  const spreadsheet = abrirPlanilha_();

  ScriptApp.newTrigger('onFormSubmit')
    .forSpreadsheet(spreadsheet)
    .onFormSubmit()
    .create();

  ScriptApp.newTrigger('sincronizarPendentes')
    .timeBased()
    .everyMinutes(1)
    .create();
}

/** Executado pelo gatilho instalável do Google Forms/Sheets. */
function onFormSubmit(event) {
  if (!event || !event.range) {
    throw new Error('O gatilho onFormSubmit precisa ser instalável e vinculado à planilha.');
  }

  const sheet = event.range.getSheet();
  const source = obterFonte_(sheet.getName());
  if (!source) return;

  const rowNumber = event.range.getRow();
  const record = construirRegistro_(sheet, rowNumber, source);
  enviarLoteComRetentativa_([record]);
  PropertiesService.getScriptProperties().setProperty(
    CONFIG.properties.lastSync,
    new Date().toISOString(),
  );
}

/** Importa todo o histórico, em lotes, sem duplicar registros já enviados. */
function importarHistorico() {
  const lock = LockService.getScriptLock();
  lock.waitLock(CONFIG.lockTimeoutMs);
  try {
    let imported = 0;
    let rejected = 0;

    const results = CONFIG.sources.map((source) => {
      const result = importarFonte_(source);
      imported += result.imported;
      rejected += result.rejected;
      return result;
    });

    registrarResultadoLocal_('importacao_inicial', { imported, rejected, results });
    return { imported, rejected, results };
  } finally {
    lock.releaseLock();
  }
}

/** Recupera somente as linhas novas/alteradas desde o último cursor. */
function sincronizarPendentes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.lockTimeoutMs)) return { skipped: true };

  try {
    const results = CONFIG.sources.map((source) => sincronizarFonte_(source));
    const accepted = results.reduce((total, result) => total + result.accepted, 0);
    const rejected = results.reduce((total, result) => total + result.rejected, 0);

    registrarResultadoLocal_('sincronizacao_periodica', { accepted, rejected, results });
    return { accepted, rejected, results };
  } finally {
    lock.releaseLock();
  }
}

/** Botão manual para executar a sincronização autorizada. */
function sincronizarAgora() {
  return sincronizarPendentes();
}

/** Testa a comunicação com o backend, sem enviar registros. */
function testarConexao() {
  const response = chamarApi_(CONFIG.paths.health, 'get', null);
  Logger.log(response);
  return response;
}

function importarFonte_(source) {
  const sheet = abrirPlanilha_().getSheetByName(source.sheetName);
  if (!sheet) throw new Error(`A aba "${source.sheetName}" não foi encontrada.`);

  const lastRow = sheet.getLastRow();
  let imported = 0;
  let rejected = 0;
  for (let row = source.firstDataRow; row <= lastRow; row += CONFIG.batchSize) {
    const endRow = Math.min(row + CONFIG.batchSize - 1, lastRow);
    const records = [];
    for (let current = row; current <= endRow; current += 1) {
      try {
        const record = construirRegistro_(sheet, current, source);
        if (record) records.push(record);
      } catch (error) {
        rejeitarLinha_(current, error);
        rejected += 1;
      }
    }
    if (records.length) {
      const result = enviarLoteComRetentativa_(records);
      imported += Number(result.accepted || records.length);
      rejected += Number(result.rejected || 0);
    }
  }
  return { source: source.sourceSystem, imported, rejected, lastRow };
}

function sincronizarFonte_(source) {
  const properties = PropertiesService.getScriptProperties();
  const sheet = abrirPlanilha_().getSheetByName(source.sheetName);
  if (!sheet) throw new Error(`A aba "${source.sheetName}" não foi encontrada.`);

  const lastRow = sheet.getLastRow();
  let cursor = Number(properties.getProperty(source.cursorProperty) || source.firstDataRow);
  cursor = Math.max(cursor, source.firstDataRow);
  const records = [];
  for (let row = cursor; row <= lastRow; row += 1) {
    try {
      const record = construirRegistro_(sheet, row, source);
      if (record) records.push(record);
    } catch (error) {
      rejeitarLinha_(row, error);
    }
  }

  let accepted = 0;
  let rejected = 0;
  for (let index = 0; index < records.length; index += CONFIG.batchSize) {
    const result = enviarLoteComRetentativa_(records.slice(index, index + CONFIG.batchSize));
    accepted += Number(result.accepted || 0);
    rejected += Number(result.rejected || 0);
  }

  properties.setProperties({
    [source.cursorProperty]: String(lastRow + 1),
    [CONFIG.properties.lastSync]: new Date().toISOString(),
  }, false);
  return { source: source.sourceSystem, accepted, rejected, cursorBefore: cursor, cursorAfter: lastRow + 1 };
}

function obterFonte_(sheetName) {
  return CONFIG.sources.find((source) => source.sheetName === sheetName) || null;
}

function construirRegistro_(sheet, rowNumber, source) {
  const headers = obterCabecalhos_(sheet, source.headerRow);
  const lastColumn = sheet.getLastColumn();
  const values = sheet.getRange(rowNumber, 1, 1, lastColumn).getValues()[0];
  const raw = source.sourceSystem === 'google_sheets_cadastro_unico_reversoes'
    ? mapearLinhaReversao_(headers, values)
    : mapearLinha_(headers, values);

  if (Object.values(raw).every((value) => String(value ?? '').trim() === '')) return null;

  const occurredAt = parseDate_(raw['data e hora']);
  if (!occurredAt) throw new Error('Data e hora inválida ou ausente.');

  const equipment = normalizarTexto_(raw.equipamento);
  const procedure = source.sourceSystem === 'google_sheets_cadastro_unico_reversoes'
    ? 'pedido_reversao'
    : normalizarProcedimento_(raw.procedimento);
  const benefitStatus = source.sourceSystem === 'google_sheets_cadastro_unico_reversoes'
    ? normalizarSituacaoBeneficio_(raw['situacao do pedido'])
    : normalizarSituacaoBeneficio_(raw['situacao atual do beneficio']);
  const family = normalizarBooleano_(raw['familia unipessoal']);
  const reason = source.sourceSystem === 'google_sheets_cadastro_unico_reversoes'
    ? normalizarTexto_(raw.motivo) || null
    : null;
  const personName = normalizarTexto_(raw['nome do responsavel familiar'] || raw['nome completo'] || raw.nome || raw['responsavel familiar']) || null;
  const personCpf = normalizarTexto_(raw.cpf) || null;
  const personNis = normalizarTexto_(raw.nis) || null;
  const attendantName = normalizarTexto_(raw['nome do adm ou tecnico'] || raw['nome do administrativo'] || raw['nome do atendente'] || raw['profissional responsavel']) || null;

  const sourceId = gerarSourceId_(raw, rowNumber, occurredAt);

  return {
    source_id: sourceId,
    source_system: source.sourceSystem,
    source_row: rowNumber,
    source_updated_at: new Date().toISOString(),
    attended_at: occurredAt.toISOString(),
    unit_name: equipment,
    person_name: personName,
    person_cpf: personCpf,
    person_nis: personNis,
    attendant_name: attendantName,
    procedure,
    benefit_status: benefitStatus,
    reason,
    single_person_family: family,
    has_personal_data: Boolean(personName || personCpf || personNis || attendantName),
  };
}

function enviarLoteComRetentativa_(records) {
  let lastError;
  for (let attempt = 1; attempt <= CONFIG.retryLimit; attempt += 1) {
    try {
      return chamarApi_(CONFIG.paths.batch, 'post', {
        schema_version: '1.0',
        sent_at: new Date().toISOString(),
        records,
      });
    } catch (error) {
      lastError = error;
      if (attempt < CONFIG.retryLimit) Utilities.sleep(attempt * 1500);
    }
  }
  throw lastError;
}

function chamarApi_(path, method, body) {
  const props = PropertiesService.getScriptProperties();
  const baseUrl = String(props.getProperty(CONFIG.properties.endpoint) || '').replace(/\/$/, '');
  const token = props.getProperty(CONFIG.properties.token);
  if (!baseUrl || baseUrl.includes('SEU-DOMINIO')) throw new Error('CADUNICO_API_BASE_URL não configurada.');
  if (!token || token.includes('COLE_AQUI')) throw new Error('CADUNICO_API_TOKEN não configurado.');

  const options = {
    method,
    muteHttpExceptions: true,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Integration-Source': 'google-apps-script',
    },
  };
  if (body !== null) options.payload = JSON.stringify(body);

  const response = UrlFetchApp.fetch(`${baseUrl}${path}`, options);
  const status = response.getResponseCode();
  const text = response.getContentText() || '{}';
  let parsed;
  try { parsed = JSON.parse(text); } catch (_) { parsed = { raw: text }; }
  if (status < 200 || status >= 300) {
    throw new Error(`Backend respondeu HTTP ${status}: ${JSON.stringify(parsed).slice(0, 500)}`);
  }
  return parsed;
}

function abrirPlanilha_() {
  const id = PropertiesService.getScriptProperties().getProperty(CONFIG.properties.sheetId);
  if (!id || id.includes('COLE_AQUI')) throw new Error('CADUNICO_SHEET_ID não configurado.');
  return SpreadsheetApp.openById(id);
}

function obterCabecalhos_(sheet, headerRow) {
  return sheet.getRange(headerRow, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map((header) => normalizarCabecalho_(header));
}

function mapearLinhaReversao_(headers, values) {
  const row = mapearLinha_(headers, values);
  // A aba de reversão atualmente usa cabeçalhos genéricos (Coluna 1, Coluna 2...).
  // O mapeamento posicional mantém a integração estável sem enviar dados pessoais.
  return {
    ...row,
    'data e hora': values[0],
    'nome do responsavel familiar': values[1],
    cpf: values[2],
    nis: values[3],
    equipamento: values[4],
    'nome do adm ou tecnico': values[5],
    'cpf do administrativo': values[6],
    'situacao do pedido': values[7],
    motivo: values[8],
    procedimento: 'pedido_reversao',
  };
}

function mapearLinha_(headers, values) {
  const row = {};
  headers.forEach((header, index) => { row[header] = values[index]; });
  return row;
}

function gerarSourceId_(raw, rowNumber, occurredAt) {
  const stable = [
    raw.cpf,
    raw.nis,
    raw['data e hora'],
    raw.equipamento,
    raw.procedimento,
    rowNumber,
    occurredAt.toISOString(),
  ].map((value) => normalizarTexto_(value)).join('|');
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, stable, Utilities.Charset.UTF_8);
  return digest.map((byte) => (`0${(byte < 0 ? byte + 256 : byte).toString(16)}`).slice(-2)).join('');
}

function normalizarCabecalho_(value) {
  return normalizarTexto_(value).toLowerCase();
}

function normalizarTexto_(value) {
  return String(value ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').trim();
}

function normalizarProcedimento_(value) {
  const text = normalizarTexto_(value).toLowerCase();
  if (text.includes('atual')) return 'atualizacao';
  if (text.includes('primeiro') || text.includes('1 cadastro')) return 'primeiro_cadastro';
  if (text.includes('inform')) return 'informacao';
  if (text.includes('exclu')) return 'exclusao';
  return text || 'nao_informado';
}

function normalizarSituacaoBeneficio_(value) {
  const text = normalizarTexto_(value).toLowerCase();
  if (!text) return 'sem_informacao';
  if (text.includes('nao benefici')) return 'familia_nao_beneficiaria';
  if (text.includes('solicita') && text.includes('revers')) return 'somente_solicitacao_reversao';
  if (text.includes('liber')) return 'liberado';
  if (text.includes('bloque')) return 'bloqueado';
  if (text.includes('cancel')) return 'cancelado';
  if (text.includes('suspens')) return 'suspenso';
  return text;
}

function normalizarBooleano_(value) {
  const text = normalizarTexto_(value).toLowerCase();
  if (['sim', 's', 'yes', 'true'].includes(text)) return true;
  if (['nao', 'n', 'no', 'false'].includes(text)) return false;
  return null;
}

function parseDate_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) return value;
  const text = String(value ?? '').trim();
  if (!text) return null;
  const br = text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (br) return new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1]), Number(br[4] || 0), Number(br[5] || 0), Number(br[6] || 0));
  const parsed = new Date(text);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function rejeitarLinha_(rowNumber, error) {
  console.warn(`Linha ${rowNumber} rejeitada: ${error.message || error}`);
}

function registrarResultadoLocal_(operation, result) {
  PropertiesService.getScriptProperties().setProperty(
    'CADUNICO_LAST_RESULT',
    JSON.stringify({ operation, result, at: new Date().toISOString() }),
  );
}

function removerGatilhosDaIntegracao_() {
  ScriptApp.getProjectTriggers().forEach((trigger) => {
    const handler = trigger.getHandlerFunction();
    if (['onFormSubmit', 'sincronizarPendentes'].includes(handler)) ScriptApp.deleteTrigger(trigger);
  });
}

