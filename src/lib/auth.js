import { SignJWT, jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "esmeris-milhas-secret-2026-muito-seguro"
);

// Gera um token JWT para sessão admin com validade de 8 horas
export async function generateAdminToken(adminId, adminRole = "SUPER_ADMIN") {
  return await new SignJWT({ adminId, role: "admin", adminRole })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(SECRET);
}

// Verifica e decodifica um token JWT
export async function verifyAdminToken(token) {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload;
  } catch {
    return null;
  }
}

// Extrai o token do cookie da request ou do header Authorization
export function getTokenFromRequest(request) {
  const cookie = request.cookies.get("admin_session");
  if (cookie?.value) return cookie.value;

  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7);
  }

  return null;
}
