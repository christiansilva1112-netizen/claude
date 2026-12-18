import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateUserFinance, syncUserToSheets } from "@/lib/finance";
import { analisarESalvarPrintLivelo } from "@/lib/verificacao";
import { waitUntil } from "@vercel/functions";

export const dynamic = 'force-dynamic';


export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const cpf = searchParams.get("cpf");

    if (!cpf) {
      return NextResponse.json(
        { error: "CPF do usuário é obrigatório." },
        { status: 400 }
      );
    }

    const cleanCpf = cpf.replace(/\D/g, "");

    const formattedCpf = cleanCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { cpf: cleanCpf },
          { cpf: formattedCpf }
        ]
      },
      include: {
        batch: true,
        indicados: {
          select: {
            id: true,
            nome: true,
            status: true,
            motivoPendencia: true,
            telefone: true,
            printLiveloTelefone: true,
            createdAt: true, batchId: true, batch: true,
          },
          orderBy: {
            createdAt: "desc",
          },
        },
        pagamentos: {
          select: {
            valor: true,
            createdAt: true,
          }
        },
        saques: {
          select: {
            id: true,
            valor: true,
            status: true,
            chavePix: true,
            correlationID: true,
            erroMotivo: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" }
        }
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Usuário não encontrado." },
        { status: 404 }
      );
    }

    // Busca configurações globais (Avisos)
    let config = await prisma.systemConfig.findUnique({
      where: { id: "config" }
    });
    
    if (!config) {
      config = { aviso: "", groupLink: "" };
    }

    // Calcula os valores dinamicamente com o Ledger
    const financeiroLedger = calculateUserFinance(user);
    const bonusAtivacao = financeiroLedger.bonusAtivacao;

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        nome: user.nome,
        cpf: user.cpf,
        email: user.email,
        telefone: user.telefone,
        status: user.status,
        motivoPendencia: user.motivoPendencia,
        pix: user.pix,
        liveloEmail: user.liveloEmail,
        liveloSenha: user.liveloSenha,
        docFrente: user.docFrente,
        docVerso: user.docVerso,
        selfie: user.selfie,
        printLiveloTelefone: user.printLiveloTelefone,
        smilesEmail: user.smilesEmail,
        smilesSenha: user.smilesSenha,
        smilesStatus: user.smilesStatus,
        linkLiberado: user.linkLiberado,
        createdAt: user.createdAt,
      },
      indicados: user.indicados,
      financeiro: {
        bonusAtivacao,
        quantidadeIndicados: user.indicados.length,
        quantidadeAprovados: financeiroLedger.indicacoesAprovadas,
        valorIndicacoes: financeiroLedger.valorIndicacoes,
        saldoTotal: financeiroLedger.saldoTotal,
        saldoPago: financeiroLedger.saldoPago,
        saldoLiberadoSaque: financeiroLedger.saldoLiberadoSaque,
        totalGanho: financeiroLedger.totalGanho,
        batches: financeiroLedger.batches
      },
      batchAviso: user.batch?.aviso || null,
      aviso: config.aviso,
      groupLink: config.groupLink
    });
  } catch (error) {
    console.error("Erro ao buscar dados do usuário:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao buscar dados." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { 
      cpf, 
      nome, 
      email, 
      telefone, 
      pix, 
      liveloEmail, 
      liveloSenha, 
      docFrente, 
      docVerso, 
      selfie,
      printLiveloTelefone,
      smilesEmail,
      smilesSenha
    } = body;

    if (!cpf) {
      return NextResponse.json(
        { error: "CPF é obrigatório." },
        { status: 400 }
      );
    }

    const cleanCpf = cpf.replace(/\D/g, "");

    const formattedCpf = cleanCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { cpf: cleanCpf },
          { cpf: formattedCpf }
        ]
      }
    });

    if (!user) {
      return NextResponse.json(
        { error: "Usuário não encontrado." },
        { status: 404 }
      );
    }

    // Se o status for PENDENCIA, atualiza para PENDENTE (Em Análise) ao reenviar correções
    const newStatus = user.status === "PENDENCIA" ? "PENDENTE" : user.status;

    // Atualiza os dados
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        nome: nome || user.nome,
        email: email || user.email,
        telefone: telefone || user.telefone,
        pix: pix || user.pix,
        liveloEmail: liveloEmail !== undefined ? liveloEmail : user.liveloEmail,
        liveloSenha: liveloSenha !== undefined ? liveloSenha : user.liveloSenha,
        docFrente: docFrente || user.docFrente,
        docVerso: docVerso || user.docVerso,
        selfie: selfie || user.selfie,
        printLiveloTelefone: printLiveloTelefone || user.printLiveloTelefone,
        smilesEmail: smilesEmail !== undefined ? smilesEmail : user.smilesEmail,
        smilesSenha: smilesSenha !== undefined ? smilesSenha : user.smilesSenha,
        smilesStatus: smilesSenha ? "SUCESSO" : user.smilesStatus,
        status: newStatus,
        motivoPendencia: newStatus === "PENDENTE" ? null : user.motivoPendencia
      }
    });

    // Sincroniza planilha em background para não travar a resposta
    waitUntil(syncUserToSheets(updatedUser, "atualizar_cadastro").catch(console.error));

    // Se o cliente acabou de enviar um NOVO print da Livelo, analisa com IA em background
    if (printLiveloTelefone) {
      waitUntil(analisarESalvarPrintLivelo(updatedUser.id, printLiveloTelefone).catch(console.error));
    }

    return NextResponse.json({
      success: true,
      message: "Cadastro corrigido e reenviado para análise com sucesso!",
      user: {
        id: updatedUser.id,
        nome: updatedUser.nome,
        status: updatedUser.status
      }
    });
  } catch (error) {
    console.error("Erro ao atualizar cadastro do usuário:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao atualizar dados." },
      { status: 500 }
    );
  }
}
