-- RPG Fichas · parte 19: o tempo real do tabuleiro passa a mandar só a diferença
-- Rode no Supabase depois do 018: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.
--
-- Antes: toda alteração em "tabuleiros" (mover, deitar, lanterna, névoa, entrar/sair do mapa…) fazia o
-- Supabase reenviar a LINHA INTEIRA (o tabuleiro todo, com todas as cenas) para cada pessoa conectada.
-- Agora: o próprio banco calcula o que mudou e transmite só isso no canal privado "mesa:<campanha>"
-- (evento "banco"), com um número de versão. Quem perder uma versão busca o tabuleiro de novo.
-- Mesmo formato de diferença de src/grid/sincronia.js (s, d, l, m, n).

-- 1) número de versão da linha: sobe 1 a cada alteração
alter table tabuleiros add column if not exists versao bigint not null default 0;

create or replace function tab_contar_versao() returns trigger
language plpgsql as $$
begin
  new.versao := coalesce(old.versao, 0) + 1;
  return new;
end $$;
drop trigger if exists tabuleiros_versao on tabuleiros;
create trigger tabuleiros_versao before update on tabuleiros for each row execute function tab_contar_versao();

-- 2) diferença entre dois tabuleiros. Garante que aplicar(a, resultado) em JS dá exatamente b:
--    cada parte "esperta" (listas, mapas, névoa) é conferida aqui mesmo refazendo o que o JS faz;
--    se não bater (ordem mudou, campo sumiu de um item, ids repetidos…), manda o valor inteiro em "s".
create or replace function tab_diferenca(a jsonb, b jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare
  p jsonb := '{}'; s jsonb := '{}'; d jsonb := '[]'; l jsonb := '{}'; m jsonb := '{}'; n jsonb;
  k text; va jsonb; vb jsonb; ls jsonb; la jsonb; ld jsonb; r jsonb;
begin
  if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(b) is distinct from 'object' then return null; end if;
  for k in select x from jsonb_object_keys(a) x union select y from jsonb_object_keys(b) y loop
    va := a->k; vb := b->k;
    if a ? k and b ? k and va = vb then continue; end if;           -- igual: nada a mandar
    if not (b ? k) then d := d || to_jsonb(k); continue; end if;     -- apagada
    n := null;

    -- névoa: casas que entram (a) e saem (d) — só para listas de textos/números
    if k = 'nevoa' and jsonb_typeof(va) = 'array' and jsonb_typeof(vb) = 'array'
       and not exists (select 1 from jsonb_array_elements(va || vb) x where jsonb_typeof(x) not in ('string', 'number')) then
      la := coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(vb) with ordinality t(x, o)
                      where not exists (select 1 from jsonb_array_elements(va) y where y = x)), '[]');
      ld := coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(va) with ordinality t(x, o)
                      where not exists (select 1 from jsonb_array_elements(vb) y where y = x)), '[]');
      -- confere: tira as "d", mantém a ordem, junta no fim as "a" que ainda não estão
      r := coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(va) with ordinality t(x, o)
                     where not exists (select 1 from jsonb_array_elements(ld) y where y = x)), '[]');
      r := r || coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(la) with ordinality t(x, o)
                          where not exists (select 1 from jsonb_array_elements(r) y where y = x)), '[]');
      if r = vb and (jsonb_array_length(la) > 0 or jsonb_array_length(ld) > 0) then
        p := p || jsonb_build_object('n', jsonb_build_object('a', la, 'd', ld)); continue;
      end if;

    -- listas com id (bonecos, elementos, tochas, marcas): só os itens que mudaram
    elsif k in ('tokens', 'pecas', 'luzes', 'marcas') and jsonb_typeof(va) = 'array' and jsonb_typeof(vb) = 'array'
       and not exists (select 1 from jsonb_array_elements(va || vb) x
                       where jsonb_typeof(x) <> 'object' or jsonb_typeof(x->'id') is distinct from 'string' or x->>'id' = '') then
      -- campos alterados de cada item que continua (campo que sumiu vira null, como no JS)
      ls := coalesce((select jsonb_object_agg(i->>'id', c)
        from jsonb_array_elements(vb) i
        join lateral (select j from jsonb_array_elements(va) j where j->>'id' = i->>'id' limit 1) ja on true
        cross join lateral (
          select coalesce(jsonb_object_agg(f, v), '{}') c from (
            select f, i->f v from jsonb_object_keys(i) f where not (ja.j ? f and ja.j->f = i->f)
            union all
            select f, 'null'::jsonb from jsonb_object_keys(ja.j) f where not (i ? f) and ja.j->f <> 'null'::jsonb) q) cc
        where c <> '{}'), '{}');
      la := coalesce((select jsonb_agg(i order by o) from jsonb_array_elements(vb) with ordinality t(i, o)
                      where not exists (select 1 from jsonb_array_elements(va) j where j->>'id' = i->>'id')), '[]');
      ld := coalesce((select jsonb_agg(j->'id' order by o) from jsonb_array_elements(va) with ordinality t(j, o)
                      where not exists (select 1 from jsonb_array_elements(vb) i where i->>'id' = j->>'id')), '[]');
      -- confere: tira os removidos, mescla os alterados, junta no fim os novos que ainda não estão
      r := coalesce((select jsonb_agg(j || coalesce(ls->(j->>'id'), '{}') order by o) from jsonb_array_elements(va) with ordinality t(j, o)
                     where not (ld ? (j->>'id'))), '[]');
      r := r || coalesce((select jsonb_agg(i order by o) from jsonb_array_elements(la) with ordinality t(i, o)
                          where not exists (select 1 from jsonb_array_elements(r) j where j->>'id' = i->>'id')), '[]');
      if r = vb then l := l || jsonb_build_object(k, jsonb_build_object('s', ls, 'a', la, 'd', ld)); continue; end if;

    -- mapas (paredes, pisos, água, relevo): só as casas que mudaram
    elsif k in ('muros', 'pisos', 'agua', 'relevo') and jsonb_typeof(va) = 'object' and jsonb_typeof(vb) = 'object' then
      ls := coalesce((select jsonb_object_agg(c, v) from jsonb_each(vb) e(c, v) where not (va ? c and va->c = v)), '{}');
      ld := coalesce((select jsonb_agg(c) from jsonb_object_keys(va) c where not (vb ? c)), '[]');
      r := (va || ls) - array(select jsonb_array_elements_text(ld));
      if r = vb then m := m || jsonb_build_object(k, jsonb_build_object('s', ls, 'd', ld)); continue; end if;
    end if;

    s := s || jsonb_build_object(k, vb);                                -- o resto (e o que não bateu): inteiro
  end loop;
  if s <> '{}' then p := p || jsonb_build_object('s', s); end if;
  if d <> '[]' then p := p || jsonb_build_object('d', d); end if;
  if l <> '{}' then p := p || jsonb_build_object('l', l); end if;
  if m <> '{}' then p := p || jsonb_build_object('m', m); end if;
  return p;
