export async function enviarPixSaque(valor, chavePix, correlationID, appID) {
  const OPENPIX_URL = process.env.NODE_ENV === 'development' 
    ? "https://api.woovi-sandbox.com/api/v1/payment" 
    : "https://api.openpix.com.br/api/v1/payment";

  // O valor na OpenPix deve ser em centavos (ex: R$ 50,00 -> 5000)
  const valorEmCentavos = Math.round(valor * 100);

  // Determinar o tipo de chave Pix de forma simplificada
  let tipoChave = "RANDOM";
  const cleanChave = chavePix.replace(/\D/g, '');
  if (chavePix.includes('@')) tipoChave = "EMAIL";
  else if (cleanChave.length === 11) tipoChave = "CPF";
  else if (cleanChave.length === 14) tipoChave = "CNPJ";
  else if (cleanChave.length >= 12 && cleanChave.length <= 13) tipoChave = "PHONE"; // Telefone pode ter 12 ou 13 (com +55)

  const payload = {
    value: valorEmCentavos,
    destinationAlias: chavePix,
    destinationAliasType: tipoChave,
    correlationID: correlationID,
    autoApprove: true, // Aprova e envia o Pix imediatamente
    comment: "Saque de saldo - EsmerisMilhas"
  };

  try {
    const response = await fetch(OPENPIX_URL, {
      method: "POST",
      headers: {
        "Authorization": appID,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Erro na OpenPix:", data);
      throw new Error(data.error || "Erro ao processar o PIX na OpenPix");
    }

    return {
      sucesso: true,
      openpixPaymentId: data.payment?.correlationID || correlationID,
      status: data.payment?.status || "PROCESSING"
    };

  } catch (err) {
    return {
      sucesso: false,
      erro: err.message
    };
  }
}
