import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const logs = await prisma.exportLog.findMany({
      orderBy: {
        exportadoEm: 'desc',
      },
      take: 50,
    });

    return NextResponse.json(logs);
  } catch (error) {
    console.error('Erro ao buscar histórico:', error);
    return NextResponse.json({ error: 'Erro ao buscar histórico.' }, { status: 500 });
  }
}
