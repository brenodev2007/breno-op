-- RPG Fichas · parte 10: alterações do mestre chegam na hora aos jogadores
-- Rode no Supabase depois do 009: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.

-- Aplica só o que mudou (mesmo formato de src/grid/sincronia.js). Como não regrava o tabuleiro
-- inteiro, não desfaz o movimento que um jogador fez no mesmo instante.
create or replace function aplicar_mudancas(c uuid, ps jsonb, sq bigint) returns void
language plpgsql security definer set search_path = public as $$
declare t jsonb; p jsonb; k text; v jsonb; e text;
begin
  if not sou_mestre(c) then raise exception 'Só o mestre altera o mapa'; end if;
  if jsonb_typeof(ps) <> 'array' then raise exception 'Mudança inválida'; end if;
  select dados into t from tabuleiros where campanha_id = c for update;
  if t is null then raise exception 'Tabuleiro não existe'; end if;
  for p in select x from jsonb_array_elements(ps) x loop
    t := t || coalesce(p->'s', '{}'::jsonb);
    for e in select jsonb_array_elements_text(coalesce(p->'d', '[]'::jsonb)) loop t := t - e; end loop;
    for k, v in select * from jsonb_each(coalesce(p->'l', '{}'::jsonb)) loop
      t := jsonb_set(t, array[k], coalesce((
        select jsonb_agg(i || coalesce(v->'s'->(i->>'id'), '{}'::jsonb) order by o)
        from jsonb_array_elements(coalesce(t->k, '[]'::jsonb)) with ordinality a(i, o)
        where not (v->'d' ? (i->>'id'))), '[]'::jsonb)
        || coalesce((
        select jsonb_agg(n.i order by n.o) from jsonb_array_elements(coalesce(v->'a', '[]'::jsonb)) with ordinality n(i, o)
        where not exists (select 1 from jsonb_array_elements(coalesce(t->k, '[]'::jsonb)) j
                          where j->>'id' = n.i->>'id' and not (v->'d' ? (n.i->>'id')))), '[]'::jsonb));
    end loop;
    for k, v in select * from jsonb_each(coalesce(p->'m', '{}'::jsonb)) loop
      t := jsonb_set(t, array[k], (coalesce(t->k, '{}'::jsonb) || (v->'s'))
        - array(select jsonb_array_elements_text(v->'d')));
    end loop;
    if p ? 'n' then
      t := jsonb_set(t, '{nevoa}', coalesce((
        select jsonb_agg(x) from jsonb_array_elements(coalesce(t->'nevoa', '[]'::jsonb)) x
        where not (p->'n'->'d' @> x) and not (p->'n'->'a' @> x)), '[]'::jsonb) || (p->'n'->'a'));
    end if;
  end loop;
  t := jsonb_set(t, '{seq}', to_jsonb(sq));
  update tabuleiros set dados = t, atualizado_em = now() where campanha_id = c;
end $$;

-- Canal privado da mesa: só quem está na sessão escuta e só o mestre transmite.
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "mesa: ouvir" on realtime.messages';
    execute 'drop policy if exists "mesa: transmitir" on realtime.messages';
    execute $p$create policy "mesa: ouvir" on realtime.messages for select to authenticated
      using (case when realtime.topic() ~ '^mesa:[0-9a-f-]{36}$' then public.na_sessao(split_part(realtime.topic(), ':', 2)::uuid) else false end)$p$;
    execute $p$create policy "mesa: transmitir" on realtime.messages for insert to authenticated
      with check (case when realtime.topic() ~ '^mesa:[0-9a-f-]{36}$' then public.sou_mestre(split_part(realtime.topic(), ':', 2)::uuid) else false end)$p$;
  end if;
end $$;

-- o registro completo da linha chega a quem escuta as mudanças da tabela
alter table tabuleiros replica identity full;

notify pgrst, 'reload schema';
