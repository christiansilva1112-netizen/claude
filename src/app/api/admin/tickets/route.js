import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as jose from 'jose';

// Verifica JWT e Admin
async function verifyAdmin(request) {
  const token = request.cookies.get('token')?.value;
  if (!token) return null;
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'esmeris-secret-key-2026');
    const { payload } = await jose.jwtVerify(token, secret);
    
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user || (!user.isAdmin && user.role !== 'SUPER_ADMIN')) {
      return null;
    }
    return user;
  } catch (error) {
    return null;
  }
}

export async function GET(request) {
  try {
    const admin = await verifyAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const tickets = await prisma.ticket.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { nome: true, cpf: true, telefone: true } }
      }
    });

    return NextResponse.json(tickets);
  } catch (error) {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const admin = await verifyAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const { id, resposta, status } = await request.json();

    const ticket = await prisma.ticket.update({
      where: { id },
      data: {
        resposta,
        status,
        adminId: admin.id
      },
      include: {
        user: true
      }
    });

    // Se respondeu, manda uma mensagem do BOT avisando o usuário
    if (resposta && status === 'CLOSED') {
      await prisma.chatMessage.create({
        data: {
          userId: ticket.userId,
          sender: 'BOT',
          content: `*Atendimento Encerrado*\n\nNossa equipe respondeu sua solicitação:\n"${resposta}"`
        }
      });
    }

    return NextResponse.json({ success: true, ticket });
  } catch (error) {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
