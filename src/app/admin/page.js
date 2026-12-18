"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import TeamPerformance from "@/components/TeamPerformance";
import { valorBonusConta, valorBonusIndicacao, getTabelaComissao, brl, VALOR_CONTA, VALOR_INDICACAO } from "@/lib/commission";

const formatCPF = (value) => {
  return value
    .replace(/\D/g, "")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})/, "$1-$2")
    .replace(/(-\d{2})\d+?$/, "$1");
};

const getWhatsAppLink = (phone, name = "", status = "", motivoPendencia = "") => {
  if (!phone) return "#";
  const cleanPhone = phone.replace(/\D/g, "");
  const formattedPhone = cleanPhone.startsWith("55") || cleanPhone.length > 11
    ? cleanPhone
    : "55" + cleanPhone;
  
  const extrairPendenciaDescricao = (motivo) => {
    if (!motivo) return "";
    return motivo.replace(/^\[PENDENCIAS: [^\]]+\]\s*/, "");
  };

  let text = "Olá! Aqui é da equipe da Esmeris Milhas.";
  if (name) {
    text += ` Falo com ${name.trim()}?`;
  }

  if (status === "PENDENCIA" && motivoPendencia) {
    const desc = extrairPendenciaDescricao(motivoPendencia);
    text = `Olá, ${name.trim()}! Identificamos uma pendência no seu cadastro da Esmeris Milhas:\n\n👉 "${desc}"\n\nPor favor, entre na sua área do cliente no site (app.esmerismilhas.com.br) para corrigir esse item e podermos aprovar o seu bônus!`;
  }
  
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
};

