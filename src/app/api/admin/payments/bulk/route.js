import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { calculateUserFinance, syncPendingBalancesToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";

// POST /api/admin/payments/bulk
export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin" || payload.adminRole !== "SUPER_ADMIN") {
    return NextResponse.json(
      { error: "Não autorizado." },
      { status: 403 }
    );
  }

  try {
    const { descricao, batchId } = await request.json();

    // No novo modelo Multi-Lotes, não podemos filtrar o usuário pelo batchId no banco!
    // Porque um usuário do Lote 2 pode ter comissões a receber no Lote 1!
    // Em vez disso, puxamos TODOS os usuários aprovados e calculamos o financeiro deles.
    const usuarios = await prisma.user.findMany({
      where: { status: "APROVADO" },
      include: {
        batch: true,
        pagamentos: true,
        indicados: {
          include: { batch: true },
        },
      },
    });

    const pendentes = [];

    for (const u of usuarios) {
      const fin = calculateUserFinance(u);
      let valorParaPagar = 0;

      if (batchId) {
        // Paga apenas o que ele tem direito dentro do lote específico
        const loteEspecifico = fin.batches.find(b => b.batchId === batchId);
        if (loteEspecifico && loteEspecifico.saldoRestante > 0) {
          valorParaPagar = loteEspecifico.saldoRestante;
        }
      } else {
        // Se não tiver batchId (o que não deve acontecer pelo painel), paga tudo
        valorParaPagar = fin.saldoTotal;
      }

      if (valorParaPagar > 0) {
        pendentes.push({ user: u, valorParaPagar });
      }
    }

    if (pendentes.length === 0) {
      return NextResponse.json({
        success: true,
        mensagem: "Nenhum usuário com saldo pendente para este lote.",
        total: 0,
        pagamentos: 0,
      });
    }

    const resultados = [];
    const erros = [];

    for (const { user, valorParaPagar } of pendentes) {
      try {
        const result = await prisma.$transaction(async (tx) => {
          const pagamento = await tx.payment.create({
            data: {
              userId: user.id,
              valor: valorParaPagar,
              descricao: descricao || "Pagamento em massa (Correção por Lote)",
            },
          });

          const userAtualizado = await tx.user.update({
            where: { id: user.id },
            data: {
              saldoPago: { increment: valorParaPagar },
            },
          });

          return { pagamento, userAtualizado };
        });

        resultados.push({
          nome: user.nome,
          cpf: user.cpf,
          pix: user.pix,
          valor: valorParaPagar,
        });
      } catch (err) {
        console.error(`Erro ao pagar ${user.nome}:`, err);
        erros.push({ nome: user.nome, cpf: user.cpf, erro: err.message });
      }
    }

    // Google Sheets webhook omitido por brevidade
    waitUntil(syncPendingBalancesToSheets().catch(console.error));

    const totalPago = resultados.reduce((acc, r) => acc + r.valor, 0);

    return NextResponse.json({
      success: true,
      mensagem: `${resultados.length} pagamento(s) registrado(s) com sucesso.`,
      total: totalPago,
      pagamentos: resultados.length,
      erros: erros.length,
      detalhes: resultados,
    });
  } catch (error) {
    console.error("Erro no pagamento em massa:", error);
    return NextResponse.json(
      { error: "Erro interno ao processar pagamentos em massa." },
      { status: 500 }
    );
  }
}
