// Valida o schema.sql num Postgres embutido (PGlite), imitando o "auth" do Supabase,
// e prova que um professor não enxerga os dados de outro (segurança por linha).
// Rodar: node supabase/testar-schema.mjs
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const db = new PGlite()
const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'

await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role authenticated;
  grant usage on schema auth to authenticated;
  grant execute on function auth.uid() to authenticated;
  insert into auth.users values ('${A}'), ('${B}');
`)
const sql = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
await db.exec(sql)
await db.exec(sql) // rodar 2x não pode quebrar
await db.exec(`grant all on all tables in schema public to authenticated;`)

const como = async (uid, q, params) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`)
  try { return await db.query(q, params) } finally { await db.exec('reset role;') }
}
let falhas = 0
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FALHA') + ' ' + msg); if (!cond) falhas++ }

const al = await como(A, `insert into alunos (nome) values ('Aluno do A') returning id, user_id`)
ok(al.rows[0].user_id === A, 'user_id preenchido sozinho com o professor logado')
const alunoId = al.rows[0].id
await como(A, `insert into planos (aluno_id, modalidade, aulas_semana, valor_mensal, inicio) values ($1,'personal',2,980,'2026-12-01')`, [alunoId])
const hf = await como(A, `insert into horarios_fixos (aluno_id, dia_semana, hora, modalidade, duracao_min, inicio) values ($1,2,'17:00','personal',60,'2026-12-01') returning id`, [alunoId])
await como(A, `insert into aulas (aluno_id, data, hora, duracao_min, modalidade, horario_fixo_id, data_original) values ($1,'2026-12-22','17:00',60,'personal',$2,'2026-12-22')`, [alunoId, hf.rows[0].id])
let dup = false
try { await como(A, `insert into aulas (aluno_id, data, hora, duracao_min, modalidade, horario_fixo_id, data_original) values ($1,'2026-12-22','18:00',60,'personal',$2,'2026-12-22')`, [alunoId, hf.rows[0].id]) } catch { dup = true }
ok(dup, 'não deixa gerar a mesma aula fixa duas vezes')

ok((await como(A, `select * from alunos`)).rows.length === 1, 'professor A vê o próprio aluno')
ok((await como(B, `select * from alunos`)).rows.length === 0, 'professor B NÃO vê o aluno do A')
ok((await como(B, `select * from aulas`)).rows.length === 0, 'professor B NÃO vê as aulas do A')
const upd = await como(B, `update alunos set nome = 'hackeado' returning id`)
ok(upd.rows.length === 0, 'professor B NÃO consegue alterar dados do A')
let bloqueado = false
try { await como(B, `insert into alunos (nome, user_id) values ('intruso', '${A}')`) } catch { bloqueado = true }
ok(bloqueado, 'professor B NÃO consegue gravar em nome do A')
let semLogin = false
try { await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '', false);`); await db.query(`insert into alunos (nome) values ('x')`) } catch { semLogin = true } finally { await db.exec('reset role;') }
ok(semLogin, 'sem login não grava nada')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
