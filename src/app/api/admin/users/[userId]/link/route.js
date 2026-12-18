import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

export async function PUT(request, context) {
  try {
    const token = getTokenFromRequest(request);
    const payload = token ? await verifyAdminToken(token) : null;
    if (!payload || payload.role !== "admin") {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const params = await context.params;
    const { userId } = params;
    
    const body = await request.json();
    const { linkLiberado } = body;

    const user = await prisma.user.update({
      where: { id: userId },
      data: { linkLiberado },
    });

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("Erro ao alterar linkLiberado:", error);
    return NextResponse.json({ error: error.message || "Erro interno do servidor." }, { status: 500 });
  }
}
