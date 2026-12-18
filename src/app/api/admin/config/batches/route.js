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
    const batches = await prisma.paymentBatch.findMany({
      orderBy: { createdAt: "asc" }
    });
    return NextResponse.json({ success: true, batches });
  } catch (error) {
    console.error("Erro ao listar lotes:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}

export async function POST(request) {
  const token = getTokenFromRequest(request);
  const payload = token ? await verifyAdminToken(token) : null;
  if (!payload || payload.role !== "admin" || payload.adminRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }

  try {
    const { action, batchId, aviso } = await request.json();

    if (action === "LOCK_AND_CREATE_NEXT") {
      const config = await prisma.systemConfig.findUnique({ where: { id: "config" } });
      if (!config?.activeBatchId) {
        return NextResponse.json({ error: "Nenhum lote ativo." }, { status: 400 });
      }

      const count = await prisma.paymentBatch.count();
      const nextName = `Lote ${count + 1}`;

      await prisma.paymentBatch.update({
        where: { id: config.activeBatchId },
        data: { status: "LOCKED" }
      });

      const newBatch = await prisma.paymentBatch.create({
        data: {
          name: nextName,
          aviso: "Aviso pendente",
          status: "ACTIVE"
        }
      });

      await prisma.systemConfig.update({
        where: { id: "config" },
        data: { activeBatchId: newBatch.id }
      });

      return NextResponse.json({ success: true, newBatch });
    } else if (action === "UPDATE_AVISO") {
      if (!batchId || aviso === undefined) {
        return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
      }
      const updated = await prisma.paymentBatch.update({
        where: { id: batchId },
        data: { aviso }
      });
      return NextResponse.json({ success: true, batch: updated });
    }

    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  } catch (error) {
    console.error("Erro ao gerenciar lotes:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
