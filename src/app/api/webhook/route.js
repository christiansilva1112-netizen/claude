import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function POST(request) {
  try {
    const body = await request.json();
    console.log("WEBHOOK EFI RECEBIDO:", JSON.stringify(body, null, 2));

    // Se recebemos atualização de PIX Enviado
    if (body.pix && Array.isArray(body.pix)) {
      for (const pix of body.pix) {
        if (pix.idEnvio) {
          // Atualiza status no banco dependendo do webhook
          // status possíveis de pix recebido/enviado podem variar.
          console.log(`Atualização do PIX idEnvio: ${pix.idEnvio} - Status: ${pix.status}`);
        }
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (e) {
    console.error("Erro processando webhook", e);
    return NextResponse.json({ success: true }, { status: 200 });
  } finally {
    await prisma.$disconnect();
  }
}

export async function GET(request) {
  return NextResponse.json({ success: true }, { status: 200 });
}
