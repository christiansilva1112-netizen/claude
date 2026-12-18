import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateAdminToken } from "@/lib/auth";

// Mapa para rastrear tentativas de login (brute-force protection)
const loginAttempts = new Map();

export async function POST(request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    
    // Proteção brute-force: bloqueia após 5 tentativas em 5 minutos
    const now = Date.now();
    const attempts = loginAttempts.get(ip) || { count: 0, firstAttempt: now };
    
    if (attempts.count >= 5 && now - attempts.firstAttempt < 5 * 60 * 1000) {
      return NextResponse.json(
        { error: "Muitas tentativas de login. Tente novamente em 5 minutos." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { cpf, senha } = body;

    if (!cpf || !senha) {
      return NextResponse.json(
        { error: "CPF e senha são obrigatórios." },
        { status: 400 }
      );
    }

    const cleanCpf = cpf.replace(/\D/g, "");

    const admins = await prisma.user.findMany({
      where: { isAdmin: true },
    });

    const admin = admins.find(u => u.cpf.replace(/\D/g, "") === cleanCpf);

    if (!admin || admin.senha !== senha) {
      // Incrementa tentativas falhas
      loginAttempts.set(ip, {
        count: attempts.count + 1,
        firstAttempt: attempts.firstAttempt,
      });
      return NextResponse.json(
        { error: "CPF ou senha incorretos." },
        { status: 401 }
      );
    }

    // Login bem-sucedido: limpa tentativas
    loginAttempts.delete(ip);

    // Auto-migrate old admin to SUPER_ADMIN
    let role = admin.role;
    if (!role || role === "USER") {
      role = "SUPER_ADMIN";
      await prisma.user.update({
        where: { id: admin.id },
        data: { role: "SUPER_ADMIN" }
      });
    }

    // Gera token JWT
    const token = await generateAdminToken(admin.id, role);

    // Cria resposta com cookie HttpOnly (inacessível pelo JavaScript do browser)
    const response = NextResponse.json({
      success: true,
      admin: {
        id: admin.id,
        nome: admin.nome,
        isAdmin: admin.isAdmin,
        role: role,
      },
    });

    response.cookies.set("admin_session", token, {
      httpOnly: true,       // Não pode ser lido pelo JS do browser (seguro contra XSS)
      secure: true,         // Só enviado via HTTPS
      sameSite: "strict",   // Protege contra CSRF
      maxAge: 60 * 60 * 8,  // 8 horas
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Erro no login do admin:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 }
    );
  }
}
