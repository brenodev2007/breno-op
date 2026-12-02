-- RPG Fichas · parte 13: o movimento do jogador chega na hora na tela do mestre e dos outros jogadores
-- Rode no Supabase depois do 012: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.
--
-- Canal privado "movs:<campanha>", separado do "mesa:<campanha>":
--   · em "mesa:" só o mestre transmite (mudanças do mapa) — continua igual;
--   · em "movs:" qualquer um que está na sessão transmite só "andei/virei" do próprio boneco.
-- Quem recebe só aceita o movimento de um boneco cujo dono é quem mandou, e o banco continua
-- conferindo tudo na gravação (mover_token): o que não for válido é desfeito pelo estado do banco.
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "movs: ouvir" on realtime.messages';
    execute 'drop policy if exists "movs: transmitir" on realtime.messages';
    execute $p$create policy "movs: ouvir" on realtime.messages for select to authenticated
      using (case when realtime.topic() ~ '^movs:[0-9a-f-]{36}$' then public.na_sessao(split_part(realtime.topic(), ':', 2)::uuid) else false end)$p$;
    execute $p$create policy "movs: transmitir" on realtime.messages for insert to authenticated
      with check (case when realtime.topic() ~ '^movs:[0-9a-f-]{36}$' then public.na_sessao(split_part(realtime.topic(), ':', 2)::uuid) else false end)$p$;
  else
    raise exception 'O Realtime deste projeto ainda não criou a tabela realtime.messages. Abra Realtime no painel do Supabase (isso a cria) e rode este script de novo.';
  end if;
end $$;

notify pgrst, 'reload schema';
