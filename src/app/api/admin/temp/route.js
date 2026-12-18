import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateUserFinance } from "@/lib/finance";
import { valorBonusConta, totalIndicacoes } from "@/lib/commission";

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const name = searchParams.get("name") || "Raiany";

    const users = await prisma.user.findMany({
      where: {
        nome: {
          contains: name,
          mode: 'insensitive'
        }
      },
      include: {
        batch: true,
        indicados: {
          include: {
            batch: true
          }
        },
        pagamentos: true
      }
    });

    const results = users.map(user => {
      const finance = calculateUserFinance(user);
      
      // Detalhar indicações do Lote 1
      const indicacoesLote1 = user.indicados.filter(ind => ind.status === 'APROVADO' && ind.batch?.name === 'Lote 1');
      
      return {
        id: user.id,
        nome: user.nome,
        cpf: user.cpf,
        status: user.status,
        batchName: user.batch?.name,
        finance,
        indicacoesLote1: indicacoesLote1.map(ind => ({ nome: ind.nome, cpf: ind.cpf })),
        qtdIndicacoesLote1: indicacoesLote1.length,
        valorIndicacoesLote1: totalIndicacoes(indicacoesLote1),
        valorAtivacaoLote1: (user.batch?.name === 'Lote 1') ? valorBonusConta(user) : 0
      };
    });

    return NextResponse.json({ results });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
