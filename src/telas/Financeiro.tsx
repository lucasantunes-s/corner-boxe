import { useMemo, useState } from 'react'
import { useDados } from '../lib/dados'
import type { Cobranca } from '../lib/tipos'
import { CATEGORIAS_ENTRADA, CATEGORIAS_SAIDA } from '../lib/tipos'
import { depreciacaoNoMes, linkWhats, situacao } from '../lib/regras'
import { dataCurta, dinheiro, hoje, mesDe, nomeMes, somarMeses } from '../lib/datas'
import { Botao, Cabecalho, Campo, Cartao, Entrada, Escolha, Folha, Numero, Opcoes, Selo, Vazio, lerValor } from '../ui'

export function Financeiro() {
  const d = useDados()
  const hj = hoje()
  const [mes, setMes] = useState(mesDe(hj))
  const [cobAberta, setCobAberta] = useState<string | null>(null)
  const [novoLanc, setNovoLanc] = useState<null | 'saida' | 'entrada'>(null)
  const [novoEquip, setNovoEquip] = useState(false)

  const doMes = useMemo(
    () => d.t.cobrancas.filter((c) => c.competencia === mes).sort((a, b) => a.vencimento.localeCompare(b.vencimento) || d.nomeAluno(a.aluno_id).localeCompare(d.nomeAluno(b.aluno_id))),
    [d, mes],
  )
  const atrasadasAntes = d.t.cobrancas.filter((c) => c.competencia < mes && situacao(c, hj) === 'atrasada').sort((a, b) => a.vencimento.localeCompare(b.vencimento))
  const lancs = d.t.lancamentos.filter((l) => mesDe(l.data) === mes).sort((a, b) => b.data.localeCompare(a.data))
  const recebido = lancs.filter((l) => l.tipo === 'entrada').reduce((s, l) => s + l.valor, 0)
  const gastos = lancs.filter((l) => l.tipo === 'saida').reduce((s, l) => s + l.valor, 0)
  const aReceber = doMes.filter((c) => !c.pago_em).reduce((s, c) => s + c.valor, 0)
  const atrasado = d.t.cobrancas.filter((c) => situacao(c, hj) === 'atrasada').reduce((s, c) => s + c.valor, 0)
  const deprec = depreciacaoNoMes(d.t.equipamentos, mes)
  const cob = cobAberta ? d.t.cobrancas.find((c) => c.id === cobAberta) ?? null : null

  return (
    <div>
      <Cabecalho titulo="Financeiro" sub={nomeMes(mes, true)}
        acao={
          <div className="flex">
            <Botao variante="fantasma" aria-label="Mês anterior" onClick={() => setMes(somarMeses(mes, -1))}>‹</Botao>
            <Botao variante="fantasma" aria-label="Próximo mês" onClick={() => setMes(somarMeses(mes, 1))}>›</Botao>
          </div>
        } />

      <div className="mb-5 grid grid-cols-2 gap-2">
        <Numero rotulo="Entrou no caixa" valor={dinheiro(recebido)} destaque />
        <Numero rotulo="Saiu do caixa" valor={dinheiro(gastos)} sub={`Sobrou ${dinheiro(recebido - gastos)}`} />
        <Numero rotulo="Falta receber (mês)" valor={dinheiro(aReceber)} />
        <Numero rotulo="Atrasado (total)" valor={<span className={atrasado ? 'text-luva' : ''}>{dinheiro(atrasado)}</span>} />
      </div>

      {atrasadasAntes.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-2 text-sm font-bold text-luva">Atrasados de meses anteriores</h2>
          <ListaCobrancas lista={atrasadasAntes} abrir={setCobAberta} />
        </section>
      )}

      <section className="mb-5">
        <h2 className="mb-2 text-sm font-bold">Mensalidades e avulsas do mês</h2>
        {doMes.length === 0 ? <Vazio>Nenhuma cobrança neste mês.</Vazio> : <ListaCobrancas lista={doMes} abrir={setCobAberta} />}
      </section>

      <section className="mb-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold">Entradas e saídas</h2>
          <div className="flex gap-1">
            <Botao variante="secundario" className="min-h-9 px-3 text-xs" onClick={() => setNovoLanc('saida')}>+ Gasto</Botao>
            <Botao variante="secundario" className="min-h-9 px-3 text-xs" onClick={() => setNovoLanc('entrada')}>+ Entrada</Botao>
          </div>
        </div>
        {lancs.length === 0 ? <Vazio>Nada lançado neste mês.</Vazio> : (
          <ul className="divide-y divide-linha rounded-2xl border border-linha bg-cartao">
            {lancs.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <div className="truncate">{l.descricao || (l.tipo === 'entrada' ? CATEGORIAS_ENTRADA[l.categoria] : CATEGORIAS_SAIDA[l.categoria]) || l.categoria}</div>
                  <div className="text-xs text-apagado">{dataCurta(l.data)} · {(l.tipo === 'entrada' ? CATEGORIAS_ENTRADA[l.categoria] : CATEGORIAS_SAIDA[l.categoria]) ?? l.categoria}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`num font-semibold ${l.tipo === 'entrada' ? 'text-ok' : 'text-luva'}`}>{l.tipo === 'entrada' ? '+' : '−'}{dinheiro(l.valor)}</span>
                  {!l.equipamento_id && (
                    <button type="button" aria-label="Apagar lançamento" className="grid size-8 place-items-center rounded-full text-apagado active:bg-black/5"
                      onClick={() => confirm(l.cobranca_id ? 'Apagar este recebimento? A mensalidade volta a ficar em aberto.' : 'Apagar este lançamento?') && d.apagarLancamento(l.id).catch(() => {})}>
                      ×
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold">Equipamentos</h2>
          <Botao variante="secundario" className="min-h-9 px-3 text-xs" onClick={() => setNovoEquip(true)}>+ Equipamento</Botao>
        </div>
        <p className="mb-2 text-xs text-apagado">
          Depreciação = quanto o equipamento "gasta" por mês até precisar trocar. Neste mês: <b>{dinheiro(deprec)}</b>. Não sai do caixa, mas entra no lucro de verdade (aba Números).
        </p>
        {d.t.equipamentos.length === 0 ? <Vazio>Cadastre luvas, manoplas, aparadores… pra saber quanto guardar pra trocar.</Vazio> : (
          <ul className="divide-y divide-linha rounded-2xl border border-linha bg-cartao">
            {[...d.t.equipamentos].sort((a, b) => b.data_compra.localeCompare(a.data_compra)).map((e) => {
              const fimVida = somarMeses(mesDe(e.data_compra), e.vida_util_meses)
              const acabou = fimVida <= mesDe(hj)
              return (
                <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{e.nome}</div>
                    <div className="text-xs text-apagado">
                      {dinheiro(e.valor)} em {dataCurta(e.data_compra)} · {e.vida_util_meses} meses · {dinheiro(e.valor / e.vida_util_meses)}/mês
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {acabou ? <Selo cor="laranja">hora de trocar</Selo> : <Selo>até {nomeMes(fimVida)}</Selo>}
                    <button type="button" aria-label="Apagar equipamento" className="grid size-8 place-items-center rounded-full text-apagado active:bg-black/5"
                      onClick={() => confirm(`Apagar ${e.nome}? A compra dele sai do caixa também.`) && d.apagarEquipamento(e.id).catch(() => {})}>×</button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {cob && <DetalheCobranca c={cob} fechar={() => setCobAberta(null)} />}
      {novoLanc && <NovoLancamento tipo={novoLanc} fechar={() => setNovoLanc(null)} abrirEquip={() => { setNovoLanc(null); setNovoEquip(true) }} />}
      {novoEquip && <NovoEquipamento fechar={() => setNovoEquip(false)} />}
    </div>
  )
}

function ListaCobrancas({ lista, abrir }: { lista: Cobranca[]; abrir: (id: string) => void }) {
  const d = useDados()
  const hj = hoje()
  return (
    <ul className="space-y-2">
      {lista.map((c) => {
        const s = situacao(c, hj)
        return (
          <li key={c.id}>
            <Cartao onClick={() => abrir(c.id)} className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <div className="truncate font-semibold">{d.nomeAluno(c.aluno_id)}</div>
                <div className="text-xs text-apagado">
                  {c.aula_id ? c.descricao : `Mensalidade ${nomeMes(c.competencia)}`} · vence {dataCurta(c.vencimento)}
                  {c.pago_em && ` · pago ${dataCurta(c.pago_em)}${c.forma ? ` (${c.forma})` : ''}`}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="num font-semibold">{dinheiro(c.valor)}</span>
                <Selo cor={s === 'paga' ? 'verde' : s === 'atrasada' ? 'vermelho' : 'cinza'}>{s === 'paga' ? 'pago' : s === 'atrasada' ? 'atrasado' : 'a vencer'}</Selo>
              </div>
            </Cartao>
          </li>
        )
      })}
    </ul>
  )
}

function DetalheCobranca({ c, fechar }: { c: Cobranca; fechar: () => void }) {
  const d = useDados()
  const hj = hoje()
  const [data, setData] = useState(hj)
  const [forma, setForma] = useState('Pix')
  const [valor, setValor] = useState(String(c.valor))
  const [venc, setVenc] = useState(c.vencimento)
  const [ocupado, setOcupado] = useState(false)
  const aluno = d.alunoPorId(c.aluno_id)
  const s = situacao(c, hj)
  const nomeCob = c.aula_id ? c.descricao ?? 'Aula avulsa' : `mensalidade de ${nomeMes(c.competencia, true)}`
  const msg = `Oi, ${aluno?.nome.split(' ')[0] ?? ''}! Passando pra lembrar da ${nomeCob}: ${dinheiro(c.valor)}, ${s === 'atrasada' ? 'que venceu' : 'que vence'} dia ${dataCurta(c.vencimento)}.${d.cfg.chave_pix ? `\nChave Pix: ${d.cfg.chave_pix}` : ''}\nValeu!`
  const link = linkWhats(aluno?.whatsapp ?? null, msg)

  const rodar = async (fn: () => Promise<void>, aviso: string) => {
    setOcupado(true)
    try { await fn(); d.avisar(aviso); fechar() } catch { /* */ } finally { setOcupado(false) }
  }

  return (
    <Folha aberta fechar={fechar} titulo={d.nomeAluno(c.aluno_id)}>
      <div className="flex items-center justify-between">
        <span className="text-sm">{c.aula_id ? c.descricao : `Mensalidade de ${nomeMes(c.competencia, true)}`}</span>
        <Selo cor={s === 'paga' ? 'verde' : s === 'atrasada' ? 'vermelho' : 'cinza'}>{s === 'paga' ? 'pago' : s === 'atrasada' ? 'atrasado' : 'a vencer'}</Selo>
      </div>
      {c.pago_em ? (
        <>
          <p className="text-sm">Recebido em <b>{dataCurta(c.pago_em)}</b>{c.forma && ` por ${c.forma}`} — {dinheiro(c.valor)}.</p>
          <Botao variante="perigo" className="w-full" disabled={ocupado} onClick={() => rodar(() => d.desfazerRecebimento(c.id), 'Recebimento desfeito')}>Desfazer recebimento</Botao>
        </>
      ) : (
        <>
          <div className="rounded-2xl border border-linha bg-cartao p-3">
            <div className="mb-2 text-sm font-bold">Registrar pagamento</div>
            <div className="grid grid-cols-2 gap-2">
              <Campo rotulo="Valor (R$)"><Entrada inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
              <Campo rotulo="Dia que pagou"><Entrada type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
            </div>
            <div className="mt-2">
              <Opcoes valor={forma} mudar={setForma} opcoes={['Pix', 'Dinheiro', 'Cartão'].map((f) => ({ v: f, r: f }))} />
            </div>
            <Botao variante="ok" className="mt-3 w-full" disabled={ocupado || !data || !(lerValor(valor) > 0)}
              onClick={() => rodar(() => d.receber(c.id, data, forma, lerValor(valor)), 'Pagamento registrado')}>
              Recebi
            </Botao>
          </div>
          {link && (
            <a href={link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-linha bg-cartao text-sm font-semibold">
              Lembrar pelo WhatsApp
            </a>
          )}
          <details className="rounded-2xl border border-linha bg-cartao p-3">
            <summary className="cursor-pointer text-sm font-semibold">Mudar vencimento ou apagar</summary>
            <div className="mt-3 space-y-2">
              <Campo rotulo="Vencimento"><Entrada type="date" value={venc} onChange={(e) => setVenc(e.target.value)} /></Campo>
              <Botao className="w-full" disabled={ocupado || !venc || venc === c.vencimento}
                onClick={() => rodar(() => d.editarCobranca(c.id, { vencimento: venc }), 'Vencimento alterado')}>Salvar vencimento</Botao>
              <Botao variante="perigo" className="w-full" disabled={ocupado}
                onClick={() => confirm('Apagar esta cobrança? (ex.: mês que ele não treinou e não vai pagar)') && rodar(() => d.apagarCobranca(c.id), 'Cobrança apagada')}>
                Apagar cobrança
              </Botao>
            </div>
          </details>
        </>
      )}
    </Folha>
  )
}

function NovoLancamento({ tipo, fechar, abrirEquip }: { tipo: 'saida' | 'entrada'; fechar: () => void; abrirEquip: () => void }) {
  const d = useDados()
  const cats = tipo === 'saida' ? CATEGORIAS_SAIDA : CATEGORIAS_ENTRADA
  const [cat, setCat] = useState(tipo === 'saida' ? 'transporte' : 'outros_entrada')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hoje())
  const [desc, setDesc] = useState('')
  const [ocupado, setOcupado] = useState(false)
  return (
    <Folha aberta fechar={fechar} titulo={tipo === 'saida' ? 'Novo gasto' : 'Nova entrada'}
      rodape={<Botao variante="primario" className="flex-1" disabled={ocupado || !(lerValor(valor) > 0) || !data || cat === 'compra_equipamento'}
        onClick={async () => {
          setOcupado(true)
          try { await d.criarLancamento({ tipo, categoria: cat, valor: lerValor(valor), data, descricao: desc.trim() || null }); d.avisar('Lançado'); fechar() } catch { /* */ } finally { setOcupado(false) }
        }}>Salvar</Botao>}>
      <Campo rotulo="Tipo">
        <Escolha value={cat} onChange={(e) => setCat(e.target.value)}>
          {Object.entries(cats).filter(([k]) => k !== 'mensalidade' && k !== 'avulsa').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Escolha>
      </Campo>
      {cat === 'compra_equipamento' ? (
        <div className="rounded-2xl border border-alerta/30 bg-alerta/5 p-3 text-sm">
          Compra de equipamento é cadastrada em Equipamentos, pra entrar no caixa e na depreciação.
          <Botao variante="primario" className="mt-2 w-full" onClick={abrirEquip}>Cadastrar equipamento</Botao>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo="Valor (R$)"><Entrada inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} autoFocus /></Campo>
            <Campo rotulo="Dia"><Entrada type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
          </div>
          <Campo rotulo="Descrição (opcional)"><Entrada value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={tipo === 'saida' ? 'Ex.: gasolina da semana' : ''} /></Campo>
        </>
      )}
    </Folha>
  )
}

function NovoEquipamento({ fechar }: { fechar: () => void }) {
  const d = useDados()
  const [nome, setNome] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hoje())
  const [vida, setVida] = useState('12')
  const [compraNoCaixa, setCompraNoCaixa] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const v = lerValor(valor)
  const meses = Math.max(1, Math.round(Number(vida) || 0))
  return (
    <Folha aberta fechar={fechar} titulo="Novo equipamento"
      rodape={<Botao variante="primario" className="flex-1" disabled={ocupado || !nome.trim() || !(v > 0) || !data}
        onClick={async () => {
          setOcupado(true)
          try { await d.criarEquipamento({ nome: nome.trim(), valor: v, data_compra: data, vida_util_meses: meses }, compraNoCaixa); d.avisar('Equipamento cadastrado'); fechar() } catch { /* */ } finally { setOcupado(false) }
        }}>Salvar</Botao>}>
      <Campo rotulo="O que é"><Entrada value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Par de manoplas" autoFocus /></Campo>
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Quanto custou (R$)"><Entrada inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
        <Campo rotulo="Comprou em"><Entrada type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
      </div>
      <Campo rotulo="Dura quantos meses?" dica={v > 0 ? `Vai "gastar" ${dinheiro(v / meses)} por mês.` : 'Até precisar trocar.'}>
        <Entrada type="number" min={1} value={vida} onChange={(e) => setVida(e.target.value)} />
      </Campo>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-[#c8102e]" checked={compraNoCaixa} onChange={(e) => setCompraNoCaixa(e.target.checked)} />
        Lançar a compra como saída do caixa
      </label>
      <p className="text-xs text-apagado">Desmarque se for um equipamento que você já tinha antes de começar a usar o app.</p>
    </Folha>
  )
}
