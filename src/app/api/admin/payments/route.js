import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { syncPendingBalancesToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";

export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin" || payload.adminRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Não autorizado. Apenas o administrador principal pode realizar pagamentos." }, { status: 403 });
  }

  try {
    const { userId, valor, descricao } = await request.json();
    
    if (!userId || valor === undefined || valor <= 0) {
      return NextResponse.json(
        { error: "Dados inválidos para o pagamento." },
        { status: 400 }
      );
    }
    
    // Inicia uma transação para garantir que o saldoPago seja atualizado junto com o registro do pagamento
    const result = await prisma.$transaction(async (tx) => {
      // 1. Registra o pagamento
      const pagamento = await tx.payment.create({
        data: {
          userId,
          valor: parseFloat(valor),
          descricao: descricao || "Pagamento de comissão"
        }
      });
      
      // 2. Atualiza o usuário (incrementa o saldoPago)
      const userAtualizado = await tx.user.update({
        where: { id: userId },
        data: {
          saldoPago: {
            increment: parseFloat(valor)
          }
        }
      });
      
      return { pagamento, userAtualizado };
    });

    // Envia o registro do pagamento individual para o webhook do Google Sheets
    const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
    if (webhookUrl) {
      try {
        const params = new URLSearchParams();
        params.append("acao", "pagamento");
        params.append("nome", result.userAtualizado.nome);
        params.append("cpf", result.userAtualizado.cpf);
        params.append("chave_pix", result.userAtualizado.pix);
        params.append("valor", valor.toString());
        params.append("descricao", descricao || "Pagamento de comissão");
        params.append("data_pagamento", new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }));

        waitUntil(
          fetch(webhookUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: params.toString(),
            redirect: "follow",
          }).catch(console.error)
        );

        // A sincronização em massa (syncPendingBalancesToSheets) foi removida daqui
        // para evitar gargalos e erros 500 no banco de dados ao clicar rápido demais.
      } catch (err) {
        console.error("Erro ao integrar pagamento com Google Sheets:", err);
      }
    }
    
    return NextResponse.json({ 
      success: true, 
      payment: result.pagamento,
      user: result.userAtualizado 
    });
  } catch (error) {
    console.error("Erro ao registrar pagamento:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao registrar pagamento." },
      { status: 500 }
    );
  }
}
