// src/lib/zapi.js
// Envio de mensagens de WhatsApp pela Z-API (reutilizável por várias partes do sistema).

/**
 * Envia uma mensagem de texto para um telefone via Z-API.
 * Nunca lança erro: em caso de falha, apenas loga e retorna false.
 * @returns {Promise<boolean>} true se enviou com sucesso
 */
export async function enviarMensagemZapi(telefone, texto) {
  const instanceId = process.env.ZAPI_INSTANCE_ID;
  const token = process.env.ZAPI_TOKEN;
  // Token de Segurança da conta (Client-Token). Se não houver um específico,
  // cai no token da instância (compatível com contas sem esse recurso ligado).
  const clientToken = process.env.ZAPI_CLIENT_TOKEN || token;

  if (!instanceId || !token) {
    console.error("[ZAPI] Credenciais Z-API ausentes (ZAPI_INSTANCE_ID / ZAPI_TOKEN).");
    return false;
  }
  if (!telefone || !texto) return false;

  const cleanPhone = String(telefone).replace(/\D/g, "");
  const to = cleanPhone.startsWith("55") ? cleanPhone : "55" + cleanPhone;

  try {
    const res = await fetch(
      `https://api.z-api.io/instances/${instanceId}/token/${token}/send-text`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "Client-Token": clientToken },
        body: JSON.stringify({ phone: to, message: texto }),
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      console.error("[ZAPI] Erro ao enviar mensagem:", errText);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[ZAPI] Falha de conexão:", err);
    return false;
  }
}
