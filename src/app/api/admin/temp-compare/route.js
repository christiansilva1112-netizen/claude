import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request) {
  try {
    const { listText, batchName } = await request.json();
    
    // Parse the provided text
    const lines = listText.split('\n').map(l => l.trim()).filter(l => l);
    const listNames = lines.map(l => {
      const parts = l.split('\t');
      return parts[0].toLowerCase().trim();
    });

    // Get the batch
    const batch = await prisma.paymentBatch.findFirst({
      where: { name: batchName }
    });

    if (!batch) return NextResponse.json({ error: "Batch not found" });

    // Get all users in this batch
    const dbUsers = await prisma.user.findMany({
      where: { batchId: batch.id },
      select: { nome: true, cpf: true, saldoPago: true }
    });

    const dbNames = dbUsers.map(u => (u.nome || "").toLowerCase().trim());

    // Find users in DB but NOT in list
    const missingInList = dbUsers.filter(u => {
      const uName = (u.nome || "").toLowerCase().trim();
      return !listNames.includes(uName);
    });

    // Find users in list but NOT in DB
    const missingInDb = lines.filter(l => {
      const parts = l.split('\t');
      const name = parts[0].toLowerCase().trim();
      return !dbNames.includes(name);
    });

    return NextResponse.json({
      batchFound: batch.name,
      dbUserCount: dbUsers.length,
      listCount: lines.length,
      missingInList: missingInList.map(u => ({ nome: u.nome, cpf: u.cpf, saldoPago: u.saldoPago })),
      missingInDb
    });
  } catch (err) {
    return NextResponse.json({ error: err.message });
  }
}
