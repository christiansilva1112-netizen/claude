// src/lib/verificacao.js
// Verificações automáticas com IA (Gemini Vision).
// Começa com a leitura do print de troca de telefone na Livelo.
// NÃO acessa nenhuma conta de terceiro: apenas analisa a imagem que o próprio
// cliente enviou (print) para confirmar se o número oficial está no cadastro dele.

import { prisma } from "@/lib/prisma";
import { enviarMensagemZapi } from "@/lib/zapi";

// Números oficiais da equipe que podem constar no cadastro da Livelo do cliente.
// Qualquer um deles é aceito. Pode ser sobrescrito por variável de ambiente
// (lista separada por vírgula) sem mexer no código.
export const NUMEROS_OFICIAIS_LIVELO = (
  process.env.NUMEROS_OFICIAIS_LIVELO || "(48) 99200-2570, (48) 98840-3292"
)
  .split(",")
  .map((n) => n.trim())
  .filter(Boolean);

// Texto amigável com os números aceitos (para exibir/retornar).
export const NUMERO_OFICIAL_LIVELO = NUMEROS_OFICIAIS_LIVELO.join(" ou ");

// Deixa só os dígitos de um telefone para comparar com segurança.
function soDigitos(texto) {
  return (texto || "").replace(/\D/g, "");
}

// Remove o DDI 55 da frente, se houver, para comparar DDD+numero.
function normalizarTelefone(texto) {
  let d = soDigitos(texto);
  if (d.startsWith("55") && d.length > 11) d = d.slice(2);
  return d;
}

// Lista de números oficiais já normalizados (só dígitos, sem DDI), ex: "4899202570".
const OFICIAIS_DIGITOS = NUMEROS_OFICIAIS_LIVELO.map((n) => normalizarTelefone(n));

// Detecta se o texto do número tem máscara (dígitos ocultos).
function temMascara(texto) {
  return /[*•·xX\u2022\u25CF\u2219\u00B7]/.test(texto || "");
}

// Extrai o "núcleo" do número: só os dígitos VISÍVEIS, sem DDI 55.
// Com máscara, os dígitos ocultos somem, sobrando geralmente DDD + final.
function nucleoDigitos(texto) {
  let d = (texto || "").replace(/\D/g, "");
  const mascarado = temMascara(texto);
  // Remove DDI 55 do início quando é número internacional (longo) ou mascarado curto.
  if (d.startsWith("55") && d.length > 6 && (d.length > 11 || mascarado)) {
    d = d.slice(2);
  }
  return d;
}

/**
 * Verifica se o número lido é compatível com algum número oficial.
 * - Número SEM máscara: exige que bata INTEIRO (DDD + 9 dígitos).
 * - Número COM máscara (ex "(48) ****-2570"): exige que o DDD e os 4 últimos
 *   dígitos visíveis batam com um oficial (o que já distingue 2570 de 3292).
 * Retorna o número oficial que bateu (string de dígitos) ou null.
 */
function bateComOficial(numeroLido) {
  const nucleo = nucleoDigitos(numeroLido);
  if (!nucleo) return null;
  const mascarado = temMascara(numeroLido);

  if (!mascarado) {
    // Sem máscara: comparação exata do número completo.
    return OFICIAIS_DIGITOS.includes(nucleo) ? nucleo : null;
  }

  // Com máscara: precisa de pelo menos DDD (2) + 4 finais = 6 dígitos visíveis.
  if (nucleo.length < 6) return null;
  const ddd = nucleo.slice(0, 2);
  const final4 = nucleo.slice(-4);
  for (const oficial of OFICIAIS_DIGITOS) {
    if (oficial.slice(0, 2) === ddd && oficial.slice(-4) === final4) {
      return oficial;
    }
  }
  return null;
}

/**
 * Normaliza a imagem recebida para { mimeType, base64 }.
 * Aceita:
 *  - data URL base64:  "data:image/jpeg;base64,...."
 *  - URL http(s):      "https://.../print.jpg"  (faz o download)
 */
async function carregarImagem(imagem) {
  if (!imagem || typeof imagem !== "string") {
    throw new Error("Imagem ausente ou inválida.");
  }

  // Caso 1: já veio em base64 (data URL)
  const matchDataUrl = imagem.match(/^data:([^;]+);base64,(.+)$/s);
  if (matchDataUrl) {
    return { mimeType: matchDataUrl[1], base64: matchDataUrl[2] };
  }

  // Caso 2: é uma URL http(s) -> baixa a imagem
  if (/^https?:\/\//i.test(imagem)) {
    const resp = await fetch(imagem);
    if (!resp.ok) {
      throw new Error(`Falha ao baixar a imagem do print (HTTP ${resp.status}).`);
    }
    const mimeType = resp.headers.get("content-type") || "image/jpeg";
    const arrayBuffer = await resp.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return { mimeType, base64 };
  }

  throw new Error("Formato de imagem não reconhecido (esperado data URL ou http).");
}

