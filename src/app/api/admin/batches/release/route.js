import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getTokenFromRequest, verifyAdminToken } from '@/lib/auth';

const prisma = new PrismaClient();

export async function PUT(request) {
  try {
    const token = getTokenFromRequest(request);
    const decoded = token ? await verifyAdminToken(token) : null;
    
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { batchId, liberadoSaque } = body;

    if (!batchId) {
      return NextResponse.json({ error: 'Batch ID é obrigatório' }, { status: 400 });
    }

    const updatedBatch = await prisma.paymentBatch.update({
      where: { id: batchId },
      data: { liberadoSaque: Boolean(liberadoSaque) }
    });

    return NextResponse.json({ 
      success: true, 
      message: `Lote ${updatedBatch.name} ${liberadoSaque ? 'liberado para saque' : 'bloqueado para saque'}` 
    });

  } catch (error) {
    console.error('Erro ao atualizar status de saque do lote:', error);
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