end $$;

-- 3) transmissão: só cria se este Supabase tem realtime.send e o canal privado "mesa:" (010)
do $$
declare tem_envio boolean := to_regprocedure('realtime.send(jsonb, text, text, boolean)') is not null;
        tem_canal boolean := to_regclass('realtime.messages') is not null
          and exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'mesa: ouvir');
begin
  if not (tem_envio and tem_canal) then
    raise notice 'realtime.send ou a política "mesa: ouvir" (supabase/010) não existe: o tabuleiro continua no tempo real antigo (linha inteira). Nada foi removido.';
    return;
  end if;

  -- security definer: quem altera pode ser o jogador (via função) ou o mestre direto; o envio é sempre do banco
  execute $f$
  create or replace function tab_transmitir() returns trigger
  language plpgsql security definer set search_path = public as $b$
  declare msg jsonb; dif jsonb; cid uuid := coalesce(new.campanha_id, old.campanha_id);
  begin
    begin
      if tg_op = 'UPDATE' then
        dif := tab_diferenca(old.dados, new.dados);
        -- diferença grande demais (ex.: troca de mapa) ou impossível: manda todos buscarem
        if dif is null or length(dif::text) > 100000 then msg := jsonb_build_object('v', new.versao, 'r', true);
        else msg := jsonb_build_object('v', new.versao, 'p', dif); end if;
      elsif tg_op = 'INSERT' then msg := jsonb_build_object('v', new.versao, 'r', true);
      else msg := jsonb_build_object('v', old.versao, 'r', true);
      end if;
      perform realtime.send(msg, 'banco', 'mesa:' || cid::text, true);
    exception when others then
      raise warning 'tab_transmitir: %', sqlerrm; -- falha no envio nunca desfaz a alteração
    end;
    return null;
  end $b$;
  $f$;
  execute 'drop trigger if exists tabuleiros_transmitir on tabuleiros';
  execute 'create trigger tabuleiros_transmitir after insert or update or delete on tabuleiros for each row execute function tab_transmitir()';

  -- 4) só agora: a tabela sai do tempo real antigo (que mandava a linha inteira)
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tabuleiros') then
    execute 'alter publication supabase_realtime drop table tabuleiros';
  end if;
end $$;

notify pgrst, 'reload schema';
