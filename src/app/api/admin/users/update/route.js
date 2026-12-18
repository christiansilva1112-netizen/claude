import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { calculateUserFinance, syncPendingBalancesToSheets, syncUserToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";


export async function POST(request) {
  // Verifica token de sessão admin
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      userId,
      nome,
      cpf,
      email,
      telefone,
      dataNascimento,
      pix,
      liveloEmail,
      liveloSenha,
      senha,
      indicadorRef,
      smilesStatus,
      smilesEmail,
      smilesSenha,
      smilesErro,
    } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "ID do usuário é obrigatório." },
        { status: 400 }
      );
    }

    // Processa a referência do indicador se fornecida
    let realIndicadorId = undefined; // undefined significa sem alteração
    try {
      if (indicadorRef !== undefined) {
        if (!indicadorRef || !indicadorRef.trim()) {
          realIndicadorId = null;
        } else {
          const cleanRef = indicadorRef.replace(/\D/g, "");
          if (cleanRef) {
            const cleanRefNo55 = cleanRef.startsWith("55") && cleanRef.length > 10 ? cleanRef.substring(2) : cleanRef;
            
            // Busca todos os usuários para comparação robusta
            const allUsers = await prisma.user.findMany();
            const foundIndicador = allUsers.find(u => {
              const uCpf = u.cpf ? u.cpf.replace(/\D/g, "") : "";
              const uTel = u.telefone ? u.telefone.replace(/\D/g, "") : "";
              const uTelNo55 = uTel.startsWith("55") && uTel.length > 10 ? uTel.substring(2) : uTel;
              
              return uCpf === cleanRefNo55 || uTelNo55 === cleanRefNo55 || uCpf === cleanRef || uTel === cleanRef;
            });
            
            if (foundIndicador) {
              if (foundIndicador.id === userId) {
                return NextResponse.json(
                  { error: "Um usuário não pode indicar a si mesmo." },
                  { status: 400 }
                );
              }
              realIndicadorId = foundIndicador.id;
            } else {
              return NextResponse.json(
                { error: "Indicador não encontrado com o CPF ou Telefone informado." },
                { status: 404 }
              );
            }
          } else {
            realIndicadorId = null;
          }
        }
      }
    } catch (refError) {
      console.error("Erro no processamento do indicador no update:", refError);
      return NextResponse.json(
        { error: "Erro ao processar o vínculo do indicador. Verifique os dados digitados." },
        { status: 500 }
      );
    }

    const updateData = {
      nome,
      cpf,
      email,
      telefone,
      dataNascimento,
      pix,
      liveloEmail: liveloEmail || null,
      liveloSenha: liveloSenha || null,
      senha: senha || null,
      smilesStatus: smilesStatus || null,
      smilesEmail: smilesEmail || null,
      smilesSenha: smilesSenha || null,
      smilesErro: smilesErro || null,
    };

    if (realIndicadorId !== undefined) {
      updateData.indicadorId = realIndicadorId;
    }

    // Atualiza os dados do usuário no banco
    const updatedUser = await prisma.user.update({
      where: {
        id: userId,
      },
      data: updateData,
      include: {
        indicador: {
          select: {
            id: true,
            nome: true,
            cpf: true,
          },
        },
        indicados: {
          select: {
            id: true,
            nome: true,
            status: true,
            createdAt: true,
          }
        },
        pagamentos: {
          select: {
            valor: true,
            createdAt: true,
          }
        }
      }
    });

    // Calcula os dados financeiros com o Ledger
    const financeiro = calculateUserFinance(updatedUser);

    const userWithFinanceiro = {
      ...updatedUser,
      financeiro
    };

    // Sincroniza planilhas em background
    waitUntil(
      Promise.all([
        syncPendingBalancesToSheets(),
        syncUserToSheets(updatedUser, "atualizar_cadastro")
      ]).catch(console.error)
    );

    return NextResponse.json({
      success: true,
      user: userWithFinanceiro,
      message: "Dados do usuário atualizados com sucesso.",
    });

  } catch (error) {
    console.error("Erro ao atualizar dados do usuário (admin):", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao atualizar dados do usuário." },
      { status: 500 }
    );
  }
}
