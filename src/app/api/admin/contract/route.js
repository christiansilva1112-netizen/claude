import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");

  if (!userId) {
    return NextResponse.json({ error: "userId é obrigatório." }, { status: 400 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nome: true,
        cpf: true,
        email: true,
        telefone: true,
        dataNascimento: true,
        pix: true,
        status: true,
        assinaturaEletronica: true,
        assinaturaNome: true,
        ipAssinatura: true,
        assinadoEm: true,
        ip: true,
        docFrente: true,
        docVerso: true,
        selfie: true,
        batch: {
          select: { name: true }
        },
        indicador: {
          select: { nome: true, cpf: true, telefone: true }
        },
      }
    });

    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("Erro ao buscar contrato:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
