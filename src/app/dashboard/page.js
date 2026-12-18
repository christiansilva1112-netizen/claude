"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import ChatWidget from "@/components/ChatWidget";
import { VALOR_CONTA, VALOR_INDICACAO, getTabelaComissao, brl } from "@/lib/commission";

export default function Dashboard() {
  const [usuarioCpf, setUsuarioCpf] = useState("");
  const [user, setUser] = useState(null);
  const [indicados, setIndicados] = useState([]);
  const [financeiro, setFinanceiro] = useState({
    bonusAtivacao: 0.0,
    quantidadeIndicados: 0,
    quantidadeAprovados: 0,
    valorIndicacoes: 0.0,
    saldoTotal: 0.0,
  });
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [avisoPagamento, setAvisoPagamento] = useState("");
  const [batchAviso, setBatchAviso] = useState("");
  const [whatsappGrupoLink, setWhatsappGrupoLink] = useState("");

  // Pull-to-refresh
  const [isPulling, setIsPulling] = useState(false);
  const [pullY, setPullY] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const touchStartY = useRef(0);
  const PULL_THRESHOLD = 70;

  const [mostrarFormCorrecao, setMostrarFormCorrecao] = useState(false);
  const [salvandoCorrecao, setSalvandoCorrecao] = useState(false);

  // Minha Conta & PIX
  const [mostrarMinhaConta, setMostrarMinhaConta] = useState(false);
  const [novoPix, setNovoPix] = useState("");
  const [salvandoPix, setSalvandoPix] = useState(false);
  const [mensagemPix, setMensagemPix] = useState({ tipo: "", texto: "" });
  
  // Saque Automático PIX
  const [sacando, setSacando] = useState(false);
  const [saqueMensagem, setSaqueMensagem] = useState({ tipo: "", texto: "" });
  // Modal de saque em 2 etapas
  const [mostrarModalSaque, setMostrarModalSaque] = useState(false);
  const [etapaSaque, setEtapaSaque] = useState(1); // 1 = verificação, 2 = chave PIX
  const [saqueDataNasc, setSaqueDataNasc] = useState("");
  const [saqueChavePix, setSaqueChavePix] = useState("");
  const [saqueTipoChave, setSaqueTipoChave] = useState("CPF");
  const [erroVerificacao, setErroVerificacao] = useState("");

  const abrirMinhaConta = () => {
    setNovoPix(user?.pix || "");
    setMensagemPix({ tipo: "", texto: "" });
    setMostrarMinhaConta(true);
  };

  const handleSalvarPix = async (e) => {
    e.preventDefault();
    if (!novoPix.trim()) return;
    setSalvandoPix(true);
    setMensagemPix({ tipo: "", texto: "" });
    try {
      const res = await fetch("/api/user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cpf: usuarioCpf,
          pix: novoPix.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar chave PIX.");
      setUser(prev => ({ ...prev, pix: novoPix.trim() }));
      setMensagemPix({ tipo: "sucesso", texto: "Chave PIX atualizada com sucesso! Seus pagamentos e o painel Admin já estão sincronizados." });
      setTimeout(() => setMensagemPix({ tipo: "", texto: "" }), 5000);
    } catch (err) {
      setMensagemPix({ tipo: "erro", texto: err.message });
    } finally {
      setSalvandoPix(false);
    }
  };

  // Campos de Correção
  const [corrNome, setCorrNome] = useState("");
  const [corrEmail, setCorrEmail] = useState("");
  const [corrTelefone, setCorrTelefone] = useState("");
  const [corrPix, setCorrPix] = useState("");
  const [corrLiveloEmail, setCorrLiveloEmail] = useState("");
  const [corrLiveloSenha, setCorrLiveloSenha] = useState("");
  const [corrSmilesEmail, setCorrSmilesEmail] = useState("");
  const [corrSmilesSenha, setCorrSmilesSenha] = useState("");
  const [corrDocFrente, setCorrDocFrente] = useState("");
  const [corrDocVerso, setCorrDocVerso] = useState("");
  const [corrSelfie, setCorrSelfie] = useState("");
  const [corrPrintLivelo, setCorrPrintLivelo] = useState("");
  
  const [printLivelo, setPrintLivelo] = useState("");
  const [enviandoPrint, setEnviandoPrint] = useState(false);
  const [printEnviado, setPrintEnviado] = useState(false);

  // Comprime imagem antes de salvar (evita estouro de limite)
  const comprimirImagem = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxSize = 800;
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            if (width > height) { height = Math.round((height * maxSize) / width); width = maxSize; }
            else { width = Math.round((width * maxSize) / height); height = maxSize; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width; canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.7));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (e, setter) => {
    const file = e.target.files[0];
    if (!file) return;
    const compressed = await comprimirImagem(file);
    setter(compressed);
  };

  const handlePrintUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setEnviandoPrint(true);
    try {
      const compressed = await comprimirImagem(file);
      setPrintLivelo(compressed);
      
      if (!usuarioCpf) {
        throw new Error("CPF não encontrado.");
      }
      
      const res = await fetch("/api/user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cpf: usuarioCpf,
          printLiveloTelefone: compressed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar comprovante.");
      setPrintEnviado(true);
      alert("Print de alteração enviado com sucesso!");
    } catch (err) {
      alert("Erro ao enviar print: " + err.message);
    } finally {
      setEnviandoPrint(false);
    }
  };

  const extrairPendenciaDescricao = (motivo) => {
    if (!motivo) return "";
    return motivo.replace(/^\[PENDENCIAS: [^\]]+\]\s*/, "");
  };

  const verificarSeCampoPendente = (campo) => {
    if (!user?.motivoPendencia) return true;
    const regex = /^\[PENDENCIAS: ([^\]]+)\]/;
    const match = user.motivoPendencia.match(regex);
    if (!match) return true;
    const pendencias = match[1].split(",");
    return pendencias.includes(campo);
  };

  const handleEnviarCorrecao = async (e) => {
    e.preventDefault();
    setSalvandoCorrecao(true);
    try {


      if (verificarSeCampoPendente("semContaSmiles")) {
        const senha = (corrSmilesSenha || user?.smilesSenha || "").trim();
        if (!senha) {
          alert("Por favor, digite a sua senha de 4 números da Smiles.");
          setSalvandoCorrecao(false);
          return;
        }
        if (!/^\d{4}$/.test(senha)) {
          alert("A senha da Smiles deve conter exatamente 4 números (ex: 1234).");
          setSalvandoCorrecao(false);
          return;
        }
      }

      const payload = {
        cpf: usuarioCpf,
        nome: verificarSeCampoPendente("nome") ? (corrNome || user?.nome) : user?.nome,
        email: verificarSeCampoPendente("email") ? (corrEmail || user?.email) : user?.email,
        telefone: verificarSeCampoPendente("telefone") ? (corrTelefone || user?.telefone) : user?.telefone,
        pix: verificarSeCampoPendente("pix") ? (corrPix || user?.pix) : user?.pix,
        liveloEmail: verificarSeCampoPendente("liveloCredenciais") ? (corrLiveloEmail || user?.liveloEmail) : user?.liveloEmail,
        liveloSenha: verificarSeCampoPendente("liveloCredenciais") ? (corrLiveloSenha || user?.liveloSenha) : user?.liveloSenha,
        smilesEmail: verificarSeCampoPendente("semContaSmiles") ? (corrSmilesEmail || user?.smilesEmail || user?.cpf) : user?.smilesEmail,
        smilesSenha: verificarSeCampoPendente("semContaSmiles") ? (corrSmilesSenha || user?.smilesSenha) : user?.smilesSenha,
        docFrente: verificarSeCampoPendente("docFrente") ? (corrDocFrente || user?.docFrente) : user?.docFrente,
        docVerso: verificarSeCampoPendente("docVerso") ? (corrDocVerso || user?.docVerso) : user?.docVerso,
        selfie: verificarSeCampoPendente("selfie") ? (corrSelfie || user?.selfie) : user?.selfie,
        printLiveloTelefone: verificarSeCampoPendente("printLiveloTelefone") ? (corrPrintLivelo || user?.printLiveloTelefone) : user?.printLiveloTelefone,
      };

      const res = await fetch("/api/user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao reenviar dados para análise.");
      }

      alert("Cadastro corrigido e reenviado para análise com sucesso!");
      setMostrarFormCorrecao(false);
      fetchDashboardData(usuarioCpf);
    } catch (error) {
      alert(error.message);
    } finally {
      setSalvandoCorrecao(false);
    }
  };

  useEffect(() => {
    const cpf = sessionStorage.getItem("usuario_cpf") || "";
    setUsuarioCpf(cpf);

    if (cpf) {
      fetchDashboardData(cpf);
    } else {
      setLoading(false);
      setErro("CPF não encontrado na sessão. Faça login novamente.");
    }
  }, []);

  const fetchDashboardData = async (cpf) => {
    setLoading(true);
    setErro("");
    try {
      const res = await fetch(`/api/user?cpf=${encodeURIComponent(cpf)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao carregar dados do painel.");
      }
      setUser(data.user);
      setIndicados(data.indicados);
      setFinanceiro(data.financeiro);
      setAvisoPagamento(data.aviso || "");
      setBatchAviso(data.batchAviso || "");
      setWhatsappGrupoLink(data.groupLink || "");
    } catch (error) {
      console.error(error);
      setErro(error.message);
    } finally {
      setLoading(false);
    }
  };

  const abrirModalSaque = () => {
    if ((financeiro?.saldoLiberadoSaque || 0) < 10) {
      setSaqueMensagem({ tipo: "erro", texto: "Você não possui o valor mínimo de R$ 10 liberado para saque." });
      return;
    }
    setSaqueDataNasc("");
    setSaqueChavePix("");
    setSaqueTipoChave("CPF");
    setErroVerificacao("");
    setEtapaSaque(1);
    setMostrarModalSaque(true);
  };

  const handleSaque = async () => {
    if (!saqueChavePix.trim()) {
      setErroVerificacao("Informe sua chave PIX.");
      return;
    }
    setSacando(true);
    setErroVerificacao("");
    try {
      const res = await fetch("/api/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cpf: user.cpf,
          dataNascimento: saqueDataNasc,
          chavePix: saqueChavePix.trim(),
          tipoChavePix: saqueTipoChave,
        }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Falha ao solicitar saque");

      setMostrarModalSaque(false);
      setSaqueMensagem({ tipo: "sucesso", texto: "✅ PIX enviado! O valor será depositado em breve." });
      fetchDashboardData(user.cpf);
      setTimeout(() => setSaqueMensagem({ tipo: "", texto: "" }), 8000);

    } catch (err) {
      setErroVerificacao(err.message);
    } finally {
      setSacando(false);
    }
  };

  // Atualiza dados silenciosamente (sem tela de loading completo)
  const silentRefresh = useCallback(async (cpf) => {
    if (!cpf) return;
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/user?cpf=${encodeURIComponent(cpf)}`);
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        setIndicados(data.indicados);
        setFinanceiro(data.financeiro);
        setAvisoPagamento(data.aviso || "");
        setWhatsappGrupoLink(data.groupLink || "");
      }
    } catch (err) {
      console.error("[Pull Refresh]", err);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const handleTouchStart = useCallback((e) => {
    if (window.scrollY === 0) touchStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchMove = useCallback((e) => {
    if (touchStartY.current === 0) return;
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0 && window.scrollY === 0) {
      setIsPulling(true);
      setPullY(Math.min(delta, PULL_THRESHOLD + 20));
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (pullY >= PULL_THRESHOLD) silentRefresh(usuarioCpf);
    setIsPulling(false);
    setPullY(0);
    touchStartY.current = 0;
  }, [pullY, usuarioCpf, silentRefresh]);

  const cpfMasked = usuarioCpf
    ? usuarioCpf.replace(/(\d{3})\.\d{3}\.\d{3}-(\d{2})/, "$1.***.***-$2")
    : "Usuário";

  const userCod = user?.id || (usuarioCpf ? usuarioCpf.replace(/\D/g, "") : "00000000000");

  const getReferralLink = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://esmerismilhas.com";
    return `${origin}/cadastro?ref=${userCod}`;
  };

  const copyLink = () => {
    navigator.clipboard.writeText(getReferralLink());
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 3000);
  };

  const shareWhatsApp = () => {
    const link = getReferralLink();
    const text = encodeURIComponent(
`Opa, tudo bem? Estou participando de um sistema de parceria para emissão de passagens e eles estão pagando ${brl(VALOR_CONTA)} para quem liberar o acesso da conta Livelo.

É um processo bem rápido e 100% seguro. A única regra importante é: a sua conta nunca pode ter sido cedida ou 'alugada' para outra agência antes, nem na Livelo e nem na Smiles (pois trabalhamos com esses dois sistemas).

Além dos ${brl(VALOR_CONTA)} pelo seu cadastro, você também ganha ${brl(VALOR_INDICACAO)} extras por cada pessoa que indicar!

Para garantir seu bônus e já pegar o seu próprio link de indicação, clica aqui embaixo e faz o seu cadastro rápido:
👉 ${link}`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const getSupportLink = () => {
    const nome = user?.nome || "";
    const text = encodeURIComponent(
      `Olá! Meu nome é ${nome}, fiz minha inscrição e estou com alguma dúvida.`
    );
    return `https://wa.me/5548992002570?text=${text}`;
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "APROVADO":
        return (
          <span className="flex items-center gap-1.5 text-emerald-400 font-bold px-3 py-1 bg-emerald-500/10 rounded-full text-xs border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            VERIFICADA
          </span>
        );
      case "PENDENCIA":
        return (
          <span className="flex items-center gap-1.5 text-orange-400 font-bold px-3 py-1 bg-orange-500/10 rounded-full text-xs border border-orange-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
            PENDÊNCIA
          </span>
        );
      case "REJEITADO":
        return (
          <span className="flex items-center gap-1.5 text-rose-400 font-bold px-3 py-1 bg-rose-500/10 rounded-full text-xs border border-rose-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            REJEITADA
          </span>
        );
      case "PENDENTE":
      default:
        return (
          <span className="flex items-center gap-1.5 text-amber-400 font-bold px-3 py-1 bg-amber-500/10 rounded-full text-xs border border-amber-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            EM ANÁLISE
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden bg-slate-950">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-cyan-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="text-center z-10">
          <svg className="w-16 h-16 animate-spin text-cyan-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="text-slate-300 font-bold text-lg">Carregando seus dados...</p>
        </div>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden bg-slate-950">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-cyan-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="glass max-w-md w-full p-8 text-center z-10 border border-red-500/20 rounded-3xl">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Erro ao acessar painel</h2>
          <p className="text-slate-400 text-sm mb-6">{erro}</p>
          <Link href="/minha-area">
            <button className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-all border border-slate-600">
              Ir para Login
            </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center p-4 md:p-8 relative overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      <div
        className="fixed top-0 left-0 right-0 z-50 flex justify-center pointer-events-none transition-all duration-200"
        style={{
          transform: `translateY(${isPulling ? Math.min(pullY - 40, 40) : isRefreshing ? 16 : -60}px)`,
          opacity: isPulling || isRefreshing ? 1 : 0,
        }}
      >
        <div className="bg-slate-800 border border-cyan-500/30 rounded-full p-2 shadow-lg shadow-cyan-500/20">
          <svg
            className={`w-6 h-6 text-cyan-400 ${isRefreshing ? "animate-spin" : ""}`}
            style={{
              transform: isPulling && !isRefreshing
                ? `rotate(${Math.min((pullY / PULL_THRESHOLD) * 360, 360)}deg)`
                : undefined,
              transition: isRefreshing ? undefined : "transform 0.1s",
            }}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </div>
      </div>
      
      {/* Background Effects */}
      <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-cyan-600/10 rounded-full blur-[120px] pointer-events-none" />
      
      {/* Navbar Superior */}
      <div className="w-full max-w-5xl flex justify-between items-center mb-10 px-4 py-4 glass rounded-2xl z-10">
        <div className="flex items-center gap-3">
          <Logo className="w-10 h-10" />
          <div className="hidden sm:flex flex-col">
            <span className="text-xl font-bold tracking-widest text-slate-200 leading-tight">ESMERIS</span>
            <span className="text-xs font-semibold tracking-[0.25em] text-cyan-400 leading-tight">MILHAS</span>
          </div>
        </div>
        
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={abrirMinhaConta}
            className="flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-pink-600/20 to-cyan-600/20 hover:from-pink-600/40 hover:to-cyan-600/40 border border-pink-500/40 rounded-xl text-xs sm:text-sm font-bold text-white transition-all shadow-md active:scale-95"
            title="Ver meus dados e alterar chave PIX"
          >
            <svg className="w-4 h-4 text-pink-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Minha Conta
          </button>
          <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-slate-800/80 rounded-full border border-slate-700">
            <div className="w-2 h-2 rounded-full bg-cyan-500" />
            <span className="text-sm font-medium text-slate-300 font-mono">{cpfMasked}</span>
          </div>
          <Link href="/minha-area" onClick={() => { sessionStorage.clear(); }}>
            <span className="text-xs sm:text-sm font-bold text-slate-400 hover:text-white cursor-pointer px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors">Sair</span>
          </Link>
        </div>
      </div>

      {/* ===== LINK DE INDICAÇÃO ===== */}
      {user?.linkLiberado && (
        <div className="w-full max-w-5xl z-10 mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="glass p-6 sm:p-8 rounded-3xl border border-cyan-500/30 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-600/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
            
            <p className="text-emerald-400 font-bold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Conta verificada e aprovada!
            </p>

            <h2 className="text-2xl font-black text-white mb-2">Seu Link de Indicação</h2>
            <p className="text-sm text-slate-400 mb-6 max-w-2xl">
              Compartilhe este link com seus amigos e contatos. Para cada pessoa que se cadastrar através do seu link e for aprovada, você receberá <strong>{brl(VALOR_INDICACAO)}</strong>!
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 sm:py-0 flex items-center overflow-hidden">
                <span className="text-cyan-400 font-mono text-sm sm:text-base truncate select-all">{getReferralLink()}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={copyLink}
                  className="flex-1 sm:flex-none px-6 py-3.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  {linkCopied ? "Copiado!" : "Copiar Link"}
                </button>
                <button
                  onClick={shareWhatsApp}
                  className="px-6 py-3.5 bg-[#25D366] hover:bg-[#128C7E] text-white font-bold rounded-xl transition-all flex items-center justify-center"
                  title="Compartilhar no WhatsApp"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 00-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== BANNER DE AGUARDANDO ANÁLISE / LIVELO PHONE CHANGE ===== */}
      {user?.status === "PENDENTE" && (
        <div className="w-full max-w-5xl z-10 mb-6 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-cyan-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <svg className="w-6 h-6 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-cyan-400 font-bold text-lg mb-1">⏳ Seu cadastro está em análise</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Dentro de <strong>48 horas</strong> será feita uma análise para verificar se o telefone da Livelo já está atualizado no seu cadastro.<br/>
                  Após a confirmação da alteração do telefone, o seu cadastro será liberado.
                </p>
              </div>
            </div>

            {/* Instruções para mudar telefone Livelo */}
            {printEnviado || user?.printLiveloTelefone ? (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-5 text-center text-emerald-400 font-bold text-sm">
                ✓ Comprovante recebido! Aguarde nossa análise.
              </div>
            ) : (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">📲</span>
                <h4 className="text-xs font-black text-cyan-300 uppercase tracking-widest">Ação Necessária: Alterar Telefone na Livelo</h4>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Para podermos aprovar o seu bônus de <strong>{brl(getTabelaComissao(user?.createdAt).conta)}</strong> e agilizar a validação, altere o telefone cadastrado na sua conta <strong>Livelo</strong> para o nosso número comercial de suporte.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-slate-950/40 p-3 rounded-lg border border-slate-800/80">
                <div>
                  <p className="text-[10px] text-slate-500 font-bold uppercase">Número de suporte comercial:</p>
                  <p className="text-sm font-mono font-bold text-white">48992002570</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText("48992002570");
                    alert("Número copiado com sucesso!");
                  }}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer text-center"
                >
                  Copiar Número
                </button>
              </div>

              <div className="text-[11px] text-slate-400 space-y-1.5 pl-1.5 border-l-2 border-slate-700/60 pb-2 border-b border-slate-800/80">
                <p>1. Acesse o aplicativo ou site da <strong>Livelo</strong>.</p>
                <p>2. Vá em <strong>Menu &gt; Dados Cadastrais / Perfil</strong>.</p>
                <p>3. Altere o celular principal para: <strong className="text-white">48 99200-2570</strong>.</p>
                <p>4. Confirme a alteração digitando o código enviado por e-mail ou SMS.</p>
              </div>

              {/* Upload do Print */}
              <div className="pt-2">
                <p className="text-xs text-slate-300 font-bold mb-2">📸 Envie o print/comprovante da alteração:</p>
                
                <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                  printEnviado || user?.printLiveloTelefone ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700 hover:border-cyan-500/50 bg-slate-900/40"
                }`}>
                  {enviandoPrint ? (
                    <div className="text-center">
                      <svg className="w-8 h-8 animate-spin text-cyan-500 mx-auto mb-2" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      <p className="text-[10px] text-slate-400">Enviando print...</p>
                    </div>
                  ) : (printEnviado || user?.printLiveloTelefone) ? (
                    <div className="text-center text-emerald-400 font-bold text-xs flex flex-col items-center gap-1">
                      <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                      Comprovante Enviado com Sucesso!
                    </div>
                  ) : printLivelo ? (
                    <img src={printLivelo} className="h-full w-full object-contain rounded-xl p-1" alt="Print Livelo" />
                  ) : (
                    <div className="text-center px-4">
                      <span className="text-slate-400 text-xs">Clique para selecionar e enviar o print da tela da Livelo</span>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    disabled={enviandoPrint || printEnviado || !!user?.printLiveloTelefone}
                    onChange={handlePrintUpload} 
                  />
                </label>
              </div>
            </div>
            )}
          </div>
        </div>
      )}

      {/* ===== BANNER DE PENDÊNCIA ===== */}
      {user?.status === "PENDENCIA" && (
        <div className="w-full max-w-5xl z-10 mb-2">
          <div className="bg-orange-500/10 border border-orange-500/40 rounded-2xl p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-orange-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <svg className="w-6 h-6 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-orange-400 font-bold text-lg mb-1">⚠️ Seu cadastro possui uma pendência</h3>
                {user?.motivoPendencia && (
                  <div className="bg-orange-950/40 border border-orange-500/20 rounded-xl p-4 mb-4">
                    <p className="text-xs text-orange-400 font-bold uppercase tracking-wider mb-1">Motivo informado pela equipe:</p>
                    <p className="text-white font-medium">{extrairPendenciaDescricao(user.motivoPendencia)}</p>
                  </div>
                )}
                <p className="text-slate-300 text-sm mb-4">Por favor, corrija as informações abaixo e reenvie para nova análise.</p>
                <button
                  onClick={() => setMostrarFormCorrecao(!mostrarFormCorrecao)}
                  className="px-6 py-3 bg-orange-500 hover:bg-orange-400 text-white font-bold rounded-xl transition-all text-sm"
                >
                  {mostrarFormCorrecao ? "Fechar Formulário" : "✏️ Corrigir e Reenviar"}
                </button>
              </div>
            </div>

            {/* Formulário de Correção */}
            {mostrarFormCorrecao && (
              <form onSubmit={handleEnviarCorrecao} className="mt-6 border-t border-orange-500/20 pt-6 space-y-5">
                <p className="text-sm text-orange-300 font-semibold">Os campos corretos foram bloqueados. Corrija apenas os sinalizados abaixo:</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center justify-between">
                      <span>Nome Completo</span>
                      {!verificarSeCampoPendente("nome") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <input type="text" placeholder={user?.nome || "Seu nome"} value={corrNome} onChange={e => setCorrNome(e.target.value)}
                      disabled={!verificarSeCampoPendente("nome")}
                      className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center justify-between">
                      <span>E-mail</span>
                      {!verificarSeCampoPendente("email") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <input type="email" placeholder={user?.email || "seu@email.com"} value={corrEmail} onChange={e => setCorrEmail(e.target.value)}
                      disabled={!verificarSeCampoPendente("email")}
                      className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center justify-between">
                      <span>WhatsApp</span>
                      {!verificarSeCampoPendente("telefone") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <input type="tel" placeholder={user?.telefone || "(00) 00000-0000"} value={corrTelefone} onChange={e => setCorrTelefone(e.target.value)}
                      disabled={!verificarSeCampoPendente("telefone")}
                      className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center justify-between">
                      <span>Chave PIX</span>
                      {!verificarSeCampoPendente("pix") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <input type="text" placeholder={user?.pix || "Sua chave PIX"} value={corrPix} onChange={e => setCorrPix(e.target.value)}
                      disabled={!verificarSeCampoPendente("pix")}
                      className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center justify-between">
                      <span>CPF Livelo</span>
                      {!verificarSeCampoPendente("liveloCredenciais") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <input type="text" placeholder="000.000.000-00" value={corrLiveloEmail} onChange={e => setCorrLiveloEmail(e.target.value)}
                      disabled={!verificarSeCampoPendente("liveloCredenciais")}
                      className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center justify-between">
                      <span>Senha Livelo</span>
                      {!verificarSeCampoPendente("liveloCredenciais") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <input type="password" placeholder="Senha da Livelo" value={corrLiveloSenha} onChange={e => setCorrLiveloSenha(e.target.value)}
                      disabled={!verificarSeCampoPendente("liveloCredenciais")}
                      className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm" />
                  </div>
                </div>

                {/* ===== CONTA SMILES / GOL ===== */}
                <div className={`p-4 rounded-xl border transition-all ${
                  verificarSeCampoPendente("semContaSmiles")
                    ? "bg-orange-950/40 border-orange-500/40 shadow-lg shadow-orange-500/10"
                    : "bg-slate-900/40 border-slate-800"
                }`}>
                  <div className="flex items-center justify-between border-b border-orange-500/20 pb-3 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">✈️</span>
                      <div>
                        <h4 className="font-bold text-orange-400 text-sm">Conta Smiles / GOL</h4>
                        <p className="text-[11px] text-slate-400">Login e senha de 4 dígitos para emissão</p>
                      </div>
                    </div>
                    {!verificarSeCampoPendente("semContaSmiles") ? (
                      <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 flex items-center gap-1">
                        ✓ Verificado
                      </span>
                    ) : (
                      <span className="text-[10px] text-orange-400 font-bold bg-orange-500/10 px-2.5 py-1 rounded-lg border border-orange-500/20 animate-pulse">
                        ⚠️ Correção Necessária
                      </span>
                    )}
                  </div>

                  {/* Caixa de Instrução Oficial de Redefinição de Senha */}
                  {verificarSeCampoPendente("semContaSmiles") && (
                    <div className="bg-slate-950/80 border border-amber-500/30 rounded-xl p-3.5 text-xs text-slate-300 space-y-2 mb-4">
                      <p className="font-bold text-amber-400 flex items-center gap-1.5 text-xs">
                        <span>💡</span> Instruções caso não saiba o acesso ou não tenha a senha Smiles:
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-slate-300 leading-relaxed pl-1">
                        <li>Acesse o site oficial: <a href="https://www.smiles.com.br" target="_blank" rel="noopener noreferrer" className="text-orange-400 font-bold underline hover:text-orange-300">www.smiles.com.br</a></li>
                        <li>Vá na opção <strong>"Acessar minha conta"</strong> no topo da página.</li>
                        <li>Digite o seu <strong>CPF</strong> e clique em <strong>"Esqueci minha senha"</strong>.</li>
                        <li>Atualize seu cadastro e crie uma senha numérica de <strong>4 dígitos (4 números)</strong>.</li>
                        <li>Após acessar sua conta, vá em <strong>"Meus dados"</strong> e altere o <strong>telefone da conta Smiles</strong> para: <span className="text-orange-400 font-extrabold text-sm select-all bg-orange-500/10 px-2 py-0.5 rounded-lg border border-orange-500/20">(48) 98840-3292</span></li>
                        <li>Depois de redefinir e alterar o telefone, informe seu CPF e sua <strong>senha de 4 números</strong> abaixo:</li>
                      </ol>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                        <span>Login Smiles (CPF)</span>
                        {!verificarSeCampoPendente("semContaSmiles") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                      </label>
                      <input
                        type="text"
                        placeholder={user?.cpf || "000.000.000-00"}
                        value={corrSmilesEmail || user?.smilesEmail || user?.cpf || ""}
                        onChange={e => setCorrSmilesEmail(e.target.value)}
                        disabled={!verificarSeCampoPendente("semContaSmiles")}
                        className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                        <span>Senha Smiles (4 dígitos / números)</span>
                        {!verificarSeCampoPendente("semContaSmiles") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        pattern="[0-9]*"
                        inputMode="numeric"
                        placeholder="Ex: 1234 (4 números)"
                        value={corrSmilesSenha || (!verificarSeCampoPendente("semContaSmiles") && user?.smilesSenha ? user.smilesSenha : "")}
                        onChange={e => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setCorrSmilesSenha(val);
                        }}
                        disabled={!verificarSeCampoPendente("semContaSmiles")}
                        className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600/50 rounded-xl text-white focus:outline-none focus:border-orange-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm font-mono tracking-widest"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">A senha da Smiles é composta exclusivamente por 4 números.</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center justify-between">
                      <span>📄 Documento (Frente)</span>
                      {!verificarSeCampoPendente("docFrente") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                      corrDocFrente ? "border-orange-400 bg-orange-500/10" : "border-slate-600 hover:border-orange-400/50 bg-slate-900/60"
                    } ${!verificarSeCampoPendente("docFrente") ? "opacity-40 cursor-not-allowed pointer-events-none" : ""}`}>
                      {corrDocFrente || user?.docFrente ? (
                        <img src={corrDocFrente || user?.docFrente} className="h-full w-full object-contain rounded-xl p-1" alt="Doc Frente" />
                      ) : (
                        <span className="text-slate-400 text-xs text-center px-2">Clique para enviar<br/>frente do documento</span>
                      )}
                      {verificarSeCampoPendente("docFrente") && (
                        <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, setCorrDocFrente)} />
                      )}
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center justify-between">
                      <span>📄 Documento (Verso)</span>
                      {!verificarSeCampoPendente("docVerso") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                      corrDocVerso ? "border-orange-400 bg-orange-500/10" : "border-slate-600 hover:border-orange-400/50 bg-slate-900/60"
                    } ${!verificarSeCampoPendente("docVerso") ? "opacity-40 cursor-not-allowed pointer-events-none" : ""}`}>
                      {corrDocVerso || user?.docVerso ? (
                        <img src={corrDocVerso || user?.docVerso} className="h-full w-full object-contain rounded-xl p-1" alt="Doc Verso" />
                      ) : (
                        <span className="text-slate-400 text-xs text-center px-2">Clique para enviar<br/>verso do documento</span>
                      )}
                      {verificarSeCampoPendente("docVerso") && (
                        <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, setCorrDocVerso)} />
                      )}
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center justify-between">
                      <span>🤳 Selfie com Documento</span>
                      {!verificarSeCampoPendente("selfie") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                      corrSelfie ? "border-orange-400 bg-orange-500/10" : "border-slate-600 hover:border-orange-400/50 bg-slate-900/60"
                    } ${!verificarSeCampoPendente("selfie") ? "opacity-40 cursor-not-allowed pointer-events-none" : ""}`}>
                      {corrSelfie || user?.selfie ? (
                        <img src={corrSelfie || user?.selfie} className="h-full w-full object-contain rounded-xl p-1" alt="Selfie" />
                      ) : (
                        <span className="text-slate-400 text-xs text-center px-2">Clique para enviar<br/>selfie com documento</span>
                      )}
                      {verificarSeCampoPendente("selfie") && (
                        <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, setCorrSelfie)} />
                      )}
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center justify-between">
                      <span>📸 Print Livelo</span>
                      {!verificarSeCampoPendente("printLiveloTelefone") && <span className="text-[10px] text-emerald-400 font-bold">✓ Verificado</span>}
                    </label>
                    <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                      corrPrintLivelo ? "border-orange-400 bg-orange-500/10" : "border-slate-600 hover:border-orange-400/50 bg-slate-900/60"
                    } ${!verificarSeCampoPendente("printLiveloTelefone") ? "opacity-40 cursor-not-allowed pointer-events-none" : ""}`}>
                      {corrPrintLivelo || user?.printLiveloTelefone ? (
                        <img src={corrPrintLivelo || user?.printLiveloTelefone} className="h-full w-full object-contain rounded-xl p-1" alt="Print Livelo" />
                      ) : (
                        <span className="text-slate-400 text-xs text-center px-2">Clique para enviar<br/>print da Livelo</span>
                      )}
                      {verificarSeCampoPendente("printLiveloTelefone") && (
                        <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, setCorrPrintLivelo)} />
                      )}
                    </label>
                  </div>
                </div>


                <button
                  type="submit"
                  disabled={salvandoCorrecao}
                  className="w-full py-4 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 disabled:opacity-50 text-white font-bold rounded-xl transition-all text-lg shadow-lg shadow-orange-500/20"
                >
                  {salvandoCorrecao ? "Enviando..." : "📤 Enviar Correção para Análise"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ===== BANNER GRUPO DE AVISOS — visível logo no topo para mobile ===== */}
      {whatsappGrupoLink && (
        <a
          href={whatsappGrupoLink}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full max-w-5xl z-10 mb-2 flex items-center gap-4 px-5 py-4 rounded-2xl bg-gradient-to-r from-cyan-600/20 to-cyan-500/10 border border-cyan-500/30 hover:border-cyan-400/60 transition-all group shadow-lg shadow-cyan-500/10"
        >
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center text-xl flex-shrink-0 group-hover:scale-110 transition-transform">
            📢
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-bold text-sm leading-tight">Grupo Oficial de Avisos</p>
            <p className="text-cyan-300 text-xs truncate">Pagamentos, atualizações e comunicados importantes</p>
          </div>
          <span className="flex-shrink-0 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold rounded-xl text-xs transition-colors whitespace-nowrap">
            👉 Entrar
          </span>
        </a>
      )}

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-3 gap-8 z-10">
        
        {/* Coluna Esquerda: Saldo e Stats */}
        <div className="lg:col-span-1 space-y-8">
          
          {/* Card de Saldo Premium */}
          <div className="glass p-6 sm:p-8 bg-gradient-to-br from-slate-800 to-slate-900 border-t-4 border-t-cyan-500 rounded-3xl shadow-2xl relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-32 h-32 bg-cyan-500/10 rounded-full blur-xl" />
            
            <div className="flex justify-between items-center mb-6">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">A Receber</p>
              <svg className="w-6 h-6 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            
            <h2 className="text-5xl font-black text-cyan-400 mb-8 tracking-tight">
              <span className="text-2xl text-cyan-500 mr-1 opacity-80">R$</span>
              {financeiro?.saldoTotal?.toFixed(2).replace('.', ',')}
            </h2>

            
{financeiro?.batches?.filter(b => b.saldoRestante > 0).map((batch, index) => {
  const colors = [
    "from-purple-500/20 to-purple-600/10 border-purple-500/30 text-purple-400",
    "from-emerald-500/20 to-emerald-600/10 border-emerald-500/30 text-emerald-400",
    "from-blue-500/20 to-blue-600/10 border-blue-500/30 text-blue-400"
  ];
  const c = colors[index % colors.length];
  
  return (
    <div key={batch.batchId} className={`mb-4 p-4 bg-gradient-to-r ${c.split(" ").slice(0,2).join(" ")} border ${c.split(" ")[2]} rounded-2xl`}>
      <div className="flex justify-between items-center">
        <span className={`font-bold text-sm uppercase tracking-wider ${c.split(" ")[3]}`}>{batch.name}</span>
        <span className="font-black text-white">R$ {batch.saldoRestante.toFixed(2).replace('.', ',')}</span>
      </div>
      {batch.aviso && (
        <div className="mt-2 p-2 bg-black/20 rounded-lg border border-white/5 flex items-start gap-2">
          <span className="text-amber-400 text-xs mt-0.5">🔔</span>
          <p className="text-amber-300 text-[11px] font-medium leading-snug">
            {batch.aviso}
          </p>
        </div>
      )}
    </div>
  );
})}


            {/* MODAL DE SAQUE EM 2 ETAPAS */}
            {mostrarModalSaque && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
                <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 w-full max-w-sm shadow-2xl">
                  <div className="flex justify-between items-center mb-5">
                    <h3 className="text-lg font-black text-white">
                      {etapaSaque === 1 ? "🔐 Verificar Identidade" : "💳 Chave PIX"}
                    </h3>
                    <button onClick={() => setMostrarModalSaque(false)} className="text-slate-400 hover:text-white text-xl font-bold">✕</button>
                  </div>

                  {/* Etapa 1: Data de Nascimento */}
                  {etapaSaque === 1 && (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-400">Para sua segurança, confirme sua data de nascimento:</p>
                      <input
                        type="date"
                        value={saqueDataNasc}
                        onChange={e => setSaqueDataNasc(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-xl text-white focus:outline-none focus:border-cyan-500"
                      />
                      {erroVerificacao && (
                        <div className="bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl p-3 text-sm font-bold">
                          {erroVerificacao}
                        </div>
                      )}
                      <button
                        onClick={async () => {
                          if (!saqueDataNasc) { setErroVerificacao("Informe sua data de nascimento."); return; }
                          // Verificar no servidor
                          setErroVerificacao("");
                          try {
                            const res = await fetch(`/api/user?cpf=${encodeURIComponent(user.cpf)}`);
                            const data = await res.json();
                            const dataCad = data?.user?.dataNascimento?.replace(/\D/g, "") || "";
                            const dataInfo = saqueDataNasc?.replace(/\D/g, "") || "";
                            if (dataCad !== dataInfo) {
                              setErroVerificacao("Data de nascimento incorreta. Verifique e tente novamente.");
                            } else {
                              setEtapaSaque(2);
                            }
                          } catch {
                            setErroVerificacao("Erro ao verificar. Tente novamente.");
                          }
                        }}
                        className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-black rounded-xl transition-all"
                      >
                        Confirmar →
                      </button>
                    </div>
                  )}

                  {/* Etapa 2: Tipo e Chave PIX */}
                  {etapaSaque === 2 && (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-400">
                        Saque de <span className="text-emerald-400 font-black">R$ {(financeiro?.saldoLiberadoSaque || 0).toFixed(2).replace('.', ',')}</span>. Informe sua chave PIX:
                      </p>
                      {/* Seletor de tipo */}
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { valor: "CPF", icone: "📄", label: "CPF" },
                          { valor: "TELEFONE", icone: "📱", label: "Celular" },
                          { valor: "EMAIL", icone: "✉️", label: "E-mail" },
                          { valor: "ALEATORIA", icone: "🎲", label: "Aleatória" },
                        ].map(({ valor, icone, label }) => (
                          <button key={valor} type="button"
                            onClick={() => { setSaqueTipoChave(valor); setSaqueChavePix(""); }}
                            className={`py-2 px-1 rounded-xl text-xs font-bold border transition-all flex flex-col items-center gap-0.5 ${
                              saqueTipoChave === valor
                                ? "bg-cyan-500/20 border-cyan-500 text-cyan-400"
                                : "bg-slate-800 border-slate-600 text-slate-400 hover:border-cyan-600"
                            }`}
                          >
                            <span className="text-base">{icone}</span>{label}
                          </button>
                        ))}
                      </div>
                      <input
                        type={saqueTipoChave === "EMAIL" ? "email" : "text"}
                        placeholder={
                          saqueTipoChave === "CPF" ? "000.000.000-00" :
                          saqueTipoChave === "TELEFONE" ? "(48) 99999-9999" :
                          saqueTipoChave === "EMAIL" ? "seu@email.com" :
                          "Cole sua chave aleatória (UUID)"
                        }
                        value={saqueChavePix}
                        onChange={e => setSaqueChavePix(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-xl text-white focus:outline-none focus:border-cyan-500 text-sm"
                      />
                      {saqueTipoChave === "TELEFONE" && (
                        <p className="text-[11px] text-cyan-400/70">📱 O +55 será adicionado automaticamente.</p>
                      )}
                      {erroVerificacao && (
                        <div className="bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl p-3 text-sm font-bold">
                          {erroVerificacao}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <button onClick={() => setEtapaSaque(1)} className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-all">
                          ← Voltar
                        </button>
                        <button
                          onClick={handleSaque}
                          disabled={sacando}
                          className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-600 text-white font-black rounded-xl transition-all"
                        >
                          {sacando ? "Enviando..." : "Sacar PIX ✓"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* BOTÃO DE SAQUE AUTOMÁTICO */}
            <div className="mt-8 pt-6 border-t border-slate-700/50">
              {false && (
                <>
                  {financeiro?.saldoTotal > 0 && (financeiro?.saldoLiberadoSaque || 0) < 10 && (
                    <div className="mb-4 text-center text-amber-400 font-semibold text-xs px-3 py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                      Seu saldo atual está bloqueado. Aguarde a liberação do seu lote.
                    </div>
                  )}
                  
                  <button
                    onClick={abrirModalSaque}
                    disabled={sacando || (financeiro?.saldoLiberadoSaque || 0) < 10}
                    className="w-full py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 disabled:from-slate-600 disabled:to-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-black rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                  >
                    {(financeiro?.saldoLiberadoSaque || 0) >= 10 ? (
                      <>
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        SACAR R$ {(financeiro.saldoLiberadoSaque).toFixed(2).replace('.', ',')}
                      </>
                    ) : (
                      <>SAQUE BLOQUEADO</>
                    )}
                  </button>
                  
                  {saqueMensagem.texto && (
                    <div className={`mt-3 p-3 rounded-xl text-sm font-bold text-center ${
                      saqueMensagem.tipo === "sucesso" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"
                    }`}>
                      {saqueMensagem.texto}
                    </div>
                  )}
                </>
              )}

              {/* Extrato de Saques */}
              {user.saques && user.saques.length > 0 && (
                <div className="mt-6 pt-6 border-t border-slate-700/50">
                  <h4 className="text-sm font-bold text-slate-300 mb-3 flex items-center gap-2">
                    <span>🧾</span> Extrato de Saques (Comprovantes)
                  </h4>
                  <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar pr-2">
                    {user.saques.map(saque => (
                      <div key={saque.id} className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/50 hover:bg-slate-800/80 transition-colors">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="text-xs text-slate-400 font-mono font-medium">
                              {new Date(saque.createdAt).toLocaleDateString('pt-BR')} <span className="text-slate-500 text-[10px]">às {new Date(saque.createdAt).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              Chave: <span className="text-slate-400 font-mono">{saque.chavePix}</span>
                            </div>
                          </div>
                          <div className="text-right pl-2">
                            <div className="font-black text-emerald-400 text-sm">R$ {saque.valor.toFixed(2).replace('.', ',')}</div>
                            <div className={`text-[10px] font-black uppercase mt-1 px-2 py-0.5 rounded flex items-center justify-end gap-1 ${
                              saque.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 
                              saque.status === 'FAILED' ? 'bg-red-500/10 text-red-500 border border-red-500/20' : 
                              'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                            }`}>
                              {saque.status === 'COMPLETED' ? '✓ CONCLUÍDO' : 
                               saque.status === 'FAILED' ? '✕ FALHOU' : 
                               '⏳ PROCESSANDO'}
                            </div>
                          </div>
                        </div>
                        {/* Mostrar motivo do erro se FAILED */}
                        {saque.status === 'FAILED' && saque.erroMotivo && (
                          <div className="mt-2 text-[10px] bg-red-500/5 border border-red-500/10 rounded-lg px-2 py-1.5 text-red-400">
                            ⚠️ {saque.erroMotivo.length > 120 ? saque.erroMotivo.substring(0, 120) + '...' : saque.erroMotivo}
                            <span className="block text-slate-500 mt-0.5">Seu saldo não foi descontado. Tente novamente com a chave correta.</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Coluna Direita: Meus Cadastros */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass p-6 sm:p-8 rounded-3xl h-full flex flex-col border border-slate-700/50">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <span className="text-2xl">👥</span>
                Meus Indicados
              </h3>
              <div className="flex flex-wrap gap-2 text-[11px] sm:text-xs font-bold">
                <span className="text-emerald-400 bg-emerald-500/10 px-2.5 py-1.5 rounded-lg border border-emerald-500/20">
                  {indicados.filter(i => i.status === "APROVADO").length} Aprovados
                </span>
                <span className="text-amber-400 bg-amber-500/10 px-2.5 py-1.5 rounded-lg border border-amber-500/20">
                  {indicados.filter(i => i.status === "PENDENTE").length} Em Análise
                </span>
                <span className="text-orange-400 bg-orange-500/10 px-2.5 py-1.5 rounded-lg border border-orange-500/20">
                  {indicados.filter(i => i.status === "PENDENCIA").length} Com Pendência
                </span>
                <span className="text-cyan-400 bg-cyan-500/10 px-2.5 py-1.5 rounded-lg border border-cyan-500/20">
                  {indicados.length} Total
                </span>
              </div>
            </div>

            <div className="flex-1 min-h-[400px] bg-slate-900/50 rounded-2xl border border-slate-700/50 overflow-hidden flex flex-col">
              {indicados.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                  <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4 text-3xl">📭</div>
                  <p className="font-bold text-slate-300">Nenhum indicado ainda</p>
                  <p className="text-sm mt-1">Copie seu link acima e comece a indicar!</p>
                </div>
              ) : (
                <div className="overflow-x-auto flex-1 custom-scrollbar">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-800/80 sticky top-0 backdrop-blur-md z-10 shadow-md">
                      <tr>
                        <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Nome</th>
                        <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                        <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">Data</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {indicados.map((ind) => (
                        <tr key={ind.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-slate-200">{ind.nome}</div>
                            {ind.telefone && (
                              <a
                                href={`https://wa.me/55${ind.telefone.replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-[#25D366] hover:text-[#128C7E] mt-1 font-semibold transition-colors"
                                title="Chamar no WhatsApp"
                              >
                                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 00-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                                </svg>
                                Enviar Mensagem
                              </a>
                            )}
                          </td>
                          <td className="p-4 align-top">
                            {ind.status === "APROVADO" && <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded-lg border border-emerald-500/20">Aprovado</span>}
                            {ind.status === "PENDENTE" && <span className="px-3 py-1 bg-amber-500/20 text-amber-400 text-xs font-bold rounded-lg border border-amber-500/20">Em Análise</span>}
                            {ind.status === "PENDENCIA" && (
                              <div className="flex flex-col gap-1 items-start max-w-[200px]">
                                <span className="px-3 py-1 bg-orange-500/20 text-orange-400 text-xs font-bold rounded-lg border border-orange-500/20">Pendência</span>
                                {ind.motivoPendencia && (
                                  <span className="text-[11px] text-orange-300 font-medium leading-tight whitespace-normal">
                                    {ind.motivoPendencia.replace(/^\[PENDENCIAS: [^\]]+\]\s*/, "")}
                                  </span>
                                )}
                              </div>
                            )}
                            {ind.status === "REJEITADO" && <span className="px-3 py-1 bg-rose-500/20 text-rose-400 text-xs font-bold rounded-lg border border-rose-500/20">Recusado</span>}
                          </td>
                          <td className="p-4 text-right text-sm text-slate-400">
                            {new Date(ind.createdAt).toLocaleDateString("pt-BR")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===== MODAL MINHA CONTA & ATUALIZAÇÃO DE PIX ===== */}
      {mostrarMinhaConta && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            {/* Background glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-pink-600/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-800 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white leading-tight">Minha Conta</h3>
                  <p className="text-xs text-slate-400">Dados cadastrais e chave PIX para pagamentos</p>
                </div>
              </div>
              <button
                onClick={() => setMostrarMinhaConta(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Informações Cadastrais (Leitura) */}
            <div className="space-y-3 mb-6 relative z-10">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Nome</span>
                  <p className="text-sm font-semibold text-white truncate">{user?.nome || "-"}</p>
                </div>
                <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">CPF</span>
                  <p className="text-sm font-semibold text-white font-mono">{user?.cpf || "-"}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Telefone</span>
                  <p className="text-sm font-semibold text-white">{user?.telefone || "-"}</p>
                </div>
                <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Status</span>
                  <div className="mt-1">{getStatusBadge(user?.status)}</div>
                </div>
              </div>
            </div>

            {/* Formulário de Atualização de PIX */}
            <div className="bg-gradient-to-br from-pink-950/30 to-slate-900 border border-pink-500/30 rounded-2xl p-5 relative z-10 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-lg">💳</span>
                <div>
                  <h4 className="text-sm font-bold text-white">Chave PIX para Recebimentos</h4>
                  <p className="text-[11px] text-slate-400">Essa chave é usada no fechamento dos lotes para seus pagamentos</p>
                </div>
              </div>

              <form onSubmit={handleSalvarPix} className="space-y-3">
                <div>
                  <input
                    type="text"
                    value={novoPix}
                    onChange={(e) => setNovoPix(e.target.value)}
                    placeholder="Digite sua chave PIX (CPF, E-mail, Celular ou Aleatória)"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white font-mono focus:border-pink-500 focus:ring-1 focus:ring-pink-500 outline-none transition-all"
                  />
                </div>

                {mensagemPix.texto && (
                  <div className={`p-3 rounded-xl text-xs font-bold ${mensagemPix.tipo === 'sucesso' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'}`}>
                    {mensagemPix.texto}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={salvandoPix || !novoPix.trim() || novoPix === user?.pix}
                  className="w-full py-3 bg-pink-600 hover:bg-pink-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-pink-600/20 flex items-center justify-center gap-2"
                >
                  {salvandoPix ? "Salvando e Sincronizando..." : "Salvar Nova Chave PIX"}
                </button>
              </form>
            </div>

            <div className="text-center relative z-10">
              <p className="text-[11px] text-slate-500">
                🔒 Atualizações são sincronizadas instantaneamente com o painel de pagamentos da equipe.
              </p>
            </div>
          </div>
        </div>
      )}

      <ChatWidget user={user} />
    </div>
  );
}
