# Integração do Cadastro Único

Esta integração lê somente a aba `Registro de atendimento` da planilha oficial. A aba `Relatório de Produções` não é utilizada.

O Apps Script envia ao sistema apenas dados analíticos: data do atendimento, unidade, procedimento, situação do benefício e família unipessoal. Nome, CPF, NIS, CPF do entrevistado, ocorrências e descrição não são enviados nem gravados no Supabase.

## Ativação

1. No Vercel, configure as variáveis `MONITORAMENTO_SUPABASE_SERVICE_ROLE_KEY` e `CADUNICO_INTEGRATION_TOKEN` no projeto do sistema. O token deve ser um valor aleatório longo e igual nos dois lados.
2. Abra o Apps Script vinculado à planilha e cole o conteúdo de `Code.gs`.
3. Execute `configurarPropriedades()` uma vez, preenchendo:
   - `CADUNICO_SHEET_ID`: o ID que aparece entre `/d/` e `/edit` na URL da planilha;
   - `CADUNICO_API_BASE_URL`: domínio público do sistema, por exemplo `https://seu-projeto.vercel.app`;
   - `CADUNICO_API_TOKEN`: o mesmo token configurado no Vercel.
4. Execute `testarConexao()` e confirme `ok: true` nos registros de execução.
5. Execute `instalarGatilhos()` uma vez e autorize o acesso à planilha.
6. Execute `importarHistorico()` uma vez para importar o histórico existente.

Depois disso, novos envios do formulário são processados pelo gatilho `onFormSubmit`. O gatilho periódico também verifica linhas pendentes a cada minuto. A tela do sistema atualiza os dados automaticamente a cada 60 segundos e possui o botão `Atualizar` para consulta imediata.

## Segurança

- Não publique o token no repositório.
- Não torne o endpoint de lote público.
- Não altere a lista de colunas permitidas sem revisar a política de proteção de dados.
