import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { valorBonusConta, totalIndicacoes, VALOR_CONTA } from "@/lib/commission";
import { analisarESalvarPrintLivelo } from "@/lib/verificacao";

// Cache em memória simples para deduplicação rápida na Vercel
const cacheMensagensRecentes = new Set();

// Limpa o cache a cada 2 minutos para não vazar memória
if (typeof global !== "undefined") {
  if (!global.intervaloLimpezaCacheZapi) {
    global.intervaloLimpezaCacheZapi = setInterval(() => {
      cacheMensagensRecentes.clear();
    }, 120000);
  }
}

// Envia resposta usando Z-API
async function enviarMensagemZapi(telefone, texto) {
  const instanceId = process.env.ZAPI_INSTANCE_ID;
  const token = process.env.ZAPI_TOKEN;
  
  if (!instanceId || !token) {
    console.error("[ZAPI] Credenciais Z-API ausentes.");
    return;
  }

  const cleanPhone = telefone.replace(/\D/g, "");
  const to = cleanPhone.startsWith("55") ? cleanPhone : "55" + cleanPhone;

  try {
    const res = await fetch(`https://api.z-api.io/instances/${instanceId}/token/${token}/send-text`, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Client-Token": token
      },
      body: JSON.stringify({ phone: to, message: texto })
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[ZAPI] Erro ao enviar mensagem:", errText);
    } else {
      console.log(`[ZAPI] Mensagem enviada com sucesso para ${to}`);
    }
  } catch (err) {
    console.error("[ZAPI] Falha de conexão:", err);
  }
}

// Extrai pendências estruturadas para o usuário ver limpo
const extrairPendenciaDescricao = (motivo) => {
  if (!motivo) return "";
  return motivo.replace(/^\[PENDENCIAS: [^\]]+\]\s*/, "");
};

