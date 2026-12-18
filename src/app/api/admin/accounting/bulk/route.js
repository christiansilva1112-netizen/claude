import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken } from "@/lib/auth";
import { cookies } from "next/headers";
import { getTabelaComissao } from "@/lib/commission";

// Valor informado pelo admin; vazio/inválido = automático (pela data de cadastro)
function valorManual(v) {
  if (v === undefined || v === null || v === "" || v === "auto") return null;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

// POST - Lançamento em Lote por Lista de CPFs ou por Batch
export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const body = await request.json();
    const { cpfs, batchId, campanhaNome, receitaBruta, custoSmiles, custoLivelo, comissaoUso, comissaoIndicacao, observacoes } = body;

    if (!campanhaNome || receitaBruta === undefined) {
      return NextResponse.json({ error: "Campos obrigatórios: campanhaNome, receitaBruta" }, { status: 400 });
    }

    if (!cpfs?.length && !batchId) {
      return NextResponse.json({ error: "Informe uma lista de CPFs ou um lote." }, { status: 400 });
    }

    let usuarios = [];

    if (cpfs && cpfs.length > 0) {
      // Busca por lista de CPFs
      const allUsers = await prisma.user.findMany({
        where: { isAdmin: false },
        select: { id: true, cpf: true, nome: true, status: true, createdAt: true, indicador: { select: { nome: true } } }
      });

      const cleanCpfs = cpfs.map(c => c.replace(/\D/g, ""));
      usuarios = allUsers.filter(u => cleanCpfs.includes(u.cpf.replace(/\D/g, "")));
    } else if (batchId) {
      // Busca por lote
      usuarios = await prisma.user.findMany({
        where: { batchId, status: "APROVADO", isAdmin: false },
        include: { indicador: { select: { nome: true } } }
      });
    }

    if (usuarios.length === 0) {
      return NextResponse.json({ error: "Nenhum usuário encontrado com os dados informados." }, { status: 404 });
    }

    const now = new Date();
    const mesReferencia = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const cs = parseFloat(custoSmiles) || 0;
    const cl = parseFloat(custoLivelo) || 0;
    const cuManual = valorManual(comissaoUso);
    const ciManual = valorManual(comissaoIndicacao);
    const rb = parseFloat(receitaBruta) || 0;
    const obs = observacoes || null;

    const operacoes = usuarios.map(u => {
      const tabela = getTabelaComissao(u.createdAt);
      const cu = cuManual ?? tabela.conta;
      const ci = u.indicador ? (ciManual ?? tabela.indicacao) : 0;
      const margem = rb - cs - cl - cu - ci;
      return {
        userId: u.id,
        mesReferencia,
        campanhaNome,
        receitaBruta: rb,
        custoSmiles: cs,
        custoLivelo: cl,
        comissaoUso: cu,
        comissaoIndicacao: ci,
        indicadorNome: u.indicador?.nome || null,
        margemLiquida: margem,
        observacoes: obs
      };
    });

    const result = await prisma.accountingOperation.createMany({ data: operacoes });

    return NextResponse.json({
      success: true,
      count: result.count,
      message: `${result.count} operações registradas com sucesso!`,
      naoEncontrados: cpfs ? cpfs.filter(c => !usuarios.find(u => u.cpf.replace(/\D/g, "") === c.replace(/\D/g, ""))).length : 0
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// GET - Preview: retorna usuários encontrados a partir de lista de CPFs (sem salvar)
export async function GET(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const rawList = searchParams.get("lista") || "";

    // Extrai todos os CPFs da string (sequências de 11 dígitos)
    const cpfsEncontrados = rawList.match(/\b\d{11}\b/g) || [];

    if (cpfsEncontrados.length === 0) {
      return NextResponse.json({ success: true, usuarios: [], naoEncontrados: [] });
    }

    const allUsers = await prisma.user.findMany({
      where: { isAdmin: false },
      select: { id: true, cpf: true, nome: true, status: true, indicadorId: true, createdAt: true }
    });

    const encontrados = [];
    const naoEncontrados = [];

    for (const cpf of cpfsEncontrados) {
      const user = allUsers.find(u => u.cpf.replace(/\D/g, "") === cpf);
      if (user) {
        const tabela = getTabelaComissao(user.createdAt);
        encontrados.push({ id: user.id, nome: user.nome, cpf: user.cpf, status: user.status, temIndicador: !!user.indicadorId, comissaoUsoAuto: tabela.conta, comissaoIndicacaoAuto: user.indicadorId ? tabela.indicacao : 0 });
      } else {
        naoEncontrados.push(cpf);
      }
    }

    return NextResponse.json({ success: true, usuarios: encontrados, naoEncontrados });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
