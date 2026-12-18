'use client';

import { useState, useEffect, useRef } from 'react';

export default function ChatWidget({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'BOT', content: 'Olá! Sou o assistente virtual da Esmeris Milhas. Você precisa de ajuda com o seu cadastro?' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(true);
  const [lastInteraction, setLastInteraction] = useState(Date.now());
  const messagesEndRef = useRef(null);

  // Carregar histórico
  useEffect(() => {
    if (isOpen && messages.length === 1 && user?.id) {
      fetch(`/api/chat/history?userId=${user.id}`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data) && data.length > 0) {
            setMessages(data.map(m => ({ role: m.sender, content: m.content })));
            setShowMenu(false); // se já tem histórico, começa com menu fechado
          }
        })
        .catch(console.error);
    }
  }, [isOpen, user]);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen, showMenu]);

  // Checa inatividade
  const [isSessionEnded, setIsSessionEnded] = useState(false);
  useEffect(() => {
    const interval = setInterval(() => {
      if (Date.now() - lastInteraction > 3 * 60 * 1000 && messages.length > 0) {
        setIsSessionEnded(true);
        setShowMenu(true); // reabre o menu na inatividade
      }
    }, 10000); // checa a cada 10 seg
    return () => clearInterval(interval);
  }, [lastInteraction, messages]);

  const sendMessage = async (e, quickText = '') => {
    if (e) e.preventDefault();
    
    setLastInteraction(Date.now());
    setIsSessionEnded(false);
    setShowMenu(false); // Fecha o menu imediatamente ao mandar mensagem
    
    const textToSend = quickText || input;
    if (!textToSend.trim() || loading) return;

    if (!user?.id) {
      setMessages(prev => [...prev, { role: 'BOT', content: 'Erro: Seu cadastro não foi identificado. Faça login no sistema.' }]);
      return;
    }

    const userMessage = { role: 'USER', content: textToSend };
    setMessages(prev => [...prev, userMessage]);
    if (!quickText) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage.content, userId: user.id })
      });
      const data = await res.json();
      
      setMessages(prev => [...prev, { role: 'BOT', content: data.reply }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'BOT', content: 'Desculpe, ocorreu um erro de conexão.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Botão Flutuante */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 w-16 h-16 bg-pink-600 text-white rounded-full shadow-[0_0_20px_rgba(219,39,119,0.5)] flex flex-col items-center justify-center hover:bg-pink-500 hover:scale-110 transition-all z-50 overflow-visible group"
        >
          {/* Tooltip */}
          <div className="absolute -top-12 -left-20 bg-white text-slate-900 text-xs font-bold px-3 py-1.5 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
            Precisa de ajuda? 👋
            <div className="absolute -bottom-1.5 right-4 w-3 h-3 bg-white rotate-45"></div>
          </div>
          
          <svg className="w-8 h-8 drop-shadow-md" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </button>
      )}

      {/* Janela de Chat */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 w-80 sm:w-96 h-[500px] bg-slate-900 border border-slate-700/50 rounded-2xl shadow-2xl flex flex-col z-50 overflow-hidden transform transition-all">
          
          {/* Header */}
          <div className="bg-pink-600 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-xl shadow-inner">
                🤖
              </div>
              <div>
                <h3 className="text-white font-bold text-sm">Assistente Esmeris</h3>
                <p className="text-pink-100 text-[10px] flex items-center gap-1">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span> Online
                </p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-white/80 hover:text-white p-1">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-900/90 custom-scrollbar">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.role === 'USER' ? 'items-end' : 'items-start'}`}>
                <div 
                  className={`max-w-[85%] p-3 rounded-2xl text-sm ${
                    msg.role === 'USER' 
                      ? 'bg-pink-600 text-white rounded-br-none shadow-md shadow-pink-600/20' 
                      : 'bg-slate-800 text-slate-100 rounded-bl-none shadow-md border border-slate-700/50'
                  }`}
                  style={{ whiteSpace: 'pre-wrap' }}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-start">
                <div className="bg-slate-800 text-slate-100 p-3 rounded-2xl rounded-bl-none shadow-md border border-slate-700/50 flex gap-1 items-center">
                  <span className="w-2 h-2 bg-pink-500 rounded-full animate-bounce"></span>
                  <span className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                  <span className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                </div>
              </div>
            )}
            
            {isSessionEnded && (
              <div className="flex justify-center my-4">
                <span className="text-xs text-slate-400 bg-slate-800/50 px-3 py-1 rounded-full">Sessão encerrada por inatividade. Como posso ajudar agora?</span>
              </div>
            )}

            {/* Quick Replies integrados no final do chat */}
            {showMenu && (
              <div className="flex flex-wrap gap-2 pt-4 pb-2 animate-fade-in-up border-t border-slate-800/80 mt-2">
                <div className="w-full flex justify-between items-center mb-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Assuntos Frequentes:</span>
                  <button 
                    onClick={() => setShowMenu(false)}
                    className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    Ocultar ✕
                  </button>
                </div>
                {[
                  "Status do Cadastro",
                  "Meus Pagamentos",
                  "Como Indicar Pessoas?",
                  "Telefone da Livelo"
                ].map((text, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(null, text)}
                    disabled={loading}
                    className="bg-pink-600 hover:bg-pink-500 disabled:opacity-50 text-white text-xs px-3.5 py-1.5 rounded-full shadow-md transition-all font-medium active:scale-95"
                  >
                    {text}
                  </button>
                ))}
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 bg-slate-800 border-t border-slate-700/50">
            <form onSubmit={sendMessage} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMenu(prev => !prev)}
                className={`p-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center ${
                  showMenu 
                    ? 'bg-pink-500/20 border-pink-500 text-pink-400' 
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                }`}
                title="Abrir/Fechar Menu de Opções"
              >
                ⚡
              </button>
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && window.innerWidth < 768) {
                    e.preventDefault();
                  }
                }}
                placeholder="Digite sua dúvida..."
                disabled={loading}
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 transition-all disabled:opacity-50"
              />
              <button 
                type="submit" 
                disabled={loading || !input.trim()}
                className="bg-pink-600 hover:bg-pink-500 disabled:bg-slate-700 text-white p-2.5 rounded-xl transition-colors shadow-lg disabled:shadow-none"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
