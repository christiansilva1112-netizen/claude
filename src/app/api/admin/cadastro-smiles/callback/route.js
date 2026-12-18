import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { syncSmilesToSheets } from "@/lib/finance";

export async function POST(request) {
  // 1. Verificar autenticação do admin
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { userId, status, email, password, errorReason } = body;

    if (!userId || !status) {
      return NextResponse.json({ error: "ID do usuário e status são obrigatórios." }, { status: 400 });
    }

    let updatedUser;

    if (status === "success") {
      if (!email || !password) {
        return NextResponse.json({ error: "E-mail e senha são obrigatórios para sucesso." }, { status: 400 });
      }

      // Atualiza usuário com dados de sucesso do cadastro Smiles
      updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          smilesStatus: "SUCESSO",
          smilesEmail: email,
          smilesSenha: password,
          smilesErro: null
        }
      });

      // Dispara a sincronização com o Google Sheets em segundo plano
      try {
        await syncSmilesToSheets(updatedUser);
      } catch (sheetErr) {
        console.error("[Callback Smiles] Erro ao sincronizar com Google Sheets:", sheetErr);
      }

    } else if (status === "error") {
      // Atualiza usuário com dados de erro do cadastro Smiles
      updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          smilesStatus: "ERRO",
          smilesErro: errorReason || "Erro desconhecido durante automação"
        }
      });
    } else {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: `Callback do Smiles processado como ${status}.`,
      user: {
        id: updatedUser.id,
        nome: updatedUser.nome,
        smilesStatus: updatedUser.smilesStatus,
        smilesEmail: updatedUser.smilesEmail,
        smilesSenha: updatedUser.smilesSenha,
        smilesErro: updatedUser.smilesErro
      }
    });
  } catch (error) {
    console.error("Erro no callback de cadastro do Smiles:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
