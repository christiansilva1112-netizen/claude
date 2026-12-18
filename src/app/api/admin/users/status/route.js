import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { syncPendingBalancesToSheets, syncUserToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";

export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { userId, status, motivoPendencia, forceBatchId } = body;

    if (!userId || !status) {
      return NextResponse.json(
        { error: "ID do usuário e novo status são obrigatórios." },
        { status: 400 }
      );
    }

    if (!["PENDENTE", "APROVADO", "REJEITADO", "PENDENCIA"].includes(status)) {
      return NextResponse.json(
        { error: "Status inválido." },
        { status: 400 }
      );
    }

    if (status === "PENDENCIA" && (!motivoPendencia || motivoPendencia.trim() === "")) {
      return NextResponse.json(
        { error: "O motivo da pendência é obrigatório." },
        { status: 400 }
      );
    }

    // Busca usuário existente para manter o lote de pagamento original caso já possua
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { batchId: true, nome: true }
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "Usuário não encontrado." },
        { status: 404 }
      );
    }

    // Pega o batchId para aprovação:
    // 1. Se forceBatchId foi passado explicitamente, usa ele
    // 2. Se nǜo, sempre joga para o lote ativo atual (activeBatchId) quando for aprovado
    // (Isso impede que aprovaes atrasadas de lotes velhos voltem pro lote antigo)
    let currentBatchId = existingUser.batchId || null;
    if (status === "APROVADO") {
      if (forceBatchId) {
        currentBatchId = forceBatchId;
      } else {
        const config = await prisma.systemConfig.findUnique({ where: { id: "config" } });
        if (config && config.activeBatchId) {
          currentBatchId = config.activeBatchId;
        }
      }
    }

    // Atualiza o status do usuário no banco
    const updatedUser = await prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        status,
        motivoPendencia: status === "PENDENCIA" ? motivoPendencia : null,
        ...(status === "APROVADO" ? { approvedById: payload.adminId, batchId: currentBatchId } : {})
      },
    });

    // Se mudou para APROVADO, registra no AdminActivity
    if (status === "APROVADO" && payload.adminId) {
      await prisma.adminActivity.create({
        data: {
          adminId: payload.adminId,
          action: "APROVAR_USUARIO",
          targetId: userId,
          details: `Aprovou o cadastro de ${updatedUser.nome}`
        }
      }).catch(err => console.error("Erro ao logar atividade:", err));
    }

    // Sincroniza a aba de saldos pendentes no Google Sheets (já que aprovar/rejeitar afeta o saldo de indicações)
    // Sincroniza em background
    waitUntil(
      Promise.all([
        syncPendingBalancesToSheets(),
        syncUserToSheets(updatedUser, "atualizar_cadastro")
      ]).catch(console.error)
    );

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        nome: updatedUser.nome,
        status: updatedUser.status,
        motivoPendencia: updatedUser.motivoPendencia,
      },
      message: `Status do usuário atualizado para ${status} com sucesso.`,
    });
  } catch (error) {
    console.error("Erro ao atualizar status do usuário (admin):", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao atualizar status." },
      { status: 500 }
    );
  }
}
