import { prisma } from "./prisma.js";
import { valorBonusConta, valorBonusIndicacao } from "./commission.js";



// Histórico de tudo o que você pagou de verdade (63 Pix efetuados legítimos)
const JA_PAGO_REAL = {
  "135.362.029-85": 50.0, // Brenda Cristina Venturi
  "162.750.379-03": 50.0, // Karolyne de morais keller
  "126.231.679-07": 100.0, // Aline de souza (50 + 50)
  "029.800.220-55": 100.0, // Alexandre Vinicius (50 + 50)
  "008.923.320-42": 50.0, // Matheus Fernandes ferreira
  "484.030.240-53": 50.0, // Rosângela de Oliveira mattos
  "041.371.790-93": 100.0, // Thanise dos Santos (25 + 75)
  "164.996.539-77": 150.0, // Eloisa Martins (50 + 75 + 25)
  "093.043.769-12": 50.0, // Douglas dutra
  "102.595.269-32": 25.0, // Marcia Regina França
  "069.250.689-64": 50.0, // WILLIAN RAFAEL JACINTO
  "086.062.489-75": 400.0, // Leticia Dero
  "077.552.589-80": 125.0, // Izadora Luiz Pereira
  "157.634.059-78": 100.0, // Ketlin aparecida da Silva esmachado
  "131.183.199-17": 75.0, // Katlyn Amaral da Costa
  "092.688.149-35": 75.0, // Jéssica Karoline dos Santos Costa
  "053.674.169-77": 75.0, // Claudinei andreon da rosa (50 + 25)
  "117.428.419-61": 50.0, // Gabrielly Marian voss
  "062.623.479-41": 50.0, // Francielle Amaral de Oliveira
  "103.275.879-11": 50.0, // Gabriel da Silveira
  "139.267.369-09": 50.0, // Maria Paula wisintainer castro
  "132.573.979-09": 50.0, // Larissa Luciana sarmento
  "160.742.229-83": 50.0, // Helena Ferreira da costa
  "045.984.260-98": 75.0, // Joyce Carolina Cardoso Neves (50 + 25)
  "101.583.149-48": 50.0, // Moacir Macário de farias júnior
  "124.277.369-02": 50.0, // João Guilherme meurer
  "133.164.749-51": 50.0, // Emily victoria dos Santos
  "049.734.979-59": 50.0, // REGINA BONFIM
  "140.075.839-43": 50.0, // Sayron leonel pavanato Pereira
  "043.442.859-05": 50.0, // Regina Valdete Ramos
  "119.288.609-74": 50.0, // JOSIELI JUSTO
  "112.632.009-90": 50.0, // milena jusvaki de liz
  "095.764.779-48": 100.0, // Julia Alessandra Machado (50 + 50)
  "116.423.619-92": 75.0, // Danrlei Pires
  "051.639.529-78": 50.0, // ANDREIA DE SOUZA SIRTOLI
  "158.448.179-07": 50.0, // Ana Alice Gonçalves delfino
  "983.460.329-00": 100.0, // Celiane Pires (50 + 50)
  "050.267.550-03": 50.0, // Maria Eduarda de Freitas Ramos
  "086.776.319-17": 50.0, // Willian dos Santos Muniz
  "025.264.860-92": 50.0, // Evelise dos santos pereira
  "013.514.410-86": 50.0, // Vinicius Cavalheiro
  "064.270.230-63": 50.0, // Luís Vitor dos Santos
  "031.966.630-19": 50.0, // Jonatas dos Santos
  "056.235.350-03": 50.0, // Bruno Machado de souza
  "135.939.809-08": 50.0, // Larissa Cristina de Boaventura
  "109.166.139-17": 50.0, // Elias de moura
  "014.425.120-59": 50.0, // Graziela Bittencourt da Silva
  "139.152.489-67": 25.0, // Eduarda Pereira Lima da cruz
  "034.136.380-41": 50.0, // Jefferson Gama dos Santos
  "106.162.599-05": 50.0, // Anderson Adilson de Oliveira Antônio
  "097.864.699-17": 50.0, // Nathan Sousa
  "112.184.549-07": 50.0, // Michel dos santos
  "104.990.689-63": 50.0  // Ana paula da rocha de barros
};

