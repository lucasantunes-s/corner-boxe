import { useMemo, useState } from 'react'
import { useDados, type NovoHorario, type NovoPlano } from '../lib/dados'
import type { Aluno, LocalTipo, Modalidade } from '../lib/tipos'
import { NOME_MODALIDADE, NOME_STATUS } from '../lib/tipos'
import { planoAtual, precoPlano, situacao, statusEfetivo, telefoneWhats } from '../lib/regras'
import { dataCurta, dinheiro, hoje, horarioOrdem, nomeDia, nomeDiaCurto, nomeMes, somarDias } from '../lib/datas'
import { Botao, Cabecalho, Campo, Cartao, Entrada, Escolha, Folha, Opcoes, Selo, Vazio, cx, lerValor } from '../ui'
import { corStatus } from './Semana'

export function Alunos({ abrirAluno }: { abrirAluno: (id: string) => void }) {
  const d = useDados()
  const [busca, setBusca] = useState('')
  const [mostrar, setMostrar] = useState<'ativos' | 'inativos'>('ativos')
  const [novo, setNovo] = useState(false)
  const hj = hoje()

  const lista = useMemo(() => {
    const b = busca.trim().toLowerCase()
    return d.t.alunos
      .filter((a) => (mostrar === 'ativos' ? a.ativo : !a.ativo))
      .filter((a) => !b || a.nome.toLowerCase().includes(b))
      .sort((a, b) => a.nome.localeCompare(b.nome))
  }, [d.t.alunos, busca, mostrar])

  const horariosDe = (id: string) =>
    d.t.horarios_fixos
      .filter((h) => h.aluno_id === id && h.inicio <= somarDias(hj, 7) && (h.fim === null || h.fim >= hj))
      .sort(horarioOrdem)

  const ativos = d.t.alunos.filter((a) => a.ativo).length

  return (
    <div>
      <Cabecalho titulo="Alunos" sub={`${ativos} ${ativos === 1 ? 'ativo' : 'ativos'}`}
        acao={<Botao variante="primario" onClick={() => setNovo(true)}>+ Aluno</Botao>} />
      <div className="mb-3 space-y-2">
        <Entrada placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <Opcoes valor={mostrar} mudar={setMostrar} opcoes={[{ v: 'ativos', r: 'Ativos' }, { v: 'inativos', r: 'Saíram' }]} />
      </div>
      {lista.length === 0 ? (
        <Vazio>{mostrar === 'ativos' ? 'Nenhum aluno ainda. Toque em "+ Aluno" pra cadastrar o primeiro.' : 'Ninguém aqui.'}</Vazio>
      ) : (
        <ul className="space-y-2">
          {lista.map((a) => {
            const p = planoAtual(d.t.planos, a.id, hj)
            const hs = horariosDe(a.id)
            const atrasada = d.t.cobrancas.some((c) => c.aluno_id === a.id && situacao(c, hj) === 'atrasada')
            return (
              <li key={a.id}>
                <Cartao onClick={() => abrirAluno(a.id)} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{a.nome}</div>
                      <div className="mt-0.5 text-xs text-apagado">
                        {p ? `${NOME_MODALIDADE[p.modalidade]} ${p.aulas_semana}x/semana · ${dinheiro(p.valor_mensal)}` : 'Sem plano (avulso)'}
                      </div>
                      {hs.length > 0 && (
                        <div className="mt-0.5 text-xs text-apagado">{hs.map((h) => `${nomeDiaCurto(h.dia_semana)} ${h.hora}`).join(' · ')}</div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {atrasada && <Selo cor="vermelho">Atrasado</Selo>}
                      {a.local_tipo === 'domicilio' && <Selo>Domicílio</Selo>}
                    </div>
                  </div>
                </Cartao>
              </li>
            )
          })}
        </ul>
      )}
      {novo && <FormAluno fechar={() => setNovo(false)} />}
    </div>
  )
}

// ---------------------------------------------------------------------------

interface EstadoPlano {
  temPlano: boolean
  modalidade: Modalidade
  vezes: number
  valor: string
  vencimento: number
  horarios: NovoHorario[]
}

function EditorPlano({ v, mudar }: { v: EstadoPlano; mudar: (v: EstadoPlano) => void }) {
  const d = useDados()
  const sugerido = precoPlano(d.cfg, v.modalidade, v.vezes)
  const set = (m: Partial<EstadoPlano>) => {
    const n = { ...v, ...m }
    // ao trocar modalidade/vezes, puxa o preço da tabela
    if ((m.modalidade || m.vezes) && precoPlano(d.cfg, n.modalidade, n.vezes) !== null) n.valor = String(precoPlano(d.cfg, n.modalidade, n.vezes))
    // mantém a quantidade de horários igual às vezes por semana
    if (m.vezes !== undefined && n.temPlano) {
      const hs = [...n.horarios]
      while (hs.length < n.vezes) hs.push({ dia_semana: hs.length ? Math.min(6, hs[hs.length - 1].dia_semana + 2) : 1, hora: hs[hs.length - 1]?.hora ?? '17:00' })
      n.horarios = hs.slice(0, n.vezes)
    }
    mudar(n)
  }
  const setHorario = (i: number, m: Partial<NovoHorario>) => set({ horarios: v.horarios.map((h, j) => (j === i ? { ...h, ...m } : h)) })

  return (
    <div className="space-y-3">
      <Opcoes valor={v.temPlano ? 1 : 0} mudar={(x) => set({ temPlano: x === 1, horarios: x === 1 && v.horarios.length === 0 ? [{ dia_semana: 1, hora: '17:00' }] : v.horarios })}
        opcoes={[{ v: 1, r: 'Plano mensal' }, { v: 0, r: 'Sem plano (avulso)' }]} />
      {v.temPlano && (
        <>
          <Campo rotulo="Modalidade">
            <Opcoes valor={v.modalidade} mudar={(m) => set({ modalidade: m })} opcoes={[{ v: 'manopla', r: 'Manopla' }, { v: 'personal', r: 'Personal' }]} />
          </Campo>
          <Campo rotulo="Vezes por semana">
            <Opcoes valor={v.vezes} mudar={(x) => set({ vezes: x })} opcoes={[1, 2, 3].map((n) => ({ v: n, r: `${n}x` }))} />
          </Campo>
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo="Valor por mês (R$)" dica={sugerido !== null ? `Tabela: ${dinheiro(sugerido)}` : 'Sem preço na tabela'}>
              <Entrada inputMode="decimal" value={v.valor} onChange={(e) => set({ valor: e.target.value })} />
            </Campo>
            <Campo rotulo="Vence dia">
              <Entrada type="number" min={1} max={28} value={v.vencimento} onChange={(e) => set({ vencimento: Math.max(1, Math.min(28, Number(e.target.value) || 1)) })} />
            </Campo>
          </div>
          <div>
            <span className="mb-1 block text-xs font-semibold tracking-wide text-apagado uppercase">Horários fixos</span>
            <div className="space-y-2">
              {v.horarios.map((h, i) => (
                <div key={i} className="grid grid-cols-[1fr_7.5rem] gap-2">
                  <Escolha aria-label={`Dia do horário ${i + 1}`} value={h.dia_semana} onChange={(e) => setHorario(i, { dia_semana: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5, 6, 0].map((x) => <option key={x} value={x}>{nomeDia(x)}</option>)}
                  </Escolha>
                  <Entrada aria-label={`Hora do horário ${i + 1}`} type="time" step={300} value={h.hora} onChange={(e) => setHorario(i, { hora: e.target.value })} />
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-apagado">Cada aula {NOME_MODALIDADE[v.modalidade]} dura {d.cfg.duracao[v.modalidade]} min (muda em Ajustes).</p>
          </div>
        </>
      )}
    </div>
  )
}

const planoPadrao = (cfgPreco: number | null, venc: number): EstadoPlano => ({
  temPlano: true, modalidade: 'manopla', vezes: 1, valor: String(cfgPreco ?? ''), vencimento: venc, horarios: [{ dia_semana: 1, hora: '17:00' }],
})

const paraNovoPlano = (v: EstadoPlano): NovoPlano | null =>
  v.temPlano ? { modalidade: v.modalidade, aulas_semana: v.vezes, valor_mensal: lerValor(v.valor), dia_vencimento: v.vencimento } : null

function problemaPlano(v: EstadoPlano): string | null {
  if (!v.temPlano) return null
  if (!(lerValor(v.valor) > 0)) return 'Coloque o valor do plano.'
  if (v.horarios.some((h) => !h.hora)) return 'Preencha a hora de todos os horários.'
  const chaves = v.horarios.map((h) => `${h.dia_semana}|${h.hora}`)
  if (new Set(chaves).size !== chaves.length) return 'Tem dois horários iguais.'
  return null
}

function FormAluno({ fechar }: { fechar: () => void }) {
  const d = useDados()
  const [nome, setNome] = useState('')
  const [whats, setWhats] = useState('')
  const [local, setLocal] = useState<LocalTipo>('academia')
  const [endereco, setEndereco] = useState('')
  const [obs, setObs] = useState('')
  const [inicio, setInicio] = useState(hoje())
  const [plano, setPlano] = useState<EstadoPlano>(() => planoPadrao(precoPlano(d.cfg, 'manopla', 1), d.cfg.dia_vencimento))
  const [ocupado, setOcupado] = useState(false)
  const problema = !nome.trim() ? 'Coloque o nome.' : whats && !telefoneWhats(whats) ? 'WhatsApp com DDD, ex.: (49) 99999-1234.' : problemaPlano(plano)

  const salvar = async () => {
    setOcupado(true)
    try {
      await d.criarAluno(
        { nome: nome.trim(), whatsapp: whats.trim() || null, local_tipo: local, endereco: endereco.trim() || null, observacoes: obs.trim() || null, ativo: true },
        paraNovoPlano(plano), plano.temPlano ? plano.horarios : [], inicio,
      )
      d.avisar('Aluno cadastrado')
      fechar()
    } catch { /* aviso já mostrado */ } finally {
      setOcupado(false)
    }
  }

  return (
    <Folha aberta fechar={fechar} titulo="Novo aluno"
      rodape={<Botao variante="primario" className="flex-1" disabled={Boolean(problema) || ocupado} onClick={salvar}>{problema ?? 'Cadastrar aluno'}</Botao>}>
      <Campo rotulo="Nome"><Entrada value={nome} onChange={(e) => setNome(e.target.value)} autoFocus /></Campo>
      <Campo rotulo="WhatsApp"><Entrada inputMode="tel" placeholder="(49) 99999-1234" value={whats} onChange={(e) => setWhats(e.target.value)} /></Campo>
      <Campo rotulo="Onde treina">
        <Opcoes valor={local} mudar={setLocal} opcoes={[{ v: 'academia', r: 'Academia' }, { v: 'domicilio', r: 'Domicílio' }]} />
      </Campo>
      {local === 'domicilio' && <Campo rotulo="Endereço"><Entrada value={endereco} onChange={(e) => setEndereco(e.target.value)} /></Campo>}
      <EditorPlano v={plano} mudar={setPlano} />
      {plano.temPlano && <Campo rotulo="Começa em" dica="Aluno que já treina contigo? Pode deixar hoje: o app começa a contar e cobrar a partir de agora."><Entrada type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} /></Campo>}
      <Campo rotulo="Observações"><Entrada value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Lesão, objetivo, etc." /></Campo>
    </Folha>
  )
}

// ---------------------------------------------------------------------------

export function FichaAluno({ id, fechar }: { id: string; fechar: () => void }) {
  const d = useDados()
  const aluno = d.alunoPorId(id)
  const hj = hoje()
  const [editando, setEditando] = useState<null | 'dados' | 'plano' | 'encerrar'>(null)
  if (!aluno) return null
  const p = planoAtual(d.t.planos, id, hj)
  const proximoPlano = d.t.planos.filter((x) => x.aluno_id === id && x.inicio > hj).sort((a, b) => a.inicio.localeCompare(b.inicio))[0]
  const hs = d.t.horarios_fixos.filter((h) => h.aluno_id === id && (h.fim === null || h.fim >= hj)).sort(horarioOrdem)
  const aulas = d.t.aulas.filter((a) => a.aluno_id === id).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora))
  const passadas = aulas.filter((a) => a.data <= hj)
  const dadas = passadas.filter((a) => statusEfetivo(a, hj) === 'dada').length
  const faltas = passadas.filter((a) => a.status === 'falta').length
  const cobr = d.t.cobrancas.filter((c) => c.aluno_id === id).sort((a, b) => b.vencimento.localeCompare(a.vencimento))
  const pago = cobr.filter((c) => c.pago_em).reduce((s, c) => s + c.valor, 0)
  const link = telefoneWhats(aluno.whatsapp)

  return (
    <Folha aberta fechar={fechar} titulo={aluno.nome}>
      <div className="flex flex-wrap gap-2">
        {!aluno.ativo && <Selo cor="vermelho">Saiu</Selo>}
        <Selo>{aluno.local_tipo === 'domicilio' ? 'Domicílio' : 'Academia'}</Selo>
        {link && <a className="text-sm font-semibold text-ok underline" href={`https://wa.me/${link}`} target="_blank" rel="noreferrer">Abrir WhatsApp</a>}
      </div>
      {aluno.endereco && <p className="text-sm">{aluno.endereco}</p>}
      {aluno.observacoes && <p className="rounded-xl bg-black/5 p-3 text-sm">{aluno.observacoes}</p>}

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-linha bg-cartao p-2"><div className="num text-xl font-bold">{dadas}</div><div className="text-[11px] text-apagado uppercase">aulas dadas</div></div>
        <div className="rounded-2xl border border-linha bg-cartao p-2"><div className="num text-xl font-bold">{faltas}</div><div className="text-[11px] text-apagado uppercase">faltas</div></div>
        <div className="rounded-2xl border border-linha bg-cartao p-2"><div className="num text-base font-bold leading-7">{dinheiro(pago)}</div><div className="text-[11px] text-apagado uppercase">já pagou</div></div>
      </div>

      <section className="rounded-2xl border border-linha bg-cartao p-3">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-sm font-bold">Plano e horários</h3>
          {aluno.ativo && <button type="button" className="text-sm font-semibold text-luva" onClick={() => setEditando('plano')}>Mudar</button>}
        </div>
        {p ? (
          <p className="text-sm">{NOME_MODALIDADE[p.modalidade]} · {p.aulas_semana}x por semana · {dinheiro(p.valor_mensal)}/mês · vence dia {p.dia_vencimento}</p>
        ) : (
          <p className="text-sm text-apagado">Sem plano agora (aulas avulsas).</p>
        )}
        {proximoPlano && <p className="mt-1 text-xs text-alerta">A partir de {dataCurta(proximoPlano.inicio)}: {NOME_MODALIDADE[proximoPlano.modalidade]} {proximoPlano.aulas_semana}x · {dinheiro(proximoPlano.valor_mensal)}</p>}
        {hs.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {hs.map((h) => (
              <li key={h.id}>
                {nomeDia(h.dia_semana)} às <b>{h.hora}</b>
                {h.inicio > hj && <span className="text-xs text-alerta"> (a partir de {dataCurta(h.inicio)})</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold">Pagamentos</h3>
        {cobr.length === 0 ? <p className="text-sm text-apagado">Nada ainda.</p> : (
          <ul className="divide-y divide-linha rounded-2xl border border-linha bg-cartao">
            {cobr.slice(0, 12).map((c) => {
              const s = situacao(c, hj)
              return (
                <li key={c.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{c.aula_id ? `Avulsa ${dataCurta(c.vencimento)}` : nomeMes(c.competencia, true)}</span>
                  <span className="flex items-center gap-2">
                    <span className="num">{dinheiro(c.valor)}</span>
                    <Selo cor={s === 'paga' ? 'verde' : s === 'atrasada' ? 'vermelho' : 'cinza'}>{s === 'paga' ? 'pago' : s === 'atrasada' ? 'atrasado' : 'a vencer'}</Selo>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold">Últimas aulas</h3>
        {passadas.length === 0 ? <p className="text-sm text-apagado">Nenhuma aula ainda.</p> : (
          <ul className="divide-y divide-linha rounded-2xl border border-linha bg-cartao">
            {passadas.slice(0, 10).map((a) => {
              const s = statusEfetivo(a, hj)
              return (
                <li key={a.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{nomeDiaCurto(new Date(a.data + 'T12:00').getDay())} {dataCurta(a.data)} · {a.hora}</span>
                  <Selo cor={corStatus(s)}>{NOME_STATUS[s]}</Selo>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Botao onClick={() => setEditando('dados')}>Editar dados</Botao>
        {aluno.ativo ? (
          <Botao variante="perigo" onClick={() => setEditando('encerrar')}>Aluno saiu</Botao>
        ) : (
          <Botao onClick={() => d.reativarAluno(id).then(() => { d.avisar('Aluno reativado. Cadastre o plano de novo em "Mudar".') }).catch(() => {})}>Voltou a treinar</Botao>
        )}
      </div>

      {editando === 'dados' && <EditarDados aluno={aluno} fechar={() => setEditando(null)} />}
      {editando === 'plano' && <MudarPlano alunoId={id} fechar={() => setEditando(null)} />}
      {editando === 'encerrar' && <Encerrar aluno={aluno} fechar={() => setEditando(null)} fecharFicha={fechar} />}
    </Folha>
  )
}

function EditarDados({ aluno, fechar }: { aluno: Aluno; fechar: () => void }) {
  const d = useDados()
  const [nome, setNome] = useState(aluno.nome)
  const [whats, setWhats] = useState(aluno.whatsapp ?? '')
  const [local, setLocal] = useState<LocalTipo>(aluno.local_tipo)
  const [endereco, setEndereco] = useState(aluno.endereco ?? '')
  const [obs, setObs] = useState(aluno.observacoes ?? '')
  const [ocupado, setOcupado] = useState(false)
  const problema = !nome.trim() ? 'Coloque o nome.' : whats && !telefoneWhats(whats) ? 'WhatsApp com DDD.' : null
  return (
    <Folha aberta fechar={fechar} titulo="Editar dados"
      rodape={<Botao variante="primario" className="flex-1" disabled={Boolean(problema) || ocupado}
        onClick={async () => {
          setOcupado(true)
          try {
            await d.editarAluno(aluno.id, { nome: nome.trim(), whatsapp: whats.trim() || null, local_tipo: local, endereco: endereco.trim() || null, observacoes: obs.trim() || null })
            d.avisar('Dados salvos')
            fechar()
          } catch { /* */ } finally { setOcupado(false) }
        }}>{problema ?? 'Salvar'}</Botao>}>
      <Campo rotulo="Nome"><Entrada value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
      <Campo rotulo="WhatsApp"><Entrada inputMode="tel" value={whats} onChange={(e) => setWhats(e.target.value)} /></Campo>
      <Campo rotulo="Onde treina" dica="Vale para as aulas de hoje em diante.">
        <Opcoes valor={local} mudar={setLocal} opcoes={[{ v: 'academia', r: 'Academia' }, { v: 'domicilio', r: 'Domicílio' }]} />
      </Campo>
      {local === 'domicilio' && <Campo rotulo="Endereço"><Entrada value={endereco} onChange={(e) => setEndereco(e.target.value)} /></Campo>}
      <Campo rotulo="Observações"><Entrada value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
      <button type="button" className={cx('w-full pt-4 text-center text-xs text-luva underline')}
        onClick={async () => {
          if (!confirm(`Apagar ${aluno.nome} de vez? Some tudo dele: aulas, pagamentos e números. Se ele só parou de treinar, use "Aluno saiu".`)) return
          try { await d.apagarAluno(aluno.id); d.avisar('Aluno apagado'); fechar() } catch { /* */ }
        }}>
        Apagar aluno de vez (cadastro errado)
      </button>
    </Folha>
  )
}

function MudarPlano({ alunoId, fechar }: { alunoId: string; fechar: () => void }) {
  const d = useDados()
  const hj = hoje()
  const atual = planoAtual(d.t.planos, alunoId, hj)
  const hsAtuais = d.t.horarios_fixos.filter((h) => h.aluno_id === alunoId && h.inicio <= hj && (h.fim === null || h.fim >= hj)).sort(horarioOrdem)
  const [v, setV] = useState<EstadoPlano>(() =>
    atual
      ? { temPlano: true, modalidade: atual.modalidade, vezes: atual.aulas_semana, valor: String(atual.valor_mensal), vencimento: atual.dia_vencimento, horarios: hsAtuais.map((h) => ({ dia_semana: h.dia_semana, hora: h.hora })) }
      : planoPadrao(precoPlano(d.cfg, 'manopla', 1), d.cfg.dia_vencimento),
  )
  const [aPartir, setAPartir] = useState(hj)
  const [ocupado, setOcupado] = useState(false)
  const problema = problemaPlano(v)
  return (
    <Folha aberta fechar={fechar} titulo="Mudar plano e horários"
      rodape={<Botao variante="primario" className="flex-1" disabled={Boolean(problema) || ocupado || !aPartir}
        onClick={async () => {
          setOcupado(true)
          try {
            await d.trocarPlanoEHorarios(alunoId, paraNovoPlano(v), v.temPlano ? v.horarios : [], aPartir)
            d.avisar('Plano e horários atualizados')
            fechar()
          } catch { /* */ } finally { setOcupado(false) }
        }}>{problema ?? 'Salvar mudança'}</Botao>}>
      <p className="text-sm text-apagado">Use para mudar o horário fixo pra sempre, trocar de modalidade, mudar quantas vezes por semana ou o valor. As aulas que já passaram não mudam.</p>
      <EditorPlano v={v} mudar={setV} />
      <Campo rotulo="Vale a partir de" dica="Se a mensalidade deste mês já existe, a nova começa a valer no mês que vem.">
        <Entrada type="date" value={aPartir} onChange={(e) => setAPartir(e.target.value)} />
      </Campo>
    </Folha>
  )
}

function Encerrar({ aluno, fechar, fecharFicha }: { aluno: Aluno; fechar: () => void; fecharFicha: () => void }) {
  const d = useDados()
  const [ultimo, setUltimo] = useState(hoje())
  const [ocupado, setOcupado] = useState(false)
  return (
    <Folha aberta fechar={fechar} titulo={`${aluno.nome} saiu`}
      rodape={<Botao variante="perigo" className="flex-1" disabled={ocupado || !ultimo}
        onClick={async () => {
          setOcupado(true)
          try { await d.encerrarAluno(aluno.id, ultimo); d.avisar('Aluno encerrado'); fechar(); fecharFicha() } catch { /* */ } finally { setOcupado(false) }
        }}>Encerrar</Botao>}>
      <p className="text-sm">O histórico dele continua guardado (aulas, pagamentos e números). Só param as aulas e as mensalidades novas.</p>
      <Campo rotulo="Último dia de aula"><Entrada type="date" value={ultimo} onChange={(e) => setUltimo(e.target.value)} /></Campo>
    </Folha>
  )
}
