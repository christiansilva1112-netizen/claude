import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const revalidate = 30; // Cache da Vercel Edge CDN por 30 segundos

// API pública (sem autenticação) para mostrar estatísticas na página inicial
export async function GET() {
  try {
    const users = await prisma.user.findMany({
      where: { isAdmin: false },
      select: {
        status: true,
        saldoPago: true,
        indicados: {
          select: { status: true }
        }
      }
    });

    const totalParceiros = users.filter(u => u.status === "APROVADO").length;
    const totalPago = users.reduce((acc, u) => acc + (u.saldoPago || 0), 0);
    const totalIndicacoes = users.reduce((acc, u) => 
      acc + u.indicados.filter(i => i.status === "APROVADO").length, 0
    );

    return NextResponse.json({
      totalParceiros,
      totalPago,
      totalIndicacoes,
    });
  } catch (error) {
    return NextResponse.json({ totalParceiros: 0, totalPago: 0, totalIndicacoes: 0 });
  }
}
