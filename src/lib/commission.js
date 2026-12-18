// =====================================================================
// REGRAS DE COMISSÃO — FONTE ÚNICA DE VERDADE
// ---------------------------------------------------------------------
// Para mudar valores ou a data de corte, altere SOMENTE este arquivo.
//
// Regra:
//  - Cadastros criados ANTES da data de corte  -> R$ 50 (conta) / R$ 25 (indicação)
//  - Cadastros criados A PARTIR da data de corte -> R$ 40 (conta) / R$ 15 (indicação)
//
// O valor da INDICAÇÃO é decidido pela data de cadastro da PESSOA INDICADA
// (não pela data do indicador). Assim, quem já tinha indicados antigos
// continua recebendo R$ 25 por eles, e passa a receber R$ 15 pelos novos.
// =====================================================================

// 03/12/2026 às 21:30 (horário de Brasília)
export const COMISSAO_DATA_CORTE = new Date("2026-12-04T00:30:00.000Z");

export const COMISSAO_ANTIGA = { conta: 50, indicacao: 25 };
export const COMISSAO_NOVA = { conta: 40, indicacao: 15 };

// Valores vigentes (usados nos textos do site, contrato, chat etc.)
export const VALOR_CONTA = COMISSAO_NOVA.conta;
export const VALOR_INDICACAO = COMISSAO_NOVA.indicacao;

// Retorna true se o cadastro entra na regra nova.
// Sem data conhecida => regra antiga (nunca reduz saldo de quem já existe).
export function isRegraNova(createdAt) {
  if (!createdAt) return false;
  const d = new Date(createdAt);
  if (isNaN(d.getTime())) return false;
  return d >= COMISSAO_DATA_CORTE;
}

export function getTabelaComissao(createdAt) {
  return isRegraNova(createdAt) ? COMISSAO_NOVA : COMISSAO_ANTIGA;
}

// Bônus da própria conta (só conta se o usuário estiver APROVADO)
export function valorBonusConta(user) {
  if (!user || user.status !== "APROVADO") return 0;
  return getTabelaComissao(user.createdAt).conta;
}

// Valor que um indicado gera para quem indicou (só se o indicado estiver APROVADO)
export function valorBonusIndicacao(indicado) {
  if (!indicado || indicado.status !== "APROVADO") return 0;
  return getTabelaComissao(indicado.createdAt).indicacao;
}

// Soma de todas as indicações aprovadas
export function totalIndicacoes(indicados = []) {
  return (indicados || []).reduce((acc, ind) => acc + valorBonusIndicacao(ind), 0);
}

// Formata em Real: 40 -> "R$ 40,00"
export function brl(valor) {
  return "R$ " + Number(valor || 0).toFixed(2).replace(".", ",");
}
