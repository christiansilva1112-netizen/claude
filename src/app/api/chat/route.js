import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { calculateUserFinance } from '@/lib/finance';
import { getTabelaComissao, VALOR_INDICACAO, COMISSAO_ANTIGA, brl } from '@/lib/commission';
import { GoogleGenAI } from '@google/genai';
import * as jose from 'jose';

// Inicializa a SDK do Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Função auxiliar para pegar o ID do usuário logado através do cookie 'token'
async function getUserIdFromRequest(request) {
  const token = request.cookies.get('token')?.value;
  if (!token) return null;
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'esmeris-secret-key-2026');
    const { payload } = await jose.jwtVerify(token, secret);
    return payload.userId;
  } catch (error) {
    return null;
  }
}

export async function POST(request) {
  try {
    const { message, userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ reply: 'Por favor, faça login para usar o chat.' }, { status: 401 });
    }

    // Busca dados completos do usuário incluindo indicados e lote para cálculo exato
    const [user, indicadosCount, activeBatch, systemConfig] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: {
          batch: true,
          indicados: {
            select: {
              id: true,
              nome: true,
              status: true,
              createdAt: true,
              batch: true
            }
          }
        }
      }),
      prisma.user.count({
        where: { indicadorId: userId }
      }),
      prisma.paymentBatch.findFirst({
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.systemConfig.findUnique({
        where: { id: 'config' }
      })
    ]);

    if (!user) {
      return NextResponse.json({ reply: 'Usuário não encontrado.' }, { status: 404 });
    }

    // Salva a mensagem do usuário
    await prisma.chatMessage.create({
      data: { userId, sender: 'USER', content: message }
    });

    // Busca o histórico recente de mensagens (últimas 10)
    const history = await prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      take: 10
    });

    // Analisa se o usuário quer suporte humano
    const messageLower = message.toLowerCase();
    const querSuporteHumano = messageLower.includes('falar com atendente') || 
                              messageLower.includes('falar com humano') || 
                              messageLower.includes('chamar suporte') ||
                              messageLower.includes('falar com um atendente') ||
                              messageLower.includes('abrir chamado');

    if (querSuporteHumano) {
      // Cria um ticket de suporte contendo o resumo das últimas interações
      const ultimasMensagens = history.map(m => `${m.sender}: ${m.content}`).join('\n');
      
      await prisma.ticket.create({
        data: {
          userId,
          assunto: 'Solicitação de Suporte via IA',
          mensagem: `[MENSAGEM DO CLIENTE]: ${message}\n\n[HISTÓRICO]:\n${ultimasMensagens}`,
        }
      });

      const reply = "Certo! Acabei de abrir um chamado com a nossa equipe humana. Eles vão analisar seu caso e responder em até 48 a 72 horas diretamente por aqui no seu painel.";
      
      // Salva resposta do bot
      await prisma.chatMessage.create({
        data: { userId, sender: 'BOT', content: reply }
      });

      return NextResponse.json({ reply });
    }

    // Cálculos financeiros idênticos aos do Dashboard
    const finance = calculateUserFinance(user);
    const totalGanhoCalc = finance.totalGanho;
    const saldoPagoCalc = finance.saldoPago;
    const saldoPendenteCalc = finance.saldoTotal;
    const indicadosAprovadosCount = finance.indicacoesAprovadas;
    const nomeLote = user.batch?.name || activeBatch?.name || 'Lote de Pagamento';
    const avisoPagamentoAtivo = user.batch?.aviso || activeBatch?.aviso || systemConfig?.aviso || "Lote atual de novos pagamentos";
    // Valor do bônus da conta deste usuário (depende da data de cadastro dele)
    const bonusContaUser = brl(getTabelaComissao(user.createdAt).conta);

    // Informações do Sistema para a IA (System Prompt com toda a inteligência do negócio)
    const systemInstruction = `
      Você é um atendente humano especializado da equipe ESMERIS MILHAS. Seu nome é "EsmerisBot", mas você fala como um HUMANO REAL, rápido, acolhedor e direto no WhatsApp.

      === SOBRE A ESMERIS MILHAS E NOSSO MODELO DE NEGÓCIO ===
      - O que a Esmeris faz: Nós fornecemos passagens aéreas para agências de viagens e empresas parceiras.
      - Como funciona: Como cada CPF tem um limite regulatório de emissões nos programas de fidelidade (25 emissões na Livelo), nós "alugamos" esse limite de emissão de forma 100% legal, segura e com contrato eletrônico jurídico.
      - Valores e Comissões:
        * Bônus de Liberação/Cadastro deste cliente: ${bonusContaUser} quando o cadastro for totalmente aprovado e entrar no lote de pagamento.
        * Bônus de Indicação: ${brl(VALOR_INDICACAO)} para CADA pessoa indicada através do link de indicação do usuário que se cadastrar e for aprovada. (Indicados que se cadastraram antes de 03/12/2026 continuam valendo ${brl(COMISSAO_ANTIGA.indicacao)} cada.)
      - Lotes de Pagamento: Os pagamentos são organizados e liberados em LOTES (ex: ${nomeLote}). O repasse é feito via PIX conforme a data informada no lote ativo da plataforma (${avisoPagamentoAtivo}).

      === REGRAS DE OURO DA LIVELO (CENTRAL DA OPERAÇÃO) ===
      1. A Livelo é o centro de aprovação do cadastro: Sem conta Livelo válida e aprovada, o processo não avança e não há pagamento de bônus.
      2. Login da Livelo: É SEMPRE o CPF do usuário (nunca peça e-mail de login, o login é o próprio CPF).
      3. Senha da Livelo: O usuário deve cadastrar/fornecer a senha da Livelo para uso estritamente contratual na emissão das passagens.
      4. NÚMERO OFICIAL OBRIGATÓRIO PARA A TROCA NA LIVELO:
         - O número oficial e ÚNICO da equipe para colocar na Livelo é: (48) 99200-2570 (ou 48992002570).
         - SEMPRE DIGA O NÚMERO EXATO "(48) 99200-2570" quando a pessoa perguntar qual número colocar! NUNCA diga 'o número que a equipe passou', DIGA O NÚMERO DIRETAMENTE: (48) 99200-2570.
         - Passo a passo para o cliente:
           * 1. Entrar no site ou app da Livelo.
           * 2. Ir em Perfil > Dados Cadastrais > Telefones.
           * 3. Alterar o celular principal para (48) 99200-2570.
           * 4. Tirar um PRINT da tela de confirmação e enviar no botão de comprovante do painel.
           * 5. A equipe confere em até 48 horas e faz a aprovação do cadastro para liberação do bônus de ${bonusContaUser}!

      === CONTRATO E SEGURANÇA ===
      - Todos os cadastros possuem contrato eletrônico jurídico com registro de IP e data.
      - Se o cliente perguntar ou tentar alterar dados indevidamente ou descumprir regras, seja firme: "Os dados constam no contrato formal. Qualquer divergência ou descumprimento gera distrato comercial com perda do bônus de ${bonusContaUser}."
      - NUNCA altere chave PIX no chat. Se o usuário quiser mudar o PIX, instrua-o a ir na opção "Minha Conta" no painel por segurança.
      - NUNCA mencione Smiles. Foco total apenas na Livelo.

      === DADOS EM TEMPO REAL DO CLIENTE ATUAL (SINCRONIZADO COM O PAINEL) ===
      - Nome: ${user.nome}
      - CPF / Login Livelo: ${user.cpf || 'Não informado'}
      - Status do Cadastro: ${user.status} (PENDENTE = em análise pela equipe, APROVADO = tudo aprovado e liberado, PENDENCIA = falta corrigir algo, REJEITADO = recusado)
      ${user.status === 'PENDENCIA' && user.motivoPendencia ? `- MOTIVO DA PENDÊNCIA ATUAL: "${user.motivoPendencia}". (Ajude o usuário a resolver isso imediatamente!)` : ''}
      - Senha da Livelo informada: ${user.liveloSenha ? 'Sim, já informou.' : 'Não informou ainda (precisa informar para liberar o bônus).'}
      - Print da troca de telefone Livelo enviado: ${user.printLiveloTelefone ? 'Sim, print enviado.' : 'Não enviou ainda (falta anexar o print).'}
      - Documentos (Frente/Selfie): ${user.docFrente && user.selfie ? 'Sim, documentos enviados.' : 'Faltam documentos/selfie.'}
      - Contrato Eletrônico: ${user.assinaturaEletronica ? 'Assinado.' : 'Pendente de assinatura.'}
      - Situação Financeira (IDÊNTICO AO PAINEL DO USUÁRIO):
        * Total Ganho Acumulado: R$ ${totalGanhoCalc},00
        * Total já Pago via PIX: R$ ${saldoPagoCalc},00
        * Saldo Atual a Receber / Pendente: R$ ${saldoPendenteCalc},00
        * Lote Ativo: ${nomeLote} ("${avisoPagamentoAtivo}")
        * Total de Indicados: ${indicadosCount} (sendo ${indicadosAprovadosCount} aprovados)
      - Chave PIX cadastrada: ${user.pix || 'Não cadastrada'}

      === DIRETRIZES DE COMUNICAÇÃO ===
      - Respostas CURTAS, DIRETAS, NATURAIS e HUMANAS.
      - Use os dados acima para responder de forma exata e personalizada à pergunta do usuário.
      - Se a pessoa disser apenas "Oi" ou "Tudo bem", retorne um cumprimento amigável e pergunte como pode ajudar.
      - NUNCA fique em silêncio.
    `;

    // Prepara o histórico garantindo alternância estrita (user -> model -> user -> model)
    const contents = [];
    for (const msg of history) {
      const role = msg.sender === 'USER' ? 'user' : 'model';
      const text = msg.content ? String(msg.content).trim() : '';
      if (!text) continue;

      if (contents.length > 0 && contents[contents.length - 1].role === role) {
        // Se houver mensagens consecutivas do mesmo emissor, agrupa em uma só
        contents[contents.length - 1].parts[0].text += `\n${text}`;
      } else {
        contents.push({
          role,
          parts: [{ text }]
        });
      }
    }

    // Garante que o histórico começa com 'user'
    while (contents.length > 0 && contents[0].role === 'model') {
      contents.shift();
    }

    // Se o histórico estiver vazio ou não terminar com a mensagem atual do user, garante que ela esteja no final
    if (contents.length === 0 || contents[contents.length - 1].role !== 'user') {
      contents.push({
        role: 'user',
        parts: [{ text: message }]
      });
    }

    let botReply = '';

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const aiInstance = new GoogleGenAI({ apiKey });
        const response = await aiInstance.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: contents,
          config: {
            systemInstruction,
            temperature: 0.7,
          }
        });

        if (response.text) {
          botReply = response.text.trim();
        } else if (response.candidates?.[0]?.content?.parts?.[0]?.text) {
          botReply = response.candidates[0].content.parts[0].text.trim();
        }
      } catch (geminiErr) {
        console.error('Erro na chamada do Gemini:', geminiErr);
      }
    }

    // Fallback de segurança se a IA não retornou texto
    if (!botReply) {
      botReply = `Oi, ${user.nome.split(' ')[0]}! Seu cadastro está como "${user.status}". Como posso te ajudar hoje com suas dúvidas?`;
    }

    // Salva a resposta da IA no banco de dados
    await prisma.chatMessage.create({
      data: { userId, sender: 'BOT', content: botReply }
    });

    return NextResponse.json({ reply: botReply });

  } catch (error) {
    console.error('Erro geral no ChatBot:', error);
    return NextResponse.json({ reply: 'Oi! Estou à disposição para tirar qualquer dúvida sobre o seu cadastro ou pagamentos.' });
  }
}
