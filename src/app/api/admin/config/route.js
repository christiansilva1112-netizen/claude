import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken, getTokenFromRequest } from "@/lib/auth";

export async function GET(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    let config = await prisma.systemConfig.findUnique({
      where: { id: "config" }
    });
    
    if (!config) {
      config = await prisma.systemConfig.create({
        data: { id: "config", aviso: "", groupLink: "" }
      });
    }
    
    return NextResponse.json({ success: true, config });
  } catch (error) {
    console.error("Erro ao buscar configurações:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}

export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin" || payload.adminRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Não autorizado. Apenas o administrador principal pode alterar as configurações." }, { status: 403 });
  }

  try {
    const { aviso, groupLink } = await request.json();
    
    const updateData = {};
    if (aviso !== undefined) updateData.aviso = aviso;
    if (groupLink !== undefined) updateData.groupLink = groupLink;

    const config = await prisma.systemConfig.upsert({
      where: { id: "config" },
      update: updateData,
      create: { 
        id: "config", 
        aviso: aviso || "", 
        groupLink: groupLink || "" 
      }
    });
    
    return NextResponse.json({ success: true, config });
  } catch (error) {
    console.error("Erro ao atualizar configurações:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
