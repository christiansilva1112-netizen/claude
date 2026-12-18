import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

// Middleware local para certificar de que é SUPER_ADMIN
async function checkSuperAdmin(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin" || payload.adminRole !== "SUPER_ADMIN") {
    return null;
  }
  return payload;
}

// GET /api/admin/assistants - Listar todos os assistentes
export async function GET(request) {
  const isAuthorized = await checkSuperAdmin(request);
  if (!isAuthorized) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  try {
    const assistants = await prisma.user.findMany({
      where: {
        isAdmin: true,
        role: "ASSISTANT",
      },
      select: {
        id: true,
        nome: true,
        cpf: true,
        email: true,
        telefone: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, assistants });
  } catch (error) {
    console.error("Erro ao listar assistentes:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}

// POST /api/admin/assistants - Criar um novo assistente
export async function POST(request) {
  const isAuthorized = await checkSuperAdmin(request);
  if (!isAuthorized) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { nome, cpf, email, senha, telefone } = body;

    if (!nome || !cpf || !email || !senha) {
      return NextResponse.json(
        { error: "Nome, CPF, E-mail e Senha são obrigatórios." },
        { status: 400 }
      );
    }

    const cleanCpf = cpf.replace(/\D/g, "");

    // Verificar se já existe cadastro com o mesmo CPF ou Email
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { cpf: cleanCpf },
          { email: email.trim().toLowerCase() }
        ]
      }
    });

    if (existingUser) {
      if (existingUser.role === "SUPER_ADMIN") {
        return NextResponse.json(
          { error: "Este CPF/E-mail pertence ao administrador principal." },
          { status: 400 }
        );
      }

      // Promove o usuário existente a assistente e atualiza os dados com o que foi digitado no formulário
      const updatedUser = await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          nome: nome.trim(),
          cpf: cleanCpf,
          email: email.trim().toLowerCase(),
          isAdmin: true,
          role: "ASSISTANT",
          senha: senha,
        }
      });

      return NextResponse.json({
        success: true,
        message: "Usuário existente promovido a Assistente com sucesso.",
        assistant: {
          id: updatedUser.id,
          nome: updatedUser.nome,
          cpf: updatedUser.cpf,
          email: updatedUser.email,
          telefone: updatedUser.telefone,
        },
      });
    }

    // Criar o assistente
    const newAssistant = await prisma.user.create({
      data: {
        nome: nome.trim(),
        cpf: cleanCpf,
        email: email.trim().toLowerCase(),
        senha,
        telefone: telefone ? telefone.replace(/\D/g, "") : "00000000000",
        dataNascimento: "2000-01-01",
        pix: "none",
        docFrente: "none",
        docVerso: "none",
        selfie: "none",
        isAdmin: true,
        role: "ASSISTANT",
        status: "APROVADO",
      },
    });

    return NextResponse.json({
      success: true,
      assistant: {
        id: newAssistant.id,
        nome: newAssistant.nome,
        cpf: newAssistant.cpf,
        email: newAssistant.email,
        telefone: newAssistant.telefone,
      },
    });
  } catch (error) {
    console.error("Erro ao criar assistente:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}

// DELETE /api/admin/assistants - Remover um assistente
export async function DELETE(request) {
  const isAuthorized = await checkSuperAdmin(request);
  if (!isAuthorized) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const assistantId = searchParams.get("assistantId");

    if (!assistantId) {
      return NextResponse.json({ error: "ID do assistente é obrigatório." }, { status: 400 });
    }

    // Verificar se é realmente um assistente
    const userToDelete = await prisma.user.findUnique({
      where: { id: assistantId },
    });

    if (!userToDelete || userToDelete.role !== "ASSISTANT") {
      return NextResponse.json({ error: "Assistente não encontrado." }, { status: 404 });
    }

    if (userToDelete.docFrente !== "none" || userToDelete.assinaturaEletronica) {
      // Se era um afiliado/usuário que foi promovido, apenas remove os acessos de administração
      await prisma.user.update({
        where: { id: assistantId },
        data: {
          isAdmin: false,
          role: "USER"
        }
      });
    } else {
      // Se foi criado apenas para assistente, deleta do banco de dados
      await prisma.user.delete({
        where: { id: assistantId },
      });
    }

    return NextResponse.json({ success: true, message: "Assistente removido com sucesso." });
  } catch (error) {
    console.error("Erro ao remover assistente:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
