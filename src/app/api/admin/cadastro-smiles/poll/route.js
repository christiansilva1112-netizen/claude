import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

export async function GET(request) {
  // 1. Verificar autenticação do admin
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    // 2. Buscar o primeiro usuário na fila da Smiles
    const nextUser = await prisma.user.findFirst({
      where: {
        smilesStatus: "PENDENTE_FILA",
        isAdmin: false
      },
      orderBy: {
        createdAt: "asc" // Processa os mais antigos da fila primeiro
      }
    });

    if (!nextUser) {
      return NextResponse.json({ user: null });
    }

    // 3. Atualizar o status do usuário para "PROCESSANDO"
    const updatedUser = await prisma.user.update({
      where: { id: nextUser.id },
      data: {
        smilesStatus: "PROCESSANDO"
      }
    });

    return NextResponse.json({
      user: {
        id: updatedUser.id,
        nome: updatedUser.nome,
        cpf: updatedUser.cpf,
        dataNascimento: updatedUser.dataNascimento
      }
    });
  } catch (error) {
    console.error("Erro ao fazer poll da fila da Smiles:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
