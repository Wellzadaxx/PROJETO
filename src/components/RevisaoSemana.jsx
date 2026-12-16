import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase.js'
import { avisarTodos } from '../lib/canal.js'
import { LIMITES, cabeNoDia, usoDoDia } from '../lib/prioridade.js'
import { dataCurta, formatarDuracao, hojeISO, nomeDoDiaFrase, somarDias } from '../lib/tempo.js'
import { ADIADA_EMPACADA, carregarDadosRevisao, linhasDosNumeros, textoDaRevisao, totaisDosNumeros } from '../lib/revisao.js'
import { apagarMissaoDoMural, salvarMissaoDoMural } from '../lib/useMissoesMural.js'
import { copiarTexto } from '../lib/pedidoPor.js'
import { rotuloDia } from '../lib/diario.js'
import Rank from './Rank.jsx'
import EditarMissao from './EditarMissao.jsx'
import OrganizarCaixa from './OrganizarCaixa.jsx'
import { EtiquetaPassos } from './EtiquetasMissao.jsx'
import EtiquetaPrazo from './EtiquetaPrazo.jsx'
import { formatarMin, minutosDisponiveis, nivelDaCarga, textoDaCarga } from '../lib/estimativa.js'
import { SelectPixel } from './SelectPixel.jsx'

const PASSOS = [
  ['numeros', 'Números da semana'],
  ['empacadas', 'Missões empacadas'],
  ['pedidos', 'Pedidos em aberto'],
  ['caixa', 'Caixa de entrada'],
  ['diario', 'Diário da semana'],
  ['planejar', 'Planejar a próxima semana'],
  ['foco', 'Foco da semana']
]

const quando = (m) => (m.data_planejada ? (m.data_planejada === hojeISO() ? 'hoje' : dataCurta(m.data_planejada)) : 'Quadro')
const br = (d) => d.split('-').reverse().slice(0, 2).join('/')
// Foco comparado em minutos (segundos soltos não contam como "subiu")
const minutos = (seg) => Math.round(seg / 60)
const textoMin = (min) => (min ? formatarDuracao(min * 60) : '0 min')

function Variacao({ agora, antes, formato = (v) => v }) {
  if (agora === antes) return <span className="texto-fraco">= {formato(antes)}</span>
  const subiu = agora > antes
  return (
    <span className={subiu ? 'variacao-sobe' : 'variacao-desce'} title={`Semana anterior: ${formato(antes)}`}>
      {subiu ? '▲' : '▼'} {formato(antes)}
    </span>
  )
}