export function calculateUserFinance(user) {
  const cleanCpf = user.cpf ? user.cpf.replace(/\D/g, '') : '';

  // 1. Obtém o "Já Recebeu" da lista oficial de Pix legítimos (histórico)
  let saldoPago = user.saldoPago || 0.0;
  if (cleanCpf) {
    for (const key of Object.keys(JA_PAGO_REAL)) {
      if (key.replace(/\D/g, '') === cleanCpf) {
        saldoPago = Math.max(JA_PAGO_REAL[key], saldoPago);
        break;
      }
    }
  }

  // 2. Indicações aprovadas
  const indicados = user.indicados || [];
  const indicacoesAprovadas = indicados.filter(ind => ind.status === "APROVADO").length;

  // 3. Calcula o saldo total dinamicamente
  // Valores dependem da data de cadastro (ver src/lib/commission.js):
  // antigos = 50/25, a partir da data de corte = 40/15
  const bonusAtivacao = valorBonusConta(user);
  const valorIndicacoes = indicados.reduce((acc, ind) => acc + valorBonusIndicacao(ind), 0);
  const totalGanho = bonusAtivacao + valorIndicacoes;
  const saldoTotal = Math.max(0, totalGanho - saldoPago);

  // 4. Agrupamento por Lote (Multi-Batch Ledger)
  const batchMap = {}; // batchId -> data

  // Atribui o bônus próprio ao lote do usuário
  if (user.status === "APROVADO" && user.batch) {
    batchMap[user.batchId] = {
      batchId: user.batchId,
      name: user.batch.name,
      aviso: user.batch.aviso,
      liberadoSaque: user.batch.liberadoSaque || false,
      totalGanho: bonusAtivacao,
      createdAt: user.batch.createdAt
    };
  }

  // Atribui o bônus de indicação ao lote em que a indicação foi aprovada
  for (const ind of indicados) {
    if (ind.status === "APROVADO" && ind.batch) {
      if (!batchMap[ind.batchId]) {
        batchMap[ind.batchId] = {
          batchId: ind.batchId,
          name: ind.batch.name,
          aviso: ind.batch.aviso,
          liberadoSaque: ind.batch.liberadoSaque || false,
          totalGanho: 0,
          createdAt: ind.batch.createdAt
        };
      }
      batchMap[ind.batchId].totalGanho += valorBonusIndicacao(ind);
    }
  }

  // Converte para array e ordena por data de criação (mais antigos primeiro para o FIFO)
  const batches = Object.values(batchMap).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  // 5. Abatimento FIFO (First-In, First-Out)
  let remainingPaid = saldoPago;
  for (const b of batches) {
    if (remainingPaid >= b.totalGanho) {
      b.saldoPago = b.totalGanho;
      b.saldoRestante = 0;
      remainingPaid -= b.totalGanho;
    } else {
      b.saldoPago = remainingPaid;
      b.saldoRestante = b.totalGanho - remainingPaid;
      remainingPaid = 0;
    }
  }

  // 6. Lote Residual (Caso haja ganhos antigos que não foram mapeados a um lote)
  const totalAssigned = batches.reduce((acc, b) => acc + b.totalGanho, 0);
  if (totalGanho > totalAssigned) {
    const leftover = totalGanho - totalAssigned;
    const residualPago = Math.min(leftover, remainingPaid);
    batches.unshift({
      batchId: "residual",
      name: "Valores Residuais/Antigos",
      aviso: "Saldo de cadastros sem lote definido.",
      liberadoSaque: false, // Default false for residual
      totalGanho: leftover,
      saldoPago: residualPago,
      saldoRestante: leftover - residualPago,
      createdAt: new Date(0)
    });
  }

  // 7. Calcula o Saldo Efetivamente Liberado para Saque
  let saldoLiberadoSaque = 0;
  for (const b of batches) {
    if (b.liberadoSaque && b.saldoRestante > 0) {
      saldoLiberadoSaque += b.saldoRestante;
    }
  }

  return {
    saldoTotal,
    saldoPago,
    saldoLiberadoSaque,
    totalGanho,
    bonusAtivacao,
    valorIndicacoes,
    indicacoesAprovadas,
    batches
  };
}

