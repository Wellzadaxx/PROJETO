import { useEffect, useMemo, useRef, useState } from 'react'
import { DIAS_SEMANA, descreverDias } from '../lib/contextos.js'
import { EQUIPAMENTOS, MUSCULOS, filtrarExercicios, formatarNumero, useExercicios } from '../lib/academia.js'
import { buscarHistorico, estadoDeload, sugestaoPara, useEvolucao, usePreferenciasAcademia, useRotina, useSessaoTreino, useUltimosTreinos, volumeDe } from '../lib/treino.js'
import { METODOS, OPCOES_SALTO, SALTOS_PADRAO, saltoDe, textoSugestao } from '../lib/progressao.js'
import { gravarCache, lerCache } from '../lib/offline.js'
import { avisarTodos } from '../lib/canal.js'
import { dataCurta } from '../lib/tempo.js'
import AssistenteTreino from './AssistenteTreino.jsx'
import { Evolucao, SeriesSemana } from './TreinoPaineis.jsx'
import { formatarDuracao } from '../lib/tempo.js'

const LETRAS = 'ABCDEFGHIJ'
const DESCANSOS = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300]
const doisDigitos = (n) => String(n).padStart(2, '0')
const kg = (n) => `${formatarNumero(n, 2)} kg`
const relogio = (seg) => `${Math.floor(seg / 60)}:${doisDigitos(Math.max(0, seg) % 60)}`

function useAgora(ativo = true, passoMs = 1000) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!ativo) return
    const t = setInterval(() => setAgora(Date.now()), passoMs)
    return () => clearInterval(t)
  }, [ativo, passoMs])
  return agora
}

function bipe() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.value = 0.15
    o.connect(g)
    g.connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.25)
  } catch {
    // sem áudio
  }
}

