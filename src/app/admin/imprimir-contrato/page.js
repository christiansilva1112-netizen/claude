"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Logo from "@/components/Logo";
import { getTabelaComissao, brl } from "@/lib/commission";

function ContratoPrintComponent() {
  const searchParams = useSearchParams();
  const userId = searchParams ? searchParams.get("userId") : null;
  
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [imgFrente, setImgFrente] = useState(null);
  const [imgVerso, setImgVerso] = useState(null);
  const [imgSelfie, setImgSelfie] = useState(null);
  const [imgAssinatura, setImgAssinatura] = useState(null);
  const [preparandoPrint, setPreparandoPrint] = useState(false);
  const [geo, setGeo] = useState(null);

  // Converte uma URL de imagem para base64 (resolve problema de CORS no PDF)
  async function toBase64(url) {
    if (!url) return null;
    try {
      const res = await fetch(url, { mode: "cors" });
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    } catch (e) {
      console.warn("Falha ao converter imagem para base64:", url, e);
      return url;
    }
  }

  useEffect(() => {
    if (!userId) {
      setErro("ID do usuário não fornecido.");
      setLoading(false);
      return;
    }

    fetch(`/api/admin/contract?userId=${userId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Não autorizado ou erro ao buscar dados.");
        return res.json();
      })
      .then(async (data) => {
        const foundUser = data.user;
        if (!foundUser) throw new Error("Usuário não encontrado.");
        setUser(foundUser);

        // Busca geolocalização do IP em paralelo com as imagens
        const ip = foundUser.ip || foundUser.ipAssinatura;
        const [b64Frente, b64Verso, b64Selfie, b64Assinatura, geoData] = await Promise.all([
          toBase64(foundUser.docFrente),
          toBase64(foundUser.docVerso),
          toBase64(foundUser.selfie),
          toBase64(foundUser.assinaturaEletronica),
          ip ? fetch(`https://ip-api.com/json/${ip}?lang=pt-BR&fields=status,country,regionName,city,zip,lat,lon,isp,org,mobile,proxy,hosting,query`)
                 .then(r => r.json()).catch(() => null) : Promise.resolve(null),
        ]);

        setImgFrente(b64Frente);
        setImgVerso(b64Verso);
        setImgSelfie(b64Selfie);
        setImgAssinatura(b64Assinatura);
        if (geoData && geoData.status === "success") setGeo(geoData);
      })
      .catch((err) => {
        console.error(err);
        setErro(err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [userId]);



  const handlePrint = async () => {
    setPreparandoPrint(true);
    // Garante um pequeno delay para o React re-renderizar com as imagens base64 antes de imprimir
    await new Promise((r) => setTimeout(r, 500));
    window.print();
    setPreparandoPrint(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex flex-col items-center justify-center p-4">
        <svg className="w-10 h-10 animate-spin text-cyan-400 mb-3" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <p className="font-semibold">Gerando documento de assinatura...</p>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-screen bg-slate-950 text-rose-400 flex flex-col items-center justify-center p-4 font-semibold">
        <p>Erro: {erro}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-black p-4 md:p-8 flex flex-col items-center">
      {/* Botões de Ação rápidos (Ocultos ao imprimir) */}
      <div className="w-full max-w-4xl no-print flex gap-4 justify-between items-center mb-6 bg-slate-900 text-white p-4 rounded-xl shadow-lg border border-slate-800">
        <div>
          <h2 className="font-bold text-sm">Ficha Legal Disponível</h2>
          <p className="text-xs text-slate-400">
            {preparandoPrint ? "⏳ Preparando imagens para PDF..." : "Clique para abrir a tela de salvamento em PDF / Impressão física."}
          </p>
        </div>
        <button
          onClick={handlePrint}
          disabled={preparandoPrint}
          className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 font-bold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          {preparandoPrint ? "Preparando..." : "Salvar como PDF / Imprimir"}
        </button>
      </div>

      {/* A4 Document Wrapper */}
      <div className="w-full max-w-3xl bg-white p-10 md:p-12 shadow-2xl rounded-sm border border-gray-300 print-document print:p-0 print:shadow-none print:border-0">
        
        {/* Header Documento */}
        <div className="flex justify-between items-center border-b-2 border-black pb-4 mb-6">
          <div className="flex items-center gap-2">
            <Logo className="w-10 h-10 text-black" />
            <div className="flex flex-col text-left">
              <span className="text-lg font-black tracking-wider leading-none">ESMERIS</span>
              <span className="text-[9px] font-bold tracking-[0.25em] text-cyan-600 leading-none">MILHAS</span>
            </div>
          </div>
          <div className="text-right">
            <h1 className="text-md font-black uppercase tracking-wider text-black">REGISTRO DE ASSINATURA ELETRÔNICA</h1>
            <p className="text-[10px] text-gray-500 font-semibold uppercase">COMPROVANTE JURÍDICO · LEI 14.063/2020</p>
          </div>
        </div>

        {/* Informações Pessoais */}
        <div className="mb-6">
          <h3 className="text-xs font-bold uppercase tracking-wider bg-gray-100 px-3 py-1.5 border-l-4 border-cyan-600 text-gray-800 mb-3">1. Dados do Afiliado</h3>
          <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
            <div><strong>Nome Completo:</strong> <span className="text-gray-700">{user.nome}</span></div>
            <div><strong>Telefone/WhatsApp:</strong> <span className="text-gray-700">{user.telefone}</span></div>
            <div><strong>CPF:</strong> <span className="text-gray-700 font-mono">{user.cpf}</span></div>
            <div><strong>Chave PIX:</strong> <span className="text-gray-700 font-mono">{user.pix}</span></div>
            <div><strong>E-mail:</strong> <span className="text-gray-700">{user.email}</span></div>
            <div><strong>Data de Nascimento:</strong> <span className="text-gray-700">{new Date(user.dataNascimento + "T12:00:00").toLocaleDateString("pt-BR")}</span></div>
          </div>
        </div>

        {/* Metadados de Aceite Legal */}
        <div className="mb-6">
          <h3 className="text-xs font-bold uppercase tracking-wider bg-gray-100 px-3 py-1.5 border-l-4 border-cyan-600 text-gray-800 mb-3">2. Logs Técnicos de Validação Jurídica</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div><strong>Nome Confirmado:</strong> <span className="text-gray-700">{user.assinaturaNome}</span></div>
              <div><strong>IP de Captura:</strong> <span className="text-cyan-700 font-mono">{user.ipAssinatura || user.ip || "Desconhecido"}</span></div>
              <div><strong>Data/Hora do Aceite:</strong> <span className="text-gray-700">{user.assinadoEm ? new Date(user.assinadoEm).toLocaleString("pt-BR") : "Não registrado"}</span></div>
              <div><strong>Validade:</strong> <span className="text-emerald-700 font-semibold">Assinatura Eletrônica Simples Válida</span></div>
              {geo && (
                <>
                  <div><strong>Localização:</strong> <span className="text-gray-700">{geo.city} - {geo.regionName}, {geo.country}</span></div>
                  <div><strong>Operadora:</strong> <span className="text-gray-700">{geo.isp}</span></div>
                  <div><strong>Dispositivo:</strong> <span className="text-gray-700">{geo.mobile ? "📱 Celular (mobile)" : "💻 Computador / Fixo"}</span></div>
                  <div><strong>Proxy/VPN:</strong> <span className={geo.proxy ? "text-rose-600 font-semibold" : "text-emerald-700"}>{geo.proxy ? "⚠️ SIM — Conexão suspeita" : "✅ Não detectado"}</span></div>
                  <div><strong>Coordenadas:</strong> <span className="text-gray-500 font-mono text-[10px]">{geo.lat}, {geo.lon}</span></div>
                </>
              )}
            </div>

            <div className="flex flex-col items-center justify-center bg-gray-50 border border-gray-200 rounded-lg p-3">
              <span className="text-[10px] text-gray-400 font-bold uppercase mb-1">Desenho da Assinatura:</span>
              {imgAssinatura ? (
                <div className="bg-slate-950 p-1 rounded border border-slate-800 w-44 h-14 flex items-center justify-center">
                  <img src={imgAssinatura} alt="Assinatura Desenho" className="max-h-12 object-contain" />
                </div>
              ) : (
                <span className="text-xs text-gray-400 italic">Sem assinatura desenhada</span>
              )}
            </div>
          </div>
        </div>

        {/* Termos Contratuais */}
        <div className="mb-8">
          <h3 className="text-xs font-bold uppercase tracking-wider bg-gray-100 px-3 py-1.5 border-l-4 border-cyan-600 text-gray-800 mb-2">3. Termos de Gestão e Parceria Aceitos</h3>
          <div className="border border-gray-300 rounded bg-gray-50/50 p-4 text-[10px] text-gray-600 leading-relaxed text-justify space-y-2">
            <p><strong>CLÁUSULA 1 - OBJETO:</strong> O titular autoriza Christian Silva Esmeris, a empresa Esmeris Milhas e a empresa MILHAS PLUS INTERMEDIACOES LTDA, inscrita no CNPJ sob o nº 64.095.056/0001-50, a realizar a gestão tecnológica das contas de milhagem (Livelo, Latam, Smiles, Azul) para fins exclusivos de otimização de ativos digitais (Art. 653 CC).</p>
            <p><strong>CLÁUSULA 2 - PROPRIEDADE:</strong> Fica expressamente ratificado que todos os pontos injetados na conta são de propriedade exclusiva dos investidores parceiros.</p>
            <p><strong>CLÁUSULA 3 - SUPORTE E SEGURANÇA:</strong> O titular compromete-se a fornecer os códigos de acesso seguro (2FA) e realizar biometria facial nos aplicativos das companhias sempre que o sistema de segurança das mesmas solicitar, garantindo a fluidez da operação.</p>
            <p><strong>CLÁUSULA 4 - REMUNERAÇÃO:</strong> Pela concessão do acesso, conformidade de dados e assinatura, o titular fará jus a uma bonificação de ativação única no valor de {brl(getTabelaComissao(user?.createdAt).conta)}, a ser creditada via PIX após a validação final do perfil no sistema.</p>
            <p><strong>CLÁUSULA 5 - ATENDIMENTO:</strong> O suporte e a operação referentes à gestão das contas ocorrerão exclusivamente de segunda a sábado.</p>
          </div>
        </div>

        {/* Quebra de página para impressão física */}
        <div className="page-break" />

        {/* Seção de Documentos de Identidade */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider bg-gray-100 px-3 py-1.5 border-l-4 border-cyan-600 text-gray-800 mb-6">4. Cópias dos Documentos e Selfie Enviadas</h3>
          
          <div className="space-y-8 flex flex-col items-center print:block">
            
            {/* Fotos de Identidade (Lado a Lado) */}
            <div className="grid grid-cols-2 gap-4 w-full print:block">
              <div className="flex flex-col items-center border border-gray-200 rounded-lg p-3 bg-gray-50 print:mb-4 print:block print:text-center print:page-break-inside-avoid">
                <span className="block text-[10px] text-gray-500 font-bold uppercase mb-2">Frente do Documento:</span>
                {imgFrente ? (
                  <img src={imgFrente} alt="Frente Documento" className="rounded border border-gray-300 print:mx-auto" style={{ maxHeight: "200px", objectFit: "contain", display: "inline-block" }} />
                ) : (
                  <div className="text-xs text-gray-400 italic py-10">Sem imagem</div>
                )}
              </div>

              <div className="flex flex-col items-center border border-gray-200 rounded-lg p-3 bg-gray-50 print:mb-4 print:block print:text-center print:page-break-inside-avoid">
                <span className="block text-[10px] text-gray-500 font-bold uppercase mb-2">Verso do Documento:</span>
                {imgVerso ? (
                  <img src={imgVerso} alt="Verso Documento" className="rounded border border-gray-300 print:mx-auto" style={{ maxHeight: "200px", objectFit: "contain", display: "inline-block" }} />
                ) : (
                  <div className="text-xs text-gray-400 italic py-10">Sem imagem</div>
                )}
              </div>
            </div>

            {/* Selfie (Abaixo) */}
            <div className="flex flex-col items-center border border-gray-200 rounded-lg p-3 bg-gray-50 w-full max-w-md print:max-w-full print:block print:text-center print:page-break-inside-avoid mx-auto">
              <span className="block text-[10px] text-gray-500 font-bold uppercase mb-2">Selfie segurando o Documento:</span>
              {imgSelfie ? (
                <img src={imgSelfie} alt="Selfie Cliente" className="rounded border border-gray-300 print:mx-auto" style={{ maxHeight: "300px", objectFit: "contain", display: "inline-block" }} />
              ) : (
                <div className="text-xs text-gray-400 italic py-10">Sem selfie</div>
              )}
            </div>

          </div>
        </div>

        {/* Rodapé Jurídico */}
        <div className="border-t border-gray-300 pt-3 mt-8 text-center text-[9px] text-gray-400">
          Documento gerado pelo sistema Esmeris Milhas em {new Date().toLocaleString("pt-BR")}. Contrato assinado nos termos do Art. 10 da MP nº 2.200-2/2001 e da Lei nº 14.063/2020.
        </div>

      </div>

      {/* Estilos adicionais para controle de impressão */}
      <style jsx global>{`
        @media print {
          body {
            background-color: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          .print-document {
            box-shadow: none !important;
            border: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            max-w-full !important;
          }
          .page-break {
            page-break-before: always !important;
            break-before: page !important;
            height: 0 !important;
          }
          img {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
}



export default function ImprimirContratoPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-950 text-slate-300 flex flex-col items-center justify-center p-4">
        <p className="font-semibold">Iniciando módulo de impressão...</p>
      </div>
    }>
      <ContratoPrintComponent />
    </Suspense>
  );
}
