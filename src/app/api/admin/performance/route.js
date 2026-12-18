import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

export async function GET(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  // Apenas SUPER_ADMIN pode ver isso
  if (!payload || payload.adminRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Acesso restrito apenas ao administrador principal." }, { status: 403 });
  }

  try {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

    // Pega todos os admins (SUPER_ADMIN e ASSISTANT) para mostrar no ranking
    const admins = await prisma.user.findMany({
      where: { isAdmin: true },
      select: { id: true, nome: true, role: true }
    });

    const performanceData = [];

    for (const admin of admins) {
      // Pega sessões de hoje
      const sessionHoje = await prisma.adminSession.findUnique({
        where: { adminId_date: { adminId: admin.id, date: today } }
      });

      // Soma todas as sessões para pegar o tempo total (mensal/global)
      const allSessions = await prisma.adminSession.findMany({
        where: { adminId: admin.id }
      });
      const minutosGerais = allSessions.reduce((acc, curr) => acc + curr.minutes, 0);

      // Pega aprovações de hoje
      const dataInicioHoje = new Date(today + "T00:00:00.000-03:00");
      const dataFimHoje = new Date(today + "T23:59:59.999-03:00");
      
      const aprovacoesHoje = await prisma.adminActivity.count({
        where: {
          adminId: admin.id,
          action: "APROVAR_USUARIO",
          createdAt: {
            gte: dataInicioHoje,
            lte: dataFimHoje
          }
        }
      });

      // Pega aprovações gerais
      const aprovacoesGerais = await prisma.adminActivity.count({
        where: {
          adminId: admin.id,
          action: "APROVAR_USUARIO"
        }
      });

      performanceData.push({
        id: admin.id,
        nome: admin.nome,
        role: admin.role,
        minutosHoje: sessionHoje ? sessionHoje.minutes : 0,
        minutosGerais,
        aprovacoesHoje,
        aprovacoesGerais
      });
    }

    // Ordena pelo maior número de aprovações gerais como critério principal
    performanceData.sort((a, b) => b.aprovacoesGerais - a.aprovacoesGerais);

    return NextResponse.json({ success: true, ranking: performanceData });
  } catch (error) {
    console.error("Erro ao puxar performance:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
