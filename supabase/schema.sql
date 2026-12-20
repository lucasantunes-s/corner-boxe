-- =====================================================================
-- Sistema do Professor de Boxe — banco de dados (Supabase / Postgres)
-- Como usar: no painel do Supabase, abra "SQL Editor", cole TUDO e clique "Run".
-- Pode rodar de novo sem problema (não apaga dados).
-- =====================================================================

-- Ajustes do professor (preços, durações, mensagem da segunda...)
create table if not exists config (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

create table if not exists alunos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  whatsapp text,
  local_tipo text not null default 'academia' check (local_tipo in ('academia','domicilio')),
  endereco text,
  observacoes text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Plano mensal do aluno (modalidade + vezes por semana + valor)
create table if not exists planos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  aluno_id uuid not null references alunos on delete cascade,
  modalidade text not null check (modalidade in ('personal','manopla')),
  aulas_semana int not null check (aulas_semana between 1 and 7),
  valor_mensal numeric(10,2) not null check (valor_mensal >= 0),
  dia_vencimento int not null default 10 check (dia_vencimento between 1 and 28),
  inicio date not null,
  fim date,
  criado_em timestamptz not null default now()
);

-- Horários fixos da semana (dia_semana: 0=domingo ... 6=sábado)
create table if not exists horarios_fixos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  aluno_id uuid not null references alunos on delete cascade,
  dia_semana int not null check (dia_semana between 0 and 6),
  hora text not null check (hora ~ '^[0-2][0-9]:[0-5][0-9]$'),
  modalidade text not null check (modalidade in ('personal','manopla')),
  duracao_min int not null check (duracao_min > 0),
  inicio date not null,
  fim date,
  criado_em timestamptz not null default now()
);

-- Cada aula que acontece (ou deveria acontecer)
create table if not exists aulas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  aluno_id uuid not null references alunos on delete cascade,
  data date not null,
  hora text not null check (hora ~ '^[0-2][0-9]:[0-5][0-9]$'),
  duracao_min int not null check (duracao_min > 0),
  modalidade text not null check (modalidade in ('personal','manopla')),
  local_tipo text not null default 'academia' check (local_tipo in ('academia','domicilio')),
  status text not null default 'marcada' check (status in ('marcada','confirmada','dada','falta','cancelada')),
  tipo text not null default 'plano' check (tipo in ('plano','avulsa','reposicao')),
  horario_fixo_id uuid references horarios_fixos on delete set null,
  data_original date,
  aviso_previo boolean not null default false,
  reposicao_de uuid references aulas on delete set null,
  valor numeric(10,2),
  obs text,
  criado_em timestamptz not null default now(),
  unique (horario_fixo_id, data_original)
);
create index if not exists aulas_data_idx on aulas (user_id, data);

-- Mensalidades e aulas avulsas a receber
create table if not exists cobrancas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  aluno_id uuid not null references alunos on delete cascade,
  plano_id uuid references planos on delete set null,
  aula_id uuid references aulas on delete cascade,
  competencia text not null check (competencia ~ '^[0-9]{4}-[0-9]{2}$'),
  descricao text,
  valor numeric(10,2) not null check (valor >= 0),
  vencimento date not null,
  pago_em date,
  forma text,
  criado_em timestamptz not null default now(),
  unique (plano_id, competencia)
);

-- Entradas e saídas do caixa
create table if not exists lancamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('entrada','saida')),
  categoria text not null,
  valor numeric(10,2) not null check (valor >= 0),
  descricao text,
  cobranca_id uuid unique references cobrancas on delete cascade,
  equipamento_id uuid,
  criado_em timestamptz not null default now()
);

-- Equipamentos (para calcular a depreciação)
create table if not exists equipamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  valor numeric(10,2) not null check (valor >= 0),
  data_compra date not null,
  vida_util_meses int not null check (vida_util_meses > 0),
  criado_em timestamptz not null default now()
);

-- Registro de mensagem de confirmação enviada na semana
create table if not exists confirmacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  aluno_id uuid not null references alunos on delete cascade,
  semana date not null,
  enviada_em timestamptz not null default now(),
  unique (aluno_id, semana)
);

-- ---------------------------------------------------------------------
-- Segurança: cada professor só enxerga e mexe nos próprios dados
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['config','alunos','planos','horarios_fixos','aulas','cobrancas','lancamentos','equipamentos','confirmacoes']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists dono on %I', t);
    execute format('create policy dono on %I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
