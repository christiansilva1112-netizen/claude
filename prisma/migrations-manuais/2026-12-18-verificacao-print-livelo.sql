-- Migração: campos da verificação automática do print da Livelo pela IA
-- Rode este SQL no Supabase (SQL Editor) ANTES de publicar o novo código na Vercel.
-- É seguro: só ADICIONA colunas novas e opcionais. Não altera nem apaga nada existente.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "printLiveloVeredito"    TEXT DEFAULT 'NAO_ANALISADO';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "printLiveloAnalise"     TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "printLiveloAnalisadoEm" TIMESTAMP(3);
