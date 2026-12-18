import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken } from "@/lib/auth";
import { cookies } from "next/headers";

// GET - Exportar CSV do mês
export async function GET(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const mes = searchParams.get("mes");
    const where = mes ? { mesReferencia: mes } : {};

    const operacoes = await prisma.accountingOperation.findMany({
      where,
      include: { user: { select: { nome: true, cpf: true } } },
      orderBy: { createdAt: "asc" }
    });

    const header = "Data;Titular;CPF;Campanha;Receita Bruta (R$);Clube Smiles (R$);Clube Livelo (R$);Comissão Uso (R$);Comissão Indicação (R$);Indicador;Margem Líquida (R$);Observações\n";

    const rows = operacoes.map(o => {
      const data = new Date(o.createdAt).toLocaleDateString("pt-BR");
      return [
        data,
        o.user.nome,
        o.user.cpf,
        o.campanhaNome,
        o.receitaBruta.toFixed(2).replace(".", ","),
        o.custoSmiles.toFixed(2).replace(".", ","),
        o.custoLivelo.toFixed(2).replace(".", ","),
        o.comissaoUso.toFixed(2).replace(".", ","),
        o.comissaoIndicacao.toFixed(2).replace(".", ","),
        o.indicadorNome || "",
        o.margemLiquida.toFixed(2).replace(".", ","),
        o.observacoes || ""
      ].join(";");
    }).join("\n");

    const receitaTotal = operacoes.reduce((s, o) => s + o.receitaBruta, 0);
    const custosTotal = operacoes.reduce((s, o) => s + o.custoSmiles + o.custoLivelo + o.comissaoUso + o.comissaoIndicacao, 0);
    const margemTotal = operacoes.reduce((s, o) => s + o.margemLiquida, 0);

    const totais = `\nTOTAIS;Total: ${operacoes.length} op.;;; ${receitaTotal.toFixed(2).replace(".", ",")};;;;; ; ${margemTotal.toFixed(2).replace(".", ",")}`;

    const csv = "\uFEFF" + header + rows + totais;

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="relatorio-contabil-${mes || "geral"}.csv"`
      }
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
