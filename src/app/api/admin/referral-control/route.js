import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken } from "@/lib/auth";
import { cookies } from "next/headers";

// GET - List all users with linkLiberado = true
export async function GET(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const users = await prisma.user.findMany({
      where: { linkLiberado: true },
      select: {
        id: true,
        nome: true,
        cpf: true,
        status: true,
        telefone: true,
        indicados: {
          where: { status: "APROVADO" },
          select: { id: true }
        }
      },
      orderBy: { nome: "asc" }
    });

    const result = users.map(u => ({
      id: u.id,
      nome: u.nome,
      cpf: u.cpf,
      status: u.status,
      telefone: u.telefone,
      indicacoesAprovadas: u.indicados.length
    }));

    return NextResponse.json({ success: true, users: result });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST - Enable referral link for a user by CPF
export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { cpf } = await request.json();
    if (!cpf) {
      return NextResponse.json({ error: "CPF é obrigatório" }, { status: 400 });
    }

    const cleanCpf = cpf.replace(/\D/g, "");

    const users = await prisma.user.findMany({
      select: { id: true, cpf: true, nome: true }
    });

    const user = users.find(u => u.cpf.replace(/\D/g, "") === cleanCpf);

    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado com esse CPF" }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { linkLiberado: true }
    });

    return NextResponse.json({ success: true, message: `Link liberado para ${user.nome}`, userName: user.nome });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE - Revoke referral link for a specific user by ID
export async function DELETE(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { userId } = await request.json();
    if (!userId) {
      return NextResponse.json({ error: "userId é obrigatório" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { linkLiberado: false }
    });

    return NextResponse.json({ success: true, message: "Link revogado com sucesso" });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
