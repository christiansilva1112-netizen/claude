import { NextResponse } from "next/server";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

// Rota para verificar se o admin está autenticado
export async function GET(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;

  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    adminId: payload.adminId,
    adminRole: payload.adminRole || "SUPER_ADMIN"
  });
}

// Rota de logout: apaga o cookie
export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set("admin_session", "", {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    maxAge: 0,
    path: "/",
  });
  return response;
}
