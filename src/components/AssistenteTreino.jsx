import { useMemo, useState } from 'react'
import { descreverDias } from '../lib/contextos.js'
import { PERGUNTAS, alternativas, montarRotina, seriesPorMusculo } from '../lib/montarTreino.js'
import { METODOS } from '../lib/progressao.js'
import { formatarNumero } from '../lib/academia.js'

const PRINCIPAIS = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posteriores', 'Glúteos']

function Escolha({ titulo, opcoes, valor, aoMudar, rotulo = (o) => o }) {
  return (
    <fieldset className="assistente-pergunta">
      <legend className="rotulo">{titulo}</legend>
      <div className="filtro-linha" role="group" aria-label={titulo}>
        {opcoes.map((o) => {
          const [v, nome] = Array.isArray(o) ? o : [o, rotulo(o)]
          return (
            <button key={v} type="button" className={`filtro ${valor === v ? 'filtro-ativo' : ''}`} aria-pressed={valor === v} onClick={() => aoMudar(v)}>
              {nome}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

// Assistente "Montar meu treino": 5 perguntas, um rascunho que você ajusta e salva como rotina
export default function AssistenteTreino({ exercicios, rotinaAtual, aoSalvar, aoCancelar }) {
  const [r, setR] = useState({ dias: 4, minutos: 60, objetivo: 'hipertrofia', local: 'academia', experiencia: 'intermediario' })
  const [rascunho, setRascunho] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const porId = useMemo(() => Object.fromEntries(exercicios.map((e) => [e.id, e])), [exercicios])
  const mudar = (campo) => (v) => setR((x) => ({ ...x, [campo]: v }))

  const editarExercicio = (iDia, iEx, campos) =>
    setRascunho((rs) => ({ ...rs, dias: rs.dias.map((d, i) => (i !== iDia ? d : { ...d, exercicios: d.exercicios.map((e, j) => (j !== iEx ? e : { ...e, ...campos })) })) }))
  const tirarExercicio = (iDia, iEx) => setRascunho((rs) => ({ ...rs, dias: rs.dias.map((d, i) => (i !== iDia ? d : { ...d, exercicios: d.exercicios.filter((_, j) => j !== iEx) })) }))

  const volume = useMemo(() => (rascunho ? seriesPorMusculo(rascunho.dias, porId) : {}), [rascunho, porId])

  if (!exercicios.length) return <p className="texto-fraco">Carregando a biblioteca de exercícios…</p>

  if (!rascunho)
    return (
      <section className="painel assistente-treino" aria-labelledby="titulo-assistente">
        <h2 id="titulo-assistente" className="painel-titulo">
          MONTAR MEU TREINO
        </h2>
        <p className="texto-suave">Cinco perguntas e o app monta um rascunho: compostos primeiro, cerca de 10 séries por músculo na semana e o tempo que você tem. Depois você troca o que quiser.</p>
        <Escolha titulo="QUANTOS DIAS POR SEMANA?" opcoes={PERGUNTAS.dias} valor={r.dias} aoMudar={mudar('dias')} rotulo={(d) => `${d} dias`} />
        <Escolha titulo="QUANTOS MINUTOS POR TREINO?" opcoes={PERGUNTAS.minutos} valor={r.minutos} aoMudar={mudar('minutos')} rotulo={(m) => `${m} min`} />
        <Escolha titulo="QUAL O OBJETIVO?" opcoes={PERGUNTAS.objetivo} valor={r.objetivo} aoMudar={mudar('objetivo')} />
        <Escolha titulo="ONDE VOCÊ TREINA?" opcoes={PERGUNTAS.local} valor={r.local} aoMudar={mudar('local')} />
        <Escolha titulo="HÁ QUANTO TEMPO TREINA?" opcoes={PERGUNTAS.experiencia} valor={r.experiencia} aoMudar={mudar('experiencia')} />
        <div className="assistente-botoes">
          <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
            Cancelar
          </button>
          <button type="button" className="botao botao-ouro" onClick={() => setRascunho(montarRotina(r, exercicios))}>
            Montar rascunho
          </button>
        </div>
      </section>
    )

  const salvar = async () => {
    if (rascunho.dias.some((d) => d.exercicios.length === 0)) return window.alert('Cada dia precisa de pelo menos um exercício.')
    if (rotinaAtual && !window.confirm(`Esta rotina substitui "${rotinaAtual.nome}". Os treinos já feitos continuam no histórico. Continuar?`)) return
    setSalvando(true)
    try {
      await aoSalvar(rascunho)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="assistente-rascunho">
      <section className="painel" aria-label="Rascunho da rotina">
        <h2 className="painel-titulo">RASCUNHO</h2>
        <label className="campo">
          <span className="rotulo">NOME DA ROTINA</span>
          <input type="text" maxLength={60} value={rascunho.nome} onChange={(e) => setRascunho({ ...rascunho, nome: e.target.value })} />
        </label>
        <p className="texto-fraco painel-nota">
          Séries por semana:{' '}
          {PRINCIPAIS.filter((m) => volume[m])
            .map((m) => `${m} ${formatarNumero(Math.round(volume[m] * 2) / 2, 1)}`)
            .join(' · ')}
          . Troque o que você não tiver ou não gostar; os dias da semana e o resto dá para mudar depois em Editar rotina.
        </p>
      </section>
      {rascunho.dias.map((d, i) => (
        <section key={i} className="painel rascunho-dia" aria-label={`Rascunho ${d.nome}`}>
          <div className="rascunho-dia-topo">
            <strong className="dia-treino-nome">{d.nome}</strong>
            <span className="texto-fraco">
              {descreverDias(d.dias_semana)} · {d.exercicios.reduce((t, e) => t + e.series, 0)} séries
            </span>
          </div>
          <ol className="rascunho-exercicios">
            {d.exercicios.map((e, j) => {
              const ex = porId[e.exercicio_id]
              const alts = alternativas(exercicios, e.exercicio_id, r.local)
              return (
                <li key={e.exercicio_id + j} className="rascunho-exercicio">
                  <div className="rascunho-exercicio-nome">
                    <strong>{ex?.nome}</strong>
                    <span className="texto-fraco">
                      {' '}
                      · {e.reps_min === e.reps_max ? e.reps_min : `${e.reps_min}–${e.reps_max}`} reps · {METODOS.find((m) => m.id === e.metodo)?.nome}
                    </span>
                  </div>
                  <div className="rascunho-exercicio-campos">
                    <select aria-label={`Séries de ${ex?.nome}`} value={e.series} onChange={(ev) => editarExercicio(i, j, { series: Number(ev.target.value) })}>
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'série' : 'séries'}
                        </option>
                      ))}
                    </select>
                    {alts.length > 0 && (
                      <select aria-label={`Trocar ${ex?.nome}`} value="" onChange={(ev) => ev.target.value && editarExercicio(i, j, { exercicio_id: ev.target.value })}>
                        <option value="">Trocar por…</option>
                        {alts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nome}
                          </option>
                        ))}
                      </select>
                    )}
                    <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Tirar ${ex?.nome}`} onClick={() => tirarExercicio(i, j)}>
                      ✕
                    </button>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      <div className="assistente-botoes">
        <button type="button" className="botao botao-contorno" onClick={() => setRascunho(null)}>
          Voltar às perguntas
        </button>
        <button type="button" className="botao botao-ouro" disabled={salvando} onClick={salvar}>
          {salvando ? 'Salvando…' : 'Salvar rotina'}
        </button>
      </div>
    </div>
  )
}