// Passo a passo de uns 10 minutos: olhar a semana que passou e deixar a próxima organizada
export default function RevisaoSemana({ revisoes, caixa, avisar, aoFechar, aoConcluida, aoMudarHoje }) {
  const semana = revisoes.semana
  const [passo, setPasso] = useState(0)
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [foco, setFoco] = useState(() => revisoes.revisoes.find((r) => r.semana === semana)?.foco_semana ?? '')
  const [editando, setEditando] = useState(null)
  const [organizando, setOrganizando] = useState(null)
  const [confirmarApagar, setConfirmarApagar] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [arrastando, setArrastando] = useState(null)

  const recarregar = useCallback(async () => {
    try {
      setDados(await carregarDadosRevisao(semana))
      setErro('')
    } catch (e) {
      setErro(e.message)
    }
  }, [semana])

  useEffect(() => {
    recarregar()
  }, [recarregar])

  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape' && !editando && !organizando) aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar, editando, organizando])

  const usoDe = (dia) => usoDoDia((dados?.agenda ?? []).filter((m) => m.data_planejada === dia))

  async function usoForaDoPlano(dia) {
    const { data, error } = await supabase.from('missoes').select('id, rank, emergencia, recorrencia_id').eq('data_planejada', dia)
    if (error) throw error
    return usoDoDia(data)
  }

  async function mudar(m, campos, mensagem) {
    try {
      const { error } = await supabase.from('missoes').update(campos).eq('id', m.id)
      if (error) throw error
      avisarTodos('missoes')
      avisar(mensagem)
      if (campos.data_planejada === hojeISO() || m.data_planejada === hojeISO()) aoMudarHoje?.()
      await recarregar()
    } catch (e) {
      avisar(navigator.onLine ? `Não deu: ${e.message}` : 'Sem internet: a revisão precisa de conexão.', 'erro')
    }
  }

  async function agendar(m, dia) {
    const uso = dados.dias.includes(dia) ? usoDe(dia) : await usoForaDoPlano(dia)
    if (!cabeNoDia(m.rank, m.emergencia, uso)) {
      return avisar(`${nomeDoDiaFrase(dia)} já está cheio no rank ${m.rank} (${uso[m.rank]}/${LIMITES[m.rank]}).`, 'erro')
    }
    await mudar(m, { data_planejada: dia, ordem: 999, adiada_vezes: 0 }, `"${m.titulo}" agendada para ${nomeDoDiaFrase(dia).toLowerCase()}.`)
  }

  const paraQuadro = (m) =>
    mudar(m, { data_planejada: null, hora_planejada: null, lembrar_em: null, adiada_vezes: 0 }, `"${m.titulo}" voltou para o Quadro.`)

  async function apagar(m) {
    if (confirmarApagar !== m.id) return setConfirmarApagar(m.id)
    setConfirmarApagar(null)
    try {
      await apagarMissaoDoMural(m.id)
      avisarTodos('missoes')
      avisar(`"${m.titulo}" apagada.`)
      await recarregar()
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  function SeletorDia({ m, rotulo = 'Outro dia…' }) {
    return (
      <SelectPixel value="" aria-label={`Agendar ${m.titulo}`} onChange={(dia) => dia && agendar(m, dia)}>
        <option value="">{rotulo}</option>
        {dados.dias.map((d) => {
          const uso = usoDe(d)
          return (
            <option key={d} value={d}>
              {dataCurta(d)} · {m.rank} {uso[m.rank]}/{LIMITES[m.rank]}
            </option>
          )
        })}
      </SelectPixel>
    )
  }

  async function concluir() {
    setSalvando(true)
    try {
      const t = totaisDosNumeros(dados.numeros)
      const resumo = {
        concluidas: t.concluidas,
        concluidasAntes: t.concluidasAntes,
        foco: t.foco,
        xp: t.xp,
        empacadas: dados.empacadas.length,
        pedidos: dados.pedidos.length,
        caixa: caixa.itens.length
      }
      const { xp, confirmado } = await revisoes.concluir(semana, foco, resumo)
      aoConcluida?.({ xp, confirmado })
      aoFechar()
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  const [chave, titulo] = PASSOS[passo]
  let corpo = null

  if (erro) {
    corpo = (
      <div className="revisao-vazio">
        <p className="msg msg-erro">{erro}</p>
        <button type="button" className="botao botao-contorno" onClick={recarregar}>
          Tentar de novo
        </button>
      </div>
    )
  } else if (!dados) {
    corpo = <p className="texto-suave">Carregando a semana…</p>
  } else if (chave === 'numeros') {
    const t = totaisDosNumeros(dados.numeros)
    corpo = (
      <>
        <div className="revisao-totais">
          <div>
            <span className="rotulo">CONCLUÍDAS</span>
            <strong>{t.concluidas}</strong>
            <Variacao agora={t.concluidas} antes={t.concluidasAntes} />
          </div>
          <div>
            <span className="rotulo">FOCO</span>
            <strong>{t.foco >= 60 ? formatarDuracao(t.foco) : '0 min'}</strong>
            <Variacao agora={minutos(t.foco)} antes={minutos(t.focoAntes)} formato={textoMin} />
          </div>
          <div>
            <span className="rotulo">XP</span>
            <strong>+{t.xp}</strong>
            <Variacao agora={t.xp} antes={t.xpAntes} />
          </div>
        </div>
        <table className="revisao-tabela">
          <thead>
            <tr>
              <th scope="col">Contexto</th>
              <th scope="col">Concluídas</th>
              <th scope="col">Foco</th>
            </tr>
          </thead>
          <tbody>
            {linhasDosNumeros(dados.numeros).map((l) => (
              <tr key={l.contexto}>
                <th scope="row">{l.contexto}</th>
                <td>
                  {l.concluidas} <Variacao agora={l.concluidas} antes={l.concluidasAntes} />
                </td>
                <td>
                  {l.foco >= 60 ? formatarDuracao(l.foco) : '-'} <Variacao agora={minutos(l.foco)} antes={minutos(l.focoAntes)} formato={textoMin} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="texto-fraco">Comparado com a semana anterior (▲ subiu, ▼ caiu; o número ao lado é o da semana anterior).</p>
      </>
    )
  } else if (chave === 'empacadas') {
    corpo = dados.empacadas.length ? (
      <>
        <p className="texto-suave">Adiadas {ADIADA_EMPACADA} vezes ou mais. Talvez estejam grandes demais ou não sejam prioridade: decida o que fazer com cada uma.</p>
        <ul className="lista revisao-lista">
          {dados.empacadas.map((m) => (
            <li key={m.id} className="revisao-item">
              <Rank rank={m.rank} />
              <div className="missao-texto">
                <div className="missao-titulo">{m.titulo}</div>
                <div className="missao-meta">
                  <span className="etiqueta etiqueta-brasa">ADIADA {m.adiada_vezes}x</span>
                  <span>{quando(m)}</span>
                  <EtiquetaPassos missao={m} />
                </div>
              </div>
              <div className="revisao-acoes">
                <button type="button" className="botao botao-contorno" onClick={() => setEditando(m)}>
                  Dividir em passos
                </button>
                <SeletorDia m={m} />
                {m.data_planejada && (
                  <button type="button" className="botao botao-contorno" onClick={() => paraQuadro(m)}>
                    Quadro
                  </button>
                )}
                <button type="button" className="botao botao-perigo" onClick={() => apagar(m)}>
                  {confirmarApagar === m.id ? 'Confirmar' : 'Apagar'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </>
    ) : (
      <p className="revisao-vazio">Nenhuma missão empacada. ✓</p>
    )
  } else if (chave === 'pedidos') {
    const porNome = {}
    for (const m of dados.pedidos) (porNome[m.pedido_por] ??= []).push(m)
    corpo = dados.pedidos.length ? (
      <div className="revisao-pedidos">
        {Object.entries(porNome).map(([nome, lista]) => (
          <section key={nome} className="revisao-grupo">
            <h3 className="rotulo">
              ↳ {nome} <span className="contador">{lista.length}</span>
            </h3>
            <ul className="lista revisao-lista">
              {lista.map((m) => (
                <li key={m.id} className="revisao-item">
                  <Rank rank={m.rank} />
                  <div className="missao-texto">
                    <div className="missao-titulo">{m.titulo}</div>
                    <div className="missao-meta">
                      <span>{quando(m)}</span>
                      <EtiquetaPrazo prazo={m.prazo} />
                      <span className="texto-fraco">pedido em {br(m.criada_em.slice(0, 10))}</span>
                    </div>
                  </div>
                  <div className="revisao-acoes">
                    {!m.data_planejada && <SeletorDia m={m} rotulo="Agendar…" />}
                    <button type="button" className="botao botao-contorno" onClick={() => setEditando(m)}>
                      Editar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    ) : (
      <p className="revisao-vazio">Nenhum pedido em aberto. ✓</p>
    )
  } else if (chave === 'caixa') {
    corpo = caixa.itens.length ? (
      <>
        <p className="texto-suave">
          {caixa.itens.length} {caixa.itens.length === 1 ? 'item anotado' : 'itens anotados'} esperando destino.
        </p>
        <ul className="lista revisao-lista">
          {caixa.itens.map((i) => (
            <li key={i.id} className="revisao-item">
              <div className="missao-texto">
                <div className="missao-titulo">{i.titulo}</div>
                <div className="missao-meta">{i.pedido_por && <span className="etiqueta etiqueta-pedido">↳ {i.pedido_por}</span>}</div>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" className="botao botao-ouro" onClick={() => setOrganizando(caixa.itens[0].id)}>
          Organizar a caixa
        </button>
      </>
    ) : (
      <p className="revisao-vazio">Caixa de entrada vazia. ✓</p>
    )
  } else if (chave === 'diario') {
    const travei = dados.diario.filter((e) => e.travei?.trim())
    corpo = (
      <>
        <p className="texto-suave">
          {dados.diario.length} {dados.diario.length === 1 ? 'dia escrito' : 'dias escritos'} no diário de bordo nesta semana.
          {travei.length ? ' Onde você travou (veja se algo se repete):' : ''}
        </p>
        {travei.length ? (
          <ul className="revisao-travei">
            {travei.map((e) => (
              <li key={e.dia}>
                <span className="rotulo">{rotuloDia(e.dia).toUpperCase()}</span>
                <p>{e.travei}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="revisao-vazio">Nenhum "onde travei" registrado nesta semana.</p>
        )}
      </>
    )
  } else if (chave === 'planejar') {
    corpo = (
      <div className="revisao-plano">
        <section className="revisao-plano-quadro" aria-label="Missões no Quadro">
          <h3 className="rotulo">
            NO QUADRO <span className="contador">{dados.quadro.length}</span>
          </h3>
          {dados.quadro.length === 0 && <p className="texto-fraco">O Quadro está vazio.</p>}
          <ul className="lista revisao-lista">
            {dados.quadro.map((m) => (
              <li
                key={m.id}
                className={`revisao-item revisao-arrastavel ${arrastando === m.id ? 'revisao-arrastando' : ''}`}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/x-missao-revisao', m.id)
                  e.dataTransfer.effectAllowed = 'move'
                  setArrastando(m.id)
                }}
                onDragEnd={() => setArrastando(null)}
              >
                <Rank rank={m.rank} />
                <div className="missao-texto">
                  <div className="missao-titulo">{m.titulo}</div>
                  <div className="missao-meta">
                    {m.contexto && <span className="contexto">{m.contexto}</span>}
                    <EtiquetaPrazo prazo={m.prazo} />
                  </div>
                </div>
                <SeletorDia m={m} rotulo="Dia…" />
              </li>
            ))}
          </ul>
        </section>
        <section className="revisao-dias" aria-label="Próximos dias">
          {dados.dias.map((d) => {
            const uso = usoDe(d)
            const doDia = dados.agenda.filter((m) => m.data_planejada === d && m.status !== 'concluida')
            return (
              <div
                key={d}
                className="revisao-dia"
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('text/x-missao-revisao')) {
                    e.preventDefault()
                    e.currentTarget.classList.add('revisao-dia-alvo')
                  }
                }}
                onDragLeave={(e) => e.currentTarget.classList.remove('revisao-dia-alvo')}
                onDrop={(e) => {
                  e.currentTarget.classList.remove('revisao-dia-alvo')
                  const id = e.dataTransfer.getData('text/x-missao-revisao')
                  const m = dados.quadro.find((x) => x.id === id)
                  if (m) agendar(m, d)
                }}
              >
                <div className="revisao-dia-topo">
                  <span className="rotulo">{dataCurta(d).toUpperCase()}</span>
                  <span className="revisao-uso">
                    {['S', 'A', 'B', 'C'].map((r) => (
                      <span key={r} className={uso[r] >= LIMITES[r] ? 'uso-cheio' : ''}>
                        {r} {uso[r]}/{LIMITES[r]}
                      </span>
                    ))}
                    <span className={nivelDaCarga(uso.min, minutosDisponiveis(d)) ? 'uso-cheio' : ''} title={textoDaCarga(uso.min, minutosDisponiveis(d))}>
                      ⏳ {formatarMin(uso.min)}/{formatarMin(minutosDisponiveis(d))}
                    </span>
                  </span>
                </div>
                <ul className="revisao-dia-lista">
                  {doDia.map((m) => (
                    <li key={m.id}>
                      <span className={`rank-mini rank-mini-${m.rank}`}>{m.emergencia ? '!' : m.recorrencia_id ? 'D' : m.rank}</span> {m.titulo}
                    </li>
                  ))}
                  {doDia.length === 0 && <li className="texto-fraco">livre</li>}
                </ul>
              </div>
            )
          })}
        </section>
      </div>
    )
  } else if (chave === 'foco') {
    corpo = (
      <>
        <label className="campo">
          <span className="rotulo">QUAL É O FOCO DA PRÓXIMA SEMANA?</span>
          <input type="text" maxLength={200} value={foco} placeholder="Ex.: terminar a tela de pedidos" onChange={(e) => setFoco(e.target.value)} autoFocus />
        </label>
        <p className="texto-suave">Uma frase só. Ela fica no topo da tela Hoje até a próxima revisão.</p>
        <div className="revisao-fim">
          <button
            type="button"
            className="botao botao-contorno"
            onClick={async () => avisar((await copiarTexto(textoDaRevisao({ semana, dados, foco }))) ? 'Resumo da semana copiado.' : 'Não consegui copiar.', 'sistema')}
          >
            Copiar resumo
          </button>
          <button type="button" className="botao botao-ouro" disabled={salvando} onClick={concluir}>
            {salvando ? 'Salvando…' : revisoes.feita ? 'Salvar revisão' : 'Concluir revisão (+15 XP)'}
          </button>
        </div>
      </>
    )
  }

  return createPortal(
    <div className="tela-revisao" role="dialog" aria-modal="true" aria-labelledby="titulo-revisao">
      <div className="revisao-caixa moldura">
        <header className="revisao-topo">
          <div>
            <span className="rotulo">
              REVISÃO DA SEMANA · {br(semana)} A {br(somarDias(semana, 6))}
            </span>
            <h2 id="titulo-revisao" className="revisao-titulo">
              {passo + 1}. {titulo}
            </h2>
          </div>
          <button type="button" className="botao-icone" onClick={aoFechar} aria-label="Fechar a revisão" title="Fechar (Esc)">
            ✕
          </button>
        </header>
        <nav className="revisao-passos" aria-label="Passos da revisão">
          {PASSOS.map(([k, nome], i) => (
            <button key={k} type="button" className={`revisao-ponto ${i === passo ? 'revisao-ponto-atual' : ''} ${i < passo ? 'revisao-ponto-feito' : ''}`} aria-current={i === passo ? 'step' : undefined} title={nome} aria-label={`${i + 1}. ${nome}`} onClick={() => setPasso(i)} />
          ))}
        </nav>
        <div className="revisao-corpo">{corpo}</div>
        <footer className="revisao-rodape">
          <button type="button" className="botao botao-contorno" disabled={passo === 0} onClick={() => setPasso((p) => p - 1)}>
            Voltar
          </button>
          <span className="texto-fraco">
            {passo + 1} de {PASSOS.length}
          </span>
          {passo < PASSOS.length - 1 ? (
            <button type="button" className="botao botao-ouro" onClick={() => setPasso((p) => p + 1)}>
              Próximo
            </button>
          ) : (
            <span />
          )}
        </footer>
      </div>
      {editando && (
        <EditarMissao
          missao={editando}
          aoFechar={() => {
            setEditando(null)
            recarregar()
          }}
          aoSalvar={async (_id, campos) => {
            const r = await salvarMissaoDoMural(editando, campos)
            if (r === true) {
              avisarTodos('missoes')
              aoMudarHoje?.()
            }
            return r
          }}
          aoExcluir={async (id) => {
            await apagarMissaoDoMural(id)
            avisarTodos('missoes')
            return true
          }}
        />
      )}
      {organizando && caixa.itens.length > 0 && (
        <OrganizarCaixa
          itens={caixa.itens}
          inicialId={organizando}
          caixa={caixa}
          avisar={avisar}
          aoMudarHoje={aoMudarHoje}
          conferirDia={async (dia, rank) => {
            const uso = dados.dias.includes(dia) ? usoDe(dia) : await usoForaDoPlano(dia)
            return cabeNoDia(rank, false, uso) ? null : `${nomeDoDiaFrase(dia)} já está cheio no rank ${rank} (${uso[rank]}/${LIMITES[rank]}).`
          }}
          aoFechar={() => {
            setOrganizando(null)
            recarregar()
          }}
        />
      )}
    </div>,
    document.body
  )
}
