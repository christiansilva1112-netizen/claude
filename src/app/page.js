"use client";

import Link from 'next/link';
import Logo from '@/components/Logo';
import { useState, useEffect, useRef } from 'react';
import { VALOR_CONTA, VALOR_INDICACAO, brl } from '@/lib/commission';

// Hook para animar o número subindo
function useCountUp(target, duration = 1800) {
  const [value, setValue] = useState(0);
  const startTime = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    if (target === 0) return;
    startTime.current = null;

    const animate = (timestamp) => {
      if (!startTime.current) startTime.current = timestamp;
      const progress = Math.min((timestamp - startTime.current) / duration, 1);
      // easeOutExpo
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setValue(Math.floor(ease * target));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setValue(target);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  return value;
}

export default function Home() {
  const [stats, setStats] = useState({ totalParceiros: 0, totalPago: 0, totalIndicacoes: 0 });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/stats')
      .then(r => r.json())
      .then(data => {
        setStats(data);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const animPago = useCountUp(loaded ? Math.round(stats.totalPago) : 0, 2000);
  const animParceiros = useCountUp(loaded ? stats.totalParceiros : 0, 1600);
  const animIndicacoes = useCountUp(loaded ? stats.totalIndicacoes : 0, 1400);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-sky-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Navbar */}
      <nav className="w-full glass border-b border-white/5 py-4 px-6 md:px-12 flex justify-between items-center z-10 sticky top-0">
        <div className="flex items-center gap-3">
          <Logo className="w-10 h-10" />
          <div className="flex flex-col">
            <span className="text-xl font-bold tracking-widest text-slate-200 leading-tight">ESMERIS</span>
            <span className="text-xs font-semibold tracking-[0.25em] text-cyan-400 leading-tight">MILHAS</span>
          </div>
        </div>
        <Link href="/minha-area">
          <button className="text-sm font-medium text-slate-300 hover:text-white transition-colors px-4 py-2 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Minha Área
          </button>
        </Link>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center z-10 max-w-5xl mx-auto w-full mt-8 md:mt-0">
        
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-8">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          Programa de Parceiros — Esmeris Milhas
        </div>

        <h1 className="text-4xl sm:text-5xl md:text-7xl font-extrabold tracking-tight text-white mb-6 leading-tight">
          Faça seu cadastro e <br className="hidden md:block" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-cyan-500 to-sky-400">
            ganhe {brl(VALOR_CONTA)} no Pix
          </span>
        </h1>
        
        <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed">
          Valide sua identidade, libere o acesso às plataformas de milhas e receba <strong className="text-white">{brl(VALOR_CONTA)} no Pix</strong>. Indique amigos e ganhe <strong className="text-cyan-400">+{brl(VALOR_INDICACAO)}</strong> por cada cadastro aprovado.
        </p>

        {/* ===== CHAMARIZ: CONTADOR DE PAGAMENTOS ===== */}
        <div className="w-full max-w-3xl mb-10">
          <div className="relative glass rounded-3xl p-1 overflow-hidden border border-cyan-500/20 shadow-2xl shadow-cyan-500/10">
            {/* Glow animado */}
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-600/10 via-sky-500/5 to-cyan-600/10 animate-pulse pointer-events-none rounded-3xl" />
            
            <div className="relative grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-700/50">
              {/* Total pago */}
              <div className="flex flex-col items-center justify-center py-6 px-4">
                <div className="flex items-center gap-1 mb-1">
                  <span className="text-cyan-400 text-sm font-bold">R$</span>
                  <span className="text-3xl md:text-4xl font-black text-white tabular-nums">
                    {animPago.toLocaleString('pt-BR')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-widest">Já Distribuídos</p>
                <div className="mt-2 w-8 h-0.5 bg-gradient-to-r from-cyan-500 to-sky-400 rounded-full" />
              </div>

              {/* Total parceiros */}
              <div className="flex flex-col items-center justify-center py-6 px-4">
                <span className="text-3xl md:text-4xl font-black text-white tabular-nums mb-1">
                  {animParceiros.toLocaleString('pt-BR')}
                </span>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-widest">Parceiros Ativos</p>
                <div className="mt-2 w-8 h-0.5 bg-gradient-to-r from-cyan-500 to-sky-400 rounded-full" />
              </div>

              {/* Total indicações */}
              <div className="flex flex-col items-center justify-center py-6 px-4">
                <span className="text-3xl md:text-4xl font-black text-white tabular-nums mb-1">
                  {animIndicacoes.toLocaleString('pt-BR')}
                </span>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-widest">Indicações Pagas</p>
                <div className="mt-2 w-8 h-0.5 bg-gradient-to-r from-cyan-500 to-sky-400 rounded-full" />
              </div>
            </div>

            {/* Badge "Atualizado em tempo real" */}
            <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Ao vivo</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-5 w-full sm:w-auto mb-16">
          <Link href="/cadastro" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 text-white font-bold rounded-xl shadow-lg shadow-cyan-500/25 transition-all duration-300 transform hover:-translate-y-1 text-lg flex items-center justify-center gap-2">
              Quero me Cadastrar
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </Link>
          <Link href="/minha-area" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto px-8 py-4 glass text-white font-bold rounded-xl hover:bg-slate-800/80 transition-all duration-300 text-lg flex items-center justify-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Minha Área
            </button>
          </Link>
        </div>

        {/* Value Props / Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
          <div className="glass p-6 rounded-2xl flex flex-col items-center text-center transform hover:scale-105 transition-transform duration-300">
            <div className="w-12 h-12 rounded-full bg-cyan-500/20 flex items-center justify-center text-cyan-400 mb-4">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-white font-bold text-xl mb-1">Cadastro Simples</h3>
            <p className="text-slate-400 text-sm">Preencha seus dados e valide sua identidade com documento</p>
          </div>

          <div className="glass p-6 rounded-2xl flex flex-col items-center text-center transform hover:scale-105 transition-transform duration-300">
            <div className="w-12 h-12 rounded-full bg-sky-500/20 flex items-center justify-center text-sky-400 mb-4">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-white font-bold text-xl mb-1">{brl(VALOR_CONTA)} no Pix</h3>
            <p className="text-slate-400 text-sm">Bônus de ativação pago após aprovação do cadastro</p>
          </div>

          <div className="glass p-6 rounded-2xl flex flex-col items-center text-center transform hover:scale-105 transition-transform duration-300">
            <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <h3 className="text-white font-bold text-xl mb-1">+{brl(VALOR_INDICACAO)} por Indicação</h3>
            <p className="text-slate-400 text-sm">Indique amigos e ganhe por cada cadastro aprovado</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-white/5 py-8 mt-12 z-10">
        <div className="max-w-5xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="text-slate-500 text-sm">
            © 2026 Esmeris Milhas. Todos os direitos reservados<Link href="/admin/login" className="text-slate-500 hover:text-slate-500 cursor-default">.</Link>
          </div>
          <a href="https://wa.me/5548992002570?text=Olá, preciso de suporte na plataforma Esmeris Milhas" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Suporte via WhatsApp
          </a>
        </div>
      </footer>
    </div>
  );
}
