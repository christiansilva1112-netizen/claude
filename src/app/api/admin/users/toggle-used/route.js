import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { syncUserToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";

export async function POST(request) {
  // Verifica token de sessão admin
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { userId, contaUsada } = body;

    if (!userId || typeof contaUsada !== "boolean") {
      return NextResponse.json(
        { error: "ID do usuário e status da conta (contaUsada) são obrigatórios." },
        { status: 400 }
      );
    }

    // Atualiza o campo contaUsada no banco
    const updatedUser = await prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        contaUsada,
      },
    });

    // Sincroniza em background
    waitUntil(syncUserToSheets(updatedUser, "atualizar_cadastro").catch(console.error));

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        nome: updatedUser.nome,
        status: updatedUser.status,
        contaUsada: updatedUser.contaUsada,
      },
      message: `Conta marcada como ${contaUsada ? "usada" : "nova"} com sucesso.`,
    });
  } catch (error) {
    console.error("Erro ao atualizar uso da conta (admin):", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao atualizar uso da conta." },
      { status: 500 }
    );
  }
}
