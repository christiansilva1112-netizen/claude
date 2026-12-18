import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";
import { syncPendingBalancesToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";

// Regex da Livelo: mínimo 8 caracteres, pelo menos 1 maiúscula, 1 minúscula, 1 número e 1 caractere especial (qualquer símbolo)
const regexLiveloSenha = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    // Busca todos os usuários normais do banco de dados (que não são admin)
    const users = await prisma.user.findMany({
      where: {
        isAdmin: false,
      }
    });

    let alterados = 0;

    for (const u of users) {
      // Ignora quem já está rejeitado ou aprovado (apenas os cadastros em análise/pendente que precisamos varrer)
      // Se você quiser varrer TODOS incluindo os já aprovados por precaução, podemos remover esta condição.
      // Vamos varrer os usuários que têm status "PENDENTE", "PENDENCIA" ou "APROVADO" mas cujas senhas Livelo estejam incorretas.
      
      const senha = u.liveloSenha || "";
      const email = u.liveloEmail || "";
      
      // Se não tem login/senha Livelo, ou se a senha não atende aos requisitos mínimos
      const semCadastroLivelo = !email.trim() || !senha.trim();
      const senhaFraca = senha.trim() !== "" && !regexLiveloSenha.test(senha);

      if (semCadastroLivelo || senhaFraca) {
        let motivo = "";
        if (semCadastroLivelo) {
          motivo = "[PENDENCIAS: liveloCredenciais] Informe o seu usuário e a senha da sua conta Livelo para podermos prosseguir com o seu cadastro.";
        } else {
          motivo = "[PENDENCIAS: liveloCredenciais] A senha da sua conta Livelo não atende aos requisitos mínimos de segurança do app Livelo. Ela precisa ter no mínimo 8 caracteres, pelo menos 1 letra maiúscula, 1 letra minúscula, 1 número e pelo menos 1 caractere especial (ex: @, #, $, % ou &). Por favor, redefina sua senha no site/app da Livelo e atualize aqui.";
        }

        // Se o status do usuário ainda não for PENDENCIA com esse motivo exato, atualiza no banco
        if (u.status !== "PENDENCIA" || u.motivoPendencia !== motivo) {
          await prisma.user.update({
            where: { id: u.id },
            data: {
              status: "PENDENCIA",
              motivoPendencia: motivo,
            }
          });
          alterados++;
        }
      }
    }

    if (alterados > 0) {
      // Sincroniza em background
      waitUntil(syncPendingBalancesToSheets().catch(console.error));
    }

    return NextResponse.json({
      success: true,
      message: `Varredura concluída. ${alterados} usuários foram colocados em pendência por senhas fora do padrão ou cadastro Livelo ausente.`,
      alterados
    });

  } catch (error) {
    console.error("Erro na varredura de senhas:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
