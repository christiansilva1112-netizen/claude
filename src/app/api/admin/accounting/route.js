import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken } from "@/lib/auth";
import { cookies } from "next/headers";
import { getTabelaComissao } from "@/lib/commission";

// GET - Listar operações com filtro por mês
export async function GET(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const mes = searchParams.get("mes"); // formato YYYY-MM

    const where = mes ? { mesReferencia: mes } : {};

    const operacoes = await prisma.accountingOperation.findMany({
      where,
      include: {
        user: { select: { nome: true, cpf: true, indicador: { select: { nome: true } } } }
      },
      orderBy: { createdAt: "desc" }
    });

    // Consolidado
    const receitaBrutaTotal = operacoes.reduce((s, o) => s + o.receitaBruta, 0);
    const custosTotal = operacoes.reduce((s, o) => s + o.custoSmiles + o.custoLivelo + o.comissaoUso + o.comissaoIndicacao, 0);
    const margemTotal = operacoes.reduce((s, o) => s + o.margemLiquida, 0);

    return NextResponse.json({
      success: true,
      operacoes,
      consolidado: { receitaBrutaTotal, custosTotal, margemTotal, qtdOperacoes: operacoes.length }
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST - Criar nova operação
export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const body = await request.json();
    const { userId, campanhaNome, receitaBruta, custoSmiles, custoLivelo, comissaoUso, comissaoIndicacao, observacoes } = body;

    if (!userId || !campanhaNome || receitaBruta === undefined) {
      return NextResponse.json({ error: "Campos obrigatórios: userId, campanhaNome, receitaBruta" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { indicador: { select: { nome: true } } }
    });
    if (!user) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });

    const cs = custoSmiles || 0;
    const cl = custoLivelo || 0;
    const tabela = getTabelaComissao(user.createdAt);
    const cu = comissaoUso || tabela.conta;
    const ci = comissaoIndicacao || (user.indicador ? tabela.indicacao : 0);
    const margem = receitaBruta - cs - cl - cu - ci;

    const now = new Date();
    const mesReferencia = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const operacao = await prisma.accountingOperation.create({
      data: {
        userId,
        mesReferencia,
        campanhaNome,
        receitaBruta,
        custoSmiles: cs,
        custoLivelo: cl,
        comissaoUso: cu,
        comissaoIndicacao: ci,
        indicadorNome: user.indicador?.nome || null,
        margemLiquida: margem,
        observacoes: observacoes || null
      },
      include: { user: { select: { nome: true, cpf: true } } }
    });

    return NextResponse.json({ success: true, operacao });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
