import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { analisarPrintLivelo } from "@/lib/verificacao";

export const dynamic = "force-dynamic";

// POST /api/admin/verificar-print  { userId }
// Roda a análise de IA no print da Livelo do usuário e salva o resultado.
export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { userId } = await request.json();
    if (!userId) {
      return NextResponse.json({ error: "userId é obrigatório." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, nome: true, printLiveloTelefone: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    if (!user.printLiveloTelefone) {
      return NextResponse.json(
        { error: "Este usuário ainda não enviou o print da Livelo." },
        { status: 400 }
      );
    }

    const resultado = await analisarPrintLivelo(user.printLiveloTelefone);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        printLiveloVeredito: resultado.veredito,
        printLiveloAnalise: JSON.stringify(resultado),
        printLiveloAnalisadoEm: new Date(),
      },
    });

    return NextResponse.json({ success: true, resultado });
  } catch (error) {
    console.error("Erro ao verificar print da Livelo:", error);
    return NextResponse.json(
      { error: "Erro interno ao analisar o print." },
      { status: 500 }
    );
  }
}
