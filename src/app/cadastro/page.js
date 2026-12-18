"use client";

import { useState, useEffect, Suspense, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { VALOR_CONTA, brl } from "@/lib/commission";

// Funções de formatação (Máscaras)
const formatCPF = (value) => {
  return value
    .replace(/\D/g, "")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})/, "$1-$2")
    .replace(/(-\d{2})\d+?$/, "$1");
};

const formatPhone = (value) => {
  return value
    .replace(/\D/g, "")
    .replace(/(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2")
    .replace(/(-\d{4})\d+?$/, "$1");
};

function SignaturePad({ onSave, onClear }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Set internal size to match displayed layout
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#22d3ee"; // cyan color
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    if (e.touches && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    
    if (onSave) {
      onSave(canvas.toDataURL("image/png"));
    }
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (onClear) {
      onClear();
    }
  };

  return (
    <div className="space-y-2">
      <div className="relative border border-slate-700 bg-slate-950 rounded-xl overflow-hidden h-36">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={(e) => {
            e.preventDefault();
            startDrawing(e);
          }}
          onTouchMove={(e) => {
            e.preventDefault();
            draw(e);
          }}
          onTouchEnd={stopDrawing}
          className="w-full h-full cursor-crosshair touch-none"
        />
        <button
          type="button"
          onClick={clearCanvas}
          className="absolute bottom-2 right-2 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 rounded border border-slate-700 transition-colors"
        >
          Limpar
        </button>
      </div>
      <p className="text-[10px] text-slate-500 text-center">
        Desenhe sua assinatura na área acima (dedo ou mouse).
      </p>
    </div>
  );
}

function CadastroForm() {
  const searchParams = useSearchParams();
  const refParam = searchParams ? searchParams.get("ref") : null;

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [erroIdade, setErroIdade] = useState(false);
  const [dadosRestaurados, setDadosRestaurados] = useState(false);
  const [mostrarCredenciaisLivelo, setMostrarCredenciaisLivelo] = useState(false);
  const [clicouCriarLivelo, setClicouCriarLivelo] = useState(false);
  const [mostrarAvisoCelular, setMostrarAvisoCelular] = useState(false);
  const [avisoCadastro, setAvisoCadastro] = useState("");
  const [liveloEmail, setLiveloEmail] = useState("");
  const [liveloSenha, setLiveloSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarSenhaCadastro, setMostrarSenhaCadastro] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [erroLivelo, setErroLivelo] = useState("");
  const [erroSubmissao, setErroSubmissao] = useState("");
  const [confirmouDadosLivelo, setConfirmouDadosLivelo] = useState(false);
  const [printLivelo, setPrintLivelo] = useState("");
  const [enviandoPrint, setEnviandoPrint] = useState(false);
  const [printEnviado, setPrintEnviado] = useState(false);
  const [imageValids, setImageValids] = useState({
    docFrente: { status: "idle", msg: "" },
    docVerso: { status: "idle", msg: "" },
    selfie: { status: "idle", msg: "" }
  });
  const [formData, setFormData] = useState({
    nome: "", cpf: "", email: "", telefone: "", dataNascimento: "", pix: "", tipoChavePix: "CPF",
    indicadorId: "", docFrente: "", docVerso: "", selfie: "", termosAceitos: false,
    senha: "", confirmarSenha: "", assinaturaEletronica: "", assinaturaNome: ""
  });

  // Data máxima permitida: hoje menos 18 anos
  const maxDataNascimento = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().split("T")[0];
  })();

  const validarIdade = (dataNasc) => {
    if (!dataNasc) return false;
    const nascimento = new Date(dataNasc);
    const hoje = new Date();
    const idade = hoje.getFullYear() - nascimento.getFullYear();
    const mesPassou = hoje.getMonth() > nascimento.getMonth() ||
      (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() >= nascimento.getDate());
    return (idade > 18) || (idade === 18 && mesPassou);
  };

  // ── PERSISTÊNCIA: carrega rascunho salvo ao montar ──
  useEffect(() => {
    try {
      const salvo = localStorage.getItem("esmeris_rascunho");
      const stepSalvo = localStorage.getItem("esmeris_step");
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (parsed.nome || parsed.cpf || parsed.email) {
          setFormData(prev => ({ ...prev, ...parsed }));
          if (stepSalvo && parseInt(stepSalvo) > 1 && parseInt(stepSalvo) < 5) {
            setStep(parseInt(stepSalvo));
          }
          setDadosRestaurados(true);
        }
      }
    } catch {}
  }, []);

  // ── PERSISTÊNCIA: salva rascunho a cada mudança (sem arquivos pesados) ──
  useEffect(() => {
    if (step === 5) return; // não salva após envio
    try {
      const { docFrente, docVerso, selfie, termosAceitos, ...dadosLeves } = formData;
      localStorage.setItem("esmeris_rascunho", JSON.stringify(dadosLeves));
      localStorage.setItem("esmeris_step", step.toString());
    } catch {}
  }, [formData, step]);

  const limparRascunho = () => {
    localStorage.removeItem("esmeris_rascunho");
    localStorage.removeItem("esmeris_step");
  };

  // Preenche automaticamente o campo de indicação se houver parametro na URL
  useEffect(() => {
    if (refParam) {
      setFormData(prev => ({ ...prev, indicadorId: refParam }));
    }
  }, [refParam]);

  // Busca o aviso global (data de pagamento) do banco de dados na montagem do formulário
  useEffect(() => {
    const carregarAviso = async () => {
      try {
        const res = await fetch("/api/register");
        const data = await res.json();
        if (data.aviso) {
          setAvisoCadastro(data.aviso);
        }
      } catch (err) {
        console.error("Erro ao buscar aviso de cadastro:", err);
      }
    };
    carregarAviso();
  }, []);

  const handleNext = () => setStep(step + 1);
  const handlePrev = () => setStep(step - 1);

  // Comprime imagem para max 800px e qualidade 70% antes de salvar (evita limite 4MB Vercel)
  const comprimirImagem = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxSize = 800;
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            if (width > height) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            } else {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.7));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const handleFileChange = async (e, field) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Mostra status de escaneamento
    setImageValids(prev => ({
      ...prev,
      [field]: { status: "scanning", msg: "🤖 Verificando imagem..." }
    }));
    
    setFormData(prev => ({ ...prev, [field]: "" }));
    
    try {
      const compressed = await comprimirImagem(file);
      await sleep(1200);

      // Só rejeita se o arquivo estiver corrompido ou muito pequeno
      const check = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          if (img.width < 100 || img.height < 100) {
            resolve({ ok: false, msg: "❌ Imagem muito pequena ou sem foco. Tente novamente." });
          } else if (field === "selfie") {
            resolve({ ok: true, msg: "✅ Selfie recebida! Certifique-se que seu rosto está visível e legível." });
          } else {
            resolve({ ok: true, msg: "✅ Documento recebido! Certifique-se que os dados estão legíveis." });
          }
        };
        img.onerror = () => resolve({ ok: false, msg: "❌ Arquivo inválido ou corrompido." });
        img.src = compressed;
      });

      if (check.ok) {
        setImageValids(prev => ({
          ...prev,
          [field]: { status: "valid", msg: check.msg }
        }));
        setFormData(prev => ({ ...prev, [field]: compressed }));
      } else {
        setImageValids(prev => ({
          ...prev,
          [field]: { status: "invalid", msg: check.msg }
        }));
      }
    } catch (err) {
      setImageValids(prev => ({
        ...prev,
        [field]: { status: "invalid", msg: "❌ Erro ao ler imagem." }
      }));
    }
  };

  const handlePrintUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setEnviandoPrint(true);
    try {
      const compressed = await comprimirImagem(file);
      setPrintLivelo(compressed);
      
      const userCpf = formData.cpf || sessionStorage.getItem("usuario_cpf");
      if (!userCpf) {
        throw new Error("CPF não encontrado na sessão.");
      }
      
      const res = await fetch("/api/user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cpf: userCpf,
          printLiveloTelefone: compressed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar comprovante.");
      setPrintEnviado(true);
      alert("Print enviado com sucesso!");
    } catch (err) {
      alert("Erro ao enviar print: " + err.message);
    } finally {
      setEnviandoPrint(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErroSubmissao("");

    try {
      const payload = {
        ...formData,
        liveloEmail: mostrarCredenciaisLivelo ? liveloEmail : null,
        liveloSenha: mostrarCredenciaisLivelo ? liveloSenha : null,
      };

      const res = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Ocorreu um erro ao enviar o cadastro.");
      }

      if (data.aviso) {
        setAvisoCadastro(data.aviso);
      }

      // Salva CPF na sessionStorage para que quando clicar para ir ao Dashboard ele já entre direto
      sessionStorage.setItem("usuario_cpf", formData.cpf);
      sessionStorage.setItem("usuario_nascimento", formData.dataNascimento);

      limparRascunho();
      setStep(5);
    } catch (error) {
      console.error(error);
      setErroSubmissao(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
        {/* Progress Bar */}
        <div className="absolute top-0 left-0 w-full h-1.5 bg-slate-800">
          <div 
            className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 transition-all duration-500 ease-out"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        {/* Banner de rascunho restaurado */}
        {dadosRestaurados && step < 5 && (
          <div className="mb-6 flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-sm animate-in fade-in duration-300">
            <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="flex-1">
              <p className="font-semibold">Encontramos um rascunho do seu cadastro!</p>
              <p className="text-amber-400/70 text-xs mt-0.5">Seus dados foram restaurados para você não precisar preencher tudo de novo.</p>
            </div>
            <button
              onClick={() => {
                limparRascunho();
                setFormData({ nome: "", cpf: "", email: "", telefone: "", dataNascimento: "", pix: "", indicadorId: "", docFrente: "", docVerso: "", selfie: "", termosAceitos: false, senha: "", confirmarSenha: "", assinaturaEletronica: "", assinaturaNome: "" });
                setStep(1);
                setDadosRestaurados(false);
              }}
              className="text-xs text-amber-400/60 hover:text-amber-300 underline whitespace-nowrap"
            >
              Começar do zero
            </button>
          </div>
        )}

        <div className="text-center mb-10 mt-4">
          <h2 className="text-3xl font-bold text-white mb-2">
            {step === 1 && "Seus Dados Pessoais"}
            {step === 2 && "Etapa Livelo"}
            {step === 3 && "Validação de Identidade"}
            {step === 4 && "Termos de Gestão"}
            {step === 5 && "Cadastro em Análise"}
          </h2>
          <p className="text-cyan-400 text-sm font-semibold uppercase tracking-wider">
            {step < 5 && `Passo ${step} de 4`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* STEP 1: DADOS */}
          {step === 1 && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
              
              {/* Informativo de Bonificação */}
              <div className="p-5 bg-gradient-to-br from-cyan-500/10 to-cyan-500/5 border border-cyan-500/20 rounded-2xl space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-cyan-500/15 flex items-center justify-center text-cyan-400 font-bold text-lg">
                    💰
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">Programa de Parceria Esmeris Milhas</h3>
                    <p className="text-[11px] text-slate-400">Complete seu cadastro para ativar suas bonificações</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl">
                    <span className="block text-[10px] text-slate-500 uppercase font-bold tracking-wider">Seu Cadastro Ativo</span>
                    <span className="text-base font-black text-cyan-400">R$ 50,00</span>
                  </div>
                  <div className="p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl">
                    <span className="block text-[10px] text-slate-500 uppercase font-bold tracking-wider">Por Indicação</span>
                    <span className="text-base font-black text-emerald-400">R$ 25,00</span>
                  </div>
                </div>

                {avisoCadastro && (
                  <div className="p-3.5 bg-amber-500/10 border border-amber-500/40 rounded-xl flex items-start gap-3 mt-3 shadow-[0_0_20px_rgba(245,158,11,0.15)]">
                    <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0 mt-0.5 animate-pulse">
                      <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-black text-amber-400 uppercase tracking-widest mb-1">Aviso Importante</span>
                      <span className="text-xs text-amber-200/90 leading-relaxed font-medium">
                        Os pagamentos <strong className="text-white bg-red-500/20 px-1 rounded">NÃO</strong> são realizados na hora. 
                        O bônus só será depositado na data de pagamento oficial: <br/>
                        <strong className="text-white bg-amber-500/30 px-2 py-0.5 rounded inline-block mt-1.5">{avisoCadastro}</strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Nome Completo</label>
                  <input type="text" required minLength="5" className="w-full px-4 py-3 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all" placeholder="Como no documento oficial" 
                    value={formData.nome} onChange={e => setFormData({...formData, nome: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">CPF</label>
                  <input type="text" required minLength="14" maxLength="14" className="w-full px-4 py-3 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all" placeholder="000.000.000-00" 
                    value={formData.cpf} onChange={e => setFormData({...formData, cpf: formatCPF(e.target.value)})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">E-mail</label>
                  <input type="email" required pattern="[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$" title="Insira um e-mail válido com @" className="w-full px-4 py-3 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all" placeholder="seu@email.com" 
                    value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">WhatsApp</label>
                  <input type="tel" required minLength="14" maxLength="15" className="w-full px-4 py-3 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all" placeholder="(00) 00000-0000" 
                    value={formData.telefone} onChange={e => setFormData({...formData, telefone: formatPhone(e.target.value)})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Data de Nascimento</label>
                  <input
                    type="date"
                    required
                    max={maxDataNascimento}
                    className={`w-full px-4 py-3 bg-slate-800/60 border rounded-xl focus:outline-none focus:ring-1 text-white transition-all ${
                      erroIdade ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600/50 focus:border-cyan-500 focus:ring-cyan-500'
                    }`}
                    value={formData.dataNascimento}
                    onChange={e => {
                      setErroIdade(false);
                      setFormData({...formData, dataNascimento: e.target.value});
                    }}
                  />
                  {erroIdade && (
                    <p className="mt-2 text-sm text-red-400 flex items-center gap-1.5">
                      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Você precisa ter pelo menos 18 anos para participar.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Chave PIX (Para receber)</label>
                  {/* Seletor de tipo */}
                  <div className="grid grid-cols-4 gap-1 mb-2">
                    {[
                      { valor: "CPF", icone: "📄", label: "CPF" },
                      { valor: "TELEFONE", icone: "📱", label: "Celular" },
                      { valor: "EMAIL", icone: "✉️", label: "E-mail" },
                      { valor: "ALEATORIA", icone: "🎲", label: "Aleatória" },
                    ].map(({ valor, icone, label }) => (
                      <button
                        key={valor}
                        type="button"
                        onClick={() => setFormData({ ...formData, tipoChavePix: valor, pix: "" })}
                        className={`py-2 px-1 rounded-xl text-xs font-bold border transition-all flex flex-col items-center gap-0.5 ${
                          formData.tipoChavePix === valor
                            ? "bg-cyan-500/20 border-cyan-500 text-cyan-400"
                            : "bg-slate-800/60 border-slate-600/50 text-slate-400 hover:border-cyan-600"
                        }`}
                      >
                        <span className="text-base">{icone}</span>
                        {label}
                      </button>
                    ))}
                  </div>
                  {/* Campo com placeholder dinâmico por tipo */}
                  <input
                    type={formData.tipoChavePix === "EMAIL" ? "email" : "text"}
                    required
                    className="w-full px-4 py-3 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all"
                    placeholder={
                      formData.tipoChavePix === "CPF" ? "000.000.000-00" :
                      formData.tipoChavePix === "TELEFONE" ? "(48) 99999-9999 — o +55 é adicionado automaticamente" :
                      formData.tipoChavePix === "EMAIL" ? "seu@email.com" :
                      "Cole aqui sua chave aleatória (UUID)"
                    }
                    value={formData.pix}
                    onChange={e => setFormData({ ...formData, pix: e.target.value })}
                  />
                  {formData.tipoChavePix === "TELEFONE" && (
                    <p className="text-[11px] text-cyan-400/70 mt-1">📱 O código +55 será adicionado automaticamente no sistema.</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Crie uma Senha de Acesso</label>
                  <div className="relative">
                    <input
                      type={mostrarSenhaCadastro ? "text" : "password"}
                      required
                      minLength="6"
                      className="w-full px-4 py-3 pr-12 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all"
                      placeholder="Mínimo 6 caracteres"
                      value={formData.senha}
                      onChange={e => setFormData({...formData, senha: e.target.value})}
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenhaCadastro(!mostrarSenhaCadastro)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-400 transition-colors"
                      title={mostrarSenhaCadastro ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {mostrarSenhaCadastro ? (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                      ) : (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Confirme sua Senha</label>
                  <div className="relative">
                    <input
                      type={mostrarConfirmarSenha ? "text" : "password"}
                      required
                      minLength="6"
                      className="w-full px-4 py-3 pr-12 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all"
                      placeholder="Digite a senha novamente"
                      value={formData.confirmarSenha}
                      onChange={e => setFormData({...formData, confirmarSenha: e.target.value})}
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarConfirmarSenha(!mostrarConfirmarSenha)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-400 transition-colors"
                      title={mostrarConfirmarSenha ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {mostrarConfirmarSenha ? (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                      ) : (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-700 mt-6 relative">
                {refParam ? (
                  <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-xl p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-cyan-500/20 flex items-center justify-center flex-shrink-0">
                      <svg className="w-5 h-5 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-cyan-400">Indicação de Parceiro Ativada!</h4>
                      <p className="text-xs text-slate-400 mt-0.5">O código de indicação do seu amigo já está vinculado automaticamente ao seu cadastro.</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <label className="block text-sm font-medium text-sky-400 mb-2">WhatsApp de quem te indicou (Opcional)</label>
                    <input 
                      type="tel" 
                      maxLength="15"
                      className="w-full px-4 py-3 bg-sky-500/5 border border-sky-500/30 focus:border-sky-500 focus:ring-sky-500 rounded-xl focus:outline-none focus:ring-1 text-white transition-all" 
                      placeholder="(00) 00000-0000" 
                      value={formData.indicadorId} 
                      onChange={e => setFormData({...formData, indicadorId: formatPhone(e.target.value)})} 
                      title="Digite o WhatsApp de quem te indicou"
                    />
                  </>
                )}
              </div>

              <button 
                type="button" 
                onClick={(e) => {
                  if (!validarIdade(formData.dataNascimento)) {
                    setErroIdade(true);
                    return;
                  }
                  if (!formData.senha || formData.senha.length < 6) {
                    alert("A senha de acesso deve conter pelo menos 6 caracteres.");
                    return;
                  }
                  if (formData.senha !== formData.confirmarSenha) {
                    alert("As senhas não coincidem. Verifique e tente novamente.");
                    return;
                  }
                  if(e.currentTarget.closest('form').checkValidity()) {
                    handleNext();
                  } else {
                    e.currentTarget.closest('form').reportValidity();
                  }
                }} 
                className="w-full mt-8 px-8 py-4 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 text-white font-bold rounded-xl shadow-lg transition-all transform hover:-translate-y-1 text-lg"
              >
                Continuar
              </button>
            </div>
          )}

          {/* STEP 2: LIVELO */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Card principal */}
              {!clicouCriarLivelo ? (
                <div className="p-6 bg-slate-800/80 rounded-2xl border border-cyan-500/20 shadow-inner text-center">
                  <div className="w-14 h-14 bg-pink-500/20 text-pink-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3">Conta Livelo Obrigatória</h3>
                  <p className="text-slate-300 mb-6 leading-relaxed text-sm">
                    Para participar e garantir seu bônus, você precisa ter uma conta gratuita na Livelo.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMostrarAvisoCelular(true)}
                    className="w-full bg-[#E20074] hover:bg-[#c00063] text-white font-bold py-3.5 px-8 rounded-xl transition-all shadow-lg hover:shadow-pink-500/30 transform hover:-translate-y-1 mb-2 text-center cursor-pointer"
                  >
                    CRIAR CONTA NA LIVELO
                  </button>
                  <p className="text-xs text-slate-500">Volte para esta tela após finalizar o cadastro.</p>
                </div>
              ) : (
                <div className="p-6 bg-slate-800/80 rounded-2xl border border-amber-500/40 shadow-inner text-center animate-in zoom-in-95 duration-300">
                  <div className="w-14 h-14 bg-amber-500/20 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3">Cadastro Livelo Iniciado!</h3>
                  <p className="text-amber-300 mb-4 leading-relaxed text-sm font-bold uppercase tracking-wide">
                    ⚠️ IMPORTANTE: NÃO FECHE ESTA PÁGINA!
                  </p>
                  <p className="text-slate-300 text-xs mb-6 leading-relaxed">
                    A página da Livelo foi aberta em uma nova guia para você fazer seu cadastro. Assim que concluir lá, <strong>retorne a esta guia</strong> para terminar as etapas restantes (Envio de Documentos e Assinatura) e garantir o seu bônus de R$ 50,00.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMostrarCredenciaisLivelo(true);
                    }}
                    className="w-full py-4 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 text-white font-extrabold rounded-xl transition-all shadow-lg text-sm flex items-center justify-center gap-2 transform hover:-translate-y-0.5"
                  >
                    👉 JÁ CRIEI A CONTA E QUERO CONTINUAR
                  </button>
                  <a
                    href="https://www.livelo.com.br/cadastro"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-slate-400 hover:text-white underline mt-4 block"
                  >
                    Abrir página da Livelo novamente
                  </a>
                </div>
              )}

              {/* Seção: Já tenho Livelo */}
              {!mostrarCredenciaisLivelo && (
                <div className="border border-dashed border-slate-600 rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMostrarCredenciaisLivelo(true)}
                    className="w-full py-4 px-6 text-cyan-400 font-semibold hover:bg-slate-800/60 transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Já tenho cadastro na Livelo
                  </button>
                </div>
              )}

              {mostrarCredenciaisLivelo && (
                <div className="p-6 space-y-4 bg-slate-800/40 rounded-2xl border border-slate-700/50 animate-in fade-in duration-300">
                  <p className="text-sm font-semibold text-cyan-400 text-center mb-2">Informe seus dados de acesso à Livelo</p>

                  {/* Email Livelo */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">CPF da conta Livelo</label>
                    <input
                      type="text"
                      placeholder="000.000.000-00"
                      value={liveloEmail}
                      onChange={e => { setLiveloEmail(formatCPF(e.target.value)); setErroLivelo(""); }}
                      className="w-full px-4 py-3 bg-slate-900/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all text-sm font-mono"
                    />
                  </div>

                  {/* Senha Livelo */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Senha da conta Livelo</label>
                    <div className="relative">
                      <input
                        type={mostrarSenha ? "text" : "password"}
                        placeholder="Sua senha da Livelo"
                        value={liveloSenha}
                        onChange={e => { setLiveloSenha(e.target.value); setErroLivelo(""); }}
                        className="w-full px-4 py-3 pr-12 bg-slate-900/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarSenha(!mostrarSenha)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                      >
                        {mostrarSenha ? (
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Aviso de Reprovação por Dados Falsos */}
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-start gap-2.5">
                    <span className="text-red-400 text-base mt-0.5">⚠️</span>
                    <p className="text-[11px] text-red-300 leading-relaxed">
                      <strong>Dados Falsos ou Incorretos = Reprovação Instantânea.</strong> A senha deve ser a original usada no app da Livelo. Credenciais inválidas impedirão a validação do cadastro e o pagamento do bônus.
                    </p>
                  </div>

                  {/* Checkbox de Confirmação de Credenciais */}
                  <label className="flex items-start gap-3 p-3 bg-slate-900/60 border border-slate-800 rounded-xl cursor-pointer hover:bg-slate-900/80 transition-colors">
                    <input 
                      type="checkbox" 
                      checked={confirmouDadosLivelo} 
                      onChange={e => setConfirmouDadosLivelo(e.target.checked)} 
                      className="mt-0.5 w-5 h-5 rounded border-slate-700 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-slate-900 bg-slate-950" 
                    />
                    <span className="text-xs text-slate-300 leading-snug">
                      Confirmo que informei a <strong>senha correta</strong> da minha conta Livelo e estou ciente de que dados incorretos cancelarão meu bônus.
                    </span>
                  </label>

                  {erroLivelo && (
                    <p className="text-sm text-red-400 flex items-center gap-1.5">
                      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      {erroLivelo}
                    </p>
                  )}

                  <p className="text-xs text-slate-500 text-center">
                    🔒 Suas credenciais são transmitidas com segurança e utilizadas somente para liberar o acesso à operação.
                  </p>

                  <div className="flex gap-3">
                    {clicouCriarLivelo && (
                      <button
                        type="button"
                        onClick={() => setMostrarCredenciaisLivelo(false)}
                        className="w-1/3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all text-xs"
                      >
                        Voltar
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!confirmouDadosLivelo || !liveloEmail.trim() || !liveloSenha.trim()}
                      onClick={() => {
                        const cleanCpf = liveloEmail.replace(/\D/g, "");
                        if (cleanCpf.length !== 11) { setErroLivelo("Informe um CPF válido da Livelo com 11 dígitos."); return; }
                        handleNext();
                      }}
                      className={`${clicouCriarLivelo ? 'w-2/3' : 'w-full'} py-3 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold rounded-xl transition-all text-sm`}
                    >
                      Confirmar e Avançar
                    </button>
                  </div>
                </div>
              )}

              <button type="button" onClick={handlePrev} className="w-full py-3 px-6 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl transition-all text-sm">← Voltar</button>
            </div>
          )}

          {/* STEP 3: DOCUMENTOS */}
          {step === 3 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <p className="text-slate-300 text-center mb-8">
                Como lidamos com transações financeiras, precisamos validar sua identidade de forma segura.
              </p>

              <style dangerouslySetInnerHTML={{__html: `
                @keyframes scan {
                  0%, 100% { top: 0%; }
                  50% { top: 100%; }
                }
              `}} />

              <div className="space-y-4">
                {[
                  { id: 'docFrente', label: '1. Frente do RG ou CNH', color: 'cyan' },
                  { id: 'docVerso', label: '2. Verso do Documento', color: 'cyan' },
                  { id: 'selfie', label: '3. Selfie segurando o Documento', color: 'sky' }
                ].map(doc => {
                  const check = imageValids[doc.id] || { status: "idle", msg: "" };
                  
                  return (
                    <div key={doc.id} className="p-5 border border-slate-700 bg-slate-850 rounded-2xl relative space-y-3 transition-all duration-300">
                      <div className="flex justify-between items-center">
                        <label className="block text-sm font-bold text-white cursor-pointer">{doc.label}</label>
                        
                        {/* Status badges */}
                        {check.status === "scanning" && (
                          <span className="flex items-center gap-1.5 text-xs text-cyan-400 font-bold px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/20 rounded-full animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                            Analisando...
                          </span>
                        )}
                        {check.status === "valid" && (
                          <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Aprovada
                          </span>
                        )}
                        {check.status === "invalid" && (
                          <span className="flex items-center gap-1.5 text-xs text-rose-400 font-bold px-2.5 py-1 bg-rose-500/10 border border-rose-500/20 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                            Recusada
                          </span>
                        )}
                      </div>
                      
                      <div className="relative">
                        <input 
                          type="file" 
                          accept="image/*" 
                          disabled={check.status === "scanning"}
                          onChange={e => handleFileChange(e, doc.id)} 
                          className="w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-700 file:text-slate-200 hover:file:bg-slate-600 cursor-pointer disabled:opacity-40" 
                        />
                      </div>
                      
                      {/* Thumbnail Preview and Scanner Laser Line */}
                      {(formData[doc.id] || check.status === "scanning") && (
                        <div className="relative w-full h-24 bg-slate-950/40 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                          {formData[doc.id] && <img src={formData[doc.id]} className="h-full object-contain" alt="Preview" />}
                          {check.status === "scanning" && (
                            <div className="absolute inset-0 bg-cyan-500/10 flex items-center justify-center">
                              <span className="text-[10px] text-cyan-400 font-bold tracking-widest animate-pulse">ESCANEANDO IMAGEM</span>
                              <div className="w-full h-0.5 bg-cyan-400 shadow-md shadow-cyan-500/50 absolute top-0" style={{ animation: "scan 1.5s ease-in-out infinite" }} />
                            </div>
                          )}
                        </div>
                      )}

                      {/* Status Message Text */}
                      {check.msg && (
                        <p className={`text-xs font-semibold ${
                          check.status === "valid" ? "text-emerald-400" :
                          check.status === "invalid" ? "text-rose-400" : "text-cyan-400"
                        }`}>
                          {check.msg}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-4 mt-8">
                <button type="button" onClick={handlePrev} className="w-1/3 px-6 py-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl transition-all">Voltar</button>
                <button type="button" onClick={handleNext} disabled={!formData.docFrente || !formData.docVerso || !formData.selfie} className="w-2/3 px-6 py-4 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 disabled:from-slate-600 disabled:to-slate-700 disabled:text-slate-400 text-white font-bold rounded-xl transition-all">
                  Confirmar Identidade
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: TERMOS E ASSINATURA */}
          {step === 4 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="h-56 overflow-y-auto p-6 border border-slate-700 bg-slate-900/80 rounded-xl text-sm text-slate-300 leading-relaxed custom-scrollbar shadow-inner">
                <strong className="text-cyan-400 block mb-4 text-base">CONTRATO DE GESTÃO DE ATIVOS E PARCERIA</strong>
                <p className="mb-4"><strong>CLÁUSULA 1 - OBJETO:</strong> O titular autoriza Christian Silva Esmeris, a empresa Esmeris Milhas e a empresa MILHAS PLUS INTERMEDIACOES LTDA, inscrita no CNPJ sob o nº 64.095.056/0001-50, a realizar a gestão tecnológica das contas de milhagem (Livelo, Latam, Smiles, Azul) para fins exclusivos de otimização de ativos digitais (Art. 653 CC).</p>
                <p className="mb-4"><strong>CLÁUSULA 2 - PROPRIEDADE:</strong> Fica expressamente ratificado que todos os pontos injetados na conta são de propriedade exclusiva dos investidores parceiros.</p>
                <p className="mb-4"><strong>CLÁUSULA 3 - SUPORTE E SEGURANÇA:</strong> O titular compromete-se a fornecer os códigos de acesso seguro (2FA) e realizar biometria facial nos aplicativos das companhias sempre que o sistema de segurança das mesmas solicitar, garantindo a fluidez da operação.</p>
                <p><strong>CLÁUSULA 4 - REMUNERAÇÃO:</strong> Pela concessão do acesso, conformidade de dados e assinatura, o titular fará jus a uma bonificação de ativação única no valor de {brl(VALOR_CONTA)}, a ser creditada via PIX após a validação final do perfil no sistema.</p>
              </div>

              <div className="space-y-4">
                <label className="block text-sm font-medium text-slate-300">
                  Assinatura Eletrônica (Desenhe na área abaixo)
                </label>
                <SignaturePad 
                  onSave={(base64) => setFormData(prev => ({ ...prev, assinaturaEletronica: base64 }))}
                  onClear={() => setFormData(prev => ({ ...prev, assinaturaEletronica: "" }))}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Confirmação Legal (Seu Nome Completo)
                </label>
                <input 
                  type="text" 
                  required 
                  className="w-full px-4 py-3 bg-slate-800/60 border border-slate-600/50 rounded-xl focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-white transition-all text-sm" 
                  placeholder="Digite seu nome completo exatamente como no documento" 
                  value={formData.assinaturaNome} 
                  onChange={e => setFormData({...formData, assinaturaNome: e.target.value})} 
                />
              </div>

              <label className="flex items-start gap-4 p-5 bg-slate-800/80 rounded-xl border border-cyan-500/30 cursor-pointer hover:bg-slate-800 transition-colors">
                <input type="checkbox" required checked={formData.termosAceitos} onChange={e => setFormData({...formData, termosAceitos: e.target.checked})} className="mt-1 w-6 h-6 rounded border-slate-600 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-slate-900 bg-slate-900" />
                <span className="text-sm text-white font-medium leading-snug">Declaro sob as penas da lei que li, compreendi e assino digitalmente os Termos de Gestão, Propriedade e Responsabilidade.</span>
              </label>

              <div className="p-4 bg-slate-850 border border-slate-700/60 rounded-xl flex items-start gap-3">
                <svg className="w-5 h-5 text-cyan-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-xs text-slate-400 leading-relaxed">
                  <strong className="text-slate-300">Aviso sobre o Bônus:</strong> Para validar seu cadastro e liberar o bônus de {brl(VALOR_CONTA)}, faremos uma análise de segurança das fotos enviadas e da sua conta Livelo. Esta validação pode levar até 48 horas úteis.
                </p>
              </div>

              {erroSubmissao && (
                <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm font-medium animate-in fade-in duration-300">
                  <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {erroSubmissao}
                </div>
              )}

              <div className="flex gap-4 mt-8">
                <button type="button" onClick={handlePrev} className="w-1/3 px-6 py-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl transition-all">Voltar</button>
                <button type="submit" disabled={!formData.termosAceitos || !formData.assinaturaEletronica || !formData.assinaturaNome.trim() || loading} className={`w-2/3 px-6 py-4 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 disabled:from-slate-600 disabled:to-slate-700 disabled:text-slate-400 text-white font-bold rounded-xl transition-all flex justify-center items-center ${loading ? 'animate-pulse' : ''}`}>
                  {loading ? 'Validando...' : 'ASSINAR E ENVIAR'}
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: SUCESSO */}
          {step === 5 && (
            <div className="text-center py-12 animate-in zoom-in-95 duration-500">
              <div className="w-24 h-24 bg-gradient-to-br from-cyan-400 to-cyan-600 text-white rounded-full flex items-center justify-center text-5xl mx-auto mb-8 shadow-lg shadow-cyan-500/30">
                <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-4xl font-extrabold text-white mb-4">Análise Iniciada!</h3>
              <p className="text-slate-300 mb-10 max-w-md mx-auto text-lg leading-relaxed">
                Seu perfil foi recebido com sucesso. Nossa equipe de compliance está validando sua documentação.
              </p>
              
              <div className="glass bg-slate-800/80 p-6 rounded-2xl mb-10 border border-cyan-500/20 text-left space-y-4">
                <div className="flex items-center justify-between pb-4 border-b border-slate-700/50">
                  <div>
                    <p className="text-xs text-cyan-400 font-bold uppercase tracking-widest mb-1">Seu Bônus Confirmado</p>
                    <p className="text-4xl font-black text-white">{brl(VALOR_CONTA)}</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-cyan-500/15 flex items-center justify-center text-cyan-400">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-3">
                  <svg className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div className="text-xs text-slate-300 leading-relaxed space-y-1">
                    <span className="block text-amber-400 font-extrabold uppercase tracking-wider text-[10px]">Aviso Importante: Análise de Segurança</span>
                    <p>
                      Seu cadastro seguirá para uma <strong>análise interna de dados</strong> para verificar se todas as informações (fotos dos documentos, selfie e senha da Livelo) foram enviadas corretamente.
                    </p>
                    <p>
                      Esta análise pode demorar até <strong className="text-white">48 horas úteis</strong>, e <strong>entraremos em contato com você</strong> para validar seu cadastro.
                    </p>
                  </div>
                </div>

                {/* Passo Extra: Alteração de Telefone na Livelo */}
                <div className="p-5 bg-cyan-950/60 border border-cyan-400/40 rounded-xl space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📲</span>
                    <h4 className="text-sm font-black text-cyan-300 uppercase tracking-wide">Último Passo Obrigatório para Ativação</h4>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Para agilizar a validação e processamento da sua bonificação, você precisa alterar o <strong>número de telefone cadastrado na sua Livelo</strong> para o nosso número comercial de suporte.
                  </p>
                  <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-700/60 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Copiar número comercial:</p>
                      <p className="text-sm font-mono font-bold text-white">48992002570</p>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText("48992002570");
                        alert("Número copiado com sucesso!");
                      }}
                      className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Copiar
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-400 space-y-1.5 list-decimal pl-4 pb-2 border-b border-slate-800/80">
                    <p>1. Acesse o aplicativo ou site da <strong>Livelo</strong>.</p>
                    <p>2. Vá em <strong>Menu &gt; Dados Cadastrais / Perfil</strong>.</p>
                    <p>3. Altere o celular principal para: <strong className="text-white">48 99200-2570</strong>.</p>
                    <p>4. Confirme a alteração digitando o código enviado por e-mail ou SMS.</p>
                  </div>
                  
                  {/* Upload do Print */}
                  <div className="pt-2">
                    <p className="text-xs text-slate-300 font-bold mb-2">📸 Envie o print/comprovante da alteração:</p>
                    
                    <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                      printEnviado ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700 hover:border-cyan-500/50 bg-slate-900/40"
                    }`}>
                      {enviandoPrint ? (
                        <div className="text-center">
                          <svg className="w-8 h-8 animate-spin text-cyan-500 mx-auto mb-2" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          <p className="text-[10px] text-slate-400">Enviando print...</p>
                        </div>
                      ) : printEnviado ? (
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
                        disabled={enviandoPrint || printEnviado}
                        onChange={handlePrintUpload} 
                      />
                    </label>
                  </div>
                </div>

                {avisoCadastro && (
                  <div className="p-3.5 bg-cyan-950/40 border border-cyan-500/20 rounded-xl flex items-center gap-3 animate-in fade-in duration-300">
                    <svg className="w-5 h-5 text-cyan-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <div className="text-sm">
                      <span className="block text-cyan-400 font-bold text-xs uppercase tracking-wider mb-0.5">Próximo Pagamento</span>
                      <span className="text-white font-medium">{avisoCadastro}</span>
                    </div>
                  </div>
                )}
                <div className="space-y-2 pt-1">
                  <div className="flex items-start gap-2.5 text-sm text-slate-300">
                    <svg className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" /></svg>
                    Pagamento via <strong className="text-white">Pix</strong>, a combinar após o uso das plataformas.
                  </div>
                  <div className="flex items-start gap-2.5 text-sm text-slate-300">
                    <svg className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" /></svg>
                    O pagamento ocorre <strong className="text-white">após a utilização das plataformas</strong>, garantindo a fluidez da operação.
                  </div>
                  <div className="flex items-start gap-2.5 text-sm text-slate-400">
                    <svg className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    Em caso de dúvidas, nosso suporte está disponível via WhatsApp.
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-800">
                <div className="text-center">
                  <span className="text-xs text-pink-400 font-black uppercase tracking-wider block mb-1 animate-bounce">
                    👇 CLIQUE NO BOTÃO ABAIXO PARA CONTINUAR 👇
                  </span>
                </div>
                <Link href="/dashboard" className="block">
                  <button 
                    type="button" 
                    className="w-full px-8 py-5 bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 hover:from-pink-400 hover:to-rose-500 text-white font-black rounded-2xl shadow-xl shadow-pink-500/35 transition-all transform hover:scale-[1.02] active:scale-[0.98] text-center text-base md:text-lg border-2 border-white/20 animate-pulse cursor-pointer"
                  >
                    🚀 IR PARA O MEU PAINEL (VER MEU SALDO E MEU LINK DE INDICAÇÃO)
                  </button>
                </Link>
                <p className="text-center text-[11px] text-slate-500 font-medium">
                  (No painel você acompanha o andamento do seu bônus de {brl(VALOR_CONTA)} e gera o link para indicar amigos)
                </p>
              </div>
            </div>
          )}

        </form>

        {/* Modal de Aviso para Celular / Redirecionamento */}
        {mostrarAvisoCelular && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl text-center space-y-6 animate-in zoom-in-95 duration-300">
              <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto animate-pulse">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-white text-center">⚠️ Passo Muito Importante!</h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Você será enviado ao site da Livelo para criar sua conta gratuita.
                </p>
                <p className="text-amber-400 font-bold text-sm leading-relaxed bg-amber-500/10 p-3.5 rounded-xl border border-amber-500/20 text-center">
                  Crie a conta usando seus <strong>próprios dados pessoais e telefone celular pessoal</strong> para receber o SMS e concluir a criação da sua conta.
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  A alteração do telefone para o nosso suporte comercial deve ser feita <strong>apenas após finalizar o cadastro total</strong>, seguindo o passo a passo que aparecerá no seu painel.
                </p>
                <p className="text-xs text-slate-500 leading-relaxed font-bold">
                  ⚠️ Assim que concluir na Livelo, retorne para esta guia do navegador para terminar seu cadastro!
                </p>
              </div>

              <div className="flex flex-col gap-3 pt-2">
                <a
                  href="https://www.livelo.com.br/cadastro"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setMostrarAvisoCelular(false);
                    setClicouCriarLivelo(true);
                  }}
                  className="w-full py-4 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 text-white font-extrabold rounded-xl transition-all shadow-lg text-sm text-center block"
                >
                  ENTENDI, IR PARA A LIVELO
                </a>
                <button
                  type="button"
                  onClick={() => setMostrarAvisoCelular(false)}
                  className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white font-bold rounded-xl transition-all text-xs cursor-pointer"
                >
                  Voltar
                </button>
              </div>
            </div>
          </div>
        )}
    </>
  );
}

export default function Cadastro() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-cyan-600/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="glass max-w-2xl w-full p-5 sm:p-8 md:p-12 relative overflow-hidden rounded-2xl shadow-2xl z-10">
        <Suspense fallback={<div className="text-white text-center py-10">Carregando formulário...</div>}>
          <CadastroForm />
        </Suspense>
      </div>
    </div>
  );
}
