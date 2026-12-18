-- Migração 2: coluna para controlar o aviso automático de WhatsApp sobre o print.
-- Rode este SQL no Supabase (SQL Editor) antes de publicar esta versão.
-- Seguro: só adiciona 1 coluna nova e opcional.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "printLiveloNotificadoEm" TIMESTAMP(3);
