begin;

alter table public.ecc_encontros add constraint ecc_encontros_id_paroquia_unique unique (id, paroquia_id);
alter table public.ecc_casais add constraint ecc_casais_id_paroquia_unique unique (id, paroquia_id);
alter table public.voluntarios add constraint voluntarios_ecc_id_paroquia_unique unique (id, paroquia_id);

create table public.ecc_areas_edicao (
  id uuid primary key default gen_random_uuid(),
  paroquia_id uuid not null,
  encontro_id uuid not null,
  chave text not null check (chave ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  nome text not null check (char_length(trim(nome)) between 2 and 120),
  momento text not null check (momento in ('pre', 'durante', 'pos')),
  casal_id uuid,
  voluntario_id text,
  prazo date,
  ativa boolean not null default true,
  foreign key (encontro_id, paroquia_id) references public.ecc_encontros(id, paroquia_id) on delete cascade,
  foreign key (casal_id, paroquia_id) references public.ecc_casais(id, paroquia_id) on delete set null (casal_id),
  foreign key (voluntario_id, paroquia_id) references public.voluntarios(id, paroquia_id) on delete set null (voluntario_id),
  check (casal_id is null or voluntario_id is null),
  unique (encontro_id, paroquia_id, chave)
);

create index ecc_areas_casal_idx on public.ecc_areas_edicao(casal_id, paroquia_id) where casal_id is not null;
create index ecc_areas_voluntario_idx on public.ecc_areas_edicao(voluntario_id, paroquia_id) where voluntario_id is not null;
alter table public.ecc_areas_edicao enable row level security;
revoke all on public.ecc_areas_edicao from public, anon, authenticated;
grant select, insert, update on public.ecc_areas_edicao to service_role;

create table public.ecc_orcamento_itens (
  id uuid primary key default gen_random_uuid(),
  paroquia_id uuid not null,
  encontro_id uuid not null,
  area_chave text not null check (area_chave ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  categoria text not null check (char_length(trim(categoria)) between 2 and 120),
  valor_aprovado numeric(12,2) not null check (valor_aprovado >= 0),
  atualizado_por text not null,
  atualizado_em timestamptz not null default now(),
  foreign key (encontro_id, paroquia_id) references public.ecc_encontros(id, paroquia_id) on delete cascade,
  unique (id, encontro_id, paroquia_id)
);

create unique index ecc_orcamento_categoria_idx on public.ecc_orcamento_itens(encontro_id, paroquia_id, area_chave, lower(categoria));
alter table public.ecc_orcamento_itens enable row level security;
revoke all on public.ecc_orcamento_itens from public, anon, authenticated;
grant select, insert, update on public.ecc_orcamento_itens to service_role;

alter table public.ecc_despesas
  add column orcamento_id uuid,
  add column aprovado_por text,
  add column aprovado_em timestamptz,
  add constraint ecc_despesas_orcamento_fk foreign key (orcamento_id, encontro_id, paroquia_id)
    references public.ecc_orcamento_itens(id, encontro_id, paroquia_id),
  drop constraint ecc_despesas_status_check,
  add constraint ecc_despesas_status_check check (status in ('PENDENTE', 'APROVADA', 'PAGA', 'CANCELADA'));

create index ecc_despesas_orcamento_idx on public.ecc_despesas(orcamento_id, encontro_id, paroquia_id) where orcamento_id is not null;
revoke insert, update, delete on public.ecc_despesas from public, anon, authenticated;
grant select, insert, update on public.ecc_despesas to service_role;

create function public.validar_compromisso_ecc() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  limite numeric;
  utilizado numeric;
  era_paga boolean := false;
  valor_anterior numeric;
begin
  if tg_op = 'UPDATE' then
    era_paga := old.status = 'PAGA';
    valor_anterior := old.valor;
    if old.orcamento_id is not null and new.orcamento_id is distinct from old.orcamento_id then
      raise exception 'O item orçamentário de uma despesa vinculada deve ser preservado.' using errcode = '23514';
    end if;
  end if;

  if current_user <> 'service_role' and (new.orcamento_id is not null or new.status = 'APROVADA' or new.aprovado_por is not null) then
    raise exception 'Use o fluxo de orçamento do ECC para alterar esta despesa.' using errcode = '42501';
  end if;

  if new.orcamento_id is null then
    if new.status = 'APROVADA' or ((tg_op = 'INSERT' or (new.status = 'PAGA' and not era_paga)) and exists (
      select 1 from public.ecc_orcamento_itens where encontro_id = new.encontro_id and paroquia_id = new.paroquia_id
    )) then
      raise exception 'Selecione uma linha do orçamento desta edição.' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.status = 'APROVADA' and (new.aprovado_em is null or new.aprovado_por is null) then
    raise exception 'Registre a aprovação da despesa antes de reservar a verba.' using errcode = '23514';
  end if;
  if new.status = 'PAGA' and not era_paga then
    if tg_op = 'INSERT' then
      raise exception 'Aprove a solicitação antes de registrar o pagamento.' using errcode = '23514';
    elsif old.status <> 'APROVADA' or old.valor <> new.valor then
      raise exception 'Aprove o valor da solicitação antes de registrar o pagamento.' using errcode = '23514';
    end if;
  end if;

  select valor_aprovado into limite from public.ecc_orcamento_itens
    where id = new.orcamento_id and encontro_id = new.encontro_id and paroquia_id = new.paroquia_id for update;
  if not found then raise exception 'Item orçamentário inválido para esta edição.' using errcode = '23503'; end if;

  -- A classificação de um pagamento histórico existente não cria um novo compromisso.
  if new.status in ('APROVADA', 'PAGA') and not (era_paga and new.status = 'PAGA' and valor_anterior = new.valor) then
    select coalesce(sum(valor), 0) into utilizado from public.ecc_despesas
      where orcamento_id = new.orcamento_id and status in ('APROVADA', 'PAGA') and id <> new.id;
    if utilizado + new.valor > limite then
      raise exception 'O valor ultrapassa o orçamento disponível nesta categoria.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.validar_compromisso_ecc() from public, anon, authenticated;
grant execute on function public.validar_compromisso_ecc() to service_role;
create trigger ecc_validar_compromisso before insert or update on public.ecc_despesas
  for each row execute function public.validar_compromisso_ecc();

create function public.validar_limite_orcamento_ecc() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.valor_aprovado < old.valor_aprovado and new.valor_aprovado < (
    select coalesce(sum(valor), 0) from public.ecc_despesas where orcamento_id = old.id and status in ('APROVADA', 'PAGA')
  ) then
    raise exception 'O limite não pode ficar abaixo das despesas já pagas ou aprovadas.' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.validar_limite_orcamento_ecc() from public, anon, authenticated;
grant execute on function public.validar_limite_orcamento_ecc() to service_role;
create trigger ecc_validar_limite_orcamento before update of valor_aprovado on public.ecc_orcamento_itens
  for each row execute function public.validar_limite_orcamento_ecc();

commit;
