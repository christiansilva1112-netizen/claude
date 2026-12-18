import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || !payload.adminId) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const adminId = payload.adminId;
    // Pega a data local de hoje formato YYYY-MM-DD
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }); 
    
    // Busca ou cria a sessão do dia
    const session = await prisma.adminSession.findUnique({
      where: {
        adminId_date: {
          adminId: adminId,
          date: today
        }
      }
    });

    const now = new Date();
    
    if (!session) {
      // Primeira vez no dia
      await prisma.adminSession.create({
        data: {
          adminId,
          date: today,
          minutes: 1,
          lastPingAt: now
        }
      });
    } else {
      // Verifica quanto tempo passou desde o último ping.
      // Se passou muito tempo (ex: mais de 3 minutos), significa que fechou a aba e voltou.
      // Se passou <= 3 minutos, consideramos contínuo e adicionamos +1 minuto (ou a diferença exata se for ping a cada 1 min).
      const diffMs = now.getTime() - session.lastPingAt.getTime();
      const diffMinutes = Math.floor(diffMs / 60000);
      
      let minutesToAdd = 0;
      if (diffMinutes >= 1 && diffMinutes <= 3) {
        minutesToAdd = diffMinutes; // Adiciona os minutos contínuos
      } else if (diffMinutes > 3) {
        minutesToAdd = 1; // Recomeçou a sessão agora
      } // se for < 1, não passou um minuto ainda, não soma, mas atualiza o lastPingAt

      await prisma.adminSession.update({
        where: { id: session.id },
        data: {
          minutes: {
            increment: minutesToAdd
          },
          lastPingAt: now
        }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro no ping de atividade:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