export async function syncPendingBalancesToSheets() {
  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    const allUsers = await prisma.user.findMany({ where: { isAdmin: false } });

    const pendingList = [];
    for (const user of allUsers) {
      // Sincroniza apenas usuários com status APROVADO no sistema inteiro
      if (user.status !== "APROVADO") continue;

      const fin = calculateUserFinance(user);
      if (fin.saldoTotal > 0) {
        pendingList.push({
          nome: user.nome,
          cpf: user.cpf,
          pix: user.pix,
          saldoTotal: fin.saldoTotal
        });
      }
    }

    const params = new URLSearchParams();
    params.append("acao", "atualizar_saldos");
    params.append("saldos", JSON.stringify(pendingList));

    fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      redirect: "follow",
    }).catch(err => console.error("[Sheets] Erro ao sincronizar saldos:", err));
  } catch (err) {
    console.error("Erro ao sincronizar saldos pendentes com Google Sheets:", err);
  }
}

export async function syncSmilesToSheets(user) {
  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    const params = new URLSearchParams();
    params.append("acao", "atualizar_smiles");
    params.append("cpf", user.cpf);
    params.append("smiles_email", user.smilesEmail || "");
    params.append("smiles_senha", user.smilesSenha || "");
    params.append("smiles_login", user.smilesEmail || "");
    params.append("smiles_senha_cadastro", user.smilesSenha || "");

    fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      redirect: "follow",
    }).catch(err => console.error(`[Sheets] Erro ao sincronizar Smiles para ${user.cpf}:`, err));
  } catch (err) {
    console.error("Erro ao sincronizar Smiles com Google Sheets:", err);
  }
}

export async function syncUserToSheets(user, acao = "atualizar_cadastro") {
  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    const params = new URLSearchParams();
    params.append("acao", acao);
    params.append("id", user.id);
    params.append("nome", user.nome || "");
    params.append("cpf", user.cpf || "");
    params.append("email", user.email || "");
    params.append("telefone", user.telefone || "");
    params.append("data_nascimento", user.dataNascimento || "");
    params.append("pix", user.pix || "");
    params.append("status", user.status || "");
    params.append("contaUsada", user.contaUsada ? "true" : "false");
    params.append("motivo_pendencia", user.motivoPendencia || "");
    params.append("livelo_login", user.liveloEmail || "");
    params.append("livelo_senha", user.liveloSenha || "");
    params.append("doc_foto", user.docFrente || "");
    params.append("doc_verso_foto", user.docVerso || "");
    params.append("selfie_foto", user.selfie || "");
    params.append("print_livelo", user.printLiveloTelefone || "");
    params.append("smiles_email", user.smilesEmail || "");
    params.append("smiles_senha", user.smilesSenha || "");
    params.append("smiles_status", user.smilesStatus || "");

    let indicadorNome = "";
    let indicadorTelefone = "";
    if (user.indicadorId) {
      const ind = await prisma.user.findUnique({ where: { id: user.indicadorId } });
      if (ind) {
        indicadorNome = ind.nome;
        indicadorTelefone = ind.telefone;
      }
    }
    params.append("indicador_nome", indicadorNome);
    params.append("indicador_tel", indicadorTelefone);

    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      redirect: "follow",
    });
  } catch (err) {
    console.error(`[Sheets] Erro ao sincronizar ${acao}:`, err);
  }
}
