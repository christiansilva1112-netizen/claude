import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function formatDate(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

function formatCPF(cpf) {
  // Remove tudo que não for número
  const nums = (cpf || '').replace(/\D/g, '');
  if (nums.length !== 11) return cpf || '';
  // Formata: XXX.XXX.XXX-XX
  return nums.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function formatDateForFilename(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}_${month}_${year}_${hours}_${minutes}`;
}

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');

    if (!startDateParam || !endDateParam) {
      return NextResponse.json({ error: 'Faltam parâmetros startDate e endDate.' }, { status: 400 });
    }

    const startDate = new Date(startDateParam);
    const endDate = new Date(endDateParam);

    const users = await prisma.user.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    // Registra a exportação no histórico
    await prisma.exportLog.create({
      data: {
        periodoInicio: startDate,
        periodoFim: endDate,
        qtdRegistros: users.length,
      },
    });

    // Cabeçalho com separador PONTO-E-VÍRGULA (;) para Excel em português
    let csvContent = '\uFEFFnome;CPF;Senha Livelo;Data de nascimento;Status;Data e Hora Cadastro\n';

    users.forEach(user => {
      const nome = (user.nome || '').replace(/;/g, ' ');
      const cpfFormatado = formatCPF(user.cpf);
      const senha = (user.liveloSenha || '').replace(/;/g, ' ');
      const dataNasc = user.dataNascimento || '';
      const status = user.status || '';
      const dataCadastro = user.createdAt ? formatDate(user.createdAt) : '';

      csvContent += `${nome};${cpfFormatado};${senha};${dataNasc};${status};${dataCadastro}\n`;
    });

    return new NextResponse(csvContent, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="cadastros_${formatDateForFilename(new Date())}.csv"`,
      },
    });

  } catch (error) {
    console.error('Erro na exportação:', error);
    return NextResponse.json({ error: 'Erro interno ao exportar os dados.' }, { status: 500 });
  }
}
