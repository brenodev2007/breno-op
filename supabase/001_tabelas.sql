-- RPG Fichas · parte 1: tabelas, permissões e convite (já aplicado no projeto)
create table perfis (id uuid primary key references auth.users on delete cascade, nome text);

create table campanhas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  sistema text not null default 'op2',
  mestre_id uuid not null references auth.users,
  codigo text unique not null default substr(md5(random()::text), 1, 6),
  criado_em timestamptz default now()
);

create table membros (
  campanha_id uuid references campanhas on delete cascade,
  usuario_id uuid references auth.users on delete cascade,
  papel text not null default 'jogador',
  primary key (campanha_id, usuario_id)
);

create table personagens (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid references campanhas on delete cascade,
  dono_id uuid not null references auth.users,
  dados jsonb not null,
  atualizado_em timestamptz default now()
);

create function sou_membro(c uuid) returns boolean language sql security definer stable as $$
  select exists (select 1 from membros where campanha_id = c and usuario_id = auth.uid());
$$;
create function sou_mestre(c uuid) returns boolean language sql security definer stable as $$
  select exists (select 1 from campanhas where id = c and mestre_id = auth.uid());
$$;

alter table perfis enable row level security;
alter table campanhas enable row level security;
alter table membros enable row level security;
alter table personagens enable row level security;

create policy "ver perfis" on perfis for select using (true);
create policy "editar meu perfil" on perfis for all using (id = auth.uid()) with check (id = auth.uid());
create policy "ver minhas campanhas" on campanhas for select using (sou_membro(id) or mestre_id = auth.uid());
create policy "criar campanha" on campanhas for insert with check (mestre_id = auth.uid());
create policy "mestre edita" on campanhas for update using (mestre_id = auth.uid());
create policy "mestre apaga" on campanhas for delete using (mestre_id = auth.uid());
create policy "ver membros" on membros for select using (sou_membro(campanha_id));
create policy "entrar" on membros for insert with check (usuario_id = auth.uid());
create policy "sair ou mestre remove" on membros for delete using (usuario_id = auth.uid() or sou_mestre(campanha_id));
create policy "ver fichas da campanha" on personagens for select using (sou_membro(campanha_id) or dono_id = auth.uid());
create policy "criar minha ficha" on personagens for insert with check (dono_id = auth.uid());
create policy "editar: dono ou mestre" on personagens for update using (dono_id = auth.uid() or sou_mestre(campanha_id));
create policy "apagar: dono ou mestre" on personagens for delete using (dono_id = auth.uid() or sou_mestre(campanha_id));

create function entrar_campanha(cod text) returns uuid language plpgsql security definer as $$
declare cid uuid;
begin
  select id into cid from campanhas where codigo = cod;
  if cid is null then raise exception 'Código inválido'; end if;
  insert into membros values (cid, auth.uid(), 'jogador') on conflict do nothing;
  return cid;
end $$;

alter publication supabase_realtime add table personagens;
