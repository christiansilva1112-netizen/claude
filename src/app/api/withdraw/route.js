import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { enviarPixSaqueEfi, formatarChavePix } from "@/lib/efi";
import { calculateUserFinance } from "@/lib/finance";

const prisma = new PrismaClient();

export async function POST(request) {
  try {
    const { cpf, dataNascimento, chavePix, tipoChavePix } = await request.json();

    if (!cpf) {
      return NextResponse.json({ error: "CPF não informado" }, { status: 400 });
    }
    if (!dataNascimento) {
      return NextResponse.json({ error: "Data de nascimento não informada" }, { status: 400 });
    }
    if (!chavePix) {
      return NextResponse.json({ error: "Chave PIX não informada" }, { status: 400 });
    }
    if (!tipoChavePix) {
      return NextResponse.json({ error: "Tipo de chave PIX não informado" }, { status: 400 });
    }

    const cleanCpf = cpf.replace(/\D/g, "");

    // Find User
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ cpf: cleanCpf }, { cpf: cpf }]
      },
      include: {
        indicados: {
          include: { batch: true }
        },
        batch: true
      }
    });

    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }

    // Verificar data de nascimento
    const dataCadastro = user.dataNascimento?.replace(/\D/g, "") || "";
    const dataInformada = dataNascimento?.replace(/\D/g, "") || "";
    if (dataCadastro !== dataInformada) {
      return NextResponse.json({ error: "Data de nascimento não confere com o cadastro." }, { status: 403 });
    }

    // Calcula saldo atual
    const finance = calculateUserFinance(user);
    const saldoDisponivel = finance.saldoLiberadoSaque || 0;

    if (saldoDisponivel < 10) {
      return NextResponse.json({ error: "Saldo liberado insuficiente. O mínimo para saque é R$ 10,00." }, { status: 400 });
    }

    // Formatar chave PIX conforme tipo (padrão EFÍ Bank)
    const chaveFormatada = formatarChavePix(tipoChavePix, chavePix);
    if (!chaveFormatada) {
      return NextResponse.json({ error: "Chave PIX inválida." }, { status: 400 });
    }

    const valorDoSaque = saldoDisponivel;
    // idEnvio único — máx 35 caracteres, só letras e números
    const correlationID = `SQ${user.id.substring(0, 8)}${Date.now()}`;

    // 1. Criar o registro de Withdrawal no banco (PROCESSING) — saldo NÃO descontado ainda
    const withdrawal = await prisma.withdrawal.create({
      data: {
        userId: user.id,
        valor: valorDoSaque,
        chavePix: chaveFormatada,
        tipoChavePix: tipoChavePix.toUpperCase(),
        correlationID: correlationID,
        status: "PROCESSING"
      }
    });

    // 2. Chamar a API da EFÍ Bank
    const pixResult = await enviarPixSaqueEfi(valorDoSaque, chaveFormatada, correlationID);

    if (!pixResult.sucesso) {
      // Falhou — marcar como FAILED e retornar erro (saldo permanece intacto)
      await prisma.withdrawal.update({
        where: { id: withdrawal.id },
        data: { status: "FAILED", erroMotivo: pixResult.erro }
      });
      return NextResponse.json({ error: "Falha ao enviar PIX: " + pixResult.erro }, { status: 500 });
    }

    // 3. EFÍ aceitou o pedido — marcar como COMPLETED e descontar saldo
    await prisma.user.update({
      where: { id: user.id },
      data: {
        saldoPago: user.saldoPago + valorDoSaque
      }
    });

    await prisma.withdrawal.update({
      where: { id: withdrawal.id },
      data: { status: "COMPLETED" }
    });

    // Registrar no histórico de pagamentos
    await prisma.payment.create({
      data: {
        userId: user.id,
        valor: valorDoSaque,
        descricao: "Saque via PIX Automático"
      }
    });

    return NextResponse.json({
      success: true,
      message: "PIX enviado com sucesso!",
      valorSacado: valorDoSaque,
      correlationID: pixResult.openpixPaymentId || correlationID
    });

  } catch (error) {
    console.error("Erro no saque:", error);
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
