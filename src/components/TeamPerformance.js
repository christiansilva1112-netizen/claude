"use client";

import { useState, useEffect } from "react";

export default function TeamPerformance() {
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchPerformance = async () => {
    try {
      const res = await fetch("/api/admin/performance");
      const data = await res.json();
      if (data.success) {
        setRanking(data.ranking);
      }
    } catch (err) {
      console.error("Erro ao puxar performance", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPerformance();
  }, []);

  const formatMinutos = (mins) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <span className="text-amber-500">🏆</span> Ranking da Equipe
        </h2>
        <button 
          onClick={() => { setLoading(true); fetchPerformance(); }}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 text-sm font-medium rounded-lg border border-slate-700 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Atualizar Ranking
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {ranking.map((admin, index) => (
          <div key={admin.id} className="relative p-6 bg-slate-800/60 rounded-2xl border border-slate-700 shadow-xl overflow-hidden group">
            {index === 0 && (
              <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-amber-400 to-amber-600 rounded-bl-3xl z-0 flex items-start justify-end p-3">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
              </div>
            )}
            
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-slate-700 flex items-center justify-center text-xl font-bold text-slate-300 border-2 border-slate-600">
                  {index + 1}º
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white truncate max-w-[150px]">{admin.nome}</h3>
                  <span className="text-xs text-slate-400 bg-slate-900/50 px-2 py-0.5 rounded-full uppercase tracking-wider">{admin.role === 'SUPER_ADMIN' ? 'Gestor' : 'Assistente'}</span>
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-3 bg-slate-900/50 rounded-xl">
                  <div className="text-xs text-slate-500 uppercase font-bold mb-1">Aprovações Hoje</div>
                  <div className="text-2xl font-black text-emerald-400">{admin.aprovacoesHoje}</div>
                </div>
                
                <div className="p-3 bg-slate-900/50 rounded-xl">
                  <div className="text-xs text-slate-500 uppercase font-bold mb-1">Total Aprovações (Geral)</div>
                  <div className="text-xl font-black text-cyan-400">{admin.aprovacoesGerais}</div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-700/50">
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Tempo Hoje</div>
                    <div className="text-sm font-bold text-white">{formatMinutos(admin.minutosHoje)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Tempo Total</div>
                    <div className="text-sm font-bold text-white">{formatMinutos(admin.minutosGerais)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}

        {ranking.length === 0 && (
          <div className="col-span-full p-12 text-center border-2 border-dashed border-slate-700 rounded-2xl">
            <p className="text-slate-400">Nenhum administrador encontrado.</p>
          </div>
        )}
      </div>
    </div>
  );
}
