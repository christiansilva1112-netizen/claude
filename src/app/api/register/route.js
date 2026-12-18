import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncUserToSheets } from "@/lib/finance";
import { waitUntil } from "@vercel/functions";

export async function POST(request) {
  try {
    // Obter o IP do cliente
    let ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || 
             request.headers.get("x-real-ip") || 
             request.ip || 
             "127.0.0.1";

    const body = await request.json();
    const {
      nome,
      cpf,
      email,
      telefone,
      dataNascimento,
      pix,
      tipoChavePix,
      indicadorId,
      liveloEmail,
      liveloSenha,
      docFrente,
      docVerso,
      selfie,
      senha,
      assinaturaEletronica,
      assinaturaNome,
    } = body;

    // Validações básicas no backend por segurança
    if (!nome || !cpf || !email || !telefone || !dataNascimento || !pix || !docFrente || !docVerso || !selfie || !senha || !assinaturaEletronica || !assinaturaNome) {
      return NextResponse.json(
        { error: "Todos os campos obrigatórios devem ser preenchidos, incluindo senha e assinatura eletrônica." },
        { status: 400 }
      );
    }

    // Validação de idade mínima (18 anos)
    const nascimento = new Date(dataNascimento);
    const hoje = new Date();
    let idade = hoje.getFullYear() - nascimento.getFullYear();
    const mesPassou = hoje.getMonth() > nascimento.getMonth() ||
      (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() >= nascimento.getDate());
    if (!mesPassou) {
      idade--;
    }
    if (idade < 18) {
      return NextResponse.json(
        { error: "Você precisa ter pelo menos 18 anos para se cadastrar." },
        { status: 400 }
      );
    }

    // Limpar CPF e Email para verificação
    const cleanCpf = cpf.replace(/\D/g, "");
    const cleanEmail = email.trim().toLowerCase();

    // Verificar se já existe cadastro com o mesmo CPF
    const allUsers = await prisma.user.findMany();
    const existingCpf = allUsers.find(u => u.cpf.replace(/\D/g, "") === cleanCpf);

    if (existingCpf) {
      return NextResponse.json(
        { error: "Este CPF já está cadastrado." },
        { status: 400 }
      );
    }

    // Verificar se já existe cadastro com o mesmo E-mail
    const existingEmail = await prisma.user.findUnique({
      where: {
        email: cleanEmail,
      },
    });

    if (existingEmail) {
      return NextResponse.json(
        { error: "Este E-mail já está cadastrado." },
        { status: 400 }
      );
    }

    // Tentar encontrar o indicador
    let realIndicadorId = null;
    try {
      if (indicadorId) {
        // Tenta achar por ID exato (novo padrão de UUID para privacidade)
        const indicadorById = allUsers.find(u => u.id === indicadorId);
        if (indicadorById) {
          realIndicadorId = indicadorById.id;
        } else {
        const cleanRef = indicadorId.replace(/\D/g, "");
        if (cleanRef) {
          // Remove o prefixo 55 se houver (ex: 5548988403292 -> 48988403292)
          const cleanRefNo55 = cleanRef.startsWith("55") && cleanRef.length > 10 ? cleanRef.substring(2) : cleanRef;

          // Busca o indicador pelo CPF limpo ou telefone limpo (removendo 55 para comparar)
          const indicador = allUsers.find(u => {
            const uCpf = u.cpf ? u.cpf.replace(/\D/g, "") : "";
            const uTel = u.telefone ? u.telefone.replace(/\D/g, "") : "";
            const uTelNo55 = uTel.startsWith("55") && uTel.length > 10 ? uTel.substring(2) : uTel;
            
            return uCpf === cleanRefNo55 || uTelNo55 === cleanRefNo55 || uCpf === cleanRef || uTel === cleanRef;
          });
          if (indicador) {
            realIndicadorId = indicador.id;
          }
        } // fecha o else do UUID
        }
      }
    } catch (refError) {
      console.error("Erro robusto ao processar indicador no cadastro (prosseguindo sem indicação):", refError);
    }

    // Criar o usuário
    const newUser = await prisma.user.create({
      data: {
        nome,
        cpf: cpf,
        email: cleanEmail,
        telefone,
        dataNascimento,
        pix,
        tipoChavePix: tipoChavePix || "CPF",
        docFrente,
        docVerso,
        selfie,
        liveloEmail: liveloEmail || null,
        liveloSenha: liveloSenha || null,
        status: "PENDENTE",
        ...(realIndicadorId ? { indicador: { connect: { id: realIndicadorId } } } : {}),
        ip: ip,
        senha,
        assinaturaEletronica,
        assinaturaNome,
        ipAssinatura: ip,
        assinadoEm: new Date(),
      },
    });


    // Sincroniza com Google Sheets em background
    waitUntil(syncUserToSheets(newUser, "criar_cadastro").catch(console.error));

    const config = await prisma.systemConfig.findUnique({
      where: { id: "config" }
    });
    const aviso = config?.aviso || "";
    const groupLink = config?.groupLink || "";

    return NextResponse.json({
      success: true,
      userId: newUser.id,
      aviso,
      groupLink,
      message: "Cadastro realizado com sucesso e enviado para análise.",
    });
  } catch (error) {
    console.error("Erro no cadastro:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor ao realizar cadastro." },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const config = await prisma.systemConfig.findUnique({
      where: { id: "config" }
    });
    const activeBatch = await prisma.paymentBatch.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({
      aviso: activeBatch?.aviso || config?.aviso || "",
      groupLink: config?.groupLink || ""
    });
  } catch (error) {
    console.error("Erro ao buscar aviso de cadastro:", error);
    return NextResponse.json({ aviso: "", groupLink: "" });
  }
}
