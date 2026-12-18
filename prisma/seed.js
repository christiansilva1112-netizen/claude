const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("Corrigindo CPF do admin...");

  // Remove o admin antigo (CPF errado 081.818.138-963)
  try {
    await prisma.user.deleteMany({
      where: {
        cpf: "081.818.138-963",
      },
    });
    console.log("Admin antigo (CPF errado) removido.");
  } catch (e) {
    console.log("Nenhum admin antigo para remover:", e.message);
  }

  const cpfCorreto = "081.818.389-63"; // 08181838963

  // Upsert: atualiza se já existir, cria se não existir
  const user = await prisma.user.upsert({
    where: { cpf: cpfCorreto },
    update: {
      nome: "Christian Silva Esmeris",
      email: "admin@esmerismilhas.com",
      telefone: "(48) 98840-3292",
      dataNascimento: "1996-12-11",
      isAdmin: true,
      senha: "esmeris@2026",
      status: "APROVADO",
    },
    create: {
      nome: "Christian Silva Esmeris",
      cpf: cpfCorreto,
      email: "admin@esmerismilhas.com",
      telefone: "(48) 98840-3292",
      dataNascimento: "1996-12-11",
      pix: "admin-pix",
      docFrente: "admin_frente",
      docVerso: "admin_verso",
      selfie: "admin_selfie",
      isAdmin: true,
      senha: "esmeris@2026",
      status: "APROVADO",
    },
  });

  console.log("Administrador atualizado com sucesso:", {
    id: user.id,
    nome: user.nome,
    cpf: user.cpf,
    isAdmin: user.isAdmin,
    status: user.status,
  });
}

main()
  .catch((e) => {
    console.error("Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
