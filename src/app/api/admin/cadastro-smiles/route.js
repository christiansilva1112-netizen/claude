import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

// Função para limpar acentos e gerar e-mail
function generateEmail(fullName) {
  return fullName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    + "@esmerismilhas.com.br";
}

export async function POST(request) {
  // 1. Verificar autenticação do admin
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { userId } = await request.json();
    if (!userId) {
      return NextResponse.json({ error: "ID do usuário é obrigatório." }, { status: 400 });
    }

    // 2. Buscar dados do usuário no banco
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    const smilesEmail = generateEmail(user.nome);
    const smilesSenha = "2536";

    // 3. Atualizar status no banco para PENDENTE_FILA
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        smilesStatus: "PENDENTE_FILA",
        smilesEmail: smilesEmail,
        smilesSenha: smilesSenha,
        smilesErro: null
      }
    });

    console.log(`[Next.js API] Usuário ${user.nome} enfileirado para cadastro Smiles.`);

    return NextResponse.json({ 
      success: true, 
      message: "Usuário enfileirado com sucesso.",
      user: {
        id: updatedUser.id,
        nome: updatedUser.nome,
        smilesStatus: updatedUser.smilesStatus,
        smilesEmail: updatedUser.smilesEmail,
        smilesSenha: updatedUser.smilesSenha
      }
    });
  } catch (error) {
    console.error("Erro ao enfileirar usuário para Smiles:", error);
    return NextResponse.json({ error: error.message || "Erro interno do servidor." }, { status: 500 });
  }
}
