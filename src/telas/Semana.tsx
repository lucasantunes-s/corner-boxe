import { useMemo, useState } from 'react'
import { useDados } from '../lib/dados'
import type { Aula, Modalidade, StatusAula } from '../lib/tipos'
import { NOME_MODALIDADE, NOME_STATUS } from '../lib/tipos'
import { avisosDoDia, creditosReposicao, statusEfetivo } from '../lib/regras'
import { dataCurta, dataLonga, diaDaSemana, dinheiro, hoje, horaDe, inicioSemana, minutos, nomeDiaCurto, somarDias } from '../lib/datas'
import { Botao, Campo, Cartao, Entrada, Escolha, Folha, Opcoes, Selo, Vazio, cx, lerValor } from '../ui'

export function corStatus(s: StatusAula): 'cinza' | 'verde' | 'vermelho' | 'laranja' | 'preto' {
  return s === 'confirmada' ? 'verde' : s === 'dada' ? 'preto' : s === 'falta' ? 'vermelho' : s === 'cancelada' ? 'laranja' : 'cinza'
}

export function Semana({ abrirAluno }: { abrirAluno: (id: string) => void }) {
  const d = useDados()
  const [semana, setSemana] = useState(() => inicioSemana(hoje()))
  const [aulaAberta, setAulaAberta] = useState<string | null>(null)
  const [nova, setNova] = useState<null | { tipo: 'avulsa' | 'reposicao'; reposicao_de?: string; aluno_id?: string; data?: string }>(null)
  const hj = hoje()
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(semana, i))
  const fim = dias[6]

  const porDia = useMemo(() => {
    const m = new Map<string, Aula[]>()
    for (const a of d.t.aulas) {
      if (a.data < semana || a.data > fim) continue
      if (!m.has(a.data)) m.set(a.data, [])
      m.get(a.data)!.push(a)
    }
    for (const l of m.values()) l.sort((a, b) => minutos(a.hora) - minutos(b.hora))
    return m
  }, [d.t.aulas, semana, fim])

  const creditos = useMemo(() => creditosReposicao(d.t.aulas, d.cfg, hj), [d.t.aulas, d.cfg, hj])
  const totalSemana = [...porDia.values()].flat().filter((a) => a.status !== 'cancelada').length
  const aula = aulaAberta ? d.t.aulas.find((a) => a.id === aulaAberta) ?? null : null

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h1 className="titulo text-2xl leading-tight">Semana</h1>
          <div className="text-sm text-apagado">
            {dataCurta(semana)} a {dataCurta(fim)} · {totalSemana} {totalSemana === 1 ? 'aula' : 'aulas'}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Botao variante="fantasma" aria-label="Semana anterior" onClick={() => setSemana(somarDias(semana, -7))}>‹</Botao>
          {semana !== inicioSemana(hj) && <Botao variante="secundario" onClick={() => setSemana(inicioSemana(hj))}>Hoje</Botao>}
          <Botao variante="fantasma" aria-label="Próxima semana" onClick={() => setSemana(somarDias(semana, 7))}>›</Botao>
        </div>
      </div>

      {creditos.length > 0 && (
        <div className="mb-4 rounded-2xl border border-alerta/30 bg-alerta/5 p-3">
          <div className="mb-2 text-sm font-bold text-alerta">Aulas para repor ({creditos.length})</div>
          <ul className="space-y-2">
            {creditos.map((c) => (
              <li key={c.aula.id} className="flex items-center justify-between gap-2 text-sm">
                <span>
                  <b>{d.nomeAluno(c.aula.aluno_id)}</b> — cancelou {dataCurta(c.aula.data_original ?? c.aula.data)}, repor até <b>{dataCurta(c.prazo)}</b>
                </span>
                <Botao variante="secundario" className="min-h-9 shrink-0 px-3 text-xs"
                  onClick={() => setNova({ tipo: 'reposicao', reposicao_de: c.aula.id, aluno_id: c.aula.aluno_id })}>
                  Marcar
                </Botao>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-4">
        {dias.map((dia) => {
          const aulas = porDia.get(dia) ?? []
          const avisos = avisosDoDia(aulas, d.cfg, d.nomeAluno)
          const comAviso = new Set(avisos.flatMap((a) => a.aulaIds))
          const ehHoje = dia === hj
          return (
            <section key={dia}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className={cx('text-sm font-bold', ehHoje ? 'text-luva' : 'text-tinta')}>
                  {dataLonga(dia)} {ehHoje && <Selo cor="vermelho">hoje</Selo>}
                </h2>
                <button type="button" className="rounded-lg px-2 py-1 text-xs font-semibold text-apagado active:bg-black/5"
                  onClick={() => setNova({ tipo: 'avulsa', data: dia })}>
                  + aula
                </button>
              </div>
              {avisos.map((a, i) => (
                <div key={i} className={cx('mb-2 rounded-xl px-3 py-2 text-xs font-semibold', a.tipo === 'conflito' ? 'bg-luva/10 text-luva' : 'bg-alerta/10 text-alerta')}>
                  {a.tipo === 'conflito' ? '⚠ ' : '🥵 '}
                  {a.texto}
                </div>
              ))}
              {aulas.length === 0 ? (
                <div className="rounded-xl border border-dashed border-linha px-3 py-2 text-xs text-apagado">Livre</div>
              ) : (
                <ul className="space-y-2">
                  {aulas.map((a) => {
                    const s = statusEfetivo(a, hj)
                    const trocada = a.data_original && (a.data !== a.data_original || (a.horario_fixo_id && d.t.horarios_fixos.find((h) => h.id === a.horario_fixo_id)?.hora !== a.hora))
                    const apagada = s === 'cancelada' || s === 'falta'
                    return (
                      <li key={a.id}>
                        <Cartao onClick={() => setAulaAberta(a.id)}
                          className={cx('flex items-center gap-3 p-3', comAviso.has(a.id) && 'border-luva/50', apagada && 'opacity-60')}>
                          <div className="num w-14 shrink-0 text-center">
                            <div className={cx('text-base font-bold', apagada && 'line-through')}>{a.hora}</div>
                            <div className="text-[11px] text-apagado">{horaDe(minutos(a.hora) + a.duracao_min)}</div>
                          </div>
                          <div className={cx('w-1 self-stretch rounded-full', a.modalidade === 'personal' ? 'bg-tinta' : 'bg-luva')} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold">{d.nomeAluno(a.aluno_id)}</div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              <Selo>{NOME_MODALIDADE[a.modalidade]}</Selo>
                              {a.local_tipo === 'domicilio' && <Selo>Domicílio</Selo>}
                              {a.tipo === 'reposicao' && <Selo cor="laranja">Reposição</Selo>}
                              {a.tipo === 'avulsa' && <Selo cor="laranja">Avulsa</Selo>}
                              {trocada && <Selo cor="laranja">Trocada</Selo>}
                            </div>
                          </div>
                          <Selo cor={corStatus(s)}>{NOME_STATUS[s]}</Selo>
                        </Cartao>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}
      </div>

      <button type="button" onClick={() => setNova({ tipo: 'avulsa' })} aria-label="Nova aula"
        className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-luva text-3xl text-white shadow-lg active:bg-luva-escura">
        +
      </button>

      {aula && <DetalheAula aula={aula} fechar={() => setAulaAberta(null)} abrirAluno={abrirAluno} />}
      {nova && <NovaAula inicial={nova} fechar={() => setNova(null)} />}
    </div>
  )
}

export function DetalheAula({ aula, fechar, abrirAluno }: { aula: Aula; fechar: () => void; abrirAluno: (id: string) => void }) {
  const d = useDados()
  const [data, setData] = useState(aula.data)
  const [hora, setHora] = useState(aula.hora)
  const [ocupado, setOcupado] = useState(false)
  const [cancelando, setCancelando] = useState(false)
  const hj = hoje()
  const s = statusEfetivo(aula, hj)
  const mudouHorario = data !== aula.data || hora !== aula.hora
  const original = aula.reposicao_de ? d.t.aulas.find((a) => a.id === aula.reposicao_de) : null

  const rodar = async (fn: () => Promise<void>, msg: string, fecharDepois = true) => {
    setOcupado(true)
    try {
      await fn()
      d.avisar(msg)
      if (fecharDepois) fechar()
    } catch { /* aviso já mostrado */ } finally {
      setOcupado(false)
    }
  }

  return (
    <Folha aberta fechar={fechar} titulo={d.nomeAluno(aula.aluno_id)}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Selo cor={corStatus(s)}>{NOME_STATUS[s]}</Selo>
        <span>{NOME_MODALIDADE[aula.modalidade]} · {aula.duracao_min} min · {aula.local_tipo === 'domicilio' ? 'Domicílio' : 'Academia'}</span>
      </div>
      {aula.data_original && aula.data_original !== aula.data && (
        <p className="text-sm text-apagado">Horário fixo era {dataLonga(aula.data_original)}.</p>
      )}
      {original && <p className="text-sm text-apagado">Reposição da aula de {dataCurta(original.data_original ?? original.data)}.</p>}
      {aula.tipo === 'avulsa' && aula.valor !== null && <p className="text-sm text-apagado">Aula avulsa · {dinheiro(aula.valor)}</p>}
      {s === 'dada' && aula.data < hj && aula.status !== 'dada' && (
        <p className="text-xs text-apagado">Já passou, então conta como dada. Se ele faltou, marque abaixo.</p>
      )}

      <div className="rounded-2xl border border-linha bg-cartao p-3">
        <div className="mb-2 text-sm font-bold">Trocar só esta aula</div>
        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Dia"><Entrada type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
          <Campo rotulo="Hora"><Entrada type="time" step={300} value={hora} onChange={(e) => setHora(e.target.value)} /></Campo>
        </div>
        <Botao variante="primario" className="mt-3 w-full" disabled={!mudouHorario || ocupado || !data || !hora}
          onClick={() => rodar(() => d.moverAula(aula.id, data, hora), 'Aula trocada')}>
          Salvar troca
        </Botao>
        {aula.horario_fixo_id && (
          <button type="button" className="mt-2 w-full text-center text-xs font-semibold text-apagado underline"
            onClick={() => { fechar(); abrirAluno(aula.aluno_id) }}>
            Mudar o horário fixo pra sempre (na ficha do aluno)
          </button>
        )}
      </div>

      {!cancelando ? (
        <div className="grid grid-cols-2 gap-2">
          {aula.status !== 'confirmada' && aula.data >= hj && (
            <Botao variante="ok" disabled={ocupado} onClick={() => rodar(() => d.mudarStatus(aula.id, 'confirmada'), 'Confirmada')}>Confirmou</Botao>
          )}
          {aula.status !== 'dada' && (
            <Botao variante="secundario" disabled={ocupado} onClick={() => rodar(() => d.mudarStatus(aula.id, 'dada'), 'Marcada como dada')}>Aula dada</Botao>
          )}
          {aula.status !== 'falta' && (
            <Botao variante="perigo" disabled={ocupado} onClick={() => rodar(() => d.mudarStatus(aula.id, 'falta'), 'Falta registrada')}>Faltou</Botao>
          )}
          {aula.status !== 'cancelada' && (
            <Botao variante="perigo" disabled={ocupado} onClick={() => setCancelando(true)}>Cancelar</Botao>
          )}
          {(aula.status === 'cancelada' || aula.status === 'falta' || aula.status === 'dada') && (
            <Botao variante="secundario" disabled={ocupado} onClick={() => rodar(() => d.mudarStatus(aula.id, 'marcada'), 'Voltou pra marcada')}>Desfazer</Botao>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-alerta/30 bg-alerta/5 p-3">
          <p className="mb-3 text-sm">
            O aluno avisou com antecedência? Com aviso, ele ganha direito a <b>repor em até {d.cfg.dias_reposicao} dias</b>.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Botao variante="primario" disabled={ocupado} onClick={() => rodar(() => d.mudarStatus(aula.id, 'cancelada', true), 'Cancelada — vai pra lista de reposição')}>Avisou antes</Botao>
            <Botao variante="secundario" disabled={ocupado} onClick={() => rodar(() => d.mudarStatus(aula.id, 'cancelada', false), 'Cancelada sem reposição')}>Não avisou</Botao>
          </div>
          <button type="button" className="mt-2 w-full text-xs text-apagado underline" onClick={() => setCancelando(false)}>voltar</button>
        </div>
      )}

      <div className="flex gap-2">
        <Botao variante="fantasma" className="flex-1" onClick={() => { fechar(); abrirAluno(aula.aluno_id) }}>Ver ficha do aluno</Botao>
        {aula.tipo !== 'plano' && (
          <Botao variante="fantasma" className="flex-1 text-luva" disabled={ocupado}
            onClick={() => confirm('Apagar esta aula?') && rodar(() => d.apagarAula(aula.id), 'Aula apagada')}>
            Apagar aula
          </Botao>
        )}
      </div>
    </Folha>
  )
}

function NovaAula({ inicial, fechar }: { inicial: { tipo: 'avulsa' | 'reposicao'; reposicao_de?: string; aluno_id?: string; data?: string }; fechar: () => void }) {
  const d = useDados()
  const hj = hoje()
  const creditos = creditosReposicao(d.t.aulas, d.cfg, hj)
  const [tipo, setTipo] = useState(inicial.tipo)
  const [credito, setCredito] = useState(inicial.reposicao_de ?? creditos[0]?.aula.id ?? '')
  const [alunoId, setAlunoId] = useState(inicial.aluno_id ?? '')
  const [modalidade, setModalidade] = useState<Modalidade>('manopla')
  const [data, setData] = useState(inicial.data ?? hj)
  const [hora, setHora] = useState('17:00')
  const [valor, setValor] = useState(String(d.cfg.precos.avulsa.manopla))
  const [ocupado, setOcupado] = useState(false)
  const alunos = [...d.t.alunos].filter((a) => a.ativo || a.id === alunoId).sort((a, b) => a.nome.localeCompare(b.nome))
  const cred = creditos.find((c) => c.aula.id === credito)

  const escolherModalidade = (m: Modalidade) => {
    setModalidade(m)
    setValor(String(d.cfg.precos.avulsa[m]))
  }

  const salvar = async () => {
    setOcupado(true)
    try {
      if (tipo === 'reposicao') {
        if (!cred) return
        await d.criarAulaExtra({ aluno_id: cred.aula.aluno_id, data, hora, modalidade: cred.aula.modalidade, tipo: 'reposicao', valor: null, reposicao_de: cred.aula.id })
      } else {
        await d.criarAulaExtra({ aluno_id: alunoId, data, hora, modalidade, tipo: 'avulsa', valor: lerValor(valor), reposicao_de: null })
      }
      d.avisar('Aula marcada')
      fechar()
    } catch { /* aviso já mostrado */ } finally {
      setOcupado(false)
    }
  }

  const passou = cred && data > cred.prazo
  const pode = tipo === 'reposicao' ? Boolean(cred) : Boolean(alunoId)

  return (
    <Folha aberta fechar={fechar} titulo="Nova aula"
      rodape={<Botao variante="primario" className="flex-1" disabled={!pode || ocupado || !data || !hora} onClick={salvar}>Marcar aula</Botao>}>
      <Opcoes valor={tipo} mudar={setTipo} opcoes={[{ v: 'avulsa', r: 'Avulsa' }, { v: 'reposicao', r: 'Reposição' }]} />
      {tipo === 'reposicao' ? (
        creditos.length === 0 ? (
          <Vazio>Ninguém tem aula pra repor agora. Quando um aluno cancelar avisando antes, ele aparece aqui.</Vazio>
        ) : (
          <Campo rotulo="Repor qual aula?">
            <Escolha value={credito} onChange={(e) => setCredito(e.target.value)}>
              {creditos.map((c) => (
                <option key={c.aula.id} value={c.aula.id}>
                  {d.nomeAluno(c.aula.aluno_id)} — {dataCurta(c.aula.data_original ?? c.aula.data)} (até {dataCurta(c.prazo)})
                </option>
              ))}
            </Escolha>
          </Campo>
        )
      ) : (
        <>
          <Campo rotulo="Aluno">
            <Escolha value={alunoId} onChange={(e) => setAlunoId(e.target.value)}>
              <option value="">Escolha…</option>
              {alunos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </Escolha>
          </Campo>
          {alunos.length === 0 && <p className="text-xs text-apagado">Cadastre o aluno primeiro na aba Alunos (pode ser sem plano).</p>}
          <Campo rotulo="Modalidade">
            <Opcoes valor={modalidade} mudar={escolherModalidade} opcoes={[{ v: 'manopla', r: 'Manopla' }, { v: 'personal', r: 'Personal' }]} />
          </Campo>
          <Campo rotulo="Valor (R$)"><Entrada inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Dia"><Entrada type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
        <Campo rotulo="Hora"><Entrada type="time" step={300} value={hora} onChange={(e) => setHora(e.target.value)} /></Campo>
      </div>
      {passou && <p className="text-xs font-semibold text-alerta">Essa data passa do prazo de reposição ({dataCurta(cred!.prazo)}).</p>}
      {data && <p className="text-xs text-apagado">{nomeDiaCurto(diaDaSemana(data))}, {dataCurta(data)}</p>}
    </Folha>
  )
}