// Extrai um objeto JSON de uma resposta de texto do modelo (que às vezes vem
// com ```json ... ``` em volta ou com texto extra).
function extrairJson(texto) {
  if (!texto) return null;
  let t = texto.trim();
  // Remove cercas de código markdown
  t = t.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  // Pega do primeiro { ao último }
  const inicio = t.indexOf("{");
  const fim = t.lastIndexOf("}");
  if (inicio === -1 || fim === -1) return null;
  try {
    return JSON.parse(t.slice(inicio, fim + 1));
  } catch {
    return null;
  }
}

/**
 * Analisa o print da Livelo enviado pelo cliente.
 * Retorna um objeto estruturado e nunca lança erro para o chamador
 * (em caso de falha, devolve veredito "ERRO" para análise humana).
 *
 * @param {string} imagem  data URL base64 ou URL http(s) do print
 * @returns {Promise<{
 *   veredito: "APROVADO"|"REPROVADO"|"DUVIDA"|"ERRO",
 *   ehTelaLivelo: boolean,
 *   numeroEncontrado: string|null,
 *   contemNumeroOficial: boolean,
 *   suspeitaEdicao: boolean,
 *   confianca: number,
 *   observacao: string,
 *   numeroOficialEsperado: string,
 *   analisadoEm: string
 * }>}
 */
export async function analisarPrintLivelo(imagem) {
  const base = {
    veredito: "ERRO",
    ehTelaLivelo: false,
    numeroEncontrado: null,
    contemNumeroOficial: false,
    suspeitaEdicao: false,
    confianca: 0,
    observacao: "",
    numeroOficialEsperado: NUMERO_OFICIAL_LIVELO,
    analisadoEm: new Date().toISOString(),
  };

  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return { ...base, observacao: "GEMINI_API_KEY não configurada no servidor." };
  }

  let img;
  try {
    img = await carregarImagem(imagem);
  } catch (e) {
    return { ...base, observacao: `Não foi possível ler a imagem: ${e.message}` };
  }

  const prompt = `
Você é um auditor antifraude. Analise a IMAGEM, que deveria ser um PRINT (captura de tela)
do site ou aplicativo da LIVELO mostrando os DADOS CADASTRAIS / TELEFONE do titular.

Responda APENAS com um JSON válido, sem texto fora do JSON, neste formato exato:
{
  "ehTelaLivelo": boolean,        // true se é claramente uma tela do site/app da Livelo
  "numeroEncontrado": string|null,// o número de telefone/celular EXATAMENTE como aparece na tela, INCLUINDO os caracteres de máscara (ex: "55 (48) ****-2570"), ou null
  "suspeitaEdicao": boolean,      // true se a imagem parece editada, montada, fonte estranha, recorte suspeito
  "confianca": number,            // 0 a 100, sua confiança geral na análise
  "observacao": string            // 1 frase curta em português explicando o que você viu
}

Regras:
- Se a imagem não for uma tela da Livelo (for outro site, foto, documento, etc.), ehTelaLivelo = false.
- Transcreva o telefone EXATAMENTE como aparece, incluindo DDD e os asteriscos/bolinhas da máscara, se houver. NÃO invente os dígitos escondidos. Se um dígito está oculto, escreva "*" no lugar.
- Marque suspeitaEdicao = true se notar sinais de manipulação (texto desalinhado, fontes diferentes, pixels borrados ao redor do número, etc.).
`.trim();

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inlineData: { mimeType: img.mimeType, data: img.base64 } },
            ],
          },
        ],
        generationConfig: { temperature: 0.1 },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return { ...base, observacao: `Erro na IA (HTTP ${resp.status}): ${errText.slice(0, 200)}` };
    }

    const data = await resp.json();
    const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = extrairJson(texto);

    if (!parsed) {
      return { ...base, veredito: "DUVIDA", observacao: "A IA não retornou um resultado legível. Confira manualmente." };
    }

    const numeroEncontrado = parsed.numeroEncontrado || null;
    const oficialQueBateu = bateComOficial(numeroEncontrado);
    const contemNumeroOficial = !!oficialQueBateu;
    // Se o número estava mascarado, registramos (confiança um pouco menor).
    const numeroEstavaMascarado = /[*•·xX\u2022]/.test(numeroEncontrado || "");

    const ehTelaLivelo = !!parsed.ehTelaLivelo;
    const suspeitaEdicao = !!parsed.suspeitaEdicao;
    const confianca = Number(parsed.confianca) || 0;

    // Decisão final (regra do negócio, não a IA quem decide):
    let veredito;
    if (!ehTelaLivelo || suspeitaEdicao) {
      veredito = "REPROVADO";
    } else if (contemNumeroOficial) {
      veredito = "APROVADO";
    } else {
      veredito = "DUVIDA"; // é tela da Livelo mas o número não bate (ou não foi lido)
    }

    return {
      veredito,
      ehTelaLivelo,
      numeroEncontrado,
      contemNumeroOficial,
      numeroEstavaMascarado,
      suspeitaEdicao,
      confianca,
      observacao: parsed.observacao || "",
      numeroOficialEsperado: NUMERO_OFICIAL_LIVELO,
      analisadoEm: new Date().toISOString(),
    };
  } catch (e) {
    return { ...base, observacao: `Falha ao chamar a IA: ${e.message}` };
  }
}

