import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request) {
  try {
    const body = await request.json();
    const { cpf, senha } = body;

    if (!cpf || !senha) {
      return NextResponse.json(
        { error: "CPF e senha são obrigatórios." },
        { status: 400 }
      );
    }

    const cleanCpf = cpf.replace(/\D/g, "");

    const formattedCpf = cleanCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { cpf: cleanCpf },
          { cpf: formattedCpf }
        ]
      }
    });

    if (!user) {
      return NextResponse.json(
        { error: "Cadastro não encontrado. Verifique os dados ou cadastre-se." },
        { status: 404 }
      );
    }

    // Valida a senha do usuário
    if (!user.senha || user.senha !== senha) {
      return NextResponse.json(
        { error: "Senha incorreta." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        nome: user.nome,
        cpf: user.cpf,
        email: user.email,
        telefone: user.telefone,
        status: user.status,
        isAdmin: user.isAdmin,
      },
    });
  } catch (error) {
    console.error("Erro no login:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao realizar login." },
      { status: 500 }
    );
  }
}
