import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken } from "@/lib/auth";
import { cookies } from "next/headers";

// POST - Enable referral link for ALL approved users
export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const result = await prisma.user.updateMany({
      where: { status: "APROVADO" },
      data: { linkLiberado: true }
    });

    return NextResponse.json({ success: true, message: `Link liberado para ${result.count} usuários aprovados`, count: result.count });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE - Block referral link for ALL users
export async function DELETE(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;
    const admin = verifyAdminToken(token);
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const result = await prisma.user.updateMany({
      where: { linkLiberado: true },
      data: { linkLiberado: false }
    });

    return NextResponse.json({ success: true, message: `Link bloqueado para ${result.count} usuários`, count: result.count });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
