import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { calculateUserFinance } from "@/lib/finance";

export async function GET(request) {
  try {
    const token = getTokenFromRequest(request);
    const payload = token ? await verifyAdminToken(token) : null;

    if (!payload || payload.role !== "admin") {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const adminId = payload.adminId;

    const user = await prisma.user.findUnique({
      where: {
        id: adminId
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
            createdAt: true, 
            batchId: true, 
            batch: true,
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
        }
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Admin não encontrado na base de usuários." },
        { status: 404 }
      );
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
        totalGanho: financeiroLedger.totalGanho,
        batches: financeiroLedger.batches
      }
    });
  } catch (error) {
    console.error("Erro ao buscar dados do admin logado:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao buscar dados." },
      { status: 500 }
    );
  }
}
