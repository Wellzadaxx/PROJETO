import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PASSO,
  agoraEmMin,
  arredondar,
  blocosDe,
  camposDoHorario,
  emColunas,
  horaDeMin,
  janelaDoDia,
  sugerirHorarios
} from '../lib/agenda.js'
import { formatarMin, minutosDaMissao, minutosDisponiveis, useEstimativas } from '../lib/estimativa.js'
import { ordemDoDia } from '../lib/planejamento.js'
import { hojeISO } from '../lib/tempo.js'
import Rank from './Rank.jsx'

const PPM = 1.2 // pixels por minuto (72 px por hora)

// Visão Agenda do Hoje: lista "sem horário" + linha do tempo com blocos que dá para arrastar e esticar
export default function AgendaDia({ missoes, emAndamento, acoes, expediente, avisar, aoIniciar, aoEditar }) {
  useEstimativas()
  const hoje = hojeISO()
  const [agora, setAgora] = useState(agoraEmMin())
  const [previa, setPrevia] = useState(null) // { id, ini, fim } durante o arrasto
  const [proposta, setProposta] = useState(null) // { propostas, sobraram, titulo }
  const [salvando, setSalvando] = useState(false)
  const arrasto = useRef(null)
  const trilho = useRef(null)

  useEffect(() => {
    const id = setInterval(() => setAgora(agoraEmMin()), 30_000)
    return () => clearInterval(id)
  }, [])

  const janela = janelaDoDia(expediente, minutosDisponiveis(hoje))
  const todas = missoes.filter((m) => !m.na_caixa)
  const abertas = todas.filter((m) => m.status !== 'concluida')
  const semHora = abertas.filter((m) => !m.hora_planejada && m.id !== emAndamento?.id)
  const blocos = blocosDe(todas)

  // Missão em andamento sem horário ocupa o "agora"
  const ocupadoAgora = emAndamento && !emAndamento.hora_planejada ? { ini: agora, fim: agora + Math.max(PASSO, minutosDaMissao(emAndamento) - Math.round((emAndamento.tempo_gasto_seg ?? 0) / 60)) } : null

  const atrasadas = blocos.filter((b) => b.fim <= agora && b.missao.status !== 'concluida' && b.missao.id !== emAndamento?.id && !b.missao.recorrencia_id)

  const inicioVisto = Math.max(0, Math.floor((Math.min(janela.inicio - 60, ...blocos.map((b) => b.ini), agora - 30) / 60)) * 60)
  const fimVisto = Math.min(24 * 60, Math.ceil(Math.max(janela.fim + 60, ...blocos.map((b) => b.fim), agora + 60) / 60) * 60)
  const altura = (fimVisto - inicioVisto) * PPM
  const y = (min) => (min - inicioVisto) * PPM

  const visiveis = useMemo(() => {
    const lista = blocos.map((b) => (previa && b.missao.id === previa.id ? { ...b, ini: previa.ini, fim: previa.fim } : b))
    if (proposta) for (const p of proposta.propostas) lista.push({ missao: p.missao, ini: p.ini, fim: p.fim, proposto: true })
    return emColunas(lista.sort((a, b) => a.ini - b.ini))
  }, [blocos, previa, proposta])

  async function definirHora(m, ini, msg) {
    try {
      await acoes.salvar(m.id, camposDoHorario(m, ini, hoje))
      if (msg) avisar(msg)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  // ----- Arrastar (mover e esticar), com mouse ou dedo -----
  function comecar(e, b, tipo) {
    if (e.button !== undefined && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    arrasto.current = { tipo, b, y0: e.clientY, moveu: false }
    setPrevia({ id: b.missao.id, ini: b.ini, fim: b.fim })
  }
  function mover(e) {
    const a = arrasto.current
    if (!a) return
    const dy = (e.clientY - a.y0) / PPM
    if (Math.abs(e.clientY - a.y0) > 3) a.moveu = true
    if (a.tipo === 'mover') {
      const dur = a.b.fim - a.b.ini
      const ini = Math.max(0, Math.min(24 * 60 - dur, arredondar(a.b.ini + dy)))
      setPrevia({ id: a.b.missao.id, ini, fim: ini + dur })
    } else {
      const fim = Math.max(a.b.ini + PASSO, arredondar(a.b.fim + dy))
      setPrevia({ id: a.b.missao.id, ini: a.b.ini, fim })
    }
  }
  async function soltar() {
    const a = arrasto.current
    arrasto.current = null
    const p = previa
    setPrevia(null)
    if (a && !a.moveu && a.tipo === 'mover') return aoEditar(a.b.missao) // só um toque: abre a missão
    if (!a || !a.moveu || !p) return
    if (a.tipo === 'mover' && p.ini !== a.b.ini) await definirHora(a.b.missao, p.ini, `Agora às ${horaDeMin(p.ini)}.`)
    if (a.tipo === 'esticar' && p.fim !== a.b.fim) {
      const dur = p.fim - p.ini
      try {
        await acoes.salvar(a.b.missao.id, { estimativa_min: dur })
        avisar(`Duração: ${formatarMin(dur)}.`)
      } catch (err) {
        avisar(err.message, 'erro')
      }
    }
  }

  // Soltar um item da lista "sem horário" na linha do tempo
  function aoSoltarNoTrilho(e) {
    const id = e.dataTransfer.getData('text/x-missao-agenda')
    const m = semHora.find((x) => x.id === id)
    if (!m) return
    e.preventDefault()
    const rect = trilho.current.getBoundingClientRect()
    const ini = Math.max(0, arredondar(inicioVisto + (e.clientY - rect.top) / PPM))
    definirHora(m, ini, `Encaixada às ${horaDeMin(ini)}.`)
  }

  function ocupadosFixos(excluir = new Set()) {
    return [...blocos.filter((b) => !excluir.has(b.missao.id)).map((b) => ({ ini: b.ini, fim: b.fim })), ...(ocupadoAgora ? [ocupadoAgora] : [])]
  }

  function encaixar(m) {
    const { propostas } = sugerirHorarios({ missoes: [m], ocupados: ocupadosFixos(), janela, desde: Math.max(agora, janela.inicio) })
    if (!propostas.length) return avisar('Não sobrou espaço livre no expediente de hoje para esta missão.', 'erro')
    definirHora(m, propostas[0].ini, `Encaixada às ${horaDeMin(propostas[0].ini)}.`)
  }

  function sugerir() {
    const ordem = ordemDoDia(semHora)
    const r = sugerirHorarios({ missoes: ordem, ocupados: ocupadosFixos(), janela, desde: Math.max(agora, janela.inicio) })
    if (!r.propostas.length) return avisar(semHora.length ? 'Não há espaço livre no expediente para as missões sem horário.' : 'Todas as missões já têm horário.', 'erro')
    setProposta({ ...r, titulo: 'Sugestão de horários' })
  }

  function reorganizar() {
    const moveis = blocos.filter((b) => b.missao.status !== 'concluida' && b.missao.id !== emAndamento?.id && !b.missao.recorrencia_id).map((b) => b.missao)
    const ids = new Set(moveis.map((m) => m.id))
    const r = sugerirHorarios({ missoes: moveis, ocupados: ocupadosFixos(ids), janela, desde: agora })
    setProposta({ ...r, titulo: 'Reorganizar o resto do dia' })
  }

  async function aplicar() {
    setSalvando(true)
    try {
      for (const p of proposta.propostas) await acoes.salvar(p.missao.id, camposDoHorario(p.missao, p.ini, hoje))
      avisar(`${proposta.propostas.length} ${proposta.propostas.length === 1 ? 'horário aplicado' : 'horários aplicados'}.${proposta.sobraram.length ? ` ${proposta.sobraram.length} não couberam no expediente.` : ''}`, 'sucesso')
      setProposta(null)
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  const livreMin = Math.max(0, janela.fim - Math.max(agora, janela.inicio) - (janela.almoco && janela.almoco.fim > agora ? janela.almoco.fim - Math.max(janela.almoco.ini, agora) : 0) - blocos.filter((b) => b.missao.status !== 'concluida' && b.fim > agora).reduce((s, b) => s + (b.fim - Math.max(b.ini, agora)), 0))

  const horas = []
  for (let h = inicioVisto; h <= fimVisto; h += 60) horas.push(h)

  return (
    <section className="agenda" aria-label="Agenda do dia">
      <div className="agenda-barra">
        <span className="texto-suave">
          Expediente {horaDeMin(janela.inicio)}–{horaDeMin(janela.fim)} · livre a partir de agora: <strong>{formatarMin(livreMin)}</strong>
        </span>
        <span className="agenda-botoes">
          {atrasadas.length > 0 && (
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={reorganizar} disabled={Boolean(proposta)}>
              Reorganizar o resto do dia
            </button>
          )}
          <button type="button" className="botao botao-ouro botao-pequeno" onClick={sugerir} disabled={Boolean(proposta) || semHora.length === 0}>
            Sugerir horários
          </button>
        </span>
      </div>

      {proposta && (
        <div className="agenda-proposta" role="status">
          <span>
            <strong>{proposta.titulo}:</strong> {proposta.propostas.length} {proposta.propostas.length === 1 ? 'missão encaixada' : 'missões encaixadas'} (tracejadas)
            {proposta.sobraram.length > 0 && ` · não couberam: ${proposta.sobraram.map((m) => m.titulo).join(', ')}`}
          </span>
          <span className="agenda-botoes">
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setProposta(null)} disabled={salvando}>
              Cancelar
            </button>
            <button type="button" className="botao botao-ouro botao-pequeno" onClick={aplicar} disabled={salvando || !proposta.propostas.length}>
              {salvando ? 'Aplicando…' : 'Aplicar'}
            </button>
          </span>
        </div>
      )}

      <div className="agenda-colunas">
        <div className="agenda-sem-hora">
          <h3 className="rotulo">SEM HORÁRIO {semHora.length > 0 && <span className="contador">{semHora.length}</span>}</h3>
          {semHora.length === 0 ? (
            <p className="texto-fraco">Todas as missões abertas têm horário.</p>
          ) : (
            <ul className="lista">
              {semHora.map((m) => (
                <li
                  key={m.id}
                  className="agenda-item"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/x-missao-agenda', m.id)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                >
                  <Rank rank={m.rank} tamanho="pequeno" />
                  <span className="agenda-item-titulo" title={m.titulo}>
                    {m.titulo}
                  </span>
                  <span className="texto-fraco agenda-item-tempo">{formatarMin(minutosDaMissao(m))}</span>
                  <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => encaixar(m)} title="Colocar no próximo horário livre">
                    Encaixar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="texto-fraco agenda-dica">Arraste para a linha do tempo, ou use Encaixar. Nos blocos: arraste pelo topo para mover e pela borda de baixo para mudar a duração.</p>
        </div>

        <div className="agenda-trilho-fora">
          <div
            ref={trilho}
            className="agenda-trilho"
            style={{ height: altura }}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('text/x-missao-agenda')) e.preventDefault()
            }}
            onDrop={aoSoltarNoTrilho}
          >
            {horas.map((h) => (
              <div key={h} className="agenda-hora" style={{ top: y(h) }}>
                <span>{horaDeMin(h)}</span>
              </div>
            ))}
            <div className="agenda-expediente" style={{ top: y(janela.inicio), height: (janela.fim - janela.inicio) * PPM }} aria-hidden="true" />
            {janela.almoco && (
              <div className="agenda-almoco" style={{ top: y(janela.almoco.ini), height: (janela.almoco.fim - janela.almoco.ini) * PPM }}>
                <span>Almoço</span>
              </div>
            )}
            {agora >= inicioVisto && agora <= fimVisto && <div className="agenda-agora" style={{ top: y(agora) }} aria-label={`Agora, ${horaDeMin(agora)}`} />}
            {visiveis.map((b) => {
              const m = b.missao
              const estado = b.proposto
                ? 'agenda-bloco-proposto'
                : m.status === 'concluida'
                  ? 'agenda-bloco-feito'
                  : m.id === emAndamento?.id
                    ? 'agenda-bloco-agora'
                    : b.fim <= agora && !m.recorrencia_id
                      ? 'agenda-bloco-atrasado'
                      : ''
              const alt = Math.max(22, (b.fim - b.ini) * PPM - 2)
              return (
                <div
                  key={`${m.id}${b.proposto ? '-p' : ''}`}
                  className={`agenda-bloco ${estado} ${alt < 40 ? 'agenda-bloco-curto' : ''} ${previa?.id === m.id && !b.proposto ? 'agenda-bloco-arrastando' : ''}`}
                  style={{ top: y(b.ini) + 1, height: alt, left: `calc(${(b.col / b.cols) * 100}% + 2px)`, width: `calc(${100 / b.cols}% - 4px)` }}
                  data-missao={m.id}
                >
                  <div
                    className="agenda-bloco-cabeca"
                    onPointerDown={b.proposto || m.status === 'concluida' ? undefined : (e) => comecar(e, b, 'mover')}
                    onPointerMove={mover}
                    onPointerUp={soltar}
                    onPointerCancel={soltar}
                    title={b.proposto ? 'Proposta' : 'Arraste para mudar o horário · toque para abrir'}
                  >
                    <span className="agenda-bloco-hora">
                      {horaDeMin(b.ini)}–{horaDeMin(b.fim)}
                    </span>
                    <span className="agenda-bloco-titulo">{m.titulo}</span>
                  </div>
                  {!b.proposto && m.status !== 'concluida' && alt >= 30 && (
                    <div className="agenda-bloco-acoes">
                      {m.id !== emAndamento?.id && (
                        <button type="button" className="botao-icone" aria-label={`${m.status === 'pausada' ? 'Retomar' : 'Iniciar'} ${m.titulo}`} onClick={() => aoIniciar(m)}>
                          ▶
                        </button>
                      )}
                      <button type="button" className="botao-icone" aria-label={`Editar ${m.titulo}`} onClick={() => aoEditar(m)}>
                        ✎
                      </button>
                      <button type="button" className="botao-icone" aria-label={`Tirar ${m.titulo} do horário`} onClick={() => definirHora(m, null, 'Voltou para "sem horário".')}>
                        ✕
                      </button>
                    </div>
                  )}
                  {!b.proposto && m.status !== 'concluida' && (
                    <div className="agenda-bloco-esticar" onPointerDown={(e) => comecar(e, b, 'esticar')} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} title="Arraste para mudar a duração" aria-hidden="true" />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
