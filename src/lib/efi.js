import EfiPay from 'sdk-node-apis-efi';
import path from 'path';
import fs from 'fs';

let certPath = path.join(process.cwd(), 'certs', 'efi.p12');

// No ambiente Vercel (ou producao), escreve o certificado base64 no /tmp
if (process.env.EFI_CERT_BASE64) {
  certPath = '/tmp/efi.p12';
  if (!fs.existsSync(certPath)) {
    fs.writeFileSync(certPath, Buffer.from(process.env.EFI_CERT_BASE64, 'base64'));
  }
}

const options = {
  client_id: process.env.EFI_CLIENT_ID?.trim(),
  client_secret: process.env.EFI_CLIENT_SECRET?.trim(),
  certificate: certPath,
  sandbox: false // Mudar para true se for testar em homologação
};

/**
 * Formata a chave PIX conforme o padrão da EFÍ Bank antes de enviar.
 * - CPF: remove pontos e traço, deixa só os 11 dígitos
 * - TELEFONE: remove tudo que não é número e adiciona +55 na frente
 * - EMAIL: mantém como digitado (lowercase)
 * - ALEATORIA: mantém exatamente como digitado (UUID)
 */
export function formatarChavePix(tipo, chave) {
  const v = chave?.trim() || "";
  switch (tipo?.toUpperCase()) {
    case "CPF": {
      const digits = v.replace(/\D/g, "");
      return digits; // 11 dígitos sem formatação
    }
    case "TELEFONE": {
      const digits = v.replace(/\D/g, "");
      // Remove o +55 se já tiver, depois adiciona de forma correta
      const sem55 = digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
      return `+55${sem55}`;
    }
    case "EMAIL":
      return v.toLowerCase();
    case "ALEATORIA":
    default:
      return v; // UUID — deixa exatamente como está
  }
}

export async function enviarPixSaqueEfi(valor, chavePix, idEnvio) {
  try {
    const efi = new EfiPay(options);
    
    // Configura os parâmetros do envio
    const params = {
      idEnvio: idEnvio.toString()
    };

    // Body da requisição (valor string com 2 casas decimais)
    const body = {
      valor: valor.toFixed(2),
      pagador: {
        chave: "5b569c4a-3c23-4781-9549-7dfe723604f5" // Chave PIX do cliente na EFÍ
      },
      favorecido: {
        chave: chavePix
      }
    };

    // Chama o método da SDK
    const response = await efi.pixSend(params, body);
    
    console.log("EFI PIX Success:", response);
    
    return {
      sucesso: true,
      openpixPaymentId: response.idEnvio || idEnvio, // Reutilizando a variável de retorno do OpenPix
      resposta: response
    };
  } catch (error) {
    console.error("Erro no envio de PIX EFI:", error);
    
    // Na EFÍ, os erros vêm direto nas chaves nome/mensagem/erros
    let mensagemErro = error.mensagem || error.message || JSON.stringify(error);
    
    if (error.erros && error.erros.length > 0) {
      mensagemErro += ` (${error.erros[0].mensagem})`;
    }
    
    return {
      sucesso: false,
      erro: mensagemErro
    };
  }
}
