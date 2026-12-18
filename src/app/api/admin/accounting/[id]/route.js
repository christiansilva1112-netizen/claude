import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken } from "@/lib/auth";
import { cookies } from "next/headers";

// PUT - Editar operação
export async function PUT(request, { params }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const { id } = params;
    const body = await request.json();
    const { campanhaNome, receitaBruta, custoSmiles, custoLivelo, comissaoUso, comissaoIndicacao, observacoes } = body;

    const atual = await prisma.accountingOperation.findUnique({ where: { id } });
    const cs = custoSmiles || 0;
    const cl = custoLivelo || 0;
    // Se não informar a comissão, mantém o valor que já estava gravado na operação
    const cu = comissaoUso || atual?.comissaoUso || 0;
    const ci = comissaoIndicacao || 0;
    const margem = receitaBruta - cs - cl - cu - ci;

    const operacao = await prisma.accountingOperation.update({
      where: { id },
      data: { campanhaNome, receitaBruta, custoSmiles: cs, custoLivelo: cl, comissaoUso: cu, comissaoIndicacao: ci, margemLiquida: margem, observacoes },
      include: { user: { select: { nome: true, cpf: true } } }
    });

    return NextResponse.json({ success: true, operacao });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE - Excluir operação
export async function DELETE(request, { params }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const { id } = params;
    await prisma.accountingOperation.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
