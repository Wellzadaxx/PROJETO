import { useMemo, useState } from 'react'
import { formatarNumero } from '../lib/academia.js'
import { seriesPorMusculo } from '../lib/montarTreino.js'
import { inicioDaSemana } from '../lib/treino.js'

const META_SEMANAL = 10
const meia = (n) => formatarNumero(Math.round(n * 2) / 2, 1)

// Séries por músculo nesta semana (segunda a domingo) contra o planejado na rotina e a meta de 10
export function SeriesSemana({ rotina, pontos, porId }) {
  const dados = useMemo(() => {
    const planejado = seriesPorMusculo(rotina?.dias ?? [], porId)
    const principais = new Set()
    for (const d of rotina?.dias ?? []) for (const e of d.exercicios) if (porId[e.exercicio_id]) principais.add(porId[e.exercicio_id].musculo)
    const desde = inicioDaSemana().getTime()
    const feito = {}
    for (const p of pontos) {
      if (new Date(p.quando).getTime() < desde) continue
      const ex = porId[p.exercicio_id]
      if (!ex) continue
      principais.add(ex.musculo)
      feito[ex.musculo] = (feito[ex.musculo] ?? 0) + Number(p.series)
      for (const m of ex.secundarios ?? []) feito[m] = (feito[m] ?? 0) + Number(p.series) / 2
    }
    const linhas = [...principais]
      .map((m) => ({ musculo: m, planejado: planejado[m] ?? 0, feito: feito[m] ?? 0 }))
      .sort((a, b) => b.planejado - a.planejado || b.feito - a.feito || a.musculo.localeCompare(b.musculo))
    const abaixo = linhas.filter((l) => l.planejado > 0 && l.planejado < META_SEMANAL)
    return { linhas, abaixo }
  }, [rotina, pontos, porId])

  if (!dados.linhas.length) return null
  return (
    <section className="painel series-semana" aria-labelledby="titulo-series-semana">
      <h2 id="titulo-series-semana" className="painel-titulo">
        SÉRIES POR MÚSCULO NA SEMANA
      </h2>
      <ul className="lista series-musculos">
        {dados.linhas.map((l) => {
          const escala = Math.max(META_SEMANAL, l.planejado, l.feito)
          return (
            <li key={l.musculo} className="serie-musculo">
              <span className="serie-musculo-nome">{l.musculo}</span>
              <span className="serie-musculo-barra" role="img" aria-label={`${l.musculo}: ${meia(l.feito)} de ${meia(Math.max(l.planejado, META_SEMANAL))} séries`}>
                <span className="serie-musculo-plano" style={{ width: `${(l.planejado / escala) * 100}%` }} />
                <span className="serie-musculo-feito" style={{ width: `${(Math.min(l.feito, escala) / escala) * 100}%` }} />
                <span className="serie-musculo-meta" style={{ left: `${(META_SEMANAL / escala) * 100}%` }} />
              </span>
              <span className="serie-musculo-num">
                {meia(l.feito)}
                <span className="texto-fraco">/{meia(l.planejado)}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="texto-fraco painel-nota">
        Feitas nesta semana / planejadas na rotina. A linha marca {META_SEMANAL} séries, o mínimo sugerido por músculo; músculo secundário conta meia série.
      </p>
      {dados.abaixo.length > 0 && (
        <p className="msg msg-aviso series-aviso">
          Abaixo de {META_SEMANAL} séries por semana na rotina: {dados.abaixo.map((l) => `${l.musculo} (${meia(l.planejado)})`).join(', ')}.
        </p>
      )}
    </section>
  )
}

// Gráfico de linha simples: carga máxima e 1RM estimado por treino
function Grafico({ pontos }) {
  const L = 560
  const A = 180
  const m = { e: 44, d: 12, t: 12, b: 26 }
  const valores = pontos.flatMap((p) => [Number(p.peso), Number(p.e1rm)]).filter((v) => v > 0)
  let min = Math.min(...valores)
  let max = Math.max(...valores)
  if (max - min < 4) {
    min -= 2
    max += 2
  }
  min = Math.max(0, Math.floor(min))
  max = Math.ceil(max)
  const x = (i) => m.e + (pontos.length === 1 ? (L - m.e - m.d) / 2 : (i * (L - m.e - m.d)) / (pontos.length - 1))
  const y = (v) => m.t + (1 - (v - min) / (max - min)) * (A - m.t - m.b)
  const linha = (campo) =>
    pontos
      .map((p, i) => [i, Number(p[campo])])
      .filter(([, v]) => v > 0)
      .map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
      .join(' ')
  const data = (p) => new Date(p.quando).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  return (
    <svg className="grafico-evolucao" viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Gráfico de carga máxima e 1RM estimado por treino">
      {[min, (min + max) / 2, max].map((v) => (
        <g key={v}>
          <line x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} className="grafico-grade" />
          <text x={m.e - 6} y={y(v) + 4} textAnchor="end" className="grafico-rotulo">
            {formatarNumero(v, 1)}
          </text>
        </g>
      ))}
      <text x={m.e} y={A - 6} className="grafico-rotulo">
        {data(pontos[0])}
      </text>
      <text x={L - m.d} y={A - 6} textAnchor="end" className="grafico-rotulo">
        {data(pontos.at(-1))}
      </text>
      <polyline points={linha('e1rm')} className="grafico-linha grafico-linha-e1rm" />
      <polyline points={linha('peso')} className="grafico-linha grafico-linha-peso" />
      {pontos.map((p, i) => (
        <g key={i}>
          {Number(p.e1rm) > 0 && <rect x={x(i) - 3} y={y(Number(p.e1rm)) - 3} width="6" height="6" className="grafico-ponto-e1rm" />}
          {Number(p.peso) > 0 && <rect x={x(i) - 3} y={y(Number(p.peso)) - 3} width="6" height="6" className="grafico-ponto-peso" />}
        </g>
      ))}
    </svg>
  )
}

// Evolução de um exercício ao longo dos treinos
export function Evolucao({ pontos, porId, rotina }) {
  const porExercicio = useMemo(() => {
    const g = {}
    for (const p of pontos) if (!p.deload) (g[p.exercicio_id] ??= []).push(p)
    return g
  }, [pontos])
  const opcoes = useMemo(() => {
    const ordemRotina = (rotina?.dias ?? []).flatMap((d) => d.exercicios.map((e) => e.exercicio_id))
    const ids = Object.keys(porExercicio)
    return ids.sort((a, b) => {
      const ia = ordemRotina.indexOf(a)
      const ib = ordemRotina.indexOf(b)
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || (porId[a]?.nome ?? a).localeCompare(porId[b]?.nome ?? b)
    })
  }, [porExercicio, rotina, porId])
  const [escolhido, setEscolhido] = useState(null)
  if (!opcoes.length) return null
  const id = opcoes.includes(escolhido) ? escolhido : opcoes[0]
  const lista = porExercicio[id]
  const primeiro = lista[0]
  const ultimo = lista.at(-1)
  return (
    <section className="painel evolucao" aria-labelledby="titulo-evolucao">
      <div className="evolucao-topo">
        <h2 id="titulo-evolucao" className="painel-titulo">
          EVOLUÇÃO
        </h2>
        <select aria-label="Exercício do gráfico" value={id} onChange={(e) => setEscolhido(e.target.value)}>
          {opcoes.map((o) => (
            <option key={o} value={o}>
              {porId[o]?.nome ?? o}
            </option>
          ))}
        </select>
      </div>
      {lista.length < 2 ? (
        <p className="texto-fraco">Um treino registrado até agora. Depois do próximo, a linha da evolução aparece aqui.</p>
      ) : (
        <Grafico pontos={lista} />
      )}
      <p className="evolucao-legenda">
        <span className="legenda-peso">■ Carga máxima</span> {formatarNumero(primeiro.peso, 2)} → {formatarNumero(ultimo.peso, 2)} kg
        <span className="legenda-e1rm">■ 1RM estimado</span> {formatarNumero(primeiro.e1rm, 1)} → {formatarNumero(ultimo.e1rm, 1)} kg
        <span className="texto-fraco"> · {lista.length} {lista.length === 1 ? 'treino' : 'treinos'}</span>
      </p>
    </section>
  )
}
