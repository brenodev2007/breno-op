-- RPG Fichas · parte 3: administração da campanha (só o mestre vê)
-- Sessões planejadas, NPCs, notas secretas e descrição ficam aqui, fora da tabela "campanhas",
-- porque os jogadores conseguem ler "campanhas" e não devem ver os segredos do mestre.
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.

create table if not exists campanha_mestre (
  campanha_id uuid primary key references campanhas on delete cascade,
  dados jsonb not null default '{}',
  atualizado_em timestamptz default now()
);
alter table campanha_mestre enable row level security;
create policy "mestre lê" on campanha_mestre for select using (sou_mestre(campanha_id));
create policy "mestre cria" on campanha_mestre for insert with check (sou_mestre(campanha_id));
create policy "mestre edita" on campanha_mestre for update using (sou_mestre(campanha_id));
create policy "mestre apaga" on campanha_mestre for delete using (sou_mestre(campanha_id));