/**
 * Roda a análise do print e JÁ SALVA o resultado no banco para o usuário.
 * Feito para ser chamado em background (waitUntil), sem travar a resposta ao cliente.
 * Nunca lança erro.
 *
 * @param {string} userId
 * @param {string} imagem  data URL base64 ou URL http(s) do print
 */
export async function analisarESalvarPrintLivelo(userId, imagem, opcoes = {}) {
  const { notificar = true } = opcoes;
  try {
    if (!userId || !imagem) return null;
    const resultado = await analisarPrintLivelo(imagem);
    await prisma.user.update({
      where: { id: userId },
      data: {
        printLiveloVeredito: resultado.veredito,
        printLiveloAnalise: JSON.stringify(resultado),
        printLiveloAnalisadoEm: new Date(),
      },
    });

    // Se o print NÃO foi aprovado, avisa o cliente no WhatsApp para corrigir.
    // (No fluxo do WhatsApp passamos notificar:false, pois a própria resposta
    // da Gisele já informa o resultado — evita mensagem duplicada.)
    if (notificar && resultado.veredito !== "APROVADO") {
      await notificarClientePrintProblema(userId, resultado).catch((e) =>
        console.error("[verificacao] Falha ao notificar cliente:", e)
      );
    }

    return resultado;
  } catch (e) {
    console.error("[verificacao] Falha ao analisar/salvar print da Livelo:", e);
    return null;
  }
}

// Monta o texto do WhatsApp conforme o problema encontrado no print.
function montarMensagemProblema(primeiroNome, resultado) {
  const ola = `Oi, ${primeiroNome}! 😊 Aqui é da Esmeris Milhas.`;
  const numeros = NUMEROS_OFICIAIS_LIVELO.join(" ou ");

  if (resultado.veredito === "DUVIDA") {
    // É tela da Livelo, mas o número não é o oficial (ou não deu pra ler o final).
    return (
      `${ola}\n\n` +
      `Dei uma conferida no print que você enviou da Livelo e o *telefone cadastrado ainda não é o nosso número oficial* 📵.\n\n` +
      `Para liberar o seu bônus, o telefone na sua conta Livelo precisa ser: *${numeros}*.\n\n` +
      `Como corrigir:\n` +
      `1️⃣ Entre no app/site da Livelo\n` +
      `2️⃣ Vá em Perfil → Dados Cadastrais → Telefone\n` +
      `3️⃣ Troque para *${numeros}*\n` +
      `4️⃣ Tire um novo print e me envie aqui mesmo 📲\n\n` +
      `Assim que você mandar, eu confiro na hora! 💛`
    );
  }

  if (resultado.veredito === "REPROVADO") {
    return (
      `${ola}\n\n` +
      `Recebi seu comprovante, mas *não consegui validar que é uma tela da Livelo* mostrando o telefone 🤔.\n\n` +
      `Pode me enviar um print *direto da tela de Dados Cadastrais da Livelo*, mostrando o telefone *${numeros}* cadastrado? ` +
      `Precisa ser a tela original (sem cortes ou edição), para eu liberar seu bônus. 🙏`
    );
  }

  // ERRO ou qualquer outro caso: pedido genérico de reenvio.
  return (
    `${ola}\n\n` +
    `Tentei conferir seu print da Livelo mas a imagem não ficou legível 😕. ` +
    `Pode reenviar um print nítido da tela de *Dados Cadastrais da Livelo* mostrando o telefone *${numeros}*? Obrigada! 💛`
  );
}

/**
 * Avisa o cliente no WhatsApp quando o print não foi aprovado.
 * Respeita um tempo mínimo entre avisos (cooldown) para não virar spam.
 */
async function notificarClientePrintProblema(userId, resultado) {
  // Permite desligar o aviso automático por variável de ambiente.
  if (process.env.NOTIFICAR_PRINT_WHATSAPP === "false") return;

  const COOLDOWN_HORAS = Number(process.env.PRINT_AVISO_COOLDOWN_HORAS || 6);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { nome: true, telefone: true, printLiveloNotificadoEm: true },
  });
  if (!user || !user.telefone) return;

  // Cooldown: não avisa de novo se já avisou há menos de X horas.
  if (user.printLiveloNotificadoEm) {
    const horas = (Date.now() - new Date(user.printLiveloNotificadoEm).getTime()) / 36e5;
    if (horas < COOLDOWN_HORAS) return;
  }

  const primeiroNome = (user.nome || "").split(" ")[0] || "tudo bem";
  const texto = montarMensagemProblema(primeiroNome, resultado);

  const ok = await enviarMensagemZapi(user.telefone, texto);
  if (ok) {
    await prisma.user.update({
      where: { id: userId },
      data: { printLiveloNotificadoEm: new Date() },
    });
  }
}