export default function AdminDashboard() {
  const router = useRouter();
  const adminFetch = async (url, options = {}) => {
    try {
      const res = await fetch(url, options);
      if (res.status === 401) {
        sessionStorage.clear();
        alert("Sua sessão expirou por segurança. Por favor, faça login novamente.");
        router.push("/admin/login");
        return new Promise(() => {}); // Retorna uma promise pendente para parar execuções subsequentes
      }
      return res;
    } catch (err) {
      throw err;
    }
  };
  const [adminNome, setAdminNome] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");

  // Pull-to-refresh
  const [isPullingAdmin, setIsPullingAdmin] = useState(false);
  const [pullYAdmin, setPullYAdmin] = useState(0);
  const [isRefreshingAdmin, setIsRefreshingAdmin] = useState(false);
  const touchStartYAdmin = useRef(0);
  const PULL_THRESHOLD_ADMIN = 70;
  
  // Filtros
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("TODOS"); // TODOS, PENDENTE, APROVADO, REJEITADO
  
  // Abas de Suporte
  const [abaSuporte, setAbaSuporte] = useState("fila"); // fila, auditoria

  // Modal de Detalhes
  const [usuarioSelecionado, setUsuarioSelecionado] = useState(null);
  const [analisandoPrint, setAnalisandoPrint] = useState(false);
  const [atualizandoStatus, setAtualizandoStatus] = useState(false);
  const [fazendoCadastroSmiles, setFazendoCadastroSmiles] = useState(false);
  const [excluindoUsuario, setExcluindoUsuario] = useState(false);
  const [mostrarSenhaLivelo, setMostrarSenhaLivelo] = useState(false);
  const [mostrarSenhaSmiles, setMostrarSenhaSmiles] = useState(false);
  const [editSmilesStatus, setEditSmilesStatus] = useState("");
  const [editSmilesEmail, setEditSmilesEmail] = useState("");
  const [editSmilesSenha, setEditSmilesSenha] = useState("");
  const [editSmilesErro, setEditSmilesErro] = useState("");
  const [mostrarSenhaAcesso, setMostrarSenhaAcesso] = useState(false);
  const [mostrarInputPendencia, setMostrarInputPendencia] = useState(false);
  const [motivoPendenciaInput, setMotivoPendenciaInput] = useState("");
  const [pendenciasSelect, setPendenciasSelect] = useState({
    nome: false,
    email: false,
    telefone: false,
    pix: false,
    liveloCredenciais: false,
    semContaSmiles: false,
    docFrente: false,
    docVerso: false,
    selfie: false,
    printLiveloTelefone: false,
  });

  // Controle Financeiro Global
  const [avisoGlobal, setAvisoGlobal] = useState("");
  const [whatsappGrupoLink, setWhatsappGrupoLink] = useState("");
  const [salvandoAviso, setSalvandoAviso] = useState(false);
  const [batches, setBatches] = useState([]);
  const [activeBatchId, setActiveBatchId] = useState(null);
  const [lockingBatch, setLockingBatch] = useState(false);
  const [updatingBatchId, setUpdatingBatchId] = useState(null);
  const [exportBatchId, setExportBatchId] = useState("");
  const [batchIdAprovacao, setBatchIdAprovacao] = useState(""); // lote escolhido na aprovação
  
  // Controle Financeiro Usuário
  const [valorPagamento, setValorPagamento] = useState("");
  const [salvandoPagamento, setSalvandoPagamento] = useState(false);


  // Estados de edição do parceiro
  const [editMode, setEditMode] = useState(false);
  const [editNome, setEditNome] = useState("");
  const [editCpf, setEditCpf] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editTelefone, setEditTelefone] = useState("");
  const [editDataNascimento, setEditDataNascimento] = useState("");
  const [editPix, setEditPix] = useState("");
  const [editLiveloEmail, setEditLiveloEmail] = useState("");
  const [editLiveloSenha, setEditLiveloSenha] = useState("");
  const [editSenha, setEditSenha] = useState("");
  const [editIndicador, setEditIndicador] = useState("");
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Aba principal
  const [abaAtiva, setAbaAtiva] = useState("cadastros"); // "cadastros" | "pagamentos" | "rede" | "assistentes" | "minha_rede" | "dados_coletados" | "indicacoes"

  // Estado da aba Indicações
  const [referralUsers, setReferralUsers] = useState([]);
  const [loadingReferral, setLoadingReferral] = useState(false);
  const [referralCpf, setReferralCpf] = useState("");
  const [referralMsg, setReferralMsg] = useState({ text: "", type: "" });
  const [referralBulkLoading, setReferralBulkLoading] = useState(false);
  const [exportLogs, setExportLogs] = useState([]);

  // Estado da aba Contabilidade
  const [contabilidadeOps, setContabilidadeOps] = useState([]);
  const [contabilidadeConsolidado, setContabilidadeConsolidado] = useState({ receitaBrutaTotal: 0, custosTotal: 0, margemTotal: 0, qtdOperacoes: 0 });
  const [loadingContabilidade, setLoadingContabilidade] = useState(false);
  const [mesSelecionado, setMesSelecionado] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [modalNovaOp, setModalNovaOp] = useState(false);
  const [novaOpBusca, setNovaOpBusca] = useState("");
  const [novaOpUsuarioSelecionado, setNovaOpUsuarioSelecionado] = useState(null);
  const [novaOpCampanha, setNovaOpCampanha] = useState("");
  const [novaOpReceita, setNovaOpReceita] = useState("");
  const [novaOpSmiles, setNovaOpSmiles] = useState("0");
  const [novaOpLivelo, setNovaOpLivelo] = useState("0");
  const [novaOpComUso, setNovaOpComUso] = useState(String(VALOR_CONTA));
  const [novaOpComInd, setNovaOpComInd] = useState("0");
  const [novaOpObs, setNovaOpObs] = useState("");
  const [salvandoOp, setSalvandoOp] = useState(false);
  const [opMsg, setOpMsg] = useState({ text: "", type: "" });
  const [editandoOp, setEditandoOp] = useState(null);

  // Estados do modal Lancamento em Lista (Bulk)
  const [modalBulkOp, setModalBulkOp] = useState(false);
  const [bulkLista, setBulkLista] = useState('');
  const [bulkPreview, setBulkPreview] = useState([]);
  const [bulkNaoEncontrados, setBulkNaoEncontrados] = useState([]);
  const [bulkLoadingPreview, setBulkLoadingPreview] = useState(false);
  const [bulkCampanha, setBulkCampanha] = useState('');
  const [bulkReceita, setBulkReceita] = useState('');
  const [bulkSmiles, setBulkSmiles] = useState('0');
  const [bulkLivelo, setBulkLivelo] = useState('0');
  const [bulkComUso, setBulkComUso] = useState('auto');
  const [bulkComInd, setBulkComInd] = useState('auto');
  const [bulkObs, setBulkObs] = useState('');
  const [salvandoBulk, setSalvandoBulk] = useState(false);
  const [bulkMsg, setBulkMsg] = useState({ text: '', type: '' });

  
  // Estado da Minha Rede Pessoal
  const [minhaRede, setMinhaRede] = useState(null);
  const [loadingMinhaRede, setLoadingMinhaRede] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const [abaPagamento, setAbaPagamento] = useState("receber"); // "receber" | "pagos"
  const [buscaPagamento, setBuscaPagamento] = useState("");
  const [buscaRede, setBuscaRede] = useState("");
  const [pagamentoRapidoId, setPagamentoRapidoId] = useState(null);
  const [valorPagamentoRapido, setValorPagamentoRapido] = useState("");
  const [salvandoPagamentoRapido, setSalvandoPagamentoRapido] = useState(false);

  // Modal Pagar Todos
  const [modalPagarTodos, setModalPagarTodos] = useState(false);
  const [captchaA, setCaptchaA] = useState(0);
  const [captchaB, setCaptchaB] = useState(0);
  const [captchaResposta, setCaptchaResposta] = useState("");
  const [pagarTodosLoading, setPagarTodosLoading] = useState(false);
  const [pagarTodosResultado, setPagarTodosResultado] = useState(null);

  // Imagens no modal
  const [carregandoImagens, setCarregandoImagens] = useState(false);

  const abrirModalPagarTodos = () => {
    const a = Math.floor(Math.random() * 20) + 5;
    const b = Math.floor(Math.random() * 10) + 1;
    setCaptchaA(a);
    setCaptchaB(b);
    setCaptchaResposta("");
    setPagarTodosResultado(null);
    setModalPagarTodos(true);
  };

  const handlePagarTodos = async () => {
    if (parseInt(captchaResposta) !== captchaA + captchaB) {
      alert("Resposta do captcha incorreta. Tente novamente.");
      const a = Math.floor(Math.random() * 20) + 5;
      const b = Math.floor(Math.random() * 10) + 1;
      setCaptchaA(a);
      setCaptchaB(b);
      setCaptchaResposta("");
      return;
    }
    setPagarTodosLoading(true);
    try {
      const res = await adminFetch("/api/admin/payments/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ descricao: "Pagamento em massa - quitacao total", batchId: exportBatchId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao processar pagamentos.");
      setPagarTodosResultado(data);
      fetchUsers();
    } catch (err) {
      alert(err.message);
    } finally {
      setPagarTodosLoading(false);
    }
  };

  // Controle de Assistentes e Nível de Acesso
  const [adminRole, setAdminRole] = useState("SUPER_ADMIN");
  const [assistants, setAssistants] = useState([]);
  const [loadingAssistants, setLoadingAssistants] = useState(false);
  const [novoAssistantNome, setNovoAssistantNome] = useState("");
  const [novoAssistantCpf, setNovoAssistantCpf] = useState("");
  const [novoAssistantEmail, setNovoAssistantEmail] = useState("");
  const [novoAssistantSenha, setNovoAssistantSenha] = useState("");
  const [salvandoAssistant, setSalvandoAssistant] = useState(false);

  const fetchAssistants = async () => {
    setLoadingAssistants(true);
    try {
      const res = await adminFetch("/api/admin/assistants");
      const data = await res.json();
      if (res.ok) {
        setAssistants(data.assistants);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAssistants(false);
    }
  };

  const handleAddAssistant = async (e) => {
    e.preventDefault();
    if (!novoAssistantNome || !novoAssistantCpf || !novoAssistantEmail || !novoAssistantSenha) {
      alert("Por favor, preencha todos os campos.");
      return;
    }
    setSalvandoAssistant(true);
    try {
      const res = await adminFetch("/api/admin/assistants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: novoAssistantNome,
          cpf: novoAssistantCpf,
          email: novoAssistantEmail,
          senha: novoAssistantSenha
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao adicionar assistente.");
      
      alert("Assistente adicionado com sucesso!");
      setNovoAssistantNome("");
      setNovoAssistantCpf("");
      setNovoAssistantEmail("");
      setNovoAssistantSenha("");
      fetchAssistants();
      fetchUsers();
    } catch (err) {
      alert(err.message);
    } finally {
      setSalvandoAssistant(false);
    }
  };

  const handleDeleteAssistant = async (id) => {
    const confirm = window.confirm("Deseja realmente remover este assistente? Ele perderá o acesso ao painel imediatamente.");
    if (!confirm) return;

    try {
      const res = await adminFetch(`/api/admin/assistants?assistantId=${id}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao remover assistente.");
      alert("Assistente removido com sucesso!");
      fetchAssistants();
      fetchUsers();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCadastroSmiles = async (userId) => {
    if (fazendoCadastroSmiles) return;
    setFazendoCadastroSmiles(true);
    try {
      const res = await adminFetch("/api/admin/cadastro-smiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro no enfileiramento.");

      alert("Cadastro Smiles enfileirado com sucesso! A extensão de Chrome no seu computador iniciará o cadastro em instantes.");
      
      // Atualiza o estado local do usuário
      if (usuarioSelecionado && usuarioSelecionado.id === userId) {
        setUsuarioSelecionado({
          ...usuarioSelecionado,
          smilesStatus: "PENDENTE_FILA",
          smilesEmail: data.user?.smilesEmail || data.user?.email,
          smilesSenha: data.user?.smilesSenha || data.user?.senha,
          smilesErro: null
        });
      }
      
      setUsers(prev => prev.map(u => u.id === userId ? {
        ...u,
        smilesStatus: "PENDENTE_FILA",
        smilesEmail: data.user?.smilesEmail || data.user?.email,
        smilesSenha: data.user?.smilesSenha || data.user?.senha,
        smilesErro: null
      } : u));
      
    } catch (err) {
      alert("Erro na automação: " + err.message);
    } finally {
      setFazendoCadastroSmiles(false);
    }
  };

  const handleSelectUser = async (u) => {
    if (!u) {
      setUsuarioSelecionado(null);
      return;
    }
    
    setUsuarioSelecionado(u);
    setMostrarSenhaLivelo(false);
    setMostrarSenhaSmiles(false);
    setMostrarSenhaAcesso(false);
    setMostrarInputPendencia(false);
    setMotivoPendenciaInput("");
    setPendenciasSelect({
      nome: false,
      email: false,
      telefone: false,
      pix: false,
      liveloCredenciais: false,
      docFrente: false,
      docVerso: false,
      selfie: false,
      printLiveloTelefone: false,
    });
    setEditMode(false);
    setEditNome(u.nome || "");
    setEditCpf(u.cpf || "");
    setEditEmail(u.email || "");
    setEditTelefone(u.telefone || "");
    setEditDataNascimento(u.dataNascimento || "");
    setEditPix(u.pix || "");
    setEditLiveloEmail(u.liveloEmail || "");
    setEditLiveloSenha(u.liveloSenha || "");
    setEditSmilesStatus(u.smilesStatus || "NAO_INICIADO");
    setEditSmilesEmail(u.smilesEmail || "");
    setEditSmilesSenha(u.smilesSenha || "");
    setEditSmilesErro(u.smilesErro || "");
    setEditSenha(u.senha || "");
    setEditIndicador(u.indicador?.cpf || u.indicador?.telefone || "");

    // Busca as imagens pesadas de forma assíncrona
    setCarregandoImagens(true);
    try {
      const res = await adminFetch(`/api/admin/users/images?userId=${u.id}`);
      const data = await res.json();
      if (res.ok && data.images) {
        setUsuarioSelecionado(prev => prev && prev.id === u.id ? { ...prev, ...data.images } : prev);
      }
    } catch (e) {
      console.error("Erro ao buscar imagens:", e);
    } finally {
      setCarregandoImagens(false);
    }
  };

  const handleSaveEdit = async () => {
    setSalvandoEdicao(true);
    try {
      const res = await adminFetch("/api/admin/users/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: usuarioSelecionado.id,
          nome: editNome,
          cpf: editCpf,
          email: editEmail,
          telefone: editTelefone,
          dataNascimento: editDataNascimento,
          pix: editPix,
          liveloEmail: editLiveloEmail,
          liveloSenha: editLiveloSenha,
          senha: editSenha,
          indicadorRef: editIndicador,
          smilesStatus: editSmilesStatus,
          smilesEmail: editSmilesEmail,
          smilesSenha: editSmilesSenha,
          smilesErro: editSmilesErro,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Erro ao atualizar dados do usuário.");
      }

      // Atualiza lista localmente
      setUsers((prevUsers) =>
        prevUsers.map((u) => (u.id === usuarioSelecionado.id ? { ...u, ...data.user } : u))
      );

      // Atualiza modal
      setUsuarioSelecionado(data.user);
      setEditMode(false);
      
      // Recarrega todos os usuários para garantir que todos os saldos de indicações estejam atualizados
      fetchUsers();
    } catch (error) {
      alert(error.message);
    } finally {
      setSalvandoEdicao(false);
    }
  };

  useEffect(() => {
    const adminNomeLocal = sessionStorage.getItem("admin_nome");
    const adminRoleLocal = sessionStorage.getItem("admin_role") || "SUPER_ADMIN";

    // Verifica autenticidade do cookie JWT no servidor
    fetch("/api/admin/session")
      .then(res => {
        if (!res.ok) {
          sessionStorage.clear();
          router.push("/admin/login");
          return null;
        }
        return res.json();
      })
      .then(data => {
        if (!data) return;
        setAdminNome(adminNomeLocal || "Administrador");
        const role = data.adminRole || adminRoleLocal;
        setAdminRole(role);
        fetchUsers();
        fetchConfig();
        if (role === "SUPER_ADMIN") {
          fetchAssistants();
        }
      });

    // Ping de atividade a cada 1 minuto
    const pingAtividade = async () => {
      try {
        await fetch("/api/admin/ping", { method: "POST" });
      } catch (err) {}
    };
    pingAtividade(); 
    const interval = setInterval(pingAtividade, 60000);
    return () => clearInterval(interval);
  }, []);




  const fetchConfig = async () => {
    try {
      const res = await adminFetch("/api/admin/config");
      const data = await res.json();
      if (res.ok && data.config) {
        setAvisoGlobal(data.config.aviso);
        setWhatsappGrupoLink(data.config.groupLink || "");
        setActiveBatchId(data.config.activeBatchId || null);
      }
      const resBatches = await adminFetch("/api/admin/config/batches");
      const dataBatches = await resBatches.json();
      if (resBatches.ok && dataBatches.batches) {
        setBatches(dataBatches.batches);
      }
    } catch (error) {
      console.error("Erro ao carregar config", error);
    }
  };

  
  const handleLockBatch = async () => {
    if (!confirm("Tem certeza que deseja travar o lote atual e iniciar um novo? Isso afetará todas as novas aprovações.")) return;
    setLockingBatch(true);
    try {
      const res = await adminFetch("/api/admin/config/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "LOCK_AND_CREATE_NEXT" }),
      });
      if (!res.ok) throw new Error("Erro ao travar lote");
      await fetchConfig();
      alert("Novo lote iniciado com sucesso!");
    } catch (error) {
      alert(error.message);
    } finally {
      setLockingBatch(false);
    }
  };

  const handleUpdateBatchAviso = async (batchId, aviso) => {
    setUpdatingBatchId(batchId);
    try {
      const res = await adminFetch("/api/admin/config/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPDATE_AVISO", batchId, aviso }),
      });
      if (!res.ok) throw new Error("Erro ao atualizar aviso");
      alert("Aviso atualizado com sucesso!");
    } catch (error) {
      alert(error.message);
    } finally {
      setUpdatingBatchId(null);
    }
  };

  const handleToggleBatchRelease = async (batchId, currentStatus) => {
    const nextStatus = !currentStatus;
    if (!confirm(nextStatus 
      ? "Tem certeza que deseja LIBERAR ESTE LOTE PARA SAQUE? Os usuários que tiverem saldo neste lote poderão sacar imediatamente via PIX."
      : "Tem certeza que deseja BLOQUEAR O SAQUE deste lote?"
    )) return;

    try {
      const res = await adminFetch("/api/admin/batches/release", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId, liberadoSaque: nextStatus })
      });
      if (res.ok) {
        alert(`Lote ${nextStatus ? "liberado" : "bloqueado"} com sucesso!`);
        fetchConfig(); // Atualiza a lista de lotes
      } else {
        const data = await res.json();
        alert(data.error);
      }
    } catch (error) {
      console.error(error);
      alert("Erro ao alterar o status do lote.");
    }
  };

  const handleSaveAviso = async () => {
    setSalvandoAviso(true);
    try {
      const res = await adminFetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aviso: avisoGlobal, groupLink: whatsappGrupoLink }),
      });
      if (!res.ok) throw new Error("Erro ao salvar configurações");
      alert("Configurações salvas com sucesso!");
    } catch (error) {
      alert(error.message);
    } finally {
      setSalvandoAviso(false);
    }
  };

  const handleRegistrarPagamento = async () => {
    if (!valorPagamento || isNaN(valorPagamento) || parseFloat(valorPagamento) <= 0) {
      alert("Digite um valor válido para o pagamento.");
      return;
    }

    setSalvandoPagamento(true);
    try {
      const res = await adminFetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: usuarioSelecionado.id,
          valor: parseFloat(valorPagamento),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao registrar pagamento.");

      alert("Pagamento registrado com sucesso!");
      setValorPagamento("");
      
      // Atualiza usuário selecionado
      const saldoTotalAtual = usuarioSelecionado.financeiro.saldoTotal;
      const novoSaldoTotal = saldoTotalAtual - parseFloat(valorPagamento);
      
      setUsuarioSelecionado({
        ...usuarioSelecionado,
        financeiro: {
          ...usuarioSelecionado.financeiro,
          saldoTotal: novoSaldoTotal < 0 ? 0 : novoSaldoTotal,
          saldoPago: data.user.saldoPago
        }
      });
      
      // Atualiza lista
      fetchUsers();
    } catch (error) {
      alert(error.message);
    } finally {
      setSalvandoPagamento(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setErro("");
    try {
      const res = await adminFetch("/api/admin/users");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao carregar lista de usuários.");
      }
      setUsers(data.users);
    } catch (error) {
      console.error(error);
      setErro(error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchMinhaRede = async () => {
    setLoadingMinhaRede(true);
    try {
      const res = await adminFetch("/api/admin/me");
      const data = await res.json();
      if (res.ok) {
        setMinhaRede(data);
      } else {
        alert(data.error || "Erro ao carregar dados da rede pessoal.");
      }
    } catch (err) {
      console.error(err);
      alert("Erro ao buscar dados da rede pessoal.");
    } finally {
      setLoadingMinhaRede(false);
    }
  };

  useEffect(() => {
    if (abaAtiva === "minha_rede") {
      fetchMinhaRede();
    }
    if (abaAtiva === "dados_coletados") {
      adminFetch("/api/admin/export-logs")
        .then(res => res.json())
        .then(data => { if (Array.isArray(data)) setExportLogs(data); })
        .catch(() => {});
    }
    if (abaAtiva === "indicacoes") {
      fetchReferralUsers();
    }
    if (abaAtiva === "contabilidade") {
      fetchContabilidade(mesSelecionado);
    }
  }, [abaAtiva]);

  const fetchContabilidade = async (mes) => {
    setLoadingContabilidade(true);
    try {
      const res = await adminFetch(`/api/admin/accounting?mes=${mes}`);
      const data = await res.json();
      if (data.success) {
        setContabilidadeOps(data.operacoes);
        setContabilidadeConsolidado(data.consolidado);
      }
    } catch (e) { console.error(e); }
    setLoadingContabilidade(false);
  };

  const handleSalvarOp = async () => {
    if (!novaOpUsuarioSelecionado || !novaOpCampanha || !novaOpReceita) {
      setOpMsg({ text: "Preencha Titular, Campanha e Receita Bruta.", type: "error" });
      return;
    }
    setSalvandoOp(true);
    setOpMsg({ text: "", type: "" });
    try {
      const url = editandoOp ? `/api/admin/accounting/${editandoOp}` : "/api/admin/accounting";
      const method = editandoOp ? "PUT" : "POST";
      const res = await adminFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: novaOpUsuarioSelecionado?.id,
          campanhaNome: novaOpCampanha,
          receitaBruta: parseFloat(novaOpReceita) || 0,
          custoSmiles: parseFloat(novaOpSmiles) || 0,
          custoLivelo: parseFloat(novaOpLivelo) || 0,
          comissaoUso: parseFloat(novaOpComUso) || VALOR_CONTA,
          comissaoIndicacao: parseFloat(novaOpComInd) || 0,
          observacoes: novaOpObs
        })
      });
      const data = await res.json();
      if (data.success) {
        setOpMsg({ text: editandoOp ? "✅ Operação atualizada!" : "✅ Operação registrada com sucesso!", type: "success" });
        setModalNovaOp(false);
        setEditandoOp(null);
        setNovaOpUsuarioSelecionado(null);
        setNovaOpBusca("");
        setNovaOpCampanha("");
        setNovaOpReceita("");
        setNovaOpSmiles("0");
        setNovaOpLivelo("0");
        setNovaOpComUso(String(VALOR_CONTA));
        setNovaOpComInd("0");
        setNovaOpObs("");
        fetchContabilidade(mesSelecionado);
      } else {
        setOpMsg({ text: `❌ ${data.error}`, type: "error" });
      }
    } catch (e) { setOpMsg({ text: "❌ Erro ao salvar.", type: "error" }); }
    setSalvandoOp(false);
  };

  const handleExcluirOp = async (id) => {
    if (!confirm("Tem certeza que deseja excluir esta operação?")) return;
    try {
      await adminFetch(`/api/admin/accounting/${id}`, { method: "DELETE" });
      fetchContabilidade(mesSelecionado);
    } catch (e) { console.error(e); }
  };

  const handleBulkPreview = async (lista) => {
    if (!lista.trim()) { setBulkPreview([]); setBulkNaoEncontrados([]); return; }
    setBulkLoadingPreview(true);
    try {
      const res = await adminFetch('/api/admin/accounting/bulk?lista=' + encodeURIComponent(lista));
      const data = await res.json();
      if (data.success) { setBulkPreview(data.usuarios); setBulkNaoEncontrados(data.naoEncontrados); }
    } catch (e) { console.error(e); }
    setBulkLoadingPreview(false);
  };

  const handleSalvarBulk = async () => {
    if (!bulkCampanha || !bulkReceita || bulkPreview.length === 0) {
      setBulkMsg({ text: 'Preencha a campanha, receita e cole a lista de CPFs.', type: 'error' });
      return;
    }
    setSalvandoBulk(true);
    setBulkMsg({ text: '', type: '' });
    try {
      const cpfs = bulkPreview.map(u => u.cpf.replace(/\D/g, ''));
      const res = await adminFetch('/api/admin/accounting/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cpfs,
          campanhaNome: bulkCampanha,
          receitaBruta: parseFloat(bulkReceita) || 0,
          custoSmiles: parseFloat(bulkSmiles) || 0,
          custoLivelo: parseFloat(bulkLivelo) || 0,
          comissaoUso: bulkComUso,
          comissaoIndicacao: bulkComInd,
          observacoes: bulkObs
        })
      });
      const data = await res.json();
      if (data.success) {
        setBulkMsg({ text: data.message, type: 'success' });
        setModalBulkOp(false);
        setBulkLista(''); setBulkPreview([]); setBulkNaoEncontrados([]);
        setBulkCampanha(''); setBulkReceita(''); setBulkSmiles('0'); setBulkLivelo('0'); setBulkComUso('auto'); setBulkComInd('auto'); setBulkObs('');
        fetchContabilidade(mesSelecionado);
      } else {
        setBulkMsg({ text: '❌ ' + data.error, type: 'error' });
      }
    } catch (e) { setBulkMsg({ text: '❌ Erro ao salvar.', type: 'error' }); }
    setSalvandoBulk(false);
  };

  const fetchReferralUsers = async () => {
    setLoadingReferral(true);
    try {
      const res = await adminFetch("/api/admin/referral-control");
      const data = await res.json();
      if (data.success) setReferralUsers(data.users);
    } catch (e) { console.error(e); }
    setLoadingReferral(false);
  };

  const handleLiberarLink = async () => {
    if (!referralCpf.trim()) return;
    setReferralMsg({ text: "", type: "" });
    try {
      const res = await adminFetch("/api/admin/referral-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf: referralCpf }),
      });
      const data = await res.json();
      if (res.ok) {
        setReferralMsg({ text: `✅ Link liberado para ${data.userName}`, type: "success" });
        setReferralCpf("");
        fetchReferralUsers();
      } else {
        setReferralMsg({ text: `❌ ${data.error}`, type: "error" });
      }
    } catch (e) {
      setReferralMsg({ text: "❌ Erro ao liberar link", type: "error" });
    }
  };

  const handleRevogarLink = async (userId) => {
    try {
      await adminFetch("/api/admin/referral-control", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      fetchReferralUsers();
    } catch (e) { console.error(e); }
  };

  const handleBulkReferral = async (action) => {
    setReferralBulkLoading(true);
    try {
      const res = await adminFetch("/api/admin/referral-control/bulk", {
        method: action === "enable" ? "POST" : "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        setReferralMsg({ text: `✅ ${data.message}`, type: "success" });
        fetchReferralUsers();
      }
    } catch (e) {
      setReferralMsg({ text: "❌ Erro na operação em massa", type: "error" });
    }
    setReferralBulkLoading(false);
  };


  // Refresh silencioso para pull-to-refresh
  const silentRefreshAdmin = useCallback(async () => {
    setIsRefreshingAdmin(true);
    try {
      const res = await adminFetch("/api/admin/users");
      const data = await res.json();
      if (res.ok) setUsers(data.users);
    } catch (err) {
      console.error("[Admin Pull Refresh]", err);
    } finally {
      setIsRefreshingAdmin(false);
    }
  }, []);

  const handleAdminTouchStart = useCallback((e) => {
    if (window.scrollY === 0) touchStartYAdmin.current = e.touches[0].clientY;
  }, []);

  const handleAdminTouchMove = useCallback((e) => {
    if (touchStartYAdmin.current === 0) return;
    const delta = e.touches[0].clientY - touchStartYAdmin.current;
    if (delta > 0 && window.scrollY === 0) {
      setIsPullingAdmin(true);
      setPullYAdmin(Math.min(delta, PULL_THRESHOLD_ADMIN + 20));
    }
  }, []);

  const handleAdminTouchEnd = useCallback(() => {
    if (pullYAdmin >= PULL_THRESHOLD_ADMIN) silentRefreshAdmin();
    setIsPullingAdmin(false);
    setPullYAdmin(0);
    touchStartYAdmin.current = 0;
  }, [pullYAdmin, silentRefreshAdmin]);

  const handleVerificarPrint = async (userId) => {
    setAnalisandoPrint(true);
    try {
      const res = await adminFetch("/api/admin/verificar-print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao analisar o print.");
      }
      const r = data.resultado;
      // Atualiza o usuário selecionado com o resultado da IA
      if (usuarioSelecionado && usuarioSelecionado.id === userId) {
        setUsuarioSelecionado((prev) => ({
          ...prev,
          printLiveloVeredito: r.veredito,
          printLiveloAnalise: JSON.stringify(r),
          printLiveloAnalisadoEm: r.analisadoEm,
        }));
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, printLiveloVeredito: r.veredito, printLiveloAnalise: JSON.stringify(r) }
            : u
        )
      );
    } catch (error) {
      alert(error.message);
    } finally {
      setAnalisandoPrint(false);
    }
  };

  const handleUpdateStatus = async (userId, novoStatus, motivo = null, forceBatchId = null) => {
    setAtualizandoStatus(true);
    try {
      const res = await adminFetch("/api/admin/users/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId, status: novoStatus, motivoPendencia: motivo, forceBatchId: forceBatchId || undefined }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Erro ao atualizar status do usuário.");
      }

      // Atualiza lista localmente
      setUsers((prevUsers) =>
        prevUsers.map((u) => (u.id === userId ? { ...u, status: novoStatus, motivoPendencia: motivo } : u))
      );

      // Atualiza modal se o usuário selecionado for o mesmo
      if (usuarioSelecionado && usuarioSelecionado.id === userId) {
        setUsuarioSelecionado((prev) => ({ ...prev, status: novoStatus, motivoPendencia: motivo }));
      }

      setMostrarInputPendencia(false);
      setMotivoPendenciaInput("");
      
      // Recarrega todos os usuários para recalcular as comissões de indicações
      fetchUsers();
    } catch (error) {
      alert(error.message);
    } finally {
      setAtualizandoStatus(false);
    }
  };

  const handleToggleUsed = async (userId, newUsedValue) => {
    try {
      const res = await adminFetch("/api/admin/users/toggle-used", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId, contaUsada: newUsedValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao alterar status da conta.");
      }
      
      // Atualiza lista localmente
      setUsers((prevUsers) =>
        prevUsers.map((u) => (u.id === userId ? { ...u, contaUsada: newUsedValue } : u))
      );
      
      // Atualiza modal se o usuário selecionado for o mesmo
      if (usuarioSelecionado && usuarioSelecionado.id === userId) {
        setUsuarioSelecionado((prev) => ({ ...prev, contaUsada: newUsedValue }));
      }
    } catch (error) {
      alert(error.message);
    }
  };

    const handleToggleLinkLiberado = async (userId, newState) => {
    try {
      const res = await adminFetch(`/api/admin/users/${userId}/link`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkLiberado: newState }),
      });
      if (!res.ok) throw new Error("Erro ao alterar permissão do link");
      setUsuarioSelecionado(prev => prev ? {...prev, linkLiberado: newState} : null);
      setUsers(prev => prev.map(u => u.id === userId ? {...u, linkLiberado: newState} : u));
    } catch (error) {
      alert(error.message);
    }
  };

  const handleExcluirUsuario = async (userId) => {
    const confirmar = confirm(
      "ATENÇÃO!\nTem certeza que deseja excluir permanentemente este cadastro e todos os seus pagamentos vinculados? Esta ação não poderá ser desfeita."
    );
    if (!confirmar) return;

    setExcluindoUsuario(true);
    try {
      const res = await adminFetch(`/api/admin/users?userId=${userId}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Erro ao excluir o cadastro.");
      }

      alert("Cadastro excluído com sucesso!");
      
      // Remove da lista local e fecha o modal
      setUsers((prevUsers) => prevUsers.filter((u) => u.id !== userId));
      setUsuarioSelecionado(null);
    } catch (error) {
      alert(error.message);
    } finally {
      setExcluindoUsuario(false);
    }
  };

  const logout = () => {
    sessionStorage.clear();
    router.push("/admin/login");
  };

  const handleExportarCSV = () => {
    // Filtra apenas quem tem saldo positivo no lote selecionado
    const listaExport = exportBatchId
      ? users.filter(u => (u.financeiro?.batches?.find(b => b.batchId === exportBatchId)?.saldoRestante || 0) > 0)
      : users.filter(u => (u.financeiro?.saldoTotal || 0) > 0);

    if (listaExport.length === 0) {
      alert("Nenhum pagamento pendente para exportar neste lote.");
      return;
    }
    
    const nomeLote = exportBatchId ? (batches.find(b => b.id === exportBatchId)?.name || "lote") : "todos_os_lotes";
    const headers = ["Nome", "CPF", "Chave PIX", "Valor a Pagar", "Lote"];
    const rows = listaExport.map(u => {
      const valor = exportBatchId
        ? (u.financeiro?.batches?.find(b => b.batchId === exportBatchId)?.saldoRestante || 0)
        : (u.financeiro?.saldoTotal || 0);
      const loteNome = exportBatchId
        ? (batches.find(b => b.id === exportBatchId)?.name || "")
        : (u.financeiro?.batches?.map(b => b.name).join("+") || "");
      return [
        u.nome.trim(),
        u.cpf.replace(/\D/g, ""),
        u.pix.trim(),
        valor.toFixed(2).replace(".", ","),
        loteNome
      ];
    });
    
    const csvContent = "\uFEFF" + [
      headers.join(";"),
      ...rows.map(e => e.join(";"))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    const dataHoje = new Date().toLocaleDateString("pt-BR").replace(/\//g, "-");
    link.setAttribute("download", `pagamentos_${nomeLote}_${dataHoje}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadVCF = () => {
    const targetUsers = users.filter(u => !u.isAdmin);
    if (targetUsers.length === 0) {
      alert("Nenhum contato cadastrado para exportar.");
      return;
    }
    
    let vcfContent = "";
    targetUsers.forEach(u => {
      const cleanName = u.nome.trim();
      let tel = u.telefone.replace(/\D/g, "");
      if (tel.length === 10 || tel.length === 11) {
        tel = "55" + tel;
      }
      
      vcfContent += "BEGIN:VCARD\n";
      vcfContent += "VERSION:3.0\n";
      vcfContent += `FN:Esmeris - ${cleanName}\n`;
      vcfContent += `TEL;TYPE=CELL,VOICE:${tel}\n`;
      vcfContent += "END:VCARD\n";
    });
    
    const blob = new Blob([vcfContent], { type: "text/vcard;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `todos_contatos_esmeris_${new Date().toLocaleDateString("pt-BR").replace(/\//g, "-")}.vcf`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopiarContatosWhatsApp = () => {
    const targetUsers = users.filter(u => !u.isAdmin);
    if (targetUsers.length === 0) {
      alert("Nenhum contato cadastrado para copiar.");
      return;
    }
    
    const telefones = targetUsers.map(u => {
      let tel = u.telefone.replace(/\D/g, "");
      if (tel.length === 10 || tel.length === 11) {
        tel = "55" + tel;
      }
      return tel;
    });
    
    const textToCopy = telefones.join(",");
    navigator.clipboard.writeText(textToCopy)
      .then(() => {
        alert(`${telefones.length} números copiados para a área de transferência! (Separados por vírgula)`);
      })
      .catch(err => {
        console.error("Erro ao copiar contatos:", err);
        alert("Não foi possível copiar os contatos automaticamente.");
      });
  };

  // Métricas calculadas
  const totalParceiros = users.length;
  const pendentes = users.filter((u) => u.status === "PENDENTE").length;
  const aprovados = users.filter((u) => u.status === "APROVADO").length;
  const contasNovas = users.filter((u) => u.status === "APROVADO" && !u.contaUsada).length;
  const contasUsadas = users.filter((u) => u.status === "APROVADO" && u.contaUsada).length;
  const rejeitados = users.filter((u) => u.status === "REJEITADO").length;
  const comPendencia = users.filter((u) => u.status === "PENDENCIA").length;
  const comPendenciaSmiles = users.filter((u) => {
    const mot = (u.motivoPendencia || "").toLowerCase();
    return u.status === "PENDENCIA" && (
      mot.includes("semcontasmiles") ||
      mot.includes("smiles") ||
      mot.includes("gol") ||
      u.smilesStatus === "ERRO"
    );
  }).length;
  const taxaAprovacao = totalParceiros > 0 ? Math.round((aprovados / totalParceiros) * 100) : 0;

  // Financeiro — filtragem por lote
  // getSaldoUser: retorna o saldo do usuário considerando o filtro de lote ativo
  const getSaldoParaExibicao = (u) => {
    if (!exportBatchId) return u.financeiro?.saldoTotal || 0;
    return u.financeiro?.batches?.find(b => b.batchId === exportBatchId)?.saldoRestante || 0;
  };

  // Lista base: sempre todos com saldo total > 0 (para contagem geral)
  const aReceberGeral = users.filter((u) => (u.financeiro?.saldoTotal || 0) > 0);
  // Lista filtrada: quando um lote estiver selecionado, mostra apenas quem tem saldo NESSE lote
  const aReceber = exportBatchId
    ? users.filter((u) => (u.financeiro?.batches?.find(b => b.batchId === exportBatchId)?.saldoRestante || 0) > 0)
    : aReceberGeral;
  const jaPagos = users.filter((u) => (u.financeiro?.saldoPago || 0) > 0);
  const totalAReceber = aReceber.reduce((acc, u) => acc + getSaldoParaExibicao(u), 0);
  const totalPagoGeral = users.reduce((acc, u) => acc + (u.financeiro?.saldoPago || 0), 0);
  const totalGerado = users.reduce((acc, u) => acc + (u.financeiro?.totalGanho || 0), 0);

  // Ranking top indicadores (quem tem mais indicados aprovados)
  const ranking = [...users]
    .map(u => ({ ...u, aprovadosCount: u.financeiro?.indicacoesAprovadas || 0 }))
    .filter(u => u.aprovadosCount > 0)
    .sort((a, b) => b.aprovadosCount - a.aprovadosCount)
    .slice(0, 7);
  const maxIndicacoes = ranking.length > 0 ? ranking[0].aprovadosCount : 1;

  const handlePagamentoRapido = async (userId, valor) => {
    if (!valor || isNaN(valor) || parseFloat(valor) <= 0) {
      alert("Digite um valor válido.");
      return;
    }
    setPagamentoRapidoId(null);
    setValorPagamentoRapido("");
    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          financeiro: {
            ...u.financeiro,
            saldoPago: (u.financeiro?.saldoPago || 0) + parseFloat(valor),
            saldoTotal: Math.max(0, (u.financeiro?.saldoTotal || 0) - parseFloat(valor)),
            batches: u.financeiro?.batches?.map(b => b.batchId === exportBatchId ? {...b, saldoRestante: Math.max(0, b.saldoRestante - parseFloat(valor))} : b)
          }
        };
      }
      return u;
    }));
    
    // Sem travamento global para permitir cliques simultâneos
    try {
      const res = await adminFetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, valor: parseFloat(valor), descricao: "Pagamento registrado pelo admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao registrar pagamento.");
      // Não damos fetchUsers() para não causar conflito de estado antigo
    } catch (error) {
      alert(error.message);
      fetchUsers();
    }
  };

  // Lista filtrada e ordenada
  const usuariosFiltrados = users.filter((user) => {
    const cleanBuscaCpf = busca.replace(/\D/g, "");
    const matchCpf = cleanBuscaCpf !== "" 
      ? user.cpf.replace(/\D/g, "").includes(cleanBuscaCpf)
      : false;

    const matchBusca =
      user.nome.toLowerCase().includes(busca.toLowerCase()) ||
      matchCpf ||
      user.email.toLowerCase().includes(busca.toLowerCase());
      
    let matchStatus = false;
    if (filtroStatus === "TODOS") {
      matchStatus = true;
    } else if (filtroStatus === "NOVAS") {
      matchStatus = user.status === "APROVADO" && !user.contaUsada;
    } else if (filtroStatus === "USADAS") {
      matchStatus = user.status === "APROVADO" && user.contaUsada;
    } else if (filtroStatus === "PENDENCIA_SMILES") {
      const mot = (user.motivoPendencia || "").toLowerCase();
      matchStatus = user.status === "PENDENCIA" && (
        mot.includes("semcontasmiles") ||
        mot.includes("smiles") ||
        mot.includes("gol") ||
        user.smilesStatus === "ERRO"
      );
    } else {
      matchStatus = user.status === filtroStatus;
    }
    
    return matchBusca && matchStatus;
  });

  // Se o filtro for PENDENTE, ordena pelos mais antigos primeiro (ordem de chegada)
  if (filtroStatus === "PENDENTE") {
    usuariosFiltrados.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  // --- RANKING CALCULATION ---
  const currentDate = new Date();
  const currentMonthIdx = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();
  const nomeMeses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const nomeMesAtual = nomeMeses[currentMonthIdx];

  // Regra de datas do Ranking:
  let rankingStartDate = new Date(currentYear, currentMonthIdx, 1, 0, 0, 0); // Padrão: dia 01
  let rankingEndDate = new Date(currentYear, currentMonthIdx + 1, 0, 23, 59, 59); // Padrão: último dia

  // Exceção especial pedida pelo admin: Campanha de Agosto começou dia 29/07
  if (currentMonthIdx === 7 && currentYear === 2026) {
    rankingStartDate = new Date(2026, 6, 29, 0, 0, 0);
  }

  const getIndicadosMes = (userObj) => {
    if (!userObj.indicados) return 0;
    return userObj.indicados.filter(i => {
      if (i.status !== "APROVADO") return false;
      if (!i.createdAt) return false;
      const dt = new Date(i.createdAt);
      return dt >= rankingStartDate && dt <= rankingEndDate;
    }).length;
  };

  const getIndicadosTotal = (userObj) => {
    if (!userObj.indicados) return 0;
    return userObj.indicados.filter(i => i.status === "APROVADO").length;
  };

  const lideresParaRanking = usuariosFiltrados.filter(u => getIndicadosTotal(u) > 0);

  const rankingGeral = [...lideresParaRanking]
    .map(u => ({ ...u, indicadosAprovados: getIndicadosTotal(u) }))
    .sort((a, b) => b.indicadosAprovados - a.indicadosAprovados)
    .slice(0, 10);

  const rankingMes = [...lideresParaRanking]
    .map(u => ({ ...u, indicadosMes: getIndicadosMes(u) }))
    .filter(u => u.indicadosMes > 0)
    .sort((a, b) => b.indicadosMes - a.indicadosMes)
    .slice(0, 10);

  const getAdminReferralLink = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://esmerismilhas.com";
    const userCod = minhaRede?.user?.cpf ? minhaRede.user.cpf.replace(/\D/g, "") : "00000000000";
    return `${origin}/cadastro?ref=${userCod}`;
  };

  const copyAdminLink = () => {
    navigator.clipboard.writeText(getAdminReferralLink());
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 3000);
  };

  return (
    <>
    <div
      className="min-h-screen flex flex-col bg-slate-950 text-slate-100 relative overflow-hidden"
      onTouchStart={handleAdminTouchStart}
      onTouchMove={handleAdminTouchMove}
      onTouchEnd={handleAdminTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      <div
        className="fixed top-0 left-0 right-0 z-50 flex justify-center pointer-events-none transition-all duration-200"
        style={{
          transform: `translateY(${isPullingAdmin ? Math.min(pullYAdmin - 40, 40) : isRefreshingAdmin ? 16 : -60}px)`,
          opacity: isPullingAdmin || isRefreshingAdmin ? 1 : 0,
        }}
      >
        <div className="bg-slate-800 border border-pink-500/30 rounded-full p-2 shadow-lg shadow-pink-500/20">
          <svg
            className={`w-6 h-6 text-pink-400 ${isRefreshingAdmin ? "animate-spin" : ""}`}
            style={{
              transform: isPullingAdmin && !isRefreshingAdmin
                ? `rotate(${Math.min((pullYAdmin / PULL_THRESHOLD_ADMIN) * 360, 360)}deg)`
                : undefined,
              transition: isRefreshingAdmin ? undefined : "transform 0.1s",
            }}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </div>
      </div>
      {/* Background decoration */}
      <div className="absolute top-[-20%] right-[-10%] w-[60%] h-[60%] bg-pink-600/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Header / Navbar */}
      <header className="w-full glass border-b border-white/5 py-4 px-6 md:px-12 flex justify-between items-center z-10 sticky top-0 bg-slate-900/80">
        <div className="flex items-center gap-3">
          <Logo className="w-10 h-10" />
          <div className="flex flex-col">
            <span className="text-xl font-bold tracking-widest text-slate-200 leading-tight">ESMERIS</span>
            <span className="text-xs font-semibold tracking-[0.25em] text-pink-500 leading-tight">PAINEL ADMIN</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex flex-col text-right">
            <span className="text-sm font-bold text-white">{adminNome}</span>
            <span className="text-xs text-pink-400 font-medium">Administrador Geral</span>
          </div>
          <button
            onClick={logout}
            className="text-xs font-bold text-slate-400 hover:text-white cursor-pointer px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors border border-slate-700/50"
          >
            Sair do Painel
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 max-w-7xl mx-auto w-full z-10 space-y-8">

        {/* ===== PAINEL ANALYTICS FUTURISTA ===== */}
        <div className="space-y-6">

          {/* Linha 1 — KPI Cards principais */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

            {/* Total Pago */}
            <div className="relative glass rounded-2xl p-5 overflow-hidden border border-emerald-500/20 bg-gradient-to-br from-emerald-950/40 to-slate-900/80 group hover:border-emerald-500/40 transition-all">
              <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-emerald-500/10 rounded-full blur-xl group-hover:bg-emerald-500/20 transition-all" />
              <p className="text-[10px] font-bold text-emerald-400/70 uppercase tracking-widest mb-2">Total Distribuído</p>
              <p className="text-2xl md:text-3xl font-black text-emerald-300">
                R$ {totalPagoGeral.toFixed(2).replace('.', ',')}
              </p>
              <p className="text-xs text-slate-500 mt-1">{jaPagos.length} parceiro{jaPagos.length !== 1 ? 's' : ''} quitado{jaPagos.length !== 1 ? 's' : ''}</p>
              <div className="absolute top-4 right-4 w-8 h-8 bg-emerald-500/10 rounded-lg flex items-center justify-center">
                <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
            </div>

            {/* A Receber */}
            <div className="relative glass rounded-2xl p-5 overflow-hidden border border-red-500/20 bg-gradient-to-br from-red-950/40 to-slate-900/80 group hover:border-red-500/40 transition-all">
              <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-red-500/10 rounded-full blur-xl group-hover:bg-red-500/20 transition-all" />
              <p className="text-[10px] font-bold text-red-400/70 uppercase tracking-widest mb-2">Pendente Pagar</p>
              <p className="text-2xl md:text-3xl font-black text-red-300">
                R$ {totalAReceber.toFixed(2).replace('.', ',')}
              </p>
              <p className="text-xs text-slate-500 mt-1">{aReceber.length} aguardando pagamento</p>
              <div className="absolute top-4 right-4 w-8 h-8 bg-red-500/10 rounded-lg flex items-center justify-center">
                <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
            </div>

            {/* Total Gerado */}
            <div className="relative glass rounded-2xl p-5 overflow-hidden border border-cyan-500/20 bg-gradient-to-br from-cyan-950/40 to-slate-900/80 group hover:border-cyan-500/40 transition-all">
              <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-cyan-500/10 rounded-full blur-xl group-hover:bg-cyan-500/20 transition-all" />
              <p className="text-[10px] font-bold text-cyan-400/70 uppercase tracking-widest mb-2">Volume Total Gerado</p>
              <p className="text-2xl md:text-3xl font-black text-cyan-300">
                R$ {totalGerado.toFixed(2).replace('.', ',')}
              </p>
              <p className="text-xs text-slate-500 mt-1">bônus + comissões</p>
              <div className="absolute top-4 right-4 w-8 h-8 bg-cyan-500/10 rounded-lg flex items-center justify-center">
                <svg className="w-4 h-4 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
              </div>
            </div>

            {/* Taxa de Aprovação */}
            <div className="relative glass rounded-2xl p-5 overflow-hidden border border-purple-500/20 bg-gradient-to-br from-purple-950/40 to-slate-900/80 group hover:border-purple-500/40 transition-all">
              <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-purple-500/10 rounded-full blur-xl group-hover:bg-purple-500/20 transition-all" />
              <p className="text-[10px] font-bold text-purple-400/70 uppercase tracking-widest mb-2">Taxa de Aprovação</p>
              <p className="text-2xl md:text-3xl font-black text-purple-300">{taxaAprovacao}%</p>
              <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5">
                <div className="bg-gradient-to-r from-purple-500 to-pink-500 h-1.5 rounded-full transition-all duration-1000" style={{ width: `${taxaAprovacao}%` }} />
              </div>
              <p className="text-xs text-slate-500 mt-1">{aprovados} de {totalParceiros} cadastros</p>
            </div>
          </div>

          {/* Linha 2 — Status breakdown + Ranking */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Status Breakdown */}
            <div className="glass rounded-2xl p-6 border border-slate-700/30 space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-white text-sm uppercase tracking-widest">Status dos Cadastros</h3>
                <span className="text-xs text-slate-500">{totalParceiros} total</span>
              </div>

              {[
                { label: 'Aprovados', count: aprovados, color: 'bg-emerald-500', textColor: 'text-emerald-400' },
                { label: 'Em Análise', count: pendentes, color: 'bg-amber-500', textColor: 'text-amber-400' },
                { label: 'Contas Novas', count: contasNovas, color: 'bg-cyan-500', textColor: 'text-cyan-400' },
                { label: 'Contas Usadas', count: contasUsadas, color: 'bg-purple-500', textColor: 'text-purple-400' },
                { label: 'Com Pendência', count: comPendencia, color: 'bg-orange-500', textColor: 'text-orange-400' },
                { label: 'Rejeitados', count: rejeitados, color: 'bg-rose-500', textColor: 'text-rose-400' },
              ].map(item => (
                <div key={item.label}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs text-slate-400 font-medium">{item.label}</span>
                    <span className={`text-xs font-black ${item.textColor}`}>{item.count}</span>
                  </div>
                  <div className="w-full bg-slate-800/80 rounded-full h-1.5">
                    <div
                      className={`${item.color} h-1.5 rounded-full transition-all duration-700`}
                      style={{ width: totalParceiros > 0 ? `${Math.round((item.count / totalParceiros) * 100)}%` : '0%' }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Ranking Top Indicadores */}
            <div className="lg:col-span-2 glass rounded-2xl p-6 border border-slate-700/30">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="font-bold text-white text-sm uppercase tracking-widest">🏆 Ranking de Indicadores</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Parceiros que mais trouxeram cadastros aprovados</p>
                </div>
                <div className="px-3 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded-full">
                  <span className="text-xs text-yellow-400 font-bold">Top {ranking.length}</span>
                </div>
              </div>

              {ranking.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-slate-500 text-sm">Nenhuma indicação aprovada ainda.</p>
                </div>
              ) : (
                <div className="flex flex-col h-[280px] justify-between pt-6">
                  {/* Área do Gráfico */}
                  <div className="flex-1 flex relative items-end h-[200px] border-b border-l border-slate-800 pb-2 pl-4">
                    
                    {/* Linhas de Grade e Escala Y */}
                    <div className="absolute left-[-45px] top-0 bottom-2 flex flex-col justify-between text-[10px] text-slate-500 text-right w-8 pointer-events-none font-mono font-bold">
                      <span>{maxIndicacoes}</span>
                      <span>{Math.round(maxIndicacoes / 2)}</span>
                      <span>0</span>
                    </div>
                    
                    {/* Gridlines Horizontais */}
                    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-2 pl-2">
                      <div className="w-full border-t border-slate-800/30 h-0" />
                      <div className="w-full border-t border-slate-800/30 h-0" />
                      <div className="w-full h-0" />
                    </div>

                    {/* Barras do Gráfico */}
                    <div className="flex-1 flex justify-around items-end h-full relative z-10 px-2 gap-2">
                      {ranking.map((u, i) => {
                        const barPct = Math.round((u.aprovadosCount / maxIndicacoes) * 100);
                        const firstWord = u.nome.split(" ")[0];
                        const barColors = [
                          'from-cyan-400 to-cyan-500 shadow-cyan-500/10',
                          'from-pink-500 to-rose-500 shadow-pink-500/10',
                          'from-purple-500 to-indigo-500 shadow-purple-500/10',
                          'from-emerald-400 to-teal-500 shadow-emerald-500/10',
                          'from-yellow-400 to-amber-500 shadow-yellow-500/10',
                          'from-sky-400 to-blue-500 shadow-sky-500/10',
                          'from-violet-500 to-fuchsia-500 shadow-violet-500/10'
                        ];
                        
                        return (
                          <div key={u.id} className="flex flex-col items-center group relative w-full max-w-[60px] h-full justify-end">
                            
                            {/* Balão com Detalhes (Tooltip ao passar o mouse) */}
                            <div className="absolute bottom-[calc(100%+12px)] opacity-0 group-hover:opacity-100 bg-slate-900 border border-slate-700 text-white text-[11px] p-3 rounded-2xl shadow-2xl transition-all duration-200 pointer-events-none z-50 w-44 text-center -translate-y-2 group-hover:translate-y-0">
                              <p className="font-bold text-slate-200 truncate">{u.nome}</p>
                              <p className="text-cyan-400 font-black mt-1 text-sm">{u.aprovadosCount} Indicações</p>
                              <p className="text-[10px] text-emerald-400 font-semibold mt-0.5">R$ {(u.financeiro?.valorIndicacoes || 0).toFixed(2)} Gerados</p>
                              <div className="absolute top-[100%] left-1/2 -translate-x-1/2 border-x-4 border-x-transparent border-t-4 border-t-slate-700" />
                            </div>

                            {/* Valor das indicações no topo de cada barra */}
                            <span className="text-[11px] font-black text-slate-400 mb-1.5 group-hover:text-cyan-400 transition-colors">
                              {u.aprovadosCount}
                            </span>

                            {/* Barra Vertical */}
                            <div 
                              className={`w-8 md:w-11 bg-gradient-to-t ${barColors[i] || barColors[0]} rounded-t-lg shadow-lg hover:brightness-110 hover:-translate-y-1 transition-all duration-500 cursor-pointer`}
                              style={{ height: `${Math.max(barPct, 8)}%` }}
                            />
                            
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Legenda X (Primeiro nome do parceiro) */}
                  <div className="flex justify-around pl-4 text-[10px] text-slate-400 font-bold mt-3">
                    {ranking.map((u) => {
                      const firstWord = u.nome.split(" ")[0];
                      return (
                        <div key={u.id} className="w-full max-w-[60px] text-center truncate" title={u.nome}>
                          {firstWord}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Linha 3 — Mini KPIs secundários */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Cadastros', value: totalParceiros, icon: '👥', color: 'text-slate-300' },
              { label: 'Análise Pendente', value: pendentes, icon: '⏳', color: 'text-amber-400', pulse: true },
              { label: 'Contas Novas', value: contasNovas, icon: '✨', color: 'text-cyan-400' },
              { label: 'Contas Usadas', value: contasUsadas, icon: '✅', color: 'text-purple-400' },
            ].map(item => (
              <div key={item.label} className="glass rounded-xl p-4 flex items-center gap-3 border border-slate-700/30 hover:border-slate-600/50 transition-all">
                <span className="text-2xl">{item.icon}</span>
                <div>
                  <p className={`text-xl font-black ${item.color} ${item.pulse ? 'animate-pulse' : ''}`}>{item.value}</p>
                  <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">{item.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Aviso Global & WhatsApp Config */}
        {adminRole === "SUPER_ADMIN" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            
{/* Gestão de Lotes */}
            <div className="glass p-6 md:p-8 rounded-3xl space-y-4 flex flex-col justify-between col-span-1 md:col-span-2 border-t-4 border-t-purple-500">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <span className="text-2xl">🗂️</span>
                    Gestão Dinâmica de Lotes
                  </h3>
                  <p className="text-xs text-slate-400 max-w-2xl">
                    O lote ativo é onde os novos cadastros aprovados são guardados. Quando bater a meta de R$ do lote, trave o lote atual para abrir um novo automaticamente.
                  </p>
                </div>
                <button
                  onClick={handleLockBatch}
                  disabled={lockingBatch}
                  className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-red-500/20 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
                >
                  {lockingBatch ? "Processando..." : "🔒 Travar Lote e Criar Próximo"}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
                {batches.map(batch => (
                  <div key={batch.id} className={`p-5 rounded-2xl border ${batch.id === activeBatchId ? 'bg-purple-900/20 border-purple-500/50' : 'bg-slate-900/50 border-slate-700/50'}`}>
                    <div className="flex justify-between items-center mb-3">
                      <h4 className="font-bold text-white">{batch.name}</h4>
                      {batch.id === activeBatchId ? (
                        <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 text-[10px] font-bold rounded uppercase">🟢 Ativo</span>
                      ) : (
                        <span className="px-2 py-1 bg-slate-800 text-slate-400 text-[10px] font-bold rounded uppercase">🔒 Travado</span>
                      )}
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] text-slate-400 uppercase font-bold">Aviso do Lote (Aparece no Painel)</label>
                      <input
                        type="text"
                        defaultValue={batch.aviso}
                        onBlur={(e) => { if (e.target.value !== batch.aviso) handleUpdateBatchAviso(batch.id, e.target.value) }}
                        placeholder="Ex: Pagamento dia 10/09"
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:border-purple-500 outline-none"
                      />
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-slate-700/50">
                      <button
                        onClick={() => handleToggleBatchRelease(batch.id, batch.liberadoSaque)}
                        className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                          batch.liberadoSaque
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30"
                            : "bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700"
                        }`}
                      >
                        {batch.liberadoSaque ? "✅ LOTE LIBERADO PARA SAQUE" : "Bloqueado para Saque (Clique p/ Liberar)"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>


            {/* Link do Grupo do WhatsApp */}
            <div className="glass p-6 md:p-8 rounded-3xl space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span className="text-xl">📢</span>
                  Canal de Avisos / Grupo do WhatsApp
                </h3>
                <p className="text-xs text-slate-400">Link de convite do WhatsApp para os novos parceiros entrarem com 1 clique. Deixe em branco para ocultar.</p>
              </div>
              <div className="flex gap-4 items-center">
                <input
                  type="text"
                  value={whatsappGrupoLink}
                  onChange={(e) => setWhatsappGrupoLink(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="flex-1 px-4 py-3 bg-slate-800/50 border border-slate-700/50 rounded-xl focus:outline-none focus:border-cyan-500 text-white placeholder:text-slate-500 text-sm"
                />
                <button
                  onClick={handleSaveAviso}
                  disabled={salvandoAviso}
                  className="px-6 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50 text-sm whitespace-nowrap"
                >
                  {salvandoAviso ? "Salvando..." : "Salvar Link"}
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ===== ABAS PRINCIPAIS ===== */}
        <div className="flex gap-2 p-1.5 bg-slate-900/60 border border-slate-800 rounded-2xl w-fit">
          <button
            onClick={() => setAbaAtiva("cadastros")}
            className={`px-6 py-3 rounded-xl font-bold text-sm transition-all ${
              abaAtiva === "cadastros" ? "bg-pink-600 text-white shadow-lg shadow-pink-500/20" : "text-slate-400 hover:text-white"
            }`}
          >
            👥 Cadastros
          </button>
          {adminRole === "SUPER_ADMIN" && (
            <button
              onClick={() => setAbaAtiva("pagamentos")}
              className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                abaAtiva === "pagamentos" ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20" : "text-slate-400 hover:text-white"
              }`}
            >
              💰 Pagamentos
              {aReceber.length > 0 && (
                <span className="bg-red-500 text-white text-xs font-black px-2 py-0.5 rounded-full">{aReceber.length}</span>
              )}
            </button>
          )}
            <button
              onClick={() => setAbaAtiva("rede")}
              className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                abaAtiva === "rede" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/20" : "text-slate-400 hover:text-white"
              }`}
            >
              🕸️ Rede
            </button>
          {adminRole === "SUPER_ADMIN" && (
            <>
              <button
                onClick={() => setAbaAtiva("assistentes")}
                className={`px-6 py-3 rounded-xl font-bold text-sm transition-all ${
                  abaAtiva === "assistentes" ? "bg-cyan-600 text-white shadow-lg shadow-cyan-500/20" : "text-slate-400 hover:text-white"
                }`}
              >
                ⚙️ Assistentes
              </button>
              <button
                onClick={() => setAbaAtiva("desempenho")}
                className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                  abaAtiva === "desempenho" ? "bg-amber-600 text-white shadow-lg shadow-amber-500/20" : "text-slate-400 hover:text-white"
                }`}
              >
                🏆 Desempenho
              </button>
            </>
          )}
          <button
            onClick={() => setAbaAtiva("minha_rede")}
            className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              abaAtiva === "minha_rede" ? "bg-orange-600 text-white shadow-lg shadow-orange-500/20" : "text-slate-400 hover:text-white"
            }`}
          >
            👥 Minha Rede
          </button>
          {adminRole === "SUPER_ADMIN" && (
            <button
              onClick={() => setAbaAtiva("dados_coletados")}
              className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                abaAtiva === "dados_coletados" ? "bg-violet-600 text-white shadow-lg shadow-violet-500/20" : "text-slate-400 hover:text-white"
              }`}
            >
              📋 Dados Coletados
            </button>
          )}
          <button
            onClick={() => setAbaAtiva("suporte")}
            className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              abaAtiva === "suporte" ? "bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-500/20" : "text-slate-400 hover:text-white"
            }`}
          >
            🎧 Suporte (IA)
          </button>
          {adminRole === "SUPER_ADMIN" && (
            <button
              onClick={() => setAbaAtiva("indicacoes")}
              className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                abaAtiva === "indicacoes" ? "bg-teal-600 text-white shadow-lg shadow-teal-500/20" : "text-slate-400 hover:text-white"
              }`}
            >
              🔗 Indicações
            </button>
          )}
          {adminRole === "SUPER_ADMIN" && (
            <button
              onClick={() => { setAbaAtiva("contabilidade"); fetchContabilidade(mesSelecionado); }}
              className={`px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                abaAtiva === "contabilidade" ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20" : "text-slate-400 hover:text-white"
              }`}
            >
              📊 Contabilidade
            </button>
          )}
        </div>

        {/* ===== ABA SUPORTE (IA) ===== */}
        {abaAtiva === "suporte" && (
          <div className="space-y-6">
            <div className="flex gap-2 p-1 bg-slate-900/60 border border-slate-800 rounded-xl w-fit">
              <button
                onClick={() => setAbaSuporte("fila")}
                className={`px-5 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${
                  abaSuporte === "fila" ? "bg-fuchsia-500/80 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                🎧 Fila de Atendimento
              </button>
              <button
                onClick={() => setAbaSuporte("auditoria")}
                className={`px-5 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${
                  abaSuporte === "auditoria" ? "bg-indigo-500/80 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                🕵️ Auditoria do Robô
              </button>
            </div>

            {abaSuporte === "fila" && (
              <div className="glass p-6 rounded-3xl space-y-6 animate-fade-in-up">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <span>🎧</span> Chamados em Aberto
                  </h2>
                </div>
                <div className="bg-slate-900/50 rounded-xl p-8 text-center border border-slate-700/50">
                  <p className="text-slate-400">Em desenvolvimento (V2). Os chamados solicitados pelos usuários aparecerão aqui.</p>
                </div>
              </div>
            )}

            {abaSuporte === "auditoria" && (
              <div className="glass p-6 rounded-3xl space-y-6 animate-fade-in-up">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <span>🕵️</span> Histórico de Conversas
                  </h2>
                </div>
                <div className="bg-slate-900/50 rounded-xl p-8 text-center border border-slate-700/50">
                  <p className="text-slate-400">Em desenvolvimento (V2). Aqui você poderá clicar no nome de um cliente e espionar o que ele conversou com a IA.</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===== ABA PAGAMENTOS ===== */}
        {abaAtiva === "pagamentos" && (
          <div className="space-y-6">
            {/* Cards resumo financeiro */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="glass p-6 rounded-2xl border-l-4 border-l-red-500">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total a Pagar</p>
                <p className="text-3xl font-black text-red-400">R$ {totalAReceber.toFixed(2).replace(".",",")}</p>
                <p className="text-xs text-slate-500 mt-1">{aReceber.length} pessoa{aReceber.length !== 1 ? "s" : ""} aguardando</p>
              </div>
              <div className="glass p-6 rounded-2xl border-l-4 border-l-emerald-500">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total Pago Histórico</p>
                <p className="text-3xl font-black text-emerald-400">R$ {totalPagoGeral.toFixed(2).replace(".",",")}</p>
                <p className="text-xs text-slate-500 mt-1">{jaPagos.length} pessoa{jaPagos.length !== 1 ? "s" : ""} sem pendência</p>
              </div>
              <div className="glass p-6 rounded-2xl border-l-4 border-l-cyan-500">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total Geral Gerado</p>
                <p className="text-3xl font-black text-cyan-400">R$ {(totalAReceber + totalPagoGeral).toFixed(2).replace(".",",")}</p>
                <p className="text-xs text-slate-500 mt-1">Bônus + indicações</p>
              </div>
            </div>

            {/* Sub-abas */}
            <div className="glass p-6 md:p-8 rounded-3xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <div className="flex gap-2 p-1 bg-slate-900/60 border border-slate-800 rounded-xl w-fit">
                  <button
                    onClick={() => setAbaPagamento("receber")}
                    className={`px-5 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${
                      abaPagamento === "receber" ? "bg-red-500/80 text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    🔴 A Receber ({aReceber.length})
                  </button>
                  <button
                    onClick={() => setAbaPagamento("pagos")}
                    className={`px-5 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${
                      abaPagamento === "pagos" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ✅ Já Pagos ({jaPagos.length})
                  </button>
                </div>
                
                
{abaPagamento === "receber" && (
  <div className="flex gap-3 flex-wrap items-center">
    <select
      value={exportBatchId}
      onChange={e => setExportBatchId(e.target.value)}
      className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-purple-500"
    >
      <option value="">Todos os Lotes (Misturado)</option>
      {batches.map(b => (
        <option key={b.id} value={b.id}>{b.name}</option>
      ))}
    </select>
    {aReceber.length > 0 && (
      <>
        <button
          onClick={handleExportarCSV}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/10 cursor-pointer"
        >
          📄 Exportar PIX em Massa (CSV)
        </button>
        <button
          onClick={abrirModalPagarTodos}
          className="px-5 py-2.5 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white font-bold rounded-xl text-sm transition-all flex items-center gap-2 shadow-lg shadow-orange-500/20 cursor-pointer"
        >
          💸 Pagar Todos ({aReceber.length})
        </button>
      </>
    )}
  </div>
)}

              </div>

              {/* Busca na aba de pagamentos */}
              <div className="relative">
                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                  <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={buscaPagamento}
                  onChange={(e) => setBuscaPagamento(e.target.value)}
                  placeholder="Buscar por nome ou CPF..."
                  className="w-full bg-slate-900/60 border border-slate-700/50 text-white placeholder-slate-500 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 transition-all"
                />
                {buscaPagamento && (
                  <button
                    onClick={() => setBuscaPagamento("")}
                    className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-white transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Lista A Receber */}
              {abaPagamento === "receber" && (
                <div className="overflow-x-auto">
                  {aReceber.length === 0 ? (
                    <div className="text-center py-12">
                      <div className="text-5xl mb-3">🎉</div>
                      <p className="text-emerald-400 font-bold text-lg">Ninguém a pagar no momento!</p>
                      <p className="text-slate-500 text-sm">Todos os saldos estão zerados.</p>
                    </div>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs uppercase text-slate-400 border-b border-slate-800/80">
                        <tr>
                          <th className="px-4 py-4 font-semibold">Parceiro</th>
                          <th className="px-4 py-4 font-semibold">Chave PIX</th>
                          <th className="px-4 py-4 font-semibold">Detalhes</th>
                          <th className="px-4 py-4 font-semibold text-right">A Receber</th>
                          <th className="px-4 py-4 font-semibold text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40">
                        {[...aReceber]
                          .filter(u => {
                            if (!buscaPagamento) return true;
                            const q = buscaPagamento.toLowerCase();
                            const cpfLimpo = buscaPagamento.replace(/\D/g, "");
                            return u.nome.toLowerCase().includes(q) ||
                              (cpfLimpo && u.cpf.replace(/\D/g, "").includes(cpfLimpo));
                          })
                          .sort((a, b) => (b.financeiro?.saldoTotal || 0) - (a.financeiro?.saldoTotal || 0)).map((u) => (
                          <tr key={u.id} className="hover:bg-slate-800/20 transition-colors">
                            <td className="px-4 py-4">
                              <div className="font-bold text-white">{u.nome}</div>
                              <div className="text-xs text-slate-500 font-mono">{u.cpf}</div>
                              <a href={getWhatsAppLink(u.telefone, u.nome)} target="_blank" rel="noopener noreferrer"
                                className="text-[10px] text-emerald-400 hover:underline">{u.telefone}</a>
                            </td>
                            <td className="px-4 py-4">
                              <div className="font-mono text-cyan-300 font-bold text-sm bg-slate-800/60 px-3 py-2 rounded-lg">{u.pix}</div>
                            </td>
                            <td className="px-4 py-4 text-xs space-y-1">
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Bônus ativação:</span>
                                <span className="text-white font-semibold">{u.status === "APROVADO" ? brl(valorBonusConta(u)) : "—"}</span>
                              </div>
                              <div className="flex flex-col gap-1">
                                <div className="flex justify-between gap-4">
                                  <span className="text-slate-500">Indicações aprovadas:</span>
                                  <span className="text-white font-semibold">{u.financeiro?.indicacoesAprovadas || 0} = {brl(u.financeiro?.valorIndicacoes || 0)}</span>
                                </div>
                                {(() => {
                                  if (!u.indicados) return null;
                                  const aprovados = u.indicados.filter(i => i.status === "APROVADO");
                                  if (aprovados.length === 0) return null;
                                  
                                  const saldoTotal = u.financeiro?.saldoTotal || 0;
                                  const saldoPago = u.financeiro?.saldoPago || 0;
                                  
                                  const bonusContaU = valorBonusConta(u); const saldoDeIndicacoes = saldoPago >= bonusContaU ? saldoTotal : Math.max(0, saldoTotal - bonusContaU);
                                  let restanteInd = saldoDeIndicacoes; let qtdNaoPagas = 0; for (let k = aprovados.length - 1; k >= 0 && restanteInd > 0; k--) { const vInd = valorBonusIndicacao(aprovados[k]); if (restanteInd + 0.001 < vInd) break; restanteInd -= vInd; qtdNaoPagas++; }
                                  
                                  if (qtdNaoPagas <= 0) return null;
                                  
                                  const indicadosNaoPagos = aprovados.slice(-qtdNaoPagas).reverse();
                                  
                                  return (
                                    <details className="text-[10px] text-slate-400 mt-0.5 cursor-pointer group">
                                      <summary className="hover:text-emerald-400 transition-colors font-semibold">
                                        Ver {qtdNaoPagas} indicação(ões) a pagar
                                      </summary>
                                      <ul className="mt-1.5 ml-1 space-y-1 max-h-28 overflow-y-auto custom-scrollbar pr-2 bg-slate-900/50 p-2 rounded-lg border border-slate-700/30">
                                        {indicadosNaoPagos.map(ind => (
                                          <li key={ind.id} className="flex justify-between border-b border-slate-700/30 pb-1 last:border-0 last:pb-0">
                                            <span className="truncate max-w-[120px] text-slate-300" title={ind.nome}>{ind.nome}</span>
                                            <span className="text-slate-500 font-mono">{new Date(ind.createdAt).toLocaleDateString('pt-BR', {month: 'short', year: 'numeric'})}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    </details>
                                  );
                                })()}
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Já recebeu:</span>
                                <span className="text-emerald-400 font-semibold">R$ {(u.financeiro?.saldoPago || 0).toFixed(2)}</span>
                              </div>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <div className="flex flex-col items-end gap-1">
                                <span className="text-2xl font-black text-red-400">R$ {getSaldoParaExibicao(u).toFixed(2).replace(".",",")}</span>
                                {exportBatchId && (u.financeiro?.saldoTotal || 0) > getSaldoParaExibicao(u) && (
                                  <span className="text-[10px] text-slate-500">Total geral: R$ {(u.financeiro?.saldoTotal || 0).toFixed(2).replace(".",",")}</span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-4 text-right">
                              {pagamentoRapidoId === u.id ? (
                                <div className="flex items-center gap-2 justify-end">
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    value={valorPagamentoRapido}
                                    onChange={e => setValorPagamentoRapido(e.target.value)}
                                    placeholder={`${(getSaldoParaExibicao(u) || 0).toFixed(2)}`}
                                    className="w-28 px-3 py-2 bg-slate-800 border border-emerald-500/50 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-400"
                                    autoFocus
                                  />
                                  <button
                                    onClick={() => handlePagamentoRapido(u.id, valorPagamentoRapido || (getSaldoParaExibicao(u) || 0))}
                                    disabled={salvandoPagamentoRapido}
                                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-sm transition-all disabled:opacity-50"
                                  >
                                    {salvandoPagamentoRapido ? "..." : "✓"}
                                  </button>
                                  <button
                                    onClick={() => { setPagamentoRapidoId(null); setValorPagamentoRapido(""); }}
                                    className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold rounded-lg text-sm transition-all"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => { setPagamentoRapidoId(u.id); setValorPagamentoRapido((getSaldoParaExibicao(u) || 0).toFixed(2)); }}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-sm transition-all"
                                >
                                  💸 Registrar Pagamento
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Lista Já Pagos */}
              {abaPagamento === "pagos" && (
                <div className="overflow-x-auto">
                  {jaPagos.length === 0 ? (
                    <div className="text-center py-12">
                      <p className="text-slate-500 font-medium">Nenhum pagamento registrado ainda.</p>
                    </div>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs uppercase text-slate-400 border-b border-slate-800/80">
                        <tr>
                          <th className="px-4 py-4 font-semibold">Parceiro</th>
                          <th className="px-4 py-4 font-semibold">Chave PIX</th>
                          <th className="px-4 py-4 font-semibold text-right">Total Recebido</th>
                          <th className="px-4 py-4 font-semibold text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40">
                        {jaPagos.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-800/20 transition-colors">
                            <td className="px-4 py-4">
                              <div className="font-bold text-white">{u.nome}</div>
                              <div className="text-xs text-slate-500 font-mono">{u.cpf}</div>
                              <div className="text-[10px] text-slate-600">{u.telefone}</div>
                            </td>
                            <td className="px-4 py-4">
                              <div className="font-mono text-slate-400 text-sm">{u.pix}</div>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <span className="text-xl font-black text-emerald-400">R$ {(u.financeiro?.saldoPago || 0).toFixed(2).replace(".",",")}</span>
                              
                              {u.pagamentos && u.pagamentos.length > 0 && (
                                <details className="text-[10px] text-slate-400 mt-1 cursor-pointer group text-right">
                                  <summary className="hover:text-emerald-400 transition-colors font-semibold outline-none list-none">
                                    Ver histórico ({u.pagamentos.length}) ▾
                                  </summary>
                                  <ul className="mt-2 space-y-1.5 max-h-32 overflow-y-auto custom-scrollbar bg-slate-900/80 p-2 rounded-lg border border-slate-700/50 text-left w-40 ml-auto shadow-lg">
                                    {[...u.pagamentos].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((pg, i) => (
                                      <li key={i} className="flex justify-between items-center border-b border-slate-700/50 pb-1.5 mb-1.5 last:border-0 last:pb-0 last:mb-0">
                                        <span className="text-emerald-300 font-bold">R$ {pg.valor.toFixed(2).replace('.', ',')}</span>
                                        <span className="text-slate-500 font-mono text-[9px]">{new Date(pg.createdAt).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'})}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              )}
                            </td>
                            <td className="px-4 py-4 text-right">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full font-bold text-xs border border-emerald-500/20">
                                ✓ Pago
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* ===== ABA REDE DE INDICAÇÕES ===== */}
        {abaAtiva === "rede" && (
          <div className="space-y-6">
            <div className="glass p-6 md:p-8 rounded-3xl space-y-6">
              <div>
                <h3 className="text-xl font-extrabold text-white mb-1">🕸️ Rede de Indicações</h3>
                <p className="text-xs text-slate-400">Visualização de líderes e todos os seus respectivos indicados.</p>
              </div>

              {/* ===== RANKINGS ===== */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Ranking do Mês */}
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-900/40 to-slate-900/80 border border-indigo-500/30 rounded-3xl p-6 shadow-xl shadow-indigo-900/20">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <svg className="w-24 h-24 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                  
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="p-2 bg-indigo-500/20 rounded-xl border border-indigo-500/30">
                        <span className="text-2xl">🔥</span>
                      </div>
                      <div>
                        <h4 className="text-lg font-bold text-white leading-tight">Ranking do Mês</h4>
                        <p className="text-xs font-medium text-indigo-300">Top 10 de {nomeMesAtual}</p>
                      </div>
                    </div>

                    {rankingMes.length === 0 ? (
                      <div className="py-8 text-center bg-slate-900/50 rounded-2xl border border-slate-800 border-dashed">
                        <p className="text-slate-500 text-sm font-medium">Nenhuma indicação registrada em {nomeMesAtual}.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {rankingMes.map((lider, index) => {
                          let positionStyle = "text-slate-400 bg-slate-800/80 border-slate-700/50";
                          let medal = "";
                          if (index === 0) { positionStyle = "text-amber-400 bg-amber-500/10 border-amber-500/30 shadow-lg shadow-amber-500/10"; medal = "🥇"; }
                          else if (index === 1) { positionStyle = "text-slate-300 bg-slate-300/10 border-slate-300/30"; medal = "🥈"; }
                          else if (index === 2) { positionStyle = "text-amber-700 bg-amber-700/10 border-amber-700/30"; medal = "🥉"; }

                          const indicadosDoMesAprovados = lider.indicados.filter(i => {
                            if (i.status !== "APROVADO") return false;
                            if (!i.createdAt) return false;
                            const dt = new Date(i.createdAt);
                            return dt >= rankingStartDate && dt <= rankingEndDate;
                          });

                          return (
                            <details key={`mes-${lider.id}`} className={`group rounded-xl border transition-all ${positionStyle}`}>
                              <summary className="flex justify-between items-center p-3 cursor-pointer hover:bg-white/5 list-none relative">
                                {/* Oculta a setinha padrão do details no safari/chrome antigo */}
                                <style dangerouslySetInnerHTML={{__html: `details > summary { list-style: none; } details > summary::-webkit-details-marker { display: none; }`}} />
                                <div className="flex items-center gap-3">
                                  <div className="w-8 text-center font-black text-lg">
                                    {medal ? medal : `${index + 1}º`}
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-white font-bold text-sm flex items-center gap-2">
                                      {lider.nome}
                                      <svg className="w-4 h-4 opacity-50 group-open:rotate-180 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                      </svg>
                                    </span>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end">
                                  <span className="bg-indigo-500/20 text-indigo-300 px-3 py-1 rounded-lg font-black text-sm border border-indigo-500/20">
                                    {lider.indicadosMes} <span className="text-[10px] font-normal uppercase">aprovados</span>
                                  </span>
                                </div>
                              </summary>
                              <div className="px-4 pb-4 pt-1 text-sm border-t border-white/10 mt-1">
                                <p className="text-xs text-indigo-300 mb-2 font-bold uppercase tracking-wider">Lista de Aprovados (Neste Mês):</p>
                                <ul className="space-y-1">
                                  {indicadosDoMesAprovados.map(ind => (
                                    <li key={ind.id} className="text-slate-300 flex items-center gap-2">
                                      <span className="text-indigo-400">•</span> {ind.nome}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </details>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Ranking Geral */}
                <div className="relative overflow-hidden bg-gradient-to-br from-emerald-900/40 to-slate-900/80 border border-emerald-500/30 rounded-3xl p-6 shadow-xl shadow-emerald-900/20">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <svg className="w-24 h-24 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                    </svg>
                  </div>
                  
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="p-2 bg-emerald-500/20 rounded-xl border border-emerald-500/30">
                        <span className="text-2xl">🏆</span>
                      </div>
                      <div>
                        <h4 className="text-lg font-bold text-white leading-tight">Ranking Geral</h4>
                        <p className="text-xs font-medium text-emerald-300">Top 10 de todos os tempos</p>
                      </div>
                    </div>

                    {rankingGeral.length === 0 ? (
                      <div className="py-8 text-center bg-slate-900/50 rounded-2xl border border-slate-800 border-dashed">
                        <p className="text-slate-500 text-sm font-medium">Nenhuma indicação registrada.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {rankingGeral.map((lider, index) => {
                          let positionStyle = "text-slate-400 bg-slate-800/80 border-slate-700/50";
                          let medal = "";
                          if (index === 0) { positionStyle = "text-amber-400 bg-amber-500/10 border-amber-500/30 shadow-lg shadow-amber-500/10"; medal = "🥇"; }
                          else if (index === 1) { positionStyle = "text-slate-300 bg-slate-300/10 border-slate-300/30"; medal = "🥈"; }
                          else if (index === 2) { positionStyle = "text-amber-700 bg-amber-700/10 border-amber-700/30"; medal = "🥉"; }

                          const todosIndicadosAprovados = lider.indicados.filter(i => i.status === "APROVADO");

                          return (
                            <details key={`geral-${lider.id}`} className={`group rounded-xl border transition-all ${positionStyle}`}>
                              <summary className="flex justify-between items-center p-3 cursor-pointer hover:bg-white/5 list-none relative">
                                {/* Oculta a setinha padrão do details */}
                                <style dangerouslySetInnerHTML={{__html: `details > summary { list-style: none; } details > summary::-webkit-details-marker { display: none; }`}} />
                                <div className="flex items-center gap-3">
                                  <div className="w-8 text-center font-black text-lg">
                                    {medal ? medal : `${index + 1}º`}
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-white font-bold text-sm flex items-center gap-2">
                                      {lider.nome}
                                      <svg className="w-4 h-4 opacity-50 group-open:rotate-180 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                      </svg>
                                    </span>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end">
                                  <span className="bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-lg font-black text-sm border border-emerald-500/20">
                                    {lider.indicadosAprovados} <span className="text-[10px] font-normal uppercase">aprovados</span>
                                  </span>
                                </div>
                              </summary>
                              <div className="px-4 pb-4 pt-1 text-sm border-t border-white/10 mt-1 max-h-60 overflow-y-auto custom-scrollbar">
                                <p className="text-xs text-emerald-300 mb-2 font-bold uppercase tracking-wider">Lista de Aprovados (Total):</p>
                                <ul className="space-y-1">
                                  {todosIndicadosAprovados.map(ind => (
                                    <li key={ind.id} className="text-slate-300 flex items-center gap-2">
                                      <span className="text-emerald-400">•</span> {ind.nome}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </details>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Divisor Visual */}
              <div className="h-px w-full bg-gradient-to-r from-transparent via-slate-700/50 to-transparent my-6"></div>

              {/* Busca na Rede */}
              <div className="relative">
                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                  <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={buscaRede}
                  onChange={(e) => setBuscaRede(e.target.value)}
                  placeholder="Buscar líder ou indicado por nome..."
                  className="w-full bg-slate-900/60 border border-slate-700/50 text-white placeholder-slate-500 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 transition-all"
                />
                {buscaRede && (
                  <button
                    onClick={() => setBuscaRede("")}
                    className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-white transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Lista de Líderes */}
              <div className="space-y-4">
                {users
                  .filter(u => u.indicados && u.indicados.length > 0)
                  .filter(u => {
                    if (!buscaRede) return true;
                    const q = buscaRede.toLowerCase();
                    const nomeLiderMatch = u.nome.toLowerCase().includes(q);
                    const temIndicadoMatch = u.indicados.some(i => i.nome.toLowerCase().includes(q));
                    return nomeLiderMatch || temIndicadoMatch;
                  })
                  .sort((a, b) => b.indicados.length - a.indicados.length)
                  .map(lider => (
                    <details key={lider.id} className="group glass rounded-2xl border border-slate-700/30 overflow-hidden">
                      <summary className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-800/30 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30 text-indigo-400 font-bold text-lg">
                            {lider.nome.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h4 
                              className="font-bold text-white text-base hover:text-indigo-400 hover:underline transition-colors"
                              onClick={(e) => {
                                e.preventDefault();
                                handleSelectUser(lider);
                              }}
                              title="Ver perfil do líder"
                            >{lider.nome}</h4>
                            <p className="text-xs text-slate-500 font-mono">{lider.cpf}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <span className="block text-xl font-black text-indigo-400">{lider.indicados.length}</span>
                            <span className="block text-[10px] uppercase tracking-wider text-slate-500 font-bold">Indicados</span>
                          </div>
                          <div className="text-slate-500 group-open:rotate-180 transition-transform">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                          </div>
                        </div>
                      </summary>
                      
                      <div className="bg-slate-900/60 p-5 border-t border-slate-700/30">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {lider.indicados
                            .filter(ind => !buscaRede || ind.nome.toLowerCase().includes(buscaRede.toLowerCase()))
                            .map((ind, i) => (
                              <div 
                                key={ind.id} 
                                className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-slate-700/20 hover:border-indigo-500/50 cursor-pointer transition-colors"
                                onClick={() => {
                                  const fullUser = users.find(u => u.id === ind.id);
                                  if (fullUser) handleSelectUser(fullUser);
                                }}
                                title="Abrir perfil do indicado"
                              >
                                <div className="flex items-center gap-3 truncate">
                                  <div className="w-6 h-6 rounded-full bg-slate-700/50 flex items-center justify-center text-[10px] text-slate-400 font-bold flex-shrink-0">
                                    {i + 1}
                                  </div>
                                  <div className="truncate">
                                    <p className="text-sm font-semibold text-slate-200 truncate" title={ind.nome}>{ind.nome}</p>
                                    <p className="text-[10px] text-slate-500 font-mono">
                                      {new Date(ind.createdAt).toLocaleDateString('pt-BR')} 
                                    </p>
                                  </div>
                                </div>
                                <span className={`flex-shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  ind.status === 'APROVADO' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
                                  ind.status === 'PENDENTE' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 
                                  'bg-slate-500/10 text-slate-400 border-slate-500/20'
                                }`}>
                                  {ind.status}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    </details>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* ===== ABA DESEMPENHO ===== */}
        {abaAtiva === "desempenho" && adminRole === "SUPER_ADMIN" && (
          <div className="space-y-6">
            <div className="glass p-6 md:p-8 rounded-3xl space-y-6">
              <TeamPerformance />
            </div>
          </div>
        )}

        {/* ===== ABA MINHA REDE PESSOAL ===== */}
        {abaAtiva === "minha_rede" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {loadingMinhaRede ? (
              <div className="flex justify-center p-10">
                <svg className="w-10 h-10 animate-spin text-orange-500" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              </div>
            ) : minhaRede?.user ? (
              <>
                <div className="glass p-6 md:p-8 rounded-3xl space-y-6 border border-orange-500/20">
                  <h3 className="text-2xl font-black text-white flex items-center gap-2">
                    <span className="text-3xl">👥</span>
                    Painel Pessoal de Indicações
                  </h3>

                  {/* Resumo Financeiro Admin */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-slate-900/60 p-5 rounded-2xl border border-slate-700">
                      <p className="text-xs text-slate-400 uppercase font-bold tracking-widest mb-1">A Receber</p>
                      <p className="text-2xl font-black text-cyan-400">R$ {minhaRede.financeiro.saldoTotal.toFixed(2).replace('.', ',')}</p>
                    </div>
                    <div className="bg-slate-900/60 p-5 rounded-2xl border border-slate-700">
                      <p className="text-xs text-slate-400 uppercase font-bold tracking-widest mb-1">Total Gerado</p>
                      <p className="text-2xl font-black text-emerald-400">R$ {minhaRede.financeiro.totalGanho.toFixed(2).replace('.', ',')}</p>
                    </div>
                    <div className="bg-slate-900/60 p-5 rounded-2xl border border-slate-700">
                      <p className="text-xs text-slate-400 uppercase font-bold tracking-widest mb-1">Indicados Aprov.</p>
                      <p className="text-2xl font-black text-white">{minhaRede.financeiro.quantidadeAprovados}</p>
                    </div>
                    <div className="bg-slate-900/60 p-5 rounded-2xl border border-slate-700">
                      <p className="text-xs text-slate-400 uppercase font-bold tracking-widest mb-1">Total Indicações</p>
                      <p className="text-2xl font-black text-slate-300">{minhaRede.indicados.length}</p>
                    </div>
                  </div>

                  {/* Link de indicação */}
                  <div className="bg-orange-500/10 border border-orange-500/30 p-6 rounded-2xl mt-4">
                    <h4 className="text-lg font-bold text-orange-400 mb-2">Seu Link de Cadastro</h4>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="flex-1 bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 sm:py-0 flex items-center overflow-hidden">
                        <span className="text-orange-400 font-mono text-sm sm:text-base truncate select-all">{getAdminReferralLink()}</span>
                      </div>
                      <button
                        onClick={copyAdminLink}
                        className="px-6 py-3 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl transition-all"
                      >
                        {linkCopied ? "Copiado!" : "Copiar Link"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Lista de indicados */}
                <div className="glass p-6 md:p-8 rounded-3xl mt-6 border border-slate-700/50">
                  <h4 className="text-xl font-bold text-white mb-6">Lista de Indicados</h4>
                  {minhaRede.indicados.length === 0 ? (
                    <div className="text-center py-10 text-slate-400">Nenhum indicado até o momento.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-800/80">
                          <tr>
                            <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Nome</th>
                            <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                            <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">Data</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                          {minhaRede.indicados.map((ind) => (
                            <tr key={ind.id} className="hover:bg-slate-800/30">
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
                              <td className="p-4 text-right text-sm text-slate-400">{new Date(ind.createdAt).toLocaleDateString("pt-BR")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center p-10 text-slate-400">Dados não encontrados.</div>
            )}
          </div>
        )}

        {/* ===== ABA ASSISTENTES ===== */}
        {abaAtiva === "assistentes" && adminRole === "SUPER_ADMIN" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Form de Criar Assistente */}
              <div className="glass p-6 md:p-8 rounded-3xl space-y-6 lg:col-span-1 h-fit">
                <div>
                  <h3 className="text-xl font-extrabold text-white mb-1">Novo Assistente</h3>
                  <p className="text-xs text-slate-400">Adicione uma conta de assistente com acessos operacionais limitados (sem financeiro).</p>
                </div>
                
                <form onSubmit={handleAddAssistant} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Nome Completo</label>
                    <input
                      type="text"
                      required
                      placeholder="Nome do assistente"
                      value={novoAssistantNome}
                      onChange={(e) => setNovoAssistantNome(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl focus:outline-none focus:border-cyan-500 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">CPF</label>
                    <input
                      type="text"
                      required
                      placeholder="000.000.000-00"
                      value={novoAssistantCpf}
                      onChange={(e) => setNovoAssistantCpf(formatCPF(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl focus:outline-none focus:border-cyan-500 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">E-mail de Acesso</label>
                    <input
                      type="email"
                      required
                      placeholder="assistente@esmerismilhas.com"
                      value={novoAssistantEmail}
                      onChange={(e) => setNovoAssistantEmail(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl focus:outline-none focus:border-cyan-500 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Senha de Acesso</label>
                    <input
                      type="password"
                      required
                      placeholder="Senha do assistente"
                      value={novoAssistantSenha}
                      onChange={(e) => setNovoAssistantSenha(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl focus:outline-none focus:border-cyan-500 text-sm text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={salvandoAssistant}
                    className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-cyan-500/10 cursor-pointer disabled:opacity-50"
                  >
                    {salvandoAssistant ? "Adicionando..." : "Adicionar Assistente"}
                  </button>
                </form>
              </div>

              {/* Lista de Assistentes */}
              <div className="glass p-6 md:p-8 rounded-3xl space-y-6 lg:col-span-2">
                <div>
                  <h3 className="text-xl font-extrabold text-white mb-1">Assistentes Operacionais</h3>
                  <p className="text-xs text-slate-400">Contas com permissão para validar, editar e gerenciar cadastros.</p>
                </div>

                <div className="overflow-x-auto">
                  {loadingAssistants ? (
                    <div className="text-center py-8">
                      <svg className="w-8 h-8 animate-spin text-cyan-500 mx-auto mb-2" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      <p className="text-xs text-slate-500">Buscando assistentes...</p>
                    </div>
                  ) : assistants.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 text-sm font-medium">
                      Nenhum assistente operacional adicionado ainda.
                    </div>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs uppercase text-slate-400 border-b border-slate-800/80">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Nome</th>
                          <th className="px-4 py-3 font-semibold">CPF</th>
                          <th className="px-4 py-3 font-semibold">E-mail</th>
                          <th className="px-4 py-3 font-semibold text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40">
                        {assistants.map((ast) => (
                          <tr key={ast.id} className="hover:bg-slate-800/10 transition-colors">
                            <td className="px-4 py-4 font-bold text-white">{ast.nome}</td>
                            <td className="px-4 py-4 font-mono text-xs text-slate-400">{ast.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.***.***-$4")}</td>
                            <td className="px-4 py-4 text-slate-300">{ast.email}</td>
                            <td className="px-4 py-4 text-right">
                              <button
                                onClick={() => handleDeleteAssistant(ast.id)}
                                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 border border-red-500/20 rounded-lg transition-colors cursor-pointer"
                                title="Excluir Assistente"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ===== ABA DADOS COLETADOS ===== */}
        {abaAtiva === "dados_coletados" && adminRole === "SUPER_ADMIN" && (
          <div className="glass p-6 md:p-8 rounded-3xl space-y-6">
            <div>
              <h2 className="text-2xl font-extrabold text-white mb-1">📋 Dados Coletados</h2>
              <p className="text-sm text-slate-400">Exporte os dados dos cadastros filtrando por período. O sistema registra cada exportação para você não puxar dados repetidos.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Filtro de Data/Hora */}
              <div className="space-y-4 p-6 bg-slate-800/30 border border-slate-700/40 rounded-2xl">
                <h3 className="text-sm font-bold text-violet-400 uppercase tracking-wider">Nova Exportação</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-slate-400 font-semibold mb-1 block">Data e Hora Inicial</label>
                    <input 
                      type="datetime-local" 
                      id="export-start-date" 
                      className="w-full px-4 py-3 bg-slate-900/60 border border-slate-700/50 rounded-xl text-sm text-white outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-semibold mb-1 block">Data e Hora Final</label>
                    <input 
                      type="datetime-local" 
                      id="export-end-date" 
                      className="w-full px-4 py-3 bg-slate-900/60 border border-slate-700/50 rounded-xl text-sm text-white outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const start = document.getElementById('export-start-date').value;
                    const end = document.getElementById('export-end-date').value;
                    if (!start || !end) return alert('Por favor, selecione as datas de início e fim.');
                    window.open(`/api/admin/export?startDate=${start}&endDate=${end}`, '_blank');
                    // Recarrega o histórico após 3 segundos
                    setTimeout(async () => {
                      try {
                        const res = await adminFetch("/api/admin/export-logs");
                        const data = await res.json();
                        if (Array.isArray(data)) setExportLogs(data);
                      } catch {}
                    }, 3000);
                  }}
                  className="w-full px-6 py-3 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl text-sm transition-all cursor-pointer shadow-lg shadow-violet-500/20 flex items-center justify-center gap-2"
                >
                  📥 Baixar Cadastros (.CSV)
                </button>
              </div>

              {/* Info */}
              <div className="space-y-4 p-6 bg-slate-800/30 border border-slate-700/40 rounded-2xl">
                <h3 className="text-sm font-bold text-violet-400 uppercase tracking-wider">Colunas do Arquivo</h3>
                <div className="space-y-2 text-xs text-slate-400">
                  <div className="flex items-center gap-3 p-2.5 bg-slate-900/40 rounded-xl">
                    <span className="text-base">👤</span>
                    <span><span className="text-white font-bold">Nome Completo</span></span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 bg-slate-900/40 rounded-xl">
                    <span className="text-base">🔢</span>
                    <span><span className="text-white font-bold">CPF</span> — Sem pontos/traços</span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 bg-slate-900/40 rounded-xl">
                    <span className="text-base">📅</span>
                    <span><span className="text-white font-bold">Data Nascimento</span> — DD/MM/AAAA</span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 bg-slate-900/40 rounded-xl">
                    <span className="text-base">🔐</span>
                    <span><span className="text-white font-bold">Senha Livelo</span></span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 bg-slate-900/40 rounded-xl">
                    <span className="text-base">📊</span>
                    <span><span className="text-white font-bold">Status</span> — APROVADO, PENDENTE...</span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 bg-slate-900/40 rounded-xl">
                    <span className="text-base">🕐</span>
                    <span><span className="text-white font-bold">Data/Hora Cadastro</span></span>
                  </div>
                </div>
              </div>
            </div>

            {/* Histórico de Exportações */}
            <div className="p-6 bg-slate-800/30 border border-slate-700/40 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-violet-400 uppercase tracking-wider">📜 Histórico de Exportações</h3>
                <span className="text-xs text-slate-500">{exportLogs.length} registro{exportLogs.length !== 1 ? 's' : ''}</span>
              </div>
              {exportLogs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">Nenhuma exportação realizada ainda.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-700/50">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Exportado Em</th>
                        <th className="px-4 py-3 font-semibold">Período Início</th>
                        <th className="px-4 py-3 font-semibold">Período Fim</th>
                        <th className="px-4 py-3 font-semibold text-center">Registros</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40">
                      {exportLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/20 transition-colors">
                          <td className="px-4 py-3 text-white font-medium">
                            {new Date(log.exportadoEm).toLocaleString("pt-BR")}
                          </td>
                          <td className="px-4 py-3 text-slate-300">
                            {new Date(log.periodoInicio).toLocaleString("pt-BR")}
                          </td>
                          <td className="px-4 py-3 text-slate-300">
                            {new Date(log.periodoFim).toLocaleString("pt-BR")}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="px-2.5 py-1 bg-violet-500/20 text-violet-300 rounded-full text-xs font-bold">
                              {log.qtdRegistros}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===== ABA CONTABILIDADE ===== */}
        {abaAtiva === "contabilidade" && adminRole === "SUPER_ADMIN" && (
          <div className="space-y-6">
            {/* Header */}
            <div className="glass p-6 md:p-8 rounded-3xl">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-2xl font-black text-white">📊 Contabilidade · Relatório Fiscal</h2>
                  <p className="text-sm text-slate-400 mt-1">Lançamento de operações e apuração de margem de intermediação para o escritório contábil.</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <input
                    type="month"
                    value={mesSelecionado}
                    onChange={(e) => { setMesSelecionado(e.target.value); fetchContabilidade(e.target.value); }}
                    className="px-4 py-2.5 bg-slate-800 border border-slate-700 text-white rounded-xl text-sm font-mono"
                  />
                  <a
                    href={`/api/admin/accounting/export?mes=${mesSelecionado}`}
                    target="_blank"
                    className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1"
                  >
                    📥 Exportar CSV
                  </a>
                  <button
                    onClick={() => { setModalNovaOp(true); setEditandoOp(null); setNovaOpUsuarioSelecionado(null); setNovaOpBusca(""); setNovaOpCampanha(""); setNovaOpReceita(""); setNovaOpSmiles("0"); setNovaOpLivelo("0"); setNovaOpComUso(String(VALOR_CONTA)); setNovaOpComInd("0"); setNovaOpObs(""); setOpMsg({ text: "", type: "" }); }}
                    className="px-4 py-2.5 bg-cyan-700 hover:bg-cyan-600 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1"
                  >
                    ➕ Nova Operação
                  </button>
                  <button
                    onClick={() => { setModalBulkOp(true); setBulkLista(''); setBulkPreview([]); setBulkNaoEncontrados([]); setBulkCampanha(''); setBulkReceita(''); setBulkSmiles('0'); setBulkLivelo('0'); setBulkComUso('auto'); setBulkComInd('auto'); setBulkObs(''); setBulkMsg({ text: '', type: '' }); }}
                    className="px-4 py-2.5 bg-violet-700 hover:bg-violet-600 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1"
                  >
                    📋 Lançamento em Lista
                  </button>
                </div>
              </div>

              {/* Cards Resumo */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-4 text-center">
                  <p className="text-xs text-slate-400 uppercase font-bold tracking-wider mb-1">Receita Bruta</p>
                  <p className="text-xl font-black text-white">R$ {contabilidadeConsolidado.receitaBrutaTotal?.toFixed(2).replace(".", ",")}</p>
                </div>
                <div className="bg-rose-900/30 border border-rose-700/40 rounded-2xl p-4 text-center">
                  <p className="text-xs text-rose-400 uppercase font-bold tracking-wider mb-1">Custos / Repasses</p>
                  <p className="text-xl font-black text-rose-300">R$ {contabilidadeConsolidado.custosTotal?.toFixed(2).replace(".", ",")}</p>
                </div>
                <div className="bg-emerald-900/30 border border-emerald-700/40 rounded-2xl p-4 text-center">
                  <p className="text-xs text-emerald-400 uppercase font-bold tracking-wider mb-1">Margem Líquida (NFS-e)</p>
                  <p className="text-xl font-black text-emerald-300">R$ {contabilidadeConsolidado.margemTotal?.toFixed(2).replace(".", ",")}</p>
                </div>
                <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-4 text-center">
                  <p className="text-xs text-slate-400 uppercase font-bold tracking-wider mb-1">Operações</p>
                  <p className="text-xl font-black text-cyan-300">{contabilidadeConsolidado.qtdOperacoes}</p>
                </div>
              </div>

              {opMsg.text && (
                <div className={`mb-4 p-3 rounded-xl text-sm font-semibold ${opMsg.type === "success" ? "bg-emerald-900/40 text-emerald-300 border border-emerald-700/40" : "bg-rose-900/40 text-rose-300 border border-rose-700/40"}`}>
                  {opMsg.text}
                </div>
              )}

              {/* Tabela */}
              {loadingContabilidade ? (
                <div className="text-center text-slate-400 py-10">Carregando operações...</div>
              ) : contabilidadeOps.length === 0 ? (
                <div className="text-center text-slate-500 py-10">Nenhuma operação registrada para este período.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-slate-700/50">
                        <th className="pb-3 font-semibold">Data</th>
                        <th className="pb-3 font-semibold">Titular</th>
                        <th className="pb-3 font-semibold">Campanha</th>
                        <th className="pb-3 font-semibold text-right">Receita</th>
                        <th className="pb-3 font-semibold text-right">Smiles</th>
                        <th className="pb-3 font-semibold text-right">Livelo</th>
                        <th className="pb-3 font-semibold text-right">Uso</th>
                        <th className="pb-3 font-semibold text-right">Ind.</th>
                        <th className="pb-3 font-semibold text-right text-emerald-400">Margem</th>
                        <th className="pb-3 font-semibold text-center">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contabilidadeOps.map((op) => (
                        <tr key={op.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                          <td className="py-2.5 text-slate-400">{new Date(op.createdAt).toLocaleDateString("pt-BR")}</td>
                          <td className="py-2.5">
                            <p className="text-white font-semibold">{op.user?.nome}</p>
                            <p className="text-slate-500 font-mono">{op.user?.cpf}</p>
                          </td>
                          <td className="py-2.5 text-slate-300">{op.campanhaNome}</td>
                          <td className="py-2.5 text-right text-white font-mono">R$ {op.receitaBruta.toFixed(2).replace(".", ",")}</td>
                          <td className="py-2.5 text-right text-rose-400 font-mono">{op.custoSmiles > 0 ? `R$ ${op.custoSmiles.toFixed(2).replace(".", ",")}` : "-"}</td>
                          <td className="py-2.5 text-right text-rose-400 font-mono">{op.custoLivelo > 0 ? `R$ ${op.custoLivelo.toFixed(2).replace(".", ",")}` : "-"}</td>
                          <td className="py-2.5 text-right text-orange-400 font-mono">R$ {op.comissaoUso.toFixed(2).replace(".", ",")}</td>
                          <td className="py-2.5 text-right text-yellow-400 font-mono">{op.comissaoIndicacao > 0 ? `R$ ${op.comissaoIndicacao.toFixed(2).replace(".", ",")}` : "-"}</td>
                          <td className="py-2.5 text-right text-emerald-400 font-black font-mono">R$ {op.margemLiquida.toFixed(2).replace(".", ",")}</td>
                          <td className="py-2.5 text-center">
                            <div className="flex gap-1 justify-center">
                              <button
                                onClick={() => {
                                  setEditandoOp(op.id);
                                  setNovaOpUsuarioSelecionado({ id: op.userId, nome: op.user?.nome, cpf: op.user?.cpf });
                                  setNovaOpBusca(op.user?.nome || "");
                                  setNovaOpCampanha(op.campanhaNome);
                                  setNovaOpReceita(String(op.receitaBruta));
                                  setNovaOpSmiles(String(op.custoSmiles));
                                  setNovaOpLivelo(String(op.custoLivelo));
                                  setNovaOpComUso(String(op.comissaoUso));
                                  setNovaOpComInd(String(op.comissaoIndicacao));
                                  setNovaOpObs(op.observacoes || "");
                                  setModalNovaOp(true);
                                  setOpMsg({ text: "", type: "" });
                                }}
                                className="px-2 py-1 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30 rounded-lg text-xs transition-all"
                              >
                                Editar
                              </button>
                              <button
                                onClick={() => handleExcluirOp(op.id)}
                                className="px-2 py-1 bg-rose-500/20 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30 rounded-lg text-xs transition-all"
                              >
                                Excluir
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-600">
                        <td colSpan={3} className="pt-3 font-black text-slate-300 text-xs">TOTAIS DO PERÍODO</td>
                        <td className="pt-3 text-right font-black text-white font-mono text-xs">R$ {contabilidadeConsolidado.receitaBrutaTotal?.toFixed(2).replace(".", ",")}</td>
                        <td colSpan={4} className="pt-3 text-right font-black text-rose-400 font-mono text-xs">-R$ {contabilidadeConsolidado.custosTotal?.toFixed(2).replace(".", ",")}</td>
                        <td className="pt-3 text-right font-black text-emerald-400 font-mono text-xs">R$ {contabilidadeConsolidado.margemTotal?.toFixed(2).replace(".", ",")}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Nova Operação */}
            {modalNovaOp && (
              <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 w-full max-w-lg space-y-4 shadow-2xl">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-black text-white">{editandoOp ? "Editar Operação" : "Nova Operação"}</h3>
                    <button onClick={() => setModalNovaOp(false)} className="text-slate-400 hover:text-white text-xl">✕</button>
                  </div>

                  {/* Busca de usuário */}
                  <div>
                    <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Titular da Conta</label>
                    {novaOpUsuarioSelecionado ? (
                      <div className="flex items-center justify-between bg-emerald-900/30 border border-emerald-700/40 rounded-xl px-3 py-2">
                        <div>
                          <p className="text-emerald-300 font-bold text-sm">{novaOpUsuarioSelecionado.nome}</p>
                          <p className="text-emerald-500 text-xs font-mono">{novaOpUsuarioSelecionado.cpf}</p>
                        </div>
                        <button onClick={() => { setNovaOpUsuarioSelecionado(null); setNovaOpBusca(""); setNovaOpComInd("0"); }} className="text-slate-400 hover:text-white text-xs">Trocar</button>
                      </div>
                    ) : (
                      <div className="relative">
                        <input
                          value={novaOpBusca}
                          onChange={(e) => setNovaOpBusca(e.target.value)}
                          placeholder="Buscar por nome ou CPF..."
                          className="w-full px-4 py-2.5 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm"
                        />
                        {novaOpBusca.length >= 2 && (
                          <div className="absolute top-full mt-1 w-full bg-slate-800 border border-slate-600 rounded-xl max-h-40 overflow-y-auto z-10 shadow-xl">
                            {usuarios
                              .filter(u => u.nome?.toLowerCase().includes(novaOpBusca.toLowerCase()) || u.cpf?.includes(novaOpBusca))
                              .slice(0, 8)
                              .map(u => (
                                <button
                                  key={u.id}
                                  onClick={() => {
                                    setNovaOpUsuarioSelecionado(u);
                                    setNovaOpBusca(u.nome);
                                    setNovaOpComUso(String(getTabelaComissao(u.createdAt).conta)); setNovaOpComInd(u.indicadorId ? String(getTabelaComissao(u.createdAt).indicacao) : "0");
                                  }}
                                  className="w-full text-left px-4 py-2.5 hover:bg-slate-700 text-sm border-b border-slate-700/50 last:border-0"
                                >
                                  <p className="text-white font-semibold">{u.nome}</p>
                                  <p className="text-slate-400 text-xs font-mono">{u.cpf}</p>
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Campanha */}
                  <div>
                    <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Campanha / Promoção</label>
                    <input value={novaOpCampanha} onChange={(e) => setNovaOpCampanha(e.target.value)} placeholder="Ex: Promo Smiles Outubro, Campanha Livelo..." className="w-full px-4 py-2.5 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm" />
                  </div>

                  {/* Receita */}
                  <div>
                    <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Receita Bruta da Operação (R$)</label>
                    <input type="number" step="0.01" value={novaOpReceita} onChange={(e) => setNovaOpReceita(e.target.value)} placeholder="Ex: 500.00" className="w-full px-4 py-2.5 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                  </div>

                  {/* Custos em grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Clube Smiles (R$)</label>
                      <div className="flex gap-1 mb-1">
                        {["0", "44", "89", "340"].map(v => (
                          <button key={v} onClick={() => setNovaOpSmiles(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${novaOpSmiles === v ? "bg-cyan-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>{v === "0" ? "Sem" : `R$${v}`}</button>
                        ))}
                      </div>
                      <input type="number" step="0.01" value={novaOpSmiles} onChange={(e) => setNovaOpSmiles(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Clube Livelo (R$)</label>
                      <div className="flex gap-1 mb-1">
                        {["0", "44.9"].map(v => (
                          <button key={v} onClick={() => setNovaOpLivelo(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${novaOpLivelo === v ? "bg-cyan-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>{v === "0" ? "Sem" : `R$${v}`}</button>
                        ))}
                      </div>
                      <input type="number" step="0.01" value={novaOpLivelo} onChange={(e) => setNovaOpLivelo(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Comissão de Uso (R$)</label>
                      <div className="flex gap-1 mb-1">
                        {["40", "50", "150"].map(v => (
                          <button key={v} onClick={() => setNovaOpComUso(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${novaOpComUso === v ? "bg-orange-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>R${v}</button>
                        ))}
                      </div>
                      <input type="number" step="0.01" value={novaOpComUso} onChange={(e) => setNovaOpComUso(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Comissão Indicação (R$)</label>
                      <div className="flex gap-1 mb-1">
                        {["0", "15", "25"].map(v => (
                          <button key={v} onClick={() => setNovaOpComInd(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${novaOpComInd === v ? "bg-yellow-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>{v === "0" ? "Sem" : `R$${v}`}</button>
                        ))}
                      </div>
                      <input type="number" step="0.01" value={novaOpComInd} onChange={(e) => setNovaOpComInd(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                    </div>
                  </div>

                  {/* Preview Margem */}
                  {novaOpReceita && (
                    <div className="bg-emerald-900/30 border border-emerald-700/40 rounded-xl p-3 text-center">
                      <p className="text-xs text-emerald-400 font-bold uppercase mb-1">Margem Líquida (Base NFS-e)</p>
                      <p className="text-2xl font-black text-emerald-300">
                        R$ {Math.max(0, (parseFloat(novaOpReceita)||0) - (parseFloat(novaOpSmiles)||0) - (parseFloat(novaOpLivelo)||0) - (parseFloat(novaOpComUso)||0) - (parseFloat(novaOpComInd)||0)).toFixed(2).replace(".", ",")}
                      </p>
                    </div>
                  )}

                  {/* Observações */}
                  <div>
                    <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Observações (Opcional)</label>
                    <input value={novaOpObs} onChange={(e) => setNovaOpObs(e.target.value)} placeholder="Ex: Campanha dobro de pontos..." className="w-full px-4 py-2.5 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm" />
                  </div>

                  {opMsg.text && (
                    <div className={`p-3 rounded-xl text-sm font-semibold ${opMsg.type === "success" ? "bg-emerald-900/40 text-emerald-300" : "bg-rose-900/40 text-rose-300"}`}>
                      {opMsg.text}
                    </div>
                  )}

                  <div className="flex gap-3">
                    <button onClick={() => setModalNovaOp(false)} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all">Cancelar</button>
                    <button onClick={handleSalvarOp} disabled={salvandoOp} className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 text-white font-bold rounded-xl transition-all">
                      {salvandoOp ? "Salvando..." : editandoOp ? "Salvar Alterações" : "Registrar Operação"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        {/* Modal Lançamento em Lista (Bulk) */}
        {modalBulkOp && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-black text-white">📋 Lançamento em Lista</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Cole a lista com nomes e CPFs. O sistema encontra automaticamente.</p>
                </div>
                <button onClick={() => setModalBulkOp(false)} className="text-slate-400 hover:text-white text-xl">✕</button>
              </div>

              {/* Área de cola da lista */}
              <div>
                <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Cole a lista de CPFs / Nomes aqui</label>
                <textarea
                  value={bulkLista}
                  onChange={(e) => {
                    setBulkLista(e.target.value);
                    if (e.target.value.length > 5) handleBulkPreview(e.target.value);
                    else { setBulkPreview([]); setBulkNaoEncontrados([]); }
                  }}
                  placeholder={"maria silva\t12345678901\njoao santos\t98765432100\n..."}
                  rows={5}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono resize-none"
                />
              </div>

              {/* Preview de usuários encontrados */}
              {bulkLoadingPreview && <p className="text-slate-400 text-xs text-center">Buscando usuários...</p>}
              {bulkPreview.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider">✅ {bulkPreview.length} usuário(s) encontrado(s)</p>
                    {bulkNaoEncontrados.length > 0 && (
                      <p className="text-xs font-bold text-rose-400">⚠️ {bulkNaoEncontrados.length} CPF(s) não encontrado(s)</p>
                    )}
                  </div>
                  <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-3 max-h-36 overflow-y-auto">
                    <div className="space-y-1">
                      {bulkPreview.map(u => (
                        <div key={u.id} className="flex items-center justify-between text-xs">
                          <span className="text-white font-semibold">{u.nome}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-400 font-mono">{u.cpf}</span>
                            {u.temIndicador && <span className="text-yellow-400 text-[10px] font-bold">TEM INDICADOR</span>}
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${u.status === "APROVADO" ? "bg-emerald-900/50 text-emerald-400" : "bg-slate-700 text-slate-400"}`}>{u.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Campos da campanha */}
              <div>
                <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Campanha / Promoção</label>
                <input value={bulkCampanha} onChange={(e) => setBulkCampanha(e.target.value)} placeholder="Ex: Promo Smiles Outubro..." className="w-full px-4 py-2.5 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm" />
              </div>

              <div>
                <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Receita Bruta por Pessoa (R$)</label>
                <input type="number" step="0.01" value={bulkReceita} onChange={(e) => setBulkReceita(e.target.value)} placeholder="Ex: 500.00" className="w-full px-4 py-2.5 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Clube Smiles (R$)</label>
                  <div className="flex gap-1 mb-1 flex-wrap">
                    {["0", "44", "89", "340"].map(v => (
                      <button key={v} onClick={() => setBulkSmiles(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${bulkSmiles === v ? "bg-cyan-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>{v === "0" ? "Sem" : `R$${v}`}</button>
                    ))}
                  </div>
                  <input type="number" step="0.01" value={bulkSmiles} onChange={(e) => setBulkSmiles(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Clube Livelo (R$)</label>
                  <div className="flex gap-1 mb-1">
                    {["0", "44.9"].map(v => (
                      <button key={v} onClick={() => setBulkLivelo(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${bulkLivelo === v ? "bg-cyan-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>{v === "0" ? "Sem" : `R$${v}`}</button>
                    ))}
                  </div>
                  <input type="number" step="0.01" value={bulkLivelo} onChange={(e) => setBulkLivelo(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Comissão de Uso (R$)</label>
                  <div className="flex gap-1 mb-1">
                    {["auto", "40", "50", "150"].map(v => (
                      <button key={v} onClick={() => setBulkComUso(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${bulkComUso === v ? "bg-orange-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>{v === "auto" ? "Auto" : `R$${v}`}</button>
                    ))}
                  </div>
                  <input type="number" step="0.01" value={bulkComUso === 'auto' ? '' : bulkComUso} placeholder="Auto (pela data)" onChange={(e) => setBulkComUso(e.target.value === '' ? 'auto' : e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Comissão Indicação (R$)</label>
                  <div className="flex gap-1 mb-1">
                    {["auto", "0", "15", "25"].map(v => (
                      <button key={v} onClick={() => setBulkComInd(v)} className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${bulkComInd === v ? "bg-yellow-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}>{v === "auto" ? "Auto" : v === "0" ? "Sem" : `R$${v}`}</button>
                    ))}
                  </div>
                  <input type="number" step="0.01" value={bulkComInd === 'auto' ? '' : bulkComInd} placeholder="Auto (pela data)" onChange={(e) => setBulkComInd(e.target.value === '' ? 'auto' : e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm font-mono" />
                </div>
              </div>

              {/* Preview totais */}
              {bulkReceita && bulkPreview.length > 0 && (
                <div className="bg-emerald-900/20 border border-emerald-700/40 rounded-xl p-4 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Pessoas</p>
                    <p className="text-lg font-black text-white">{bulkPreview.length}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Receita Total</p>
                    <p className="text-lg font-black text-white">R$ {(parseFloat(bulkReceita) * bulkPreview.length || 0).toFixed(2).replace(".", ",")}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-emerald-400 uppercase font-bold mb-1">Margem Total (NFS-e)</p>
                    <p className="text-lg font-black text-emerald-300">
                      R$ {(bulkPreview.reduce((acc, u) => {
                        const manualInd = (bulkComInd === 'auto' || bulkComInd === '') ? null : (parseFloat(bulkComInd) || 0); const ci = u.temIndicador ? (manualInd ?? u.comissaoIndicacaoAuto ?? VALOR_INDICACAO) : 0;
                        return acc + (parseFloat(bulkReceita)||0) - (parseFloat(bulkSmiles)||0) - (parseFloat(bulkLivelo)||0) - ((bulkComUso === 'auto' || bulkComUso === '') ? (u.comissaoUsoAuto ?? VALOR_CONTA) : (parseFloat(bulkComUso) || 0)) - ci;
                      }, 0)).toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1 block">Observações (Opcional)</label>
                <input value={bulkObs} onChange={(e) => setBulkObs(e.target.value)} placeholder="Ex: Campanha dobro de pontos..." className="w-full px-4 py-2.5 bg-slate-800 border border-slate-600 text-white rounded-xl text-sm" />
              </div>

              {bulkMsg.text && (
                <div className={`p-3 rounded-xl text-sm font-semibold ${bulkMsg.type === "success" ? "bg-emerald-900/40 text-emerald-300" : "bg-rose-900/40 text-rose-300"}`}>
                  {bulkMsg.text}
                </div>
              )}

              <div className="flex gap-3">
                <button onClick={() => setModalBulkOp(false)} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all">Cancelar</button>
                <button
                  onClick={handleSalvarBulk}
                  disabled={salvandoBulk || bulkPreview.length === 0 || !bulkCampanha || !bulkReceita}
                  className="flex-1 py-3 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all"
                >
                  {salvandoBulk ? "Registrando..." : `Registrar ${bulkPreview.length} Operações`}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* ===== ABA INDICAÇÕES ===== */}
        {abaAtiva === "indicacoes" && adminRole === "SUPER_ADMIN" && (
          <div className="glass p-6 md:p-8 rounded-3xl space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">🔗 Controle de Indicações</h2>
                <p className="text-sm text-slate-400 mt-1">Gerencie quais parceiros podem compartilhar seu link de indicação.</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleBulkReferral("enable")}
                  disabled={referralBulkLoading}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                >
                  {referralBulkLoading ? "Aguarde..." : "✅ Liberar para Todos"}
                </button>
                <button
                  onClick={() => handleBulkReferral("disable")}
                  disabled={referralBulkLoading}
                  className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                >
                  {referralBulkLoading ? "Aguarde..." : "🚫 Bloquear Todos"}
                </button>
              </div>
            </div>

            {/* Input de CPF para liberar */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-teal-400 uppercase tracking-widest mb-3">Liberar Link por CPF</h3>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={referralCpf}
                  onChange={(e) => setReferralCpf(formatCPF(e.target.value))}
                  placeholder="Digite o CPF do parceiro"
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-sm"
                  onKeyDown={(e) => e.key === "Enter" && handleLiberarLink()}
                />
                <button
                  onClick={handleLiberarLink}
                  className="px-6 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition-all text-sm"
                >
                  Liberar Link
                </button>
              </div>
              {referralMsg.text && (
                <p className={`mt-3 text-sm font-semibold ${
                  referralMsg.type === "success" ? "text-emerald-400" : "text-rose-400"
                }`}>
                  {referralMsg.text}
                </p>
              )}
            </div>

            {/* Lista de parceiros com link liberado */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-teal-400 uppercase tracking-widest">Parceiros com Link Liberado</h3>
                <span className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-full">
                  {referralUsers.length} parceiro{referralUsers.length !== 1 ? "s" : ""}
                </span>
              </div>
              {loadingReferral ? (
                <div className="text-center py-8">
                  <div className="animate-spin w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full mx-auto"></div>
                  <p className="text-slate-400 text-sm mt-3">Carregando...</p>
                </div>
              ) : referralUsers.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-slate-500 text-sm">Nenhum parceiro com link liberado no momento.</p>
                  <p className="text-slate-600 text-xs mt-1">Use o campo acima para liberar links por CPF.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-slate-500 text-xs uppercase border-b border-slate-800">
                        <th className="pb-3 font-semibold">Nome</th>
                        <th className="pb-3 font-semibold">CPF</th>
                        <th className="pb-3 font-semibold">Status</th>
                        <th className="pb-3 font-semibold text-center">Indicações</th>
                        <th className="pb-3 font-semibold text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {referralUsers.map(u => (
                        <tr key={u.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 text-white font-semibold">{u.nome}</td>
                          <td className="py-3 text-slate-400 font-mono text-xs">{u.cpf}</td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              u.status === "APROVADO" ? "bg-emerald-500/20 text-emerald-400" :
                              u.status === "PENDENTE" ? "bg-amber-500/20 text-amber-400" :
                              "bg-slate-500/20 text-slate-400"
                            }`}>
                              {u.status}
                            </span>
                          </td>
                          <td className="py-3 text-center text-cyan-400 font-bold">{u.indicacoesAprovadas}</td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => handleRevogarLink(u.id)}
                              className="px-3 py-1.5 bg-rose-500/20 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30 rounded-lg text-xs font-bold transition-all"
                            >
                              Revogar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===== ABA CADASTROS ===== */}
        {abaAtiva === "cadastros" && (
          <div className="glass p-6 md:p-8 rounded-3xl space-y-6">
          {/* Barra de Filtros */}
          <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
            
            {/* Input de Busca */}
            <div className="relative flex-1 max-w-md">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Buscar por Nome, CPF ou E-mail..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-slate-800/50 border border-slate-700/50 rounded-xl focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 text-sm text-white transition-all placeholder:text-slate-500"
              />
            </div>

            {/* Abas de Filtro de Status */}
            <div className="flex items-center bg-slate-800/40 p-1.5 rounded-xl border border-slate-700/50 text-xs font-bold gap-1 overflow-x-auto max-w-full">
              {[
                { id: "TODOS", label: "Todos" },
                { id: "PENDENTE", label: "Em Análise" },
                { id: "PENDENCIA", label: "Com Pendência" },
                { 
                  id: "PENDENCIA_SMILES", 
                  label: `Pendência Smiles${comPendenciaSmiles > 0 ? ` (${comPendenciaSmiles})` : ""}`,
                  isSpecial: true
                },
                { id: "NOVAS", label: "Contas Novas" },
                { id: "USADAS", label: "Contas Usadas" },
                { id: "REJEITADO", label: "Recusados" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFiltroStatus(tab.id)}
                  className={`px-3.5 py-2 rounded-lg cursor-pointer transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    filtroStatus === tab.id
                      ? tab.id === "PENDENCIA_SMILES"
                        ? "bg-orange-500 text-white shadow-md shadow-orange-500/30 font-extrabold"
                        : "bg-pink-500 text-white shadow-md shadow-pink-500/20"
                      : tab.id === "PENDENCIA_SMILES" && comPendenciaSmiles > 0
                        ? "text-orange-400 hover:text-orange-300 bg-orange-500/10 border border-orange-500/20"
                        : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab.id === "PENDENCIA_SMILES" && <span>✈️</span>}
                  {tab.label}
                </button>
              ))}
            </div>

          </div>

          {/* Ações em Massa (WhatsApp) */}
          {users.filter(u => !u.isAdmin).length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-900/40 border border-slate-800 rounded-2xl gap-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-pink-400">Ações em Massa (WhatsApp)</h4>
                <p className="text-[11px] text-slate-500">
                  Exportar contatos de todos os {users.filter(u => !u.isAdmin).length} cadastrados (ativos, em análise, pendentes e recusados).
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadVCF}
                  className="px-4 py-2 bg-pink-600/10 hover:bg-pink-600/20 border border-pink-500/20 hover:border-pink-500/40 text-pink-400 font-bold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  📥 Baixar Agenda (.VCF)
                </button>
                <button
                  type="button"
                  onClick={handleCopiarContatosWhatsApp}
                  className="px-4 py-2 bg-emerald-600/10 hover:bg-emerald-600/20 border border-emerald-500/20 hover:border-emerald-500/40 text-emerald-400 font-bold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  📋 Copiar Lista de Números
                </button>
              </div>

            </div>
          )}


          {/* Tabela */}
          <div className="overflow-x-auto">
            {loading ? (
              <div className="text-center py-12">
                <svg className="w-10 h-10 animate-spin text-pink-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <p className="text-slate-400 font-medium">Buscando parceiros...</p>
              </div>
            ) : erro ? (
              <div className="text-center py-12 text-rose-400 font-medium">{erro}</div>
            ) : usuariosFiltrados.length === 0 ? (
              <div className="text-center py-12 text-slate-500 font-medium">
                Nenhum parceiro encontrado com os filtros aplicados.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-800/80">
                  <tr>
                    <th className="px-4 py-4 font-semibold">Cliente</th>
                    <th className="px-4 py-4 font-semibold">Contato</th>
                    <th className="px-4 py-4 font-semibold">Financeiro</th>
                    <th className="px-4 py-4 font-semibold">Status</th>
                    <th className="px-4 py-4 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {usuariosFiltrados.map((u) => {
                    const date = new Date(u.createdAt).toLocaleDateString("pt-BR");
                    return (
                      <tr key={u.id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="px-4 py-4">
                          <div className="font-bold text-white">{u.nome}</div>
                          <div className="text-xs text-slate-500 font-mono">{u.cpf}</div>
                          <div className="text-[10px] text-slate-600 font-semibold mt-0.5">
                            Reg: {new Date(u.createdAt).toLocaleString("pt-BR")}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <div className="text-slate-300 font-medium">{u.email}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-slate-500">{u.telefone}</span>
                            <a 
                              href={getWhatsAppLink(u.telefone, u.nome, u.status, u.motivoPendencia)} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-0.5 hover:underline"
                            >
                              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                              </svg>
                              <span>Whats</span>
                            </a>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <div className="space-y-1">
                            <div className="flex justify-between items-center gap-4">
                              <span className="text-slate-500">Ganhos Totais:</span>
                              <span className="font-semibold text-white">R$ {(u.financeiro?.totalGanho || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center gap-4">
                              <span className="text-slate-500">Já Recebido:</span>
                              <span className="font-semibold text-emerald-400">R$ {(u.financeiro?.saldoPago || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center gap-4 pt-1 border-t border-slate-700/50">
                              <span className="text-slate-400 font-bold">A Receber:</span>
                              <span className="font-bold text-cyan-400">R$ {(u.financeiro?.saldoTotal || 0).toFixed(2)}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {u.status === "APROVADO" && (
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1.5">
                              <span className="px-2.5 py-1 text-[10px] font-extrabold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full">
                                VERIFICADO
                              </span>
                              {u.contaUsada ? (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleUsed(u.id, false);
                                  }}
                                  className="px-2 py-0.5 text-[9px] font-bold bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                                  title="Voltar conta para Novas"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                                  USADA
                                </button>
                              ) : (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleUsed(u.id, true);
                                  }}
                                  className="px-2 py-0.5 text-[9px] font-bold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                                  title="Marcar conta como Usada"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                                  NOVA
                                </button>
                              )}
                            </div>
                          )}
                          {u.status === "PENDENTE" && (
                            <span className="px-2.5 py-1 text-[10px] font-extrabold bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full animate-pulse">
                              EM ANÁLISE
                            </span>
                          )}
                          {u.status === "PENDENCIA" && (
                            <span className="px-2.5 py-1 text-[10px] font-extrabold bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-full animate-pulse">
                              PENDÊNCIA
                            </span>
                          )}
                          {u.status === "REJEITADO" && (
                            <span className="px-2.5 py-1 text-[10px] font-extrabold bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-full">
                              RECUSADO
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <button
                            onClick={() => handleSelectUser(u)}
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 hover:text-white rounded-lg transition-colors border border-slate-700/50 cursor-pointer"
                          >
                            Analisar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

        </div>
        )}

      </main>

      {/* Modal de Detalhes e Análise */}
      {usuarioSelecionado && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass max-w-3xl w-full bg-slate-900 border border-white/5 rounded-3xl shadow-2xl p-6 md:p-8 space-y-6 max-h-[90vh] overflow-y-auto custom-scrollbar my-8">
            
            {/* Modal Header */}
            <div className="flex justify-between items-start pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-2xl font-black text-white">
                  {editMode ? (
                    <input
                      type="text"
                      value={editNome}
                      onChange={(e) => setEditNome(e.target.value)}
                      className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white text-lg font-bold outline-none focus:border-pink-500"
                    />
                  ) : (
                    usuarioSelecionado.nome
                  )}
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-1">ID: {usuarioSelecionado.id}</p>
              </div>
              <div className="flex items-center gap-3">
                {editMode ? (
                  <>
                    <button
                      onClick={handleSaveEdit}
                      disabled={salvandoEdicao}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white rounded-lg transition-colors cursor-pointer"
                    >
                      {salvandoEdicao ? "Salvando..." : "Salvar"}
                    </button>
                    <button
                      onClick={() => setEditMode(false)}
                      disabled={salvandoEdicao}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-bold text-slate-300 rounded-lg transition-colors border border-slate-700 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleCadastroSmiles(usuarioSelecionado.id)}
                      disabled={fazendoCadastroSmiles}
                      className="px-3 py-1.5 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-bold text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 animate-pulse"
                    >
                      {fazendoCadastroSmiles ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                          Cadastrando...
                        </>
                      ) : (
                        "✈️ Cadastrar na Smiles"
                      )}
                    </button>
                    <button
                      onClick={() => setEditMode(true)}
                      className="px-3 py-1.5 bg-pink-600 hover:bg-pink-500 text-xs font-bold text-white rounded-lg transition-colors cursor-pointer"
                    >
                      Editar Dados
                    </button>
                  </div>
                )}
                <button
                  onClick={() => setUsuarioSelecionado(null)}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-white transition-colors cursor-pointer"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Coluna 1: Dados Pessoais */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-pink-400 uppercase tracking-widest">Dados do Parceiro</h4>
                <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-sm space-y-2">
                  <div className={`flex ${editMode ? 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-2' : 'flex-row items-center'} justify-between py-1`}>
                    <span className="text-slate-500">CPF:</span> 
                    {editMode ? (
                      <input
                        type="text"
                        value={editCpf}
                        onChange={(e) => setEditCpf(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                      />
                    ) : (
                      <span className="font-semibold">{usuarioSelecionado.cpf}</span>
                    )}
                  </div>
                  
                  <div className={`flex ${editMode ? 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-2' : 'flex-row items-center'} justify-between py-1`}>
                    <span className="text-slate-500">Senha de Acesso:</span>
                    {editMode ? (
                      <input
                        type="text"
                        value={editSenha}
                        onChange={(e) => setEditSenha(e.target.value)}
                        placeholder="Senha de Acesso"
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                      />
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type={mostrarSenhaAcesso ? "text" : "password"}
                          value={usuarioSelecionado.senha || ""}
                          readOnly
                          className="bg-transparent text-right font-mono font-semibold border-0 p-0 text-white outline-none w-32 focus:ring-0"
                        />
                        <button
                          onClick={() => setMostrarSenhaAcesso(!mostrarSenhaAcesso)}
                          className="text-xs text-pink-400 hover:text-pink-300 font-bold transition-colors cursor-pointer"
                        >
                          {mostrarSenhaAcesso ? "Ocultar" : "Mostrar"}
                        </button>
                      </div>
                    )}
                  </div>
                  
                  <div className={`flex ${editMode ? 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-2' : 'flex-row items-center'} justify-between py-1`}>
                    <span className="text-slate-500">Nascimento:</span> 
                    {editMode ? (
                      <input
                        type="date"
                        value={editDataNascimento}
                        onChange={(e) => setEditDataNascimento(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                      />
                    ) : (
                      <span className="font-semibold">{new Date(usuarioSelecionado.dataNascimento + "T12:00:00").toLocaleDateString("pt-BR")}</span>
                    )}
                  </div>
                  
                  <div className={`flex ${editMode ? 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-2' : 'flex-row items-center'} justify-between py-1`}>
                    <span className="text-slate-500">E-mail:</span> 
                    {editMode ? (
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                      />
                    ) : (
                      <span className="font-semibold select-all">{usuarioSelecionado.email}</span>
                    )}
                  </div>
                  
                  <div className={`flex ${editMode ? 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-2' : 'flex-row items-center'} justify-between py-1`}>
                    <span className="text-slate-500">Telefone:</span> 
                    {editMode ? (
                      <input
                        type="text"
                        value={editTelefone}
                        onChange={(e) => setEditTelefone(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                      />
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{usuarioSelecionado.telefone}</span>
                        <a 
                          href={getWhatsAppLink(usuarioSelecionado.telefone, usuarioSelecionado.nome, usuarioSelecionado.status, usuarioSelecionado.motivoPendencia)} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-[10px] text-emerald-400 font-bold hover:bg-emerald-500/20 transition-all flex items-center gap-1"
                        >
                          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                          </svg>
                          Chamar
                        </a>
                      </div>
                    )}
                  </div>
                  
                  <div className={`flex ${editMode ? 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-2' : 'flex-row items-center'} justify-between py-1`}>
                    <span className="text-slate-500">Chave PIX:</span> 
                    {editMode ? (
                      <input
                        type="text"
                        value={editPix}
                        onChange={(e) => setEditPix(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                      />
                    ) : (
                      <span className="font-semibold text-emerald-400 select-all">{usuarioSelecionado.pix}</span>
                    )}
                  </div>
 
                  <div className={`flex ${editMode ? 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-2' : 'flex-row items-center'} justify-between py-1`}>
                    <span className="text-slate-500">Quem Indicou:</span> 
                    {editMode ? (
                      <div className="flex flex-col items-stretch sm:items-end w-full sm:w-auto">
                        <input
                          type="text"
                          value={editIndicador}
                          onChange={(e) => setEditIndicador(e.target.value)}
                          placeholder="CPF ou Telefone"
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                        />
                        <span className="text-[10px] text-slate-500 mt-0.5 text-left sm:text-right">Digite o CPF ou Telefone do indicador</span>
                      </div>
                    ) : (
                      <span className="font-semibold text-slate-300">
                        {usuarioSelecionado.indicador 
                          ? `${usuarioSelecionado.indicador.nome} (${usuarioSelecionado.indicador.cpf})` 
                          : "Nenhum"}
                      </span>
                    )}
                  </div>
                  
                  <div className="flex justify-between py-1"><span className="text-slate-500">Data/Hora Cadastro:</span> <span className="font-semibold">{new Date(usuarioSelecionado.createdAt).toLocaleString("pt-BR")}</span></div>
                  
                  <div className="flex justify-between py-1"><span className="text-slate-500">Endereço IP:</span> <span className="font-semibold text-cyan-400 font-mono">{usuarioSelecionado.ip || "Não capturado"}</span></div>
                  
                  <div className="flex justify-between py-1"><span className="text-slate-500">Status Atual:</span> 
                    <span className="font-extrabold">
                      {usuarioSelecionado.status === "APROVADO" && <span className="text-emerald-400">VERIFICADO</span>}
                      {usuarioSelecionado.status === "PENDENTE" && <span className="text-amber-400">EM ANÁLISE</span>}
                      {usuarioSelecionado.status === "PENDENCIA" && <span className="text-orange-400">PENDÊNCIA</span>}
                      {usuarioSelecionado.status === "REJEITADO" && <span className="text-rose-400">RECUSADO</span>}
                    </span>
                  </div>
                  
                  <div className="flex justify-between py-1 items-center">
                    <span className="text-slate-500">Link de Indicação:</span> 
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[10px] sm:text-xs text-white">
                        {usuarioSelecionado.linkLiberado ? "Liberado Manualmente" : (usuarioSelecionado.status === "APROVADO" ? "Liberado" : "Bloqueado")}
                      </span>
                      <button 
                        onClick={() => handleToggleLinkLiberado(usuarioSelecionado.id, !usuarioSelecionado.linkLiberado)}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${usuarioSelecionado.linkLiberado ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30'}`}
                      >
                        {usuarioSelecionado.linkLiberado ? "Bloquear" : "Liberar"}
                      </button>
                    </div>
                  </div>
                  {usuarioSelecionado.status === "PENDENCIA" && usuarioSelecionado.motivoPendencia && (
                    <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-lg text-xs text-orange-400 mt-2">
                      <span className="font-bold block uppercase mb-1">Motivo informado:</span>
                      {usuarioSelecionado.motivoPendencia}
                    </div>
                  )}
                </div>

                {/* Assinatura Eletrônica Jurídica */}
                {usuarioSelecionado.assinaturaEletronica && (
                  <div className="space-y-4 pt-2">
                    <h4 className="text-sm font-bold text-cyan-400 uppercase tracking-widest flex items-center justify-between">
                      <span>Assinatura Eletrônica</span>
                      <button
                        onClick={() => window.open(`/admin/imprimir-contrato?userId=${usuarioSelecionado.id}`, "_blank")}
                        className="px-3 py-1.5 bg-cyan-600/80 hover:bg-cyan-600 text-xs font-bold text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Exportar PDF Jurídico
                      </button>
                    </h4>
                    <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-sm space-y-2">
                      <div className="flex justify-between py-1 border-b border-slate-800/40 pb-1">
                        <span className="text-slate-500">Nome Digitado:</span> 
                        <span className="font-semibold">{usuarioSelecionado.assinaturaNome}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/40 pb-1">
                        <span className="text-slate-500">IP de Assinatura:</span> 
                        <span className="font-mono text-cyan-400">{usuarioSelecionado.ipAssinatura || "Não capturado"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/40 pb-1">
                        <span className="text-slate-500">Data e Hora:</span> 
                        <span className="font-semibold">
                          {usuarioSelecionado.assinadoEm 
                            ? new Date(usuarioSelecionado.assinadoEm).toLocaleString("pt-BR") 
                            : "Não capturado"}
                        </span>
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <span className="text-slate-500 text-xs block">Desenho da Assinatura:</span>
                        <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex justify-center max-h-24 overflow-hidden">
                          <img 
                            src={usuarioSelecionado.assinaturaEletronica} 
                            alt="Assinatura Eletrônica" 
                            className="max-h-20 object-contain" 
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Credenciais Livelo */}
                <h4 className="text-sm font-bold text-pink-400 uppercase tracking-widest pt-2">Conta Livelo</h4>
                <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-sm space-y-2">
                  {editMode ? (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between py-1 gap-1 sm:gap-2">
                        <span className="text-slate-500">CPF:</span>
                        <input
                          type="text"
                          value={editLiveloEmail}
                          onChange={(e) => setEditLiveloEmail(e.target.value)}
                          placeholder="CPF Livelo"
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between py-1 gap-1 sm:gap-2">
                        <span className="text-slate-500">Senha:</span>
                        <input
                          type="text"
                          value={editLiveloSenha}
                          onChange={(e) => setEditLiveloSenha(e.target.value)}
                          placeholder="Senha Livelo"
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                        />
                      </div>
                    </>
                  ) : usuarioSelecionado.liveloEmail ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">CPF:</span> 
                        <span className="font-semibold select-all">{usuarioSelecionado.liveloEmail}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Senha:</span>
                        <div className="flex items-center gap-2">
                          <input
                            type={mostrarSenhaLivelo ? "text" : "password"}
                            value={usuarioSelecionado.liveloSenha}
                            readOnly
                            className="bg-transparent text-right font-mono font-semibold border-0 p-0 text-white outline-none w-32 focus:ring-0"
                          />
                          <button
                            onClick={() => setMostrarSenhaLivelo(!mostrarSenhaLivelo)}
                            className="text-xs text-pink-400 hover:text-pink-300 font-bold transition-colors cursor-pointer"
                          >
                            {mostrarSenhaLivelo ? "Ocultar" : "Mostrar"}
                          </button>
                        </div>
                      </div>
                      
                      {usuarioSelecionado.status === "APROVADO" && (
                        <div className="pt-3 border-t border-slate-800/60 mt-3 flex justify-between items-center gap-2">
                          <span className="text-slate-500">Uso da Conta:</span>
                          {usuarioSelecionado.contaUsada ? (
                            <button
                              onClick={() => handleToggleUsed(usuarioSelecionado.id, false)}
                              className="px-3 py-1.5 text-xs font-bold bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                            >
                              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                              CONTA USADA (Reverter para Nova)
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleUsed(usuarioSelecionado.id, true)}
                              className="px-3 py-1.5 text-xs font-bold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                            >
                              <span className="w-2 h-2 rounded-full bg-cyan-400" />
                              CONTA NOVA (Marcar como Usada)
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-slate-500 text-xs italic text-center py-2">
                      Nenhuma credencial Livelo informada (Criação pendente).
                    </div>
                  )}
                </div>

                {/* Credenciais Smiles */}
                <h4 className="text-sm font-bold text-pink-400 uppercase tracking-widest pt-2">Conta Smiles</h4>
                <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-sm space-y-2">
                  {editMode ? (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between py-1 gap-1 sm:gap-2">
                        <span className="text-slate-500">Status Smiles:</span>
                        <select
                          value={editSmilesStatus || ""}
                          onChange={(e) => setEditSmilesStatus(e.target.value)}
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left focus:border-pink-500"
                        >
                          <option value="NAO_INICIADO">NÃO INICIADO</option>
                          <option value="PENDENTE_FILA">FILA PENDENTE</option>
                          <option value="PROCESSANDO">PROCESSANDO</option>
                          <option value="SUCESSO">SUCESSO</option>
                          <option value="ERRO">FALHOU</option>
                        </select>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between py-1 gap-1 sm:gap-2">
                        <span className="text-slate-500">Usuário/E-mail:</span>
                        <input
                          type="text"
                          value={editSmilesEmail || ""}
                          onChange={(e) => setEditSmilesEmail(e.target.value)}
                          placeholder="E-mail Smiles"
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between py-1 gap-1 sm:gap-2">
                        <span className="text-slate-500">Senha:</span>
                        <input
                          type="text"
                          value={editSmilesSenha || ""}
                          onChange={(e) => setEditSmilesSenha(e.target.value)}
                          placeholder="Senha Smiles"
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between py-1 gap-1 sm:gap-2">
                        <span className="text-slate-500">Erro:</span>
                        <input
                          type="text"
                          value={editSmilesErro || ""}
                          onChange={(e) => setEditSmilesErro(e.target.value)}
                          placeholder="Descrição do Erro"
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-white outline-none w-full sm:w-48 text-left sm:text-right focus:border-pink-500"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Status:</span> 
                        <span className="font-bold">
                          {usuarioSelecionado.smilesStatus === "SUCESSO" && <span className="text-emerald-400">SUCESSO</span>}
                          {usuarioSelecionado.smilesStatus === "PENDENTE_FILA" && <span className="text-amber-400">NA FILA</span>}
                          {usuarioSelecionado.smilesStatus === "PROCESSANDO" && <span className="text-cyan-400">PROCESSANDO</span>}
                          {usuarioSelecionado.smilesStatus === "ERRO" && <span className="text-rose-400">FALHOU</span>}
                          {(!usuarioSelecionado.smilesStatus || usuarioSelecionado.smilesStatus === "NAO_INICIADO") && <span className="text-slate-400">NÃO INICIADO</span>}
                        </span>
                      </div>
                      {usuarioSelecionado.smilesEmail && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Usuário/E-mail:</span> 
                          <span className="font-semibold select-all">{usuarioSelecionado.smilesEmail}</span>
                        </div>
                      )}
                      {usuarioSelecionado.smilesSenha && (
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Senha:</span>
                          <div className="flex items-center gap-2">
                            <input
                              type={mostrarSenhaSmiles ? "text" : "password"}
                              value={usuarioSelecionado.smilesSenha}
                              readOnly
                              className="bg-transparent text-right font-mono font-semibold border-0 p-0 text-white outline-none w-32 focus:ring-0"
                            />
                            <button
                              onClick={() => setMostrarSenhaSmiles(!mostrarSenhaSmiles)}
                              className="text-xs text-pink-400 hover:text-pink-300 font-bold transition-colors cursor-pointer"
                            >
                              {mostrarSenhaSmiles ? "Ocultar" : "Mostrar"}
                            </button>
                          </div>
                        </div>
                      )}
                      {usuarioSelecionado.smilesStatus === "ERRO" && usuarioSelecionado.smilesErro && (
                        <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 rounded-lg text-xs text-rose-400 mt-2">
                          <span className="font-bold block uppercase mb-1">Motivo do erro:</span>
                          {usuarioSelecionado.smilesErro}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Coluna 2: Documentos e Fotos */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-pink-400 uppercase tracking-widest">Documentos Enviados</h4>
                  <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700/50 space-y-4">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
                      <span className="text-2xl">📸</span> Documentos Pessoais
                      {carregandoImagens && <span className="text-sm font-normal text-slate-400 bg-slate-700/50 px-2 py-1 rounded ml-2 animate-pulse">Carregando...</span>}
                    </h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <p className="text-slate-400 text-sm mb-3">RG/CNH (Frente)</p>
                        {carregandoImagens && !usuarioSelecionado.docFrente ? (
                          <div className="w-full h-48 bg-slate-700/50 animate-pulse rounded-xl flex items-center justify-center border border-slate-600">
                            <span className="text-slate-500">Baixando imagem...</span>
                          </div>
                        ) : (
                          usuarioSelecionado.docFrente && usuarioSelecionado.docFrente.startsWith("data:image/") ? (
                            <img 
                              src={usuarioSelecionado.docFrente} 
                              alt="Frente" 
                              className="w-full h-48 object-cover rounded-xl border border-slate-600 cursor-pointer hover:opacity-80 transition-opacity" 
                              onClick={() => window.open().document.write(`<img src="${usuarioSelecionado.docFrente}" style="max-width:100%;height:auto;"/>`)}
                            />
                          ) : (
                            <div className="w-full h-48 bg-slate-900 rounded-xl flex items-center justify-center border border-slate-700">
                              <span className="text-slate-500">Não enviado</span>
                            </div>
                          )
                        )}
                      </div>
                      
                      <div>
                        <p className="text-slate-400 text-sm mb-3">RG/CNH (Verso)</p>
                        {carregandoImagens && !usuarioSelecionado.docVerso ? (
                          <div className="w-full h-48 bg-slate-700/50 animate-pulse rounded-xl flex items-center justify-center border border-slate-600">
                            <span className="text-slate-500">Baixando imagem...</span>
                          </div>
                        ) : (
                          usuarioSelecionado.docVerso && usuarioSelecionado.docVerso.startsWith("data:image/") ? (
                            <img 
                              src={usuarioSelecionado.docVerso} 
                              alt="Verso" 
                              className="w-full h-48 object-cover rounded-xl border border-slate-600 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => window.open().document.write(`<img src="${usuarioSelecionado.docVerso}" style="max-width:100%;height:auto;"/>`)}
                            />
                          ) : (
                            <div className="w-full h-48 bg-slate-900 rounded-xl flex items-center justify-center border border-slate-700">
                              <span className="text-slate-500">Não enviado</span>
                            </div>
                          )
                        )}
                      </div>
                      
                      <div>
                        <p className="text-slate-400 text-sm mb-3">Selfie com Documento</p>
                        {carregandoImagens && !usuarioSelecionado.selfie ? (
                          <div className="w-full h-48 bg-slate-700/50 animate-pulse rounded-xl flex items-center justify-center border border-slate-600">
                            <span className="text-slate-500">Baixando imagem...</span>
                          </div>
                        ) : (
                          usuarioSelecionado.selfie && usuarioSelecionado.selfie.startsWith("data:image/") ? (
                            <img 
                              src={usuarioSelecionado.selfie} 
                              alt="Selfie" 
                              className="w-full h-48 object-cover rounded-xl border border-slate-600 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => window.open().document.write(`<img src="${usuarioSelecionado.selfie}" style="max-width:100%;height:auto;"/>`)}
                            />
                          ) : (
                            <div className="w-full h-48 bg-slate-900 rounded-xl flex items-center justify-center border border-slate-700">
                              <span className="text-slate-500">Não enviado</span>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700/50 space-y-4">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-6"><span className="text-2xl">📱</span> Comprovante Livelo / Telefone</h3>
                    {(() => {
                      const vd = usuarioSelecionado.printLiveloVeredito;
                      if (!vd || vd === "NAO_ANALISADO") {
                        return (
                          <div className="mb-4 p-3 rounded-xl border border-slate-700 bg-slate-900/60 text-xs text-slate-400">
                            🤖 IA ainda não analisou este print.
                          </div>
                        );
                      }
                      let a = {};
                      try { a = JSON.parse(usuarioSelecionado.printLiveloAnalise || "{}"); } catch { a = {}; }
                      const estilos = {
                        APROVADO: { classe: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300", icone: "✅", texto: "Número oficial confirmado no print" },
                        DUVIDA:   { classe: "border-amber-500/40 bg-amber-500/10 text-amber-300",       icone: "⚠️", texto: "Tela da Livelo, mas o número não confere (conferir)" },
                        REPROVADO:{ classe: "border-red-500/40 bg-red-500/10 text-red-300",             icone: "⛔", texto: "Print suspeito ou não é tela da Livelo" },
                        ERRO:     { classe: "border-slate-500/40 bg-slate-500/10 text-slate-300",       icone: "❓", texto: "Não foi possível analisar automaticamente" },
                      };
                      const e = estilos[vd] || estilos.ERRO;
                      return (
                        <div className={`mb-4 p-3 rounded-xl border ${e.classe} text-xs space-y-1`}>
                          <div className="font-black uppercase tracking-wider">{e.icone} Verificação IA: {vd}</div>
                          <div>{e.texto}</div>
                          {a.numeroEncontrado && <div>📞 Número lido no print: <strong>{a.numeroEncontrado}</strong> (esperado: {a.numeroOficialEsperado})</div>}
                          {a.observacao && <div className="text-slate-400 italic">"{a.observacao}"</div>}
                          {typeof a.confianca === "number" && <div className="text-slate-500">Confiança da IA: {a.confianca}%</div>}
                        </div>
                      );
                    })()}
                    {usuarioSelecionado.printLiveloTelefone && (
                      <button
                        type="button"
                        onClick={() => handleVerificarPrint(usuarioSelecionado.id)}
                        disabled={analisandoPrint}
                        className="mb-4 w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors flex items-center justify-center gap-2"
                      >
                        {analisandoPrint ? "🤖 Analisando..." : (usuarioSelecionado.printLiveloVeredito && usuarioSelecionado.printLiveloVeredito !== "NAO_ANALISADO" ? "🔄 Reanalisar print com IA" : "🤖 Analisar print com IA")}
                      </button>
                    )}
                    {carregandoImagens && !usuarioSelecionado.printLiveloTelefone ? (
                      <div className="w-full h-64 bg-slate-700/50 animate-pulse rounded-xl flex items-center justify-center border border-slate-600">
                        <span className="text-slate-500">Baixando comprovante...</span>
                      </div>
                    ) : (
                      usuarioSelecionado.printLiveloTelefone && usuarioSelecionado.printLiveloTelefone.startsWith("data:image/") ? (
                        <div className="w-full flex justify-center">
                          <img 
                            src={usuarioSelecionado.printLiveloTelefone} 
                            alt="Print Livelo Telefone" 
                            className="h-64 object-contain rounded-xl border border-slate-600 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => window.open().document.write(`<img src="${usuarioSelecionado.printLiveloTelefone}" style="max-width:100%;height:auto;"/>`)}
                          />
                        </div>
                      ) : (
                        <div className="w-full h-48 bg-slate-900 rounded-xl flex items-center justify-center border border-slate-700">
                          <span className="text-slate-500">Não enviado</span>
                        </div>
                      )
                    )}
                  </div>
              </div>

                {/* Área Financeira do Usuário */}
                <h4 className="text-sm font-bold text-emerald-400 uppercase tracking-widest pt-4 border-t border-slate-800">Controle Financeiro</h4>
                <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-sm space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Total Ganho (Histórico):</span>
                    <span className="font-bold text-white">R$ {(usuarioSelecionado.financeiro?.totalGanho || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Total Já Pago:</span>
                    <span className="font-bold text-emerald-400">R$ {(usuarioSelecionado.financeiro?.saldoPago || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center p-2 bg-slate-900 rounded-lg border border-slate-700/50">
                    <span className="text-slate-300 font-bold">Saldo Pendente (A Receber):</span>
                    <span className="font-black text-cyan-400 text-lg">R$ {(usuarioSelecionado.financeiro?.saldoTotal || 0).toFixed(2)}</span>
                  </div>
                  
                  {/* Formulário de Pagamento */}
                  {adminRole === "SUPER_ADMIN" && (
                    <div className="pt-2">
                      <p className="text-xs text-slate-500 mb-2">Registrar um novo pagamento para zerar/reduzir o saldo pendente:</p>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">R$</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={valorPagamento}
                            onChange={(e) => setValorPagamento(e.target.value)}
                            placeholder="0.00"
                            className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-bold outline-none focus:border-emerald-500"
                          />
                        </div>
                        <button
                          onClick={() => { if(!valorPagamento) setValorPagamento(getSaldoParaExibicao(usuarioSelecionado)); setTimeout(handleRegistrarPagamento, 100) }}
                          disabled={salvandoPagamento || !valorPagamento || parseFloat(valorPagamento) <= 0}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {salvandoPagamento ? "Registrando..." : "Registrar Pagamento"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

              </div>


            {/* Modal Actions */}
            <div className="pt-6 border-t border-slate-800 space-y-4">
              {mostrarInputPendencia ? (
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Motivo da Pendência:
                  </label>
                  <div className="grid grid-cols-2 gap-2 p-3 bg-slate-900 rounded-lg border border-slate-800">
                    <span className="col-span-2 text-xs font-bold text-slate-400">Marque apenas os campos que precisam ser corrigidos:</span>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.nome} onChange={e => setPendenciasSelect(prev => ({...prev, nome: e.target.checked}))} className="accent-pink-500" />
                      Nome Completo
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.email} onChange={e => setPendenciasSelect(prev => ({...prev, email: e.target.checked}))} className="accent-pink-500" />
                      E-mail
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.telefone} onChange={e => setPendenciasSelect(prev => ({...prev, telefone: e.target.checked}))} className="accent-pink-500" />
                      WhatsApp (Telefone)
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.pix} onChange={e => setPendenciasSelect(prev => ({...prev, pix: e.target.checked}))} className="accent-pink-500" />
                      Chave PIX
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.liveloCredenciais} onChange={e => setPendenciasSelect(prev => ({...prev, liveloCredenciais: e.target.checked}))} className="accent-pink-500" />
                      Senha / Usuário Livelo
                    </label>
                    <label className="flex items-center gap-2 text-xs text-orange-300 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pendenciasSelect.semContaSmiles}
                        onChange={e => {
                          const checked = e.target.checked;
                          setPendenciasSelect(prev => ({...prev, semContaSmiles: checked}));
                          if (checked && !motivoPendenciaInput.trim()) {
                            setMotivoPendenciaInput("Sem conta Smiles/GOL ou senha não informada. Acesse www.smiles.com.br, vá em 'Acessar minha conta', digite seu CPF, clique em 'Esqueci minha senha', atualize seu cadastro e informe aqui seu CPF e sua senha de 4 números.");
                          }
                        }}
                        className="accent-orange-500"
                      />
                      Sem Conta Smiles / GOL (Pedir Login e Senha 4 dígitos)
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.docFrente} onChange={e => setPendenciasSelect(prev => ({...prev, docFrente: e.target.checked}))} className="accent-pink-500" />
                      RG/CNH (Frente)
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.docVerso} onChange={e => setPendenciasSelect(prev => ({...prev, docVerso: e.target.checked}))} className="accent-pink-500" />
                      RG/CNH (Verso)
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={pendenciasSelect.selfie} onChange={e => setPendenciasSelect(prev => ({...prev, selfie: e.target.checked}))} className="accent-pink-500" />
                      Selfie com Documento
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer col-span-2">
                      <input type="checkbox" checked={pendenciasSelect.printLiveloTelefone} onChange={e => setPendenciasSelect(prev => ({...prev, printLiveloTelefone: e.target.checked}))} className="accent-pink-500" />
                      Print da Atualização do Telefone Livelo
                    </label>
                  </div>
                  <textarea
                    value={motivoPendenciaInput}
                    onChange={(e) => setMotivoPendenciaInput(e.target.value)}
                    placeholder="Instruções para o usuário corrigir (Ex: Acesse www.smiles.com.br para recuperar sua senha de 4 dígitos)"
                    rows="3"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-white text-sm outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500"
                  />

                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => {
                        setMostrarInputPendencia(false);
                        setMotivoPendenciaInput("");
                        setPendenciasSelect({
                          nome: false,
                          email: false,
                          telefone: false,
                          pix: false,
                          liveloCredenciais: false,
                          semContaSmiles: false,
                          docFrente: false,
                          docVerso: false,
                          selfie: false,
                          printLiveloTelefone: false,
                        });
                      }}
                      className="px-4 py-2 border border-slate-700 hover:bg-slate-800 text-slate-400 hover:text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => {
                        const selecionados = Object.keys(pendenciasSelect).filter(k => pendenciasSelect[k]);
                        const prefixo = selecionados.length > 0 ? `[PENDENCIAS: ${selecionados.join(",")}] ` : "";
                        handleUpdateStatus(usuarioSelecionado.id, "PENDENCIA", prefixo + motivoPendenciaInput);
                      }}
                      disabled={atualizandoStatus || !motivoPendenciaInput.trim() || Object.values(pendenciasSelect).filter(v => v).length === 0}
                      className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      {atualizandoStatus ? "Sinalizando..." : "Confirmar Pendência"}
                    </button>
                  </div>
                </div>

              ) : (
                <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
                  <div>
                    <button
                      onClick={() => handleExcluirUsuario(usuarioSelecionado.id)}
                      disabled={excluindoUsuario}
                      className="px-6 py-3.5 bg-red-600/10 hover:bg-red-600/25 border border-red-500/20 text-red-400 font-bold text-sm rounded-xl transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {excluindoUsuario ? "Excluindo..." : "🗑️ Excluir Cadastro"}
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4 justify-end w-full sm:w-auto">
                    <button
                      onClick={() => handleUpdateStatus(usuarioSelecionado.id, "REJEITADO")}
                      disabled={atualizandoStatus}
                      className="px-6 py-3.5 bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 font-bold text-sm border border-rose-500/20 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                    >
                      Recusar Cadastro
                    </button>

                    {usuarioSelecionado.status !== "PENDENCIA" && (
                      <button
                        onClick={() => setMostrarInputPendencia(true)}
                        disabled={atualizandoStatus}
                        className="px-6 py-3.5 bg-amber-600/10 hover:bg-amber-600/20 text-amber-400 font-bold text-sm border border-amber-500/20 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                      >
                        Sinalizar Pendência
                      </button>
                    )}

                    {usuarioSelecionado.status === "PENDENCIA" ? (
                      <button
                        onClick={() => handleUpdateStatus(usuarioSelecionado.id, "PENDENTE", null)}
                        disabled={atualizandoStatus}
                        className="px-8 py-3.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-extrabold text-sm rounded-xl shadow-lg shadow-blue-500/10 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
                      >
                        ✅ Marcar como Corrigido
                      </button>
                    ) : usuarioSelecionado.status === "PENDENTE" ? (
                      <div className="flex flex-col gap-2 items-end">
                        {adminRole === "SUPER_ADMIN" && batches.length > 1 && (
                          <div className="flex items-center gap-2 bg-slate-900/80 border border-purple-500/30 rounded-xl px-3 py-2">
                            <span className="text-xs text-purple-400 font-bold whitespace-nowrap">🗂️ Aprovar no:</span>
                            <select
                              value={batchIdAprovacao}
                              onChange={(e) => setBatchIdAprovacao(e.target.value)}
                              className="bg-transparent text-white text-xs font-bold outline-none cursor-pointer"
                            >
                              <option value="">Lote Ativo (padrão)</option>
                              {batches.map(b => (
                                <option key={b.id} value={b.id}>
                                  {b.name}{b.id === activeBatchId ? " 🟢" : " 🔒"}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <button
                          onClick={() => {
                            handleUpdateStatus(usuarioSelecionado.id, "APROVADO", null, batchIdAprovacao || null);
                            setBatchIdAprovacao("");
                          }}
                          disabled={atualizandoStatus}
                          className="px-8 py-3.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm rounded-xl shadow-lg shadow-emerald-500/10 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
                        >
                          {atualizandoStatus ? "Aprovando..." : "✅ Aprovar Cadastro"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
    )}
    </div>

    {/* ===== MODAL PAGAR TODOS ===== */}
    {modalPagarTodos && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{background:'rgba(0,0,0,0.85)', backdropFilter:'blur(8px)'}}>
        <div className="relative bg-slate-900 border border-orange-500/30 rounded-3xl p-8 w-full max-w-md shadow-2xl shadow-orange-500/10">
          {/* Fechar */}
          {!pagarTodosLoading && !pagarTodosResultado && (
            <button onClick={() => setModalPagarTodos(false)} className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}

          {pagarTodosResultado ? (
            // Tela de resultado
            <div className="text-center space-y-4">
              <div className="text-6xl">🎉</div>
              <h2 className="text-2xl font-black text-white">Pagamentos Concluídos!</h2>
              <div className="bg-slate-800/60 rounded-2xl p-5 space-y-3 text-left">
                <div className="flex justify-between">
                  <span className="text-slate-400 text-sm">Pessoas pagas</span>
                  <span className="text-white font-bold">{pagarTodosResultado.pagamentos}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 text-sm">Total distribuído</span>
                  <span className="text-emerald-400 font-black text-lg">R$ {(pagarTodosResultado.total || 0).toFixed(2).replace('.', ',')}</span>
                </div>
                {pagarTodosResultado.erros > 0 && (
                  <div className="flex justify-between">
                    <span className="text-red-400 text-sm">Erros</span>
                    <span className="text-red-400 font-bold">{pagarTodosResultado.erros}</span>
                  </div>
                )}
              </div>
              <button
                onClick={() => setModalPagarTodos(false)}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all"
              >
                ✅ Fechar
              </button>
            </div>
          ) : pagarTodosLoading ? (
            // Tela de carregamento
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin mx-auto" />
              <h2 className="text-xl font-bold text-white">Processando pagamentos...</h2>
              <p className="text-slate-400 text-sm">Registrando {aReceber.length} pagamento(s). Aguarde.</p>
            </div>
          ) : (
            // Tela de confirmação com captcha
            <div className="space-y-6">
              <div className="text-center">
                <div className="text-4xl mb-3">⚡</div>
                <h2 className="text-2xl font-black text-white">Pagar Todos</h2>
                <p className="text-slate-400 text-sm mt-2">Esta ação registrará o pagamento do saldo completo de <span className="text-orange-400 font-bold">{aReceber.length} pessoa(s)</span>, totalizando <span className="text-emerald-400 font-bold">R$ {totalAReceber.toFixed(2).replace('.', ',')}</span>.</p>
              </div>

              {/* Captcha matemático */}
              <div className="bg-slate-800/60 border border-orange-500/20 rounded-2xl p-5 space-y-4">
                <p className="text-xs font-bold text-orange-400 uppercase tracking-widest text-center">🔒 Confirmação de Segurança</p>
                <div className="flex items-center justify-center gap-4">
                  <div className="bg-slate-900 border border-slate-700 rounded-xl px-6 py-4 text-center">
                    <p className="text-3xl font-black text-white font-mono">{captchaA} + {captchaB} = ?</p>
                  </div>
                </div>
                <input
                  type="number"
                  value={captchaResposta}
                  onChange={(e) => setCaptchaResposta(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handlePagarTodos()}
                  placeholder="Digite o resultado..."
                  className="w-full bg-slate-900 border border-slate-700 focus:border-orange-500/50 text-white placeholder-slate-500 rounded-xl px-4 py-3 text-center text-xl font-bold focus:outline-none focus:ring-1 focus:ring-orange-500/20 transition-all"
                  autoFocus
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setModalPagarTodos(false)}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handlePagarTodos}
                  disabled={!captchaResposta}
                  className="flex-1 py-3 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all shadow-lg shadow-orange-500/20"
                >
                  Confirmar Pagamento
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )}
    </>
  );
}