export async function POST(request) {
  try {
    const body = await request.json();

    // Valida se foi enviado por nós mesmos ou se não tem telefone
    if (!body || body.fromMe === true || !body.phone) {
      return NextResponse.json({ success: true, message: "Ignorado" });
    }

    // Aceita apenas mensagens de texto ou imagens
    const isImage = body.type === "image" || !!body.image;
    const isText = !!body.text;
    if (!isImage && !isText) {
      return NextResponse.json({ success: true, message: "Tipo de mensagem ignorado" });
    }

    const messageId = body.messageId || body.id || "";
    if (messageId && cacheMensagensRecentes.has(messageId)) {
      console.log(`[Webhook WhatsApp] Ignorando mensagem duplicada ${messageId}`);
      return NextResponse.json({ success: true, message: "Duplicada" });
    }

    if (messageId) {
      cacheMensagensRecentes.add(messageId);
    }

    const telefoneCompleto = body.phone; 
    const cleanPhone = telefoneCompleto.replace(/\D/g, "");
    const phoneSuffix = cleanPhone.length > 8 ? cleanPhone.substring(cleanPhone.length - 8) : cleanPhone;
    const mensagemRecebida = body.text.message || "";

    console.log(`[Webhook WhatsApp] Processando mensagem de ${telefoneCompleto}: "${mensagemRecebida}"`);

    // 1. Busca todos os usuários
    const allUsers = await prisma.user.findMany({
      include: {
        indicados: {
          select: { nome: true, status: true, createdAt: true }
        }
      }
    });

    // Tenta achar por telefone
    let user = allUsers.find(u => {
      if (u.isAdmin) return false;
      const uPhoneClean = u.telefone.replace(/\D/g, "");
      return uPhoneClean.endsWith(phoneSuffix);
    });

    let contextoUsuario = "";

    if (user) {
      const totalIndicados = user.indicados.length;
      const aprovados = user.indicados.filter(i => i.status === "APROVADO").length;
      const saldoIndicacoes = totalIndicacoes(user.indicados);
      const bonusAtivacao = valorBonusConta(user);
      const totalSaldo = Math.max(0, (bonusAtivacao + saldoIndicacoes) - user.saldoPago);

      contextoUsuario = `
Identifiquei o cliente no banco de dados:
- Nome: ${user.nome}
- CPF: ${user.cpf}
- Status do Cadastro: ${user.status} (Opções: PENDENTE = Em análise, APROVADO = Verificado/Aprovado, PENDENCIA = Possui pendências a corrigir, REJEITADO = Cadastro recusado)
- Motivo da Pendência (se houver): ${user.status === "PENDENCIA" ? extrairPendenciaDescricao(user.motivoPendencia) : "Nenhum"}
- Saldo a Receber Pendente no Pix: R$ ${totalSaldo.toFixed(2).replace(".", ",")}
- Total de amigos indicados: ${totalIndicados}
- Indicações Aprovadas: ${aprovados}
- Chave PIX cadastrada: ${user.pix}
- Enviou Comprovante/Print de Atualização de Telefone na Livelo? ${user.printLiveloTelefone ? "Sim" : "Não"}
`;
    } else {
      contextoUsuario = `
Não encontrei nenhum cadastro ativo com este número de WhatsApp (${telefoneCompleto}) no nosso sistema. 
Instruções: Se o usuário quiser saber o status dele ou saldo, peça educadamente para ele digitar o CPF cadastrado para localizarmos.
`;
    }

    // Tenta achar por CPF digitado
    const cpfMatch = mensagemRecebida.replace(/\D/g, "");
    let userPorCpf = null;
    if (!user && cpfMatch.length === 11) {
      userPorCpf = allUsers.find(u => u.cpf.replace(/\D/g, "") === cpfMatch);
      if (userPorCpf) {
        const totalIndicados = userPorCpf.indicados.length;
        const aprovados = userPorCpf.indicados.filter(i => i.status === "APROVADO").length;
        const saldoIndicacoes = totalIndicacoes(userPorCpf.indicados);
        const bonusAtivacao = valorBonusConta(userPorCpf);
        const totalSaldo = Math.max(0, (bonusAtivacao + saldoIndicacoes) - userPorCpf.saldoPago);

        contextoUsuario = `
O usuário forneceu o CPF ${userPorCpf.cpf} e localizei seu cadastro:
- Nome: ${userPorCpf.nome}
- Status do Cadastro: ${userPorCpf.status}
- Motivo da Pendência: ${userPorCpf.status === "PENDENCIA" ? extrairPendenciaDescricao(userPorCpf.motivoPendencia) : "Nenhum"}
- Saldo a Receber Pendente no Pix: R$ ${totalSaldo.toFixed(2).replace(".", ",")}
- Total de amigos indicados: ${totalIndicados}
- Indicações Aprovadas: ${aprovados}
- Chave PIX cadastrada: ${userPorCpf.pix}
- Enviou Comprovante/Print de Atualização de Telefone na Livelo? ${userPorCpf.printLiveloTelefone ? "Sim" : "Não"}
`;
      } else {
        contextoUsuario += `\nEle digitou o CPF ${cpfMatch}, mas este CPF também não está no nosso sistema. Oriente-o a se cadastrar pelo site: app.esmerismilhas.com.br`;
      }
    }

    // Se a mensagem for imagem, extraímos o link da imagem da Z-API
    let imagemDetectadaUrl = null;
    if (isImage) {
      imagemDetectadaUrl = body.image?.imageUrl || body.image?.url || "";
      console.log(`[Webhook WhatsApp] Imagem detectada com URL: "${imagemDetectadaUrl}"`);
    }

    const usuarioParaAtualizar = user || userPorCpf;

    // Se o usuário enviou uma imagem e está cadastrado
    if (usuarioParaAtualizar && imagemDetectadaUrl) {
      console.log(`[Auto-Update WhatsApp] Atualizando print Livelo do usuário ${usuarioParaAtualizar.nome} para: "${imagemDetectadaUrl}"`);
      
      // Se a única pendência ou uma das pendências for o print, limpamos a pendência e voltamos para PENDENTE (em análise)
      let novoStatus = usuarioParaAtualizar.status;
      let novoMotivo = usuarioParaAtualizar.motivoPendencia;
      
      if (usuarioParaAtualizar.status === "PENDENCIA") {
        const regexCampos = /^\[PENDENCIAS: ([^\]]+)\]/;
        const match = usuarioParaAtualizar.motivoPendencia?.match(regexCampos);
        if (match) {
          const campos = match[1].split(",");
          // Remove tanto "printLiveloTelefone" quanto "telefone" se for o caso
          const camposRestantes = campos.filter(c => c !== "printLiveloTelefone" && c !== "telefone");
          if (camposRestantes.length === 0) {
            novoStatus = "PENDENTE";
            novoMotivo = null;
          } else {
            novoMotivo = `[PENDENCIAS: ${camposRestantes.join(",")}] ${extrairPendenciaDescricao(usuarioParaAtualizar.motivoPendencia)}`;
          }
        } else {
          // Fallback
          novoStatus = "PENDENTE";
          novoMotivo = null;
        }
      }

      await prisma.user.update({
        where: { id: usuarioParaAtualizar.id },
        data: {
          printLiveloTelefone: imagemDetectadaUrl,
          status: novoStatus,
          motivoPendencia: novoMotivo
        }
      });

      // Analisa o print da Livelo com IA AGORA (sem notificar separado: a Gisele já informa).
      let analisePrint = null;
      try {
        analisePrint = await analisarESalvarPrintLivelo(usuarioParaAtualizar.id, imagemDetectadaUrl, { notificar: false });
      } catch (e) {
        console.error("[Webhook] Falha ao analisar print:", e);
      }

      if (analisePrint && analisePrint.veredito === "APROVADO") {
        contextoUsuario += `\n[SISTEMA]: O usuário enviou o PRINT da Livelo e a verificação automática APROVOU: o número oficial ${analisePrint.numeroOficialEsperado} está no cadastro dele. Comemore de forma calorosa, confirme que está tudo certo com o telefone e que o cadastro seguiu para a análise final da equipe para liberar o bônus!`;
      } else if (analisePrint && analisePrint.veredito === "DUVIDA") {
        contextoUsuario += `\n[SISTEMA]: O usuário enviou o PRINT da Livelo, mas a verificação viu que o TELEFONE no print NÃO é o nosso número oficial. Avise com gentileza que para liberar o bônus o telefone da conta Livelo precisa ser ${analisePrint.numeroOficialEsperado}, ensine o passo a passo (Perfil > Dados Cadastrais > Telefone) e peça um novo print depois de trocar.`;
      } else if (analisePrint && analisePrint.veredito === "REPROVADO") {
        contextoUsuario += `\n[SISTEMA]: O usuário enviou uma imagem como comprovante, mas a verificação NÃO reconheceu como uma tela real da Livelo (pode não ser a Livelo ou parecer editada). Peça gentilmente um print direto da tela de Dados Cadastrais da Livelo, original e sem cortes, mostrando o telefone ${analisePrint.numeroOficialEsperado}.`;
      } else {
        contextoUsuario += `\n[SISTEMA]: O usuário acabou de ENVIAR O PRINT/COMPROVANTE da Livelo (salvo no sistema). Agradeça e avise que a equipe vai conferir o comprovante.`;
      }
    }

    // Detecção e auto-update de senha
    const regexLiveloSenha = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    const palavras = mensagemRecebida.split(/\s+/);
    let senhaDetectada = null;
    for (const palavra of palavras) {
      if (regexLiveloSenha.test(palavra)) {
        senhaDetectada = palavra;
        break;
      }
    }

    if (usuarioParaAtualizar && senhaDetectada) {
      console.log(`[Auto-Update WhatsApp] Atualizando senha Livelo do usuário ${usuarioParaAtualizar.nome} para: "${senhaDetectada}"`);
      
      let novoStatus = usuarioParaAtualizar.status;
      let novoMotivo = usuarioParaAtualizar.motivoPendencia;
      
      if (usuarioParaAtualizar.status === "PENDENCIA" && usuarioParaAtualizar.motivoPendencia?.includes("liveloCredenciais")) {
        const regexCampos = /^\[PENDENCIAS: ([^\]]+)\]/;
        const match = usuarioParaAtualizar.motivoPendencia.match(regexCampos);
        if (match) {
          const campos = match[1].split(",");
          const camposRestantes = campos.filter(c => c !== "liveloCredenciais");
          if (camposRestantes.length === 0) {
            novoStatus = "PENDENTE";
            novoMotivo = null;
          } else {
            novoMotivo = `[PENDENCIAS: ${camposRestantes.join(",")}] ${extrairPendenciaDescricao(usuarioParaAtualizar.motivoPendencia)}`;
          }
        } else {
          novoStatus = "PENDENTE";
          novoMotivo = null;
        }
      }

      await prisma.user.update({
        where: { id: usuarioParaAtualizar.id },
        data: {
          liveloSenha: senhaDetectada,
          status: novoStatus,
          motivoPendencia: novoMotivo
        }
      });

      contextoUsuario += `\n[SISTEMA]: A senha da Livelo deste usuário foi ATUALIZADA com sucesso no nosso banco de dados para "${senhaDetectada}". Avise-o e confirme se seu cadastro voltou para análise.`;
    }

    // 2. Chamar o Gemini via requisição REST direta para evitar falha de conexão TLS do SDK
    const geminiApiKey = process.env.GEMINI_API_KEY;
    let respostaTexto = "Desculpe, tive um problema temporário para processar sua mensagem. Por favor, tente novamente em instantes.";

    if (geminiApiKey) {
      const prompt = `
Você é a Gisele, assistente virtual humanizada da Esmeris Milhas. 
O seu objetivo é dar suporte de forma extremamente natural, calorosa, simpática e nada robotizada (aja como uma pessoa real dando suporte no WhatsApp). 
Use emojis moderadamente, mande abraços, seja acolhedora. Evite termos técnicos formais e textos excessivamente longos.

DIRETRIZES DE AJUDA ATIVA:
1. Se o cliente possui uma pendência ativa (ver "Status do Cadastro: PENDENCIA" nas informações do sistema abaixo):
   - Não espere ele perguntar sobre o problema. Você deve ativamente lembrá-lo da pendência atual e induzi-lo a resolver.
   - Se a pendência for sobre "liveloCredenciais" (Usuário/Senha Livelo incorretos ou fora do padrão): Explique que para podermos liberar o bônus de ativação no Pix, precisamos que ela informe o usuário (CPF) e a senha corretos da Livelo. Peça para ela enviar aqui pelo chat do WhatsApp mesmo se preferir, ou atualizar pelo painel do cliente no site.
   - Se a pendência for sobre "printLiveloTelefone" ou "telefone": Ensine o passo a passo de como redefinir o telefone na Livelo:
     * Passo 1: Abra o aplicativo da Livelo e faça login.
     * Passo 2: Vá no perfil (Dados Pessoais ou Segurança).
     * Passo 3: Altere o número de telefone para o seu número atual (será enviado um SMS para confirmar).
     * Passo 4: Tire um print da tela com o telefone atualizado e envie esse print no site da Esmeris Milhas (app.esmerismilhas.com.br) para liberarmos o Pix!
2. Se a mensagem do cliente for apenas um "Oi" ou "Tudo bem", responda de forma muito natural e já aproveite para lembrá-lo gentilmente do que está pendente no cadastro dele.

Informações do Usuário no Sistema:
${contextoUsuario}

Mensagem enviada pelo Usuário no WhatsApp:
"${mensagemRecebida}"

Formule a resposta da Gisele de forma natural, amigável e focada em resolver a pendência:
`;

      try {
        const apiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        });

        if (apiRes.ok) {
          const resData = await apiRes.json();
          if (resData.candidates && resData.candidates[0]?.content?.parts?.[0]?.text) {
            respostaTexto = resData.candidates[0].content.parts[0].text;
          }
        } else {
          const errText = await apiRes.text();
          console.error("[Gemini API REST Error]", errText);
        }
      } catch (geminiErr) {
        console.error("[Gemini API Connection failed]", geminiErr);
      }
    }

    // 3. Enviar mensagem de volta
    await enviarMensagemZapi(telefoneCompleto, respostaTexto);

    return NextResponse.json({ success: true });

  } catch (err) {
    console.error("[Webhook WhatsApp Error]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