// ---------- Escolher exercício da biblioteca ----------
function EscolherExercicio({ aoEscolher, aoFechar, jaNoDia, titulo = 'Adicionar exercício', musculoInicial = null }) {
  const { exercicios } = useExercicios()
  const [texto, setTexto] = useState('')
  const [musculo, setMusculo] = useState(musculoInicial)
  const lista = useMemo(() => filtrarExercicios(exercicios, { texto, musculo }).slice(0, 60), [exercicios, texto, musculo])
  return (
    <div className="escolher-exercicio" role="dialog" aria-label="Escolher exercício">
      <div className="escolher-topo">
        <strong>{titulo}</strong>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={aoFechar}>
          ✕
        </button>
      </div>
      <input type="search" className="campo-busca" placeholder="Buscar exercício" aria-label="Buscar exercício para a rotina" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
      <div className="filtro-linha" role="group" aria-label="Músculo">
        {MUSCULOS.map((m) => (
          <button key={m} type="button" className={`filtro filtro-pequeno ${musculo === m ? 'filtro-ativo' : ''}`} aria-pressed={musculo === m} onClick={() => setMusculo(musculo === m ? null : m)}>
            {m}
          </button>
        ))}
      </div>
      <ul className="lista escolher-lista">
        {lista.map((e) => (
          <li key={e.id}>
            <button type="button" className="escolher-opcao" onClick={() => aoEscolher(e)}>
              <span>
                {e.nome}
                {jaNoDia.includes(e.id) && <span className="texto-fraco"> · já está neste dia</span>}
              </span>
              <span className="texto-fraco">
                {e.musculo} · {e.equipamento}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Editor da rotina ----------
function EditorDia({ dia, i, total, acoes, avisar, tentar, prefs, acoesPrefs }) {
  const [nome, setNome] = useState(dia.nome)
  const [escolhendo, setEscolhendo] = useState(false)
  const alternarDia = (v) => {
    const dias = dia.dias_semana.includes(v) ? dia.dias_semana.filter((d) => d !== v) : [...dia.dias_semana, v].sort()
    tentar(() => acoes.atualizarDia(dia.id, { dias_semana: dias }))
  }
  return (
    <section className="painel editor-dia" aria-label={`Dia ${dia.nome}`}>
      <div className="editor-dia-topo">
        <label className="campo editor-dia-nome">
          <span className="rotulo">NOME DO DIA</span>
          <input type="text" maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => nome.trim() && nome.trim() !== dia.nome && tentar(() => acoes.atualizarDia(dia.id, { nome: nome.trim() }))} />
        </label>
        <div className="editor-dia-botoes">
          <button type="button" className="botao-icone" aria-label="Subir dia" disabled={i === 0} onClick={() => tentar(() => acoes.moverDia(dia.id, -1))}>
            ↑
          </button>
          <button type="button" className="botao-icone" aria-label="Descer dia" disabled={i === total - 1} onClick={() => tentar(() => acoes.moverDia(dia.id, 1))}>
            ↓
          </button>
          <button
            type="button"
            className="botao-icone"
            aria-label={`Apagar ${dia.nome}`}
            onClick={() => {
              if (window.confirm(`Apagar o dia "${dia.nome}" e os exercícios dele? Os treinos já feitos continuam no histórico.`)) tentar(() => acoes.apagarDia(dia.id))
            }}
          >
            ✕
          </button>
        </div>
      </div>
      <div className="dias-semana" role="group" aria-label="Dias da semana">
        <span className="rotulo">DIAS:</span>
        {DIAS_SEMANA.map((d) => (
          <button key={d.valor} type="button" className={`dia-semana ${dia.dias_semana.includes(d.valor) ? 'dia-semana-ativo' : ''}`} aria-pressed={dia.dias_semana.includes(d.valor)} aria-label={d.nome} title={d.nome} onClick={() => alternarDia(d.valor)}>
            {d.nome.slice(0, 3)}
          </button>
        ))}
      </div>
      {dia.exercicios.length === 0 && <p className="texto-fraco">Nenhum exercício ainda.</p>}
      <ol className="editor-exercicios">
        {dia.exercicios.map((e, k) => (
          <li key={e.id} className="editor-exercicio">
            <div className="editor-exercicio-topo">
              <strong>{e.exercicio?.nome}</strong>
              <span className="editor-dia-botoes">
                <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Subir ${e.exercicio?.nome}`} disabled={k === 0} onClick={() => tentar(() => acoes.moverExercicio(dia.id, e.id, -1))}>
                  ↑
                </button>
                <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Descer ${e.exercicio?.nome}`} disabled={k === dia.exercicios.length - 1} onClick={() => tentar(() => acoes.moverExercicio(dia.id, e.id, 1))}>
                  ↓
                </button>
                <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Tirar ${e.exercicio?.nome}`} onClick={() => tentar(() => acoes.removerExercicio(e.id))}>
                  ✕
                </button>
              </span>
            </div>
            <div className="editor-exercicio-campos">
              <label>
                <span className="rotulo">SÉRIES</span>
                <select value={e.series} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { series: Number(ev.target.value) }))}>
                  {Array.from({ length: 10 }, (_, n) => n + 1).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="rotulo">REPS</span>
                <span className="faixa-reps">
                  <select aria-label="Mínimo de repetições" value={e.reps_min} onChange={(ev) => {
                      const v = Number(ev.target.value)
                      tentar(() => acoes.atualizarExercicio(e.id, v > e.reps_max ? { reps_min: v, reps_max: v } : { reps_min: v }))
                    }}>
                    {Array.from({ length: 30 }, (_, n) => n + 1).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                  –
                  <select aria-label="Máximo de repetições" value={e.reps_max} onChange={(ev) => {
                      const v = Number(ev.target.value)
                      tentar(() => acoes.atualizarExercicio(e.id, v < e.reps_min ? { reps_max: v, reps_min: v } : { reps_max: v }))
                    }}>
                    {Array.from({ length: 30 }, (_, n) => n + 1).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </span>
              </label>
              <label>
                <span className="rotulo">RIR</span>
                <select value={e.rir_alvo ?? ''} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { rir_alvo: ev.target.value === '' ? null : Number(ev.target.value) }))}>
                  <option value="">–</option>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="rotulo">PROGRESSÃO</span>
                <select value={e.metodo ?? 'dupla'} title={METODOS.find((m) => m.id === (e.metodo ?? 'dupla'))?.descricao} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { metodo: ev.target.value }))}>
                  {METODOS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="rotulo">SALTO</span>
                <select
                  value={prefs.exercicios[e.exercicio_id]?.salto_kg ?? ''}
                  onChange={(ev) => tentar(() => acoesPrefs.salvarSaltoExercicio(e.exercicio_id, ev.target.value === '' ? null : Number(ev.target.value)))}
                >
                  <option value="">Padrão ({formatarNumero(saltoDe(e.exercicio, prefs.academia, null), 2)} kg)</option>
                  {OPCOES_SALTO.map((n) => (
                    <option key={n} value={n}>
                      {formatarNumero(n, 2)} kg
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="rotulo">DESCANSO</span>
                <select value={e.descanso_s} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { descanso_s: Number(ev.target.value) }))}>
                  {[...new Set([...DESCANSOS, e.descanso_s])].sort((a, b) => a - b).map((n) => (
                    <option key={n} value={n}>
                      {relogio(n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </li>
        ))}
      </ol>
      {escolhendo ? (
        <EscolherExercicio
          jaNoDia={dia.exercicios.map((e) => e.exercicio_id)}
          aoFechar={() => setEscolhendo(false)}
          aoEscolher={(ex) =>
            tentar(async () => {
              await acoes.adicionarExercicio(dia.id, ex)
              avisar(`${ex.nome} adicionado.`)
            })
          }
        />
      ) : (
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEscolhendo(true)}>
          + Exercício
        </button>
      )}
    </section>
  )
}

// Saltos de peso por equipamento (padrão do app, mudável)
function PesosAcademia({ prefs, acoesPrefs, tentar }) {
  const equipamentos = EQUIPAMENTOS.filter((e) => SALTOS_PADRAO[e] > 0)
  return (
    <section className="painel pesos-academia" aria-labelledby="titulo-pesos-academia">
      <h2 id="titulo-pesos-academia" className="painel-titulo">
        PESOS DA ACADEMIA
      </h2>
      <p className="texto-fraco painel-nota">De quanto em quanto o peso sobe em cada equipamento. Cada exercício pode ter o seu salto (campo Salto acima), e no treino o botão "Não tenho esse peso" corrige um peso que falta.</p>
      <div className="pesos-academia-campos">
        {equipamentos.map((eq) => (
          <label key={eq}>
            <span className="rotulo">{eq.toUpperCase()}</span>
            <select value={prefs.academia.saltos?.[eq] ?? ''} onChange={(ev) => tentar(() => acoesPrefs.salvarSaltoEquipamento(eq, ev.target.value === '' ? null : Number(ev.target.value)))}>
              <option value="">Padrão ({formatarNumero(SALTOS_PADRAO[eq], 2)} kg)</option>
              {OPCOES_SALTO.filter((n) => n > 0).map((n) => (
                <option key={n} value={n}>
                  {formatarNumero(n, 2)} kg
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </section>
  )
}

function EditorRotina({ rotina, acoes, avisar, aoFechar, prefs, acoesPrefs }) {
  const [nome, setNome] = useState(rotina.nome)
  const [ocupado, setOcupado] = useState(false)
  const tentar = async (fn) => {
    setOcupado(true)
    try {
      await fn()
    } catch (e) {
      avisar(navigator.onLine ? e.message : 'Editar a rotina precisa de internet.', 'erro')
    } finally {
      setOcupado(false)
    }
  }
  return (
    <div className={`editor-rotina ${ocupado ? 'ocupado' : ''}`}>
      <div className="editor-rotina-topo">
        <label className="campo">
          <span className="rotulo">NOME DA ROTINA</span>
          <input type="text" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => tentar(() => acoes.renomearRotina(nome))} />
        </label>
        <button type="button" className="botao botao-ouro" onClick={aoFechar}>
          Concluir edição
        </button>
      </div>
      <p className="texto-fraco painel-nota">Cada dia que tiver dias da semana marcados vira a missão "Treino: nome do dia" no Hoje, nesses dias.</p>
      {rotina.dias.map((d, i) => (
        <EditorDia key={d.id} dia={d} i={i} total={rotina.dias.length} acoes={acoes} avisar={avisar} tentar={tentar} prefs={prefs} acoesPrefs={acoesPrefs} />
      ))}
      <button type="button" className="botao botao-contorno" onClick={() => tentar(() => acoes.criarDia(`Treino ${LETRAS[rotina.dias.length] ?? rotina.dias.length + 1}`))}>
        + Dia de treino
      </button>
      <PesosAcademia prefs={prefs} acoesPrefs={acoesPrefs} tentar={tentar} />
    </div>
  )
}

// ---------- Tela do treino em andamento ----------
function BarraDescanso({ descanso, aoAjustar }) {
  const agora = useAgora(Boolean(descanso), 250)
  const avisado = useRef(null)
  const resta = descanso ? Math.ceil((descanso.fim - agora) / 1000) : 0
  useEffect(() => {
    if (!descanso || resta > 0 || avisado.current === descanso.fim) return
    avisado.current = descanso.fim
    navigator.vibrate?.([200, 100, 200])
    bipe()
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Descanso acabou', { body: `Próxima série de ${descanso.exercicio}`, tag: 'descanso' })
      } catch {
        // alguns navegadores só notificam pelo service worker
      }
    }
  }, [descanso, resta])
  if (!descanso) return null
  const acabou = resta <= 0
  return (
    <div className={`barra-descanso ${acabou ? 'barra-descanso-fim' : ''}`} role="timer" aria-live="polite">
      <div className="barra-descanso-progresso" style={{ width: `${acabou ? 100 : Math.min(100, ((descanso.total - resta) / descanso.total) * 100)}%` }} />
      <span className="barra-descanso-texto">{acabou ? 'Descanso acabou: próxima série!' : `Descanso ${relogio(resta)}`}</span>
      {!acabou && (
        <>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoAjustar(-15)}>
            −15s
          </button>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoAjustar(15)}>
            +15s
          </button>
        </>
      )}
      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoAjustar(null)}>
        {acabou ? 'Fechar' : 'Pular'}
      </button>
    </div>
  )
}

const textoUltima = (h) => {
  const s = h?.ultima?.series
  if (!s?.length) return null
  const pesos = [...new Set(s.map((x) => Number(x.peso)))]
  if (pesos.length === 1) return `${formatarNumero(pesos[0], 2)} kg × ${s.map((x) => x.reps).join(', ')}`
  return s.map((x) => `${formatarNumero(Number(x.peso), 2)}×${x.reps}`).join(', ')
}

// "Não tenho esse peso": digita o peso que existe e a sugestão segue a partir dele
function TrocarPeso({ sugerido, aoUsar, aoCancelar }) {
  const [valor, setValor] = useState('')
  return (
    <form
      className="trocar-peso"
      onSubmit={(ev) => {
        ev.preventDefault()
        const n = Number(valor.replace(',', '.'))
        if (!(n > 0 && n <= 1000)) return
        aoUsar(Math.round(n * 100) / 100)
      }}
    >
      <label className="campo">
        <span className="rotulo">SEM {kg(sugerido).toUpperCase()}: PESO MAIS PERTO QUE VOCÊ TEM</span>
        <input type="text" inputMode="decimal" autoFocus aria-label="Peso que você tem" value={valor} onChange={(e) => setValor(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="kg" />
      </label>
      <button type="submit" className="botao botao-ouro botao-pequeno">
        Usar
      </button>
      <button type="button" className="botao botao-contorno botao-pequeno" onClick={aoCancelar}>
        Cancelar
      </button>
    </form>
  )
}

const TOAST_RECORDE = {
  peso: (r) => `🏆 Recorde de carga em ${r.nome}: ${kg(r.peso)}!`,
  e1rm: (r) => `🏆 Recorde em ${r.nome}: melhor série até hoje (${kg(r.peso)} × ${r.reps}).`,
  reps: (r) => `🏆 Recorde de reps em ${r.nome}: ${r.reps} reps com ${kg(r.peso)}!`
}

function SessaoTreino({ treino, avisar, aoTerminar, aoTrocarNaRotina }) {
  const { sessao } = treino
  const agora = useAgora(true, 1000)
  const [aberto, setAberto] = useState(() => Math.max(0, sessao.exercicios.findIndex((e) => e.linhas.some((l) => !l.feita && !l.aquecimento))))
  const [ocupado, setOcupado] = useState(false)
  const [trocandoPeso, setTrocandoPeso] = useState(null)
  const [trocandoEx, setTrocandoEx] = useState(null)
  const decorrido = Math.round((agora - new Date(sessao.iniciado_em).getTime()) / 1000)
  const trabalho = (e) => e.linhas.filter((l) => !l.aquecimento)
  const feitas = sessao.exercicios.reduce((t, e) => t + trabalho(e).filter((l) => l.feita).length, 0)
  const totalSeries = sessao.exercicios.reduce((t, e) => t + trabalho(e).length, 0)

  const marcar = async (i, j) => {
    try {
      const r = await treino.marcar(i, j)
      if (r.recorde) avisar(TOAST_RECORDE[r.recorde](r), 'sucesso')
      // Terminou as séries deste exercício: abre o próximo
      if (r.completo && i + 1 < sessao.exercicios.length) setAberto(i + 1)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const finalizar = async () => {
    const pendentes = totalSeries - feitas
    if (pendentes > 0 && !window.confirm(`Ainda tem ${pendentes} ${pendentes === 1 ? 'série' : 'séries'} sem marcar. Finalizar assim mesmo?`)) return
    setOcupado(true)
    try {
      const resumo = await treino.finalizar()
      aoTerminar(resumo)
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="sessao-treino">
      <div className="sessao-topo">
        <div>
          <h2 className="sessao-nome">
            {sessao.nome}
            {sessao.deload && <span className="etiqueta etiqueta-azul">DELOAD</span>}
          </h2>
          <span className="texto-fraco">
            {relogio(decorrido)} · {feitas}/{totalSeries} séries
          </span>
        </div>
        <div className="sessao-botoes">
          <button
            type="button"
            className="botao botao-contorno botao-pequeno"
            onClick={async () => {
              if (!window.confirm('Descartar este treino? As séries marcadas serão apagadas e nada conta como feito.')) return
              await treino.descartar()
              aoTerminar(null)
            }}
          >
            Descartar
          </button>
          <button type="button" className="botao botao-ouro" disabled={ocupado} onClick={finalizar}>
            {ocupado ? 'Salvando…' : 'Finalizar treino'}
          </button>
        </div>
      </div>
      <ol className="sessao-exercicios">
        {sessao.exercicios.map((e, i) => {
          const h = sessao.historico?.[e.exercicio_id]
          const ultima = textoUltima(h)
          const completo = trabalho(e).every((l) => l.feita)
          const algumaFeita = e.linhas.some((l) => l.feita)
          const temAquecimento = e.linhas.some((l) => l.aquecimento)
          const pesoTrabalho = Number(String(trabalho(e)[0]?.peso ?? '').replace(',', '.')) || 0
          const sug = e.sugestao
          let nTrabalho = 0
          let nAquec = 0
          return (
            <li key={e.exercicio_id + i} className={`sessao-exercicio ${aberto === i ? 'sessao-exercicio-aberto' : ''} ${completo ? 'sessao-exercicio-completo' : ''}`}>
              <button type="button" className="sessao-exercicio-cabeca" aria-expanded={aberto === i} onClick={() => setAberto(aberto === i ? -1 : i)}>
                <span className="sessao-exercicio-nome">
                  {completo ? '✓ ' : ''}
                  {e.nome}
                </span>
                <span className="texto-fraco">
                  {trabalho(e).filter((l) => l.feita).length}/{trabalho(e).length}
                </span>
              </button>
              {aberto === i && (
                <div className="sessao-exercicio-corpo">
                  <p className="sessao-meta">
                    Meta: {e.series} × {e.reps_min === e.reps_max ? e.reps_min : `${e.reps_min}–${e.reps_max}`}
                    {e.rir_alvo != null ? ` · RIR ${e.rir_alvo}` : ''} · descanso {relogio(e.descanso_s)}
                  </p>
                  <p className="sessao-ultima">{ultima ? <>Última vez: {ultima}</> : 'Primeira vez neste exercício: escolha um peso confortável.'}</p>
                  {sug && (
                    <div className="sessao-sugestao">
                      <p className="sessao-hoje">
                        Hoje: <strong>{textoSugestao(sug)}</strong>
                        {sug.trocadoDe != null && <span className="texto-fraco"> (sem {kg(sug.trocadoDe)})</span>}
                      </p>
                      <p className="texto-fraco sessao-motivo">{sug.motivo}</p>
                    </div>
                  )}
                  {sug?.estagnado && (
                    <p className="msg msg-aviso sessao-estagnado">
                      {sug.semAvanco} treinos sem avanço neste exercício: vale trocar a variação ou fazer uma semana de deload.
                    </p>
                  )}
                  {h?.max_peso != null && (
                    <p className="texto-fraco sessao-recorde">
                      Recorde: {kg(h.max_peso)} · melhor 1RM estimado {formatarNumero(h.max_e1rm, 1)} kg
                    </p>
                  )}
                  {trocandoPeso === i && sug && (
                    <TrocarPeso
                      sugerido={sug.trocadoDe ?? sug.peso}
                      aoCancelar={() => setTrocandoPeso(null)}
                      aoUsar={async (n) => {
                        setTrocandoPeso(null)
                        await treino.trocarPeso(i, n)
                        avisar(`Anotado: no lugar de ${kg(sug.trocadoDe ?? sug.peso)} você usa ${kg(n)}. As próximas sugestões seguem daí.`)
                      }}
                    />
                  )}
                  <table className="tabela-series">
                    <thead>
                      <tr>
                        <th>SÉRIE</th>
                        <th>KG</th>
                        <th>REPS</th>
                        <th>RIR</th>
                        <th aria-label="Feita" />
                      </tr>
                    </thead>
                    <tbody>
                      {e.linhas.map((l, j) => {
                        const n = l.aquecimento ? ++nAquec : ++nTrabalho
                        const nome = l.aquecimento ? `aquecimento ${n}` : `série ${n}`
                        const da = l.aquecimento ? 'do' : 'da'
                        return (
                          <tr key={l.id} className={`${l.feita ? 'serie-feita' : ''} ${l.aquecimento ? 'serie-aquecimento' : ''}`}>
                            <td>
                              {l.aquecimento ? <span title="Aquecimento">AQ</span> : n}
                              {l.recorde && (
                                <span className="serie-recorde" title="Recorde">
                                  {' '}
                                  🏆
                                </span>
                              )}
                            </td>
                            <td>
                              <input type="text" inputMode="decimal" aria-label={`Peso ${da} ${nome} de ${e.nome}`} value={l.peso} disabled={l.feita} placeholder="0" onChange={(ev) => treino.mudarLinha(i, j, { peso: ev.target.value.replace(/[^\d.,]/g, '') })} />
                            </td>
                            <td>
                              <input type="text" inputMode="numeric" aria-label={`Repetições ${da} ${nome} de ${e.nome}`} value={l.reps} disabled={l.feita} placeholder={String(e.reps_max)} onChange={(ev) => treino.mudarLinha(i, j, { reps: ev.target.value.replace(/\D/g, '') })} />
                            </td>
                            <td>
                              {!l.aquecimento && (
                                <select aria-label={`RIR da ${nome} de ${e.nome}`} value={l.rir} disabled={l.feita} onChange={(ev) => treino.mudarLinha(i, j, { rir: ev.target.value })}>
                                  <option value="">–</option>
                                  {[0, 1, 2, 3, 4, 5].map((k) => (
                                    <option key={k}>{k}</option>
                                  ))}
                                </select>
                              )}
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`botao-serie ${l.feita ? 'botao-serie-feita' : ''}`}
                                aria-label={l.feita ? `Desmarcar ${nome} de ${e.nome}` : `Marcar ${nome} de ${e.nome} como feita`}
                                aria-pressed={l.feita}
                                onClick={() => (l.feita ? treino.desmarcar(i, j).catch((er) => avisar(er.message, 'erro')) : marcar(i, j))}
                              >
                                ✓
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  <div className="sessao-series-botoes">
                    <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => treino.adicionarSerie(i)}>
                      + Série
                    </button>
                    <button type="button" className="botao botao-contorno botao-pequeno" disabled={trabalho(e).length <= 1 || e.linhas.at(-1).feita} onClick={() => treino.removerSerie(i)}>
                      − Série
                    </button>
                    {!temAquecimento && pesoTrabalho > 0 && e.salto !== undefined && (
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => treino.adicionarAquecimento(i)}>
                        + Aquecimento
                      </button>
                    )}
                    {sug && sug.peso > 0 && trocandoPeso !== i && trabalho(e).some((l) => !l.feita) && (
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setTrocandoPeso(i)}>
                        Não tenho esse peso
                      </button>
                    )}
                    {!algumaFeita && (
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setTrocandoEx(i)}>
                        Trocar exercício
                      </button>
                    )}
                  </div>
                  {trocandoEx === i && (
                    <EscolherExercicio
                      titulo={`Trocar ${e.nome}`}
                      musculoInicial={e.musculo || null}
                      jaNoDia={sessao.exercicios.map((x) => x.exercicio_id)}
                      aoFechar={() => setTrocandoEx(null)}
                      aoEscolher={async (novo) => {
                        setTrocandoEx(null)
                        await treino.trocarExercicio(i, novo)
                        if (e.re_id && window.confirm(`Trocar ${e.nome} por ${novo.nome} também na rotina, para os próximos treinos?`)) aoTrocarNaRotina(e.re_id, novo)
                      }}
                    />
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <BarraDescanso descanso={sessao.descanso} aoAjustar={treino.ajustarDescanso} />
    </div>
  )
}

// ---------- Aba Treino ----------
// Histórico de todos os exercícios da rotina (para a sugestão nos cartões, estagnação e deload)
function useHistoricoRotina(rotina) {
  const [historico, setHistorico] = useState(() => lerCache('historico-exercicios', {}) ?? {})
  const ids = useMemo(() => [...new Set((rotina?.dias ?? []).flatMap((d) => d.exercicios.map((e) => e.exercicio_id)))], [rotina])
  const chave = ids.join(',')
  const carregar = async () => {
    if (!ids.length) return
    const h = await buscarHistorico(ids)
    if (!h) return
    setHistorico((atual) => {
      const novo = { ...atual, ...h }
      gravarCache('historico-exercicios', novo)
      return novo
    })
  }
  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return { historico, carregar }
}

// ---------- Aba Treino ----------
export default function Treino({ avisar, aoTreinoConcluido }) {
  const { rotina, carregando, erro, acoes } = useRotina()
  const treino = useSessaoTreino()
  const { treinos, carregar: carregarUltimos } = useUltimosTreinos()
  const { prefs, acoes: acoesPrefs } = usePreferenciasAcademia()
  const { pontos, carregar: carregarEvolucao } = useEvolucao()
  const { historico, carregar: carregarHistorico } = useHistoricoRotina(rotina)
  const { exercicios } = useExercicios()
  const porId = useMemo(() => Object.fromEntries(exercicios.map((e) => [e.id, e])), [exercicios])
  const [editando, setEditando] = useState(false)
  const [assistente, setAssistente] = useState(false)
  const [nomeNova, setNomeNova] = useState('Minha rotina')
  const [resumo, setResumo] = useState(null)
  const [iniciando, setIniciando] = useState(false)
  const hojeDow = new Date().getDay()

  // Sugestão do próximo treino de cada exercício da rotina
  const sugestoes = useMemo(() => {
    const r = {}
    for (const d of rotina?.dias ?? []) for (const e of d.exercicios) r[e.id] = sugestaoPara(e, historico[e.exercicio_id], prefs).sugestao
    return r
  }, [rotina, historico, prefs])
  const estagnados = useMemo(() => {
    const vistos = new Set()
    for (const d of rotina?.dias ?? []) for (const e of d.exercicios) if (sugestoes[e.id]?.estagnado) vistos.add(e.exercicio_id)
    return vistos.size
  }, [rotina, sugestoes])
  const deload = estadoDeload(rotina, estagnados)

  const tentar = async (fn, sucesso) => {
    try {
      await fn()
      if (sucesso) avisar(sucesso)
    } catch (e) {
      avisar(navigator.onLine ? e.message : 'Isso precisa de internet.', 'erro')
    }
  }

  const comecar = async (dia) => {
    if (!dia.exercicios.length) {
      avisar('Este dia ainda não tem exercícios. Edite a rotina primeiro.', 'erro')
      return
    }
    setIniciando(true)
    try {
      setResumo(null)
      await treino.iniciar(dia, { deload: estadoDeload(rotina, 0).emDeload })
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setIniciando(false)
    }
  }

  // Vindo do botão "Treinar" de uma missão do Hoje: começa o treino daquele dia
  useEffect(() => {
    const diaId = sessionStorage.getItem('dm-treino-iniciar')
    if (!diaId || !rotina || treino.sessao) return
    sessionStorage.removeItem('dm-treino-iniciar')
    const dia = rotina.dias.find((d) => d.id === diaId)
    if (dia) comecar(dia)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rotina])

  if (treino.sessao)
    return (
      <SessaoTreino
        treino={treino}
        avisar={avisar}
        aoTrocarNaRotina={(id, ex) => tentar(() => acoes.trocarExercicio(id, ex), `${ex.nome} entrou na rotina.`)}
        aoTerminar={(r) => {
          setResumo(r)
          if (r) {
            avisar(r.xp != null ? `Treino concluído! +${r.xp} XP em Vigor${r.xpRecordes ? ` (${r.xpRecordes} de bônus pelos recordes)` : ''}.` : 'Treino concluído! Vai sincronizar quando a internet voltar.', 'sucesso')
            aoTreinoConcluido?.()
            avisarTodos('missoes')
            carregarUltimos()
            carregarEvolucao()
            carregarHistorico()
          }
        }}
      />
    )

  if (carregando && !rotina) return <p className="texto-fraco">Carregando a rotina…</p>
  if (erro && !rotina)
    return (
      <p className="msg msg-erro" role="alert">
        Não consegui carregar a rotina: {erro}
      </p>
    )

  if (assistente)
    return (
      <AssistenteTreino
        exercicios={exercicios}
        rotinaAtual={rotina}
        aoCancelar={() => setAssistente(false)}
        aoSalvar={async (rascunho) => {
          try {
            await acoes.criarRotinaCompleta(rascunho)
            setAssistente(false)
            avisar('Rotina salva! Os treinos aparecem no Hoje nos dias marcados.', 'sucesso')
          } catch (e) {
            avisar(navigator.onLine ? e.message : 'Salvar a rotina precisa de internet.', 'erro')
          }
        }}
      />
    )

  if (!rotina)
    return (
      <section className="painel treino-vazio">
        <h2 className="painel-titulo">MONTE SUA ROTINA</h2>
        <p className="texto-suave">Responda 5 perguntas e o assistente monta um rascunho para você ajustar, ou monte à mão: crie a rotina, adicione os dias (ex.: Superior A, Inferior A) e escolha os exercícios da biblioteca.</p>
        <button type="button" className="botao botao-ouro" onClick={() => setAssistente(true)}>
          Montar com o assistente
        </button>
        <form
          className="linha-campos"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              await acoes.criarRotina(nomeNova)
              setEditando(true)
            } catch (er) {
              avisar(navigator.onLine ? er.message : 'Criar a rotina precisa de internet.', 'erro')
            }
          }}
        >
          <label className="campo">
            <span className="rotulo">OU À MÃO: NOME DA ROTINA</span>
            <input type="text" maxLength={60} value={nomeNova} onChange={(e) => setNomeNova(e.target.value)} />
          </label>
          <button type="submit" className="botao botao-contorno">
            Criar rotina
          </button>
        </form>
      </section>
    )

  if (editando) return <EditorRotina rotina={rotina} acoes={acoes} avisar={avisar} prefs={prefs} acoesPrefs={acoesPrefs} aoFechar={() => setEditando(false)} />

  const deHoje = rotina.dias.filter((d) => d.dias_semana.includes(hojeDow))
  return (
    <div className="treino-visao">
      {resumo && (
        <section className="painel treino-resumo" aria-label="Resumo do treino">
          <h2 className="painel-titulo">TREINO CONCLUÍDO</h2>
          <p>
            <strong>{resumo.nome}</strong> · {formatarDuracao(resumo.duracao_s)} · {resumo.series} séries · {formatarNumero(resumo.volume)} kg levantados
            {resumo.xp != null ? ` · +${resumo.xp} XP${resumo.xpRecordes ? ` (+${resumo.xpRecordes} de recordes)` : ''}` : ''}
          </p>
          {resumo.recordes.length > 0 && <p className="texto-ouro">🏆 Recordes: {resumo.recordes.join(' · ')}</p>}
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setResumo(null)}>
            Fechar
          </button>
        </section>
      )}
      {deload.emDeload && (
        <section className="painel painel-deload" aria-label="Semana de deload">
          <h2 className="painel-titulo">SEMANA DE DELOAD</h2>
          <p className="texto-suave">Até {dataCurta(deload.ate)}: metade das séries com a mesma carga, para recuperar. Esses treinos não contam para a progressão.</p>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => tentar(() => acoes.encerrarDeload(), 'Deload encerrado.')}>
            Encerrar deload
          </button>
        </section>
      )}
      {deload.propor && (
        <section className="painel painel-deload" aria-label="Proposta de deload">
          <h2 className="painel-titulo">HORA DE UM DELOAD?</h2>
          <p className="texto-suave">{deload.motivo} Uma semana com metade das séries e a mesma carga ajuda a recuperar e voltar a progredir.</p>
          <div className="linha-botoes">
            <button type="button" className="botao botao-ouro botao-pequeno" onClick={() => tentar(() => acoes.aceitarDeload(), 'Semana de deload começou.')}>
              Fazer deload esta semana
            </button>
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => tentar(() => acoes.adiarDeload(), 'Deload adiado por uma semana.')}>
              Adiar 1 semana
            </button>
          </div>
        </section>
      )}
      <div className="treino-cabecalho">
        <h2 className="treino-rotina-nome">{rotina.nome}</h2>
        <div className="linha-botoes">
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setAssistente(true)}>
            Montar com o assistente
          </button>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando(true)}>
            Editar rotina
          </button>
        </div>
      </div>
      {rotina.dias.length === 0 && (
        <p className="texto-suave">
          A rotina ainda não tem dias.{' '}
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando(true)}>
            Adicionar dias
          </button>
        </p>
      )}
      <ul className="lista dias-treino">
        {rotina.dias.map((d) => (
          <li key={d.id} className={`painel dia-treino ${deHoje.includes(d) ? 'dia-treino-hoje' : ''}`}>
            <div className="dia-treino-topo">
              <div>
                <strong className="dia-treino-nome">{d.nome}</strong>
                {deHoje.includes(d) && <span className="etiqueta etiqueta-ouro">HOJE</span>}
                <div className="texto-fraco">{d.dias_semana.length ? descreverDias(d.dias_semana) : 'sem dia fixo'}</div>
              </div>
              <button type="button" className={`botao ${deHoje.includes(d) ? 'botao-ouro' : 'botao-contorno'}`} disabled={iniciando} onClick={() => comecar(d)}>
                Começar
              </button>
            </div>
            {d.exercicios.length > 0 ? (
              <ol className="dia-treino-exercicios">
                {d.exercicios.map((e) => {
                  const sug = sugestoes[e.id]
                  return (
                    <li key={e.id}>
                      {e.exercicio?.nome} <span className="texto-fraco">· {e.series} × {e.reps_min === e.reps_max ? e.reps_min : `${e.reps_min}–${e.reps_max}`}</span>
                      {sug && !deload.emDeload && (
                        <span className={`dia-treino-proximo ${sug.tipo === 'subir' ? 'texto-ouro' : 'texto-fraco'}`}>
                          {' '}
                          · próximo: {textoSugestao(sug)}
                          {sug.tipo === 'subir' ? ' ▲' : sug.tipo === 'reduzir' ? ' ▼' : ''}
                          {sug.estagnado ? ' · sem avanço' : ''}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="texto-fraco">Sem exercícios.</p>
            )}
          </li>
        ))}
      </ul>
      <SeriesSemana rotina={rotina} pontos={pontos} porId={porId} />
      <Evolucao pontos={pontos} porId={porId} rotina={rotina} />
      {treinos.length > 0 && (
        <section className="painel ultimos-treinos" aria-labelledby="titulo-ultimos-treinos">
          <h2 id="titulo-ultimos-treinos" className="painel-titulo">
            ÚLTIMOS TREINOS
          </h2>
          <ul className="lista">
            {treinos.map((t) => (
              <li key={t.id} className="ultimo-treino">
                <span>
                  <strong>{t.nome}</strong> <span className="texto-fraco">· {new Date(t.iniciado_em).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span>
                </span>
                <span className="texto-fraco">
                  {t.series.filter((s) => !s.aquecimento).length} séries · {formatarNumero(volumeDe(t.series))} kg · {formatarDuracao(Math.round((new Date(t.concluido_em) - new Date(t.iniciado_em)) / 1000))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
