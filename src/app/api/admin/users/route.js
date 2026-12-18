import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { calculateUserFinance, syncUserToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";

export const dynamic = 'force-dynamic';

export async function GET(request) {
  // Verifica token de sessão admin
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    // Busca todos os usuários clientes (não administradores), excluindo imagens pesadas
    const usersData = await prisma.user.findMany({
      where: {
        isAdmin: false,
      },
      select: {
        id: true,
        nome: true,
        cpf: true,
        email: true,
        telefone: true,
        dataNascimento: true,
        pix: true,
        liveloEmail: true,
        liveloSenha: true,
        isAdmin: true,
        role: true,
        senha: true,
        status: true,
        motivoPendencia: true,
        printLiveloVeredito: true,
        printLiveloAnalise: true,
        printLiveloAnalisadoEm: true,
        contaUsada: true,
        assinaturaEletronica: true,
        assinaturaNome: true,
        ipAssinatura: true,
        assinadoEm: true,
        indicadorId: true,
        approvedById: true,
        ip: true,
        saldoPago: true,
        totalGanho: true,
        createdAt: true,
        updatedAt: true,
        smilesStatus: true,
        smilesEmail: true,
        smilesSenha: true,
        smilesErro: true,
        batchId: true,
        linkLiberado: true,
        batch: {
          select: {
            id: true,
            name: true,
            aviso: true,
            createdAt: true,
          }
        },
        indicador: {
          select: {
            id: true,
            nome: true,
            cpf: true,
          },
        },
        indicados: {
          select: {
            id: true,
            nome: true,
            status: true,
            createdAt: true,
            batchId: true,
            batch: {
              select: {
                id: true,
                name: true,
                aviso: true,
                createdAt: true,
              }
            },
          }
        },
        pagamentos: {
          select: {
            valor: true,
            createdAt: true,
          }
        }
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const users = usersData.map(user => {
      const financeiro = calculateUserFinance(user);

      return {
        ...user,
        financeiro
      };
    });

    return NextResponse.json({
      success: true,
      users,
    });
  } catch (error) {
    console.error("Erro ao listar usuários (admin):", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao buscar usuários." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  // Verifica token de sessão admin
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "ID do usuário é obrigatório." }, { status: 400 });
    }

    // 1. Remove dependências de indicador (atualiza indicados dele para indicadorId = null)
    await prisma.user.updateMany({
      where: { indicadorId: userId },
      data: { indicadorId: null },
    });

    // 2. Deleta pagamentos associados
    await prisma.payment.deleteMany({
      where: { userId },
    });

    // 3. Deleta o usuário (busca antes para sincronizar exclusão com a planilha)
    const userToDelete = await prisma.user.findUnique({
      where: { id: userId },
    });
    
    if (userToDelete) {
      await prisma.user.delete({
        where: { id: userId },
      });
      
      // Sincroniza em background
      waitUntil(syncUserToSheets(userToDelete, "excluir_cadastro").catch(console.error));
    }

    return NextResponse.json({
      success: true,
      message: "Usuário excluído com sucesso.",
    });
  } catch (error) {
    console.error("Erro ao excluir usuário (admin):", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao excluir usuário." },
      { status: 500 }
    );
  }
}
