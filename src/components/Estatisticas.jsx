import { useCallback, useEffect, useMemo, useState } from 'react'
import { intervaloDoPeriodo } from '../lib/historico.js'
import { NOMES_DOW, PERIODOS_ESTATISTICA, destaques, useEstatisticas } from '../lib/estatisticas.js'
import { formatarMin } from '../lib/estimativa.js'
import { SEM_GRUPO, usePreferenciaLocal } from '../lib/grupos.js'
import { useGruposUsados } from '../lib/pedidoPor.js'
import { dataCurta, dataPorExtenso, hojeISO, somarDias } from '../lib/tempo.js'
import FiltroGrupo from './FiltroGrupo.jsx'
import { SelectPixel } from './SelectPixel.jsx'
import { supabase } from '../lib/supabase.js'
import { gravarCache, lerCache } from '../lib/offline.js'
import { formatarNumero, useExercicios } from '../lib/academia.js'
import { useEvolucao } from '../lib/treino.js'
import { tendencia } from '../lib/dietaPlano.js'
import { Evolucao } from './TreinoPaineis.jsx'
import { GraficoPeso } from './DietaPlano.jsx'

// Barras verticais simples. itens: [{ rotulo, valor, titulo }]
function Colunas({ itens, formato = (v) => v, rotuloCada = 1, classe = '' }) {
  const max = Math.max(1, ...itens.map((i) => i.valor))
  return (
    <div className={`grafico-colunas ${classe}`} role="img" aria-label={itens.map((i) => `${i.titulo ?? i.rotulo}: ${formato(i.valor)}`).join('; ')}>
      {itens.map((i, n) => (
        <div key={i.chave ?? i.rotulo} className="coluna" title={`${i.titulo ?? i.rotulo}: ${formato(i.valor)}`}>
          <span className="coluna-valor">{i.valor > 0 ? formato(i.valor) : ''}</span>
          <span className="coluna-barra" style={{ height: `${Math.round((i.valor / max) * 100)}%` }} />
          <span className="coluna-rotulo">{n % rotuloCada === 0 ? i.rotulo : ''}</span>
        </div>
      ))}
    </div>
  )
}

// Barras horizontais. itens: [{ rotulo, valor }]
function Barras({ itens, formato = (v) => v }) {
  const max = Math.max(1, ...itens.map((i) => i.valor))
  return (
    <ul className="grafico-barras">
      {itens.map((i) => (
        <li key={i.rotulo}>
          <span className="barra-rotulo" title={i.rotulo}>
            {i.rotulo}
          </span>
          <span className="barra-trilho">
            <span className="barra-valor-fill" style={{ width: `${Math.max(2, Math.round((i.valor / max) * 100))}%` }} />
          </span>
          <span className="barra-numero">{formato(i.valor)}</span>
        </li>
      ))}
    </ul>
  )
}

function Cartao({ titulo, children, vazio }) {
  return (
    <section className="painel estat-cartao">
      <h3 className="painel-titulo">{titulo}</h3>
      {vazio ? <p className="texto-fraco painel-nota">{vazio}</p> : children}
    </section>
  )
}

// ---------- Academia (Fase 6): treinos, séries por músculo, cargas, peso e dieta ----------
function useEstatAcademia(de, ate) {
  const chave = `estat-academia-${de}-${ate}`
  const [dados, setDados] = useState(() => lerCache(chave, null))
  const carregar = useCallback(async () => {
    if (!navigator.onLine) return
    const { data, error } = await supabase.rpc('estatisticas_academia', { p_de: de, p_ate: ate })
    if (!error) {
      setDados(data)
      gravarCache(chave, data)
    }
  }, [de, ate, chave])
  useEffect(() => {
    setDados(lerCache(chave, null))
    carregar()
  }, [carregar, chave])
  return dados
}

const NOME_RECORDE = { peso: 'carga', e1rm: 'melhor série', reps: 'reps' }

// ---------- Contratos (prospecção de clientes) ----------
function useEstatContratos(de, ate) {
  const chave = `estat-contratos-${de}-${ate}`
  const [dados, setDados] = useState(() => lerCache(chave, null))
  const carregar = useCallback(async () => {
    if (!navigator.onLine) return
    const { data, error } = await supabase.rpc('estatisticas_contratos', { p_de: de, p_ate: ate })
    if (!error) {
      setDados(data)
      gravarCache(chave, data)
    }
  }, [de, ate, chave])
  useEffect(() => {
    setDados(lerCache(chave, null))
    carregar()
  }, [carregar, chave])
  return dados
}

const porcento = (parte, total) => (total ? `${Math.round((parte / total) * 100)}%` : '–')
const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export function EstatisticasContratos({ de, ate }) {
  const d = useEstatContratos(de, ate)
  if (!d || !d.tem_empresas) return null
  const semanas = []
  for (let w = segundaDaData(de); w <= ate && semanas.length < 60; w = somarDias(w, 7)) semanas.push(w)
  const porSemana = new Map(d.por_semana.map((x) => [x.semana, x]))
  const funil = [
    { rotulo: 'Contatadas', valor: d.contatadas },
    { rotulo: 'Responderam', valor: d.responderam },
    { rotulo: 'Receberam proposta', valor: d.propostas },
    { rotulo: 'Fecharam', valor: d.fechadas_da_leva }
  ]
  return (
    <>
      <h2 className="painel-titulo estat-secao">CONTRATOS</h2>
      <div className="estat-totais estat-totais-5">
        <div className="estat-total">
          <strong>{d.contatos}</strong>
          <span className="texto-fraco">conversas registradas</span>
        </div>
        <div className="estat-total">
          <strong>{d.contatadas}</strong>
          <span className="texto-fraco">empresas contatadas</span>
        </div>
        <div className="estat-total">
          <strong>{porcento(d.responderam, d.contatadas)}</strong>
          <span className="texto-fraco">taxa de resposta</span>
        </div>
        <div className="estat-total">
          <strong>{d.fechados}</strong>
          <span className="texto-fraco">{d.fechados === 1 ? 'contrato fechado' : 'contratos fechados'}</span>
        </div>
        <div className="estat-total">
          <strong>{d.contratos_com_valor ? reais(d.valor_fechado) : '–'}</strong>
          <span className="texto-fraco">valor fechado</span>
        </div>
      </div>
      <div className="estat-grade">
        <Cartao titulo="CONVERSAS POR SEMANA" vazio={d.contatos ? null : 'Nenhuma conversa registrada no período.'}>
          <Colunas itens={semanas.map((w) => ({ chave: w, rotulo: dataCurta(w), titulo: `Semana de ${dataCurta(w)}`, valor: Number(porSemana.get(w)?.contatos ?? 0) }))} rotuloCada={semanas.length > 8 ? 2 : 1} />
        </Cartao>
        <Cartao titulo="FUNIL DAS EMPRESAS CONTATADAS" vazio={d.contatadas ? null : 'Registre conversas em Contratos para ver o funil.'}>
          <Barras itens={funil} formato={(v) => `${v} (${porcento(v, d.contatadas)})`} />
          <p className="texto-fraco painel-nota">Das empresas contatadas no período, quantas chegaram a cada etapa até hoje.</p>
        </Cartao>
        {d.por_ramo.length > 0 && (
          <Cartao titulo="POR RAMO">
            <Barras itens={d.por_ramo.map((r) => ({ rotulo: r.ramo, valor: Number(r.contatadas) }))} formato={(v) => `${v} contatada${v === 1 ? '' : 's'}`} />
            <p className="texto-fraco painel-nota">
              {d.por_ramo
                .filter((r) => r.fechadas > 0)
                .map((r) => `${r.ramo}: ${r.fechadas} fechada${r.fechadas === 1 ? '' : 's'}`)
                .join('; ') || 'Nenhum ramo fechou contrato ainda.'}
            </p>
          </Cartao>
        )}
      </div>
    </>
  )
}

function EstatisticasAcademia({ de, ate }) {
  const d = useEstatAcademia(de, ate)
  const { pontos } = useEvolucao()
  const { exercicios } = useExercicios()
  const porId = useMemo(() => Object.fromEntries(exercicios.map((e) => [e.id, e])), [exercicios])
  if (!d) return null
  const semanas = []
  for (let w = segundaDaData(de); w <= ate && semanas.length < 60; w = somarDias(w, 7)) semanas.push(w)
  const porSemana = new Map(d.por_semana.map((x) => [x.semana, x]))
  const meta = d.metas
  const diasRegistrados = d.dieta.filter((x) => Number(x.kcal) > 0)
  const naMetaKcal = meta ? diasRegistrados.filter((x) => Math.abs(Number(x.kcal) - meta.kcal) <= meta.kcal * 0.1).length : 0
  const naMetaProt = meta ? diasRegistrados.filter((x) => Number(x.proteina) >= meta.proteina * 0.95).length : 0
  const serie = tendencia(d.pesagens, ate).filter((p) => p.data >= de)
  const nadaDeTreino = d.treinos === 0
  return (
    <>
      <h2 className="painel-titulo estat-secao">ACADEMIA</h2>
      <div className="estat-totais">
        <div className="estat-total">
          <strong>{d.treinos}</strong>
          <span className="texto-fraco">treinos</span>
        </div>
        <div className="estat-total">
          <strong>{d.minutos_medios ? `${d.minutos_medios} min` : '–'}</strong>
          <span className="texto-fraco">duração média</span>
        </div>
        <div className="estat-total">
          <strong>{d.recordes.length}</strong>
          <span className="texto-fraco">recordes</span>
        </div>
        <div className="estat-total">
          <strong>{diasRegistrados.length ? `${naMetaKcal}/${diasRegistrados.length}` : '–'}</strong>
          <span className="texto-fraco">dias dentro da meta</span>
        </div>
      </div>
      <div className="estat-grade">
        <Cartao titulo="TREINOS POR SEMANA" vazio={nadaDeTreino && 'Nenhum treino concluído no período.'}>
          <Colunas itens={semanas.map((w) => ({ chave: w, rotulo: dataCurta(w), titulo: `Semana de ${dataCurta(w)}`, valor: porSemana.get(w)?.treinos ?? 0 }))} rotuloCada={semanas.length > 8 ? 2 : 1} />
        </Cartao>
        <Cartao titulo="SÉRIES POR MÚSCULO" vazio={nadaDeTreino && 'Nenhum treino concluído no período.'}>
          <Barras itens={d.por_musculo.slice(0, 10).map((m) => ({ rotulo: m.musculo, valor: Number(m.series) }))} formato={(v) => formatarNumero(v, 1)} />
          <p className="texto-fraco painel-nota">Músculo secundário conta meia série. Meta sugerida: 10 por semana.</p>
        </Cartao>
        <Cartao titulo="RECORDES" vazio={d.recordes.length === 0 && 'Nenhum recorde no período.'}>
          <ul className="lista estat-recordes">
            {d.recordes.slice(0, 6).map((r, i) => (
              <li key={i}>
                🏆 <strong>{r.exercicio}</strong>{' '}
                <span className="texto-fraco">
                  · {formatarNumero(r.peso, 2)} kg × {r.reps} ({NOME_RECORDE[r.tipo]}) · {dataCurta(r.quando.slice(0, 10))}
                </span>
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao titulo="DIETA" vazio={diasRegistrados.length === 0 && 'Nenhum dia registrado na dieta no período.'}>
          {meta ? (
            <ul className="lista estat-dieta">
              <li>
                Calorias dentro da meta (±10% de {formatarNumero(meta.kcal)} kcal): <strong>{naMetaKcal}</strong> de {diasRegistrados.length} dias
              </li>
              <li>
                Proteína batida (95% de {meta.proteina} g): <strong>{naMetaProt}</strong> de {diasRegistrados.length} dias
              </li>
              <li className="texto-fraco">Média: {formatarNumero(diasRegistrados.reduce((t, x) => t + Number(x.kcal), 0) / diasRegistrados.length)} kcal e {formatarNumero(diasRegistrados.reduce((t, x) => t + Number(x.proteina), 0) / diasRegistrados.length)} g de proteína por dia registrado</li>
            </ul>
          ) : (
            <p className="texto-fraco">{diasRegistrados.length} dias registrados. Defina o perfil na Dieta para comparar com a meta.</p>
          )}
        </Cartao>
        <Cartao titulo="PESO DE TENDÊNCIA" vazio={serie.filter((p) => p.peso != null).length < 2 && 'Sem pesagens suficientes no período (o ajuste semanal pelo peso está nas metas da Dieta).'}>
          {serie.length > 1 && (
            <>
              <GraficoPeso serie={serie} />
              <p className="texto-fraco painel-nota">
                {formatarNumero(serie[0].tendencia, 1)} → {formatarNumero(serie.at(-1).tendencia, 1)} kg no período
              </p>
            </>
          )}
        </Cartao>
      </div>
      <Evolucao pontos={pontos} porId={porId} rotina={null} />
    </>
  )
}

const segundaDaData = (dia) => {
  const d = new Date(`${dia}T12:00:00`)
  return somarDias(dia, -((d.getDay() + 6) % 7))
}

export default function Estatisticas() {
  const hoje = hojeISO()
  const [periodo, setPeriodo] = usePreferenciaLocal('dm-estat-periodo', '30')
  const [deE, setDe] = useState(somarDias(hoje, -13))
  const [ateE, setAte] = useState(hoje)
  const [grupo, setGrupo] = useState('')
  const grupos = useGruposUsados()
  const { de, ate } = intervaloDoPeriodo(periodo, deE, ateE, hoje)
  const filtroGrupo = grupo === SEM_GRUPO ? '' : grupo || null
  const { dados: d, carregando, erro } = useEstatisticas(de, ate, filtroGrupo)

  // Todos os dias do período (dias sem missão = 0)
  const diasDoPeriodo = []
  for (let x = de; x <= ate && diasDoPeriodo.length < 400; x = somarDias(x, 1)) diasDoPeriodo.push(x)
  const porDia = new Map((d?.por_dia ?? []).map((l) => [l.dia, l.missoes]))
  const porDow = new Map((d?.por_dia_semana ?? []).map((l) => [l.dow, l.missoes]))
  const porHora = new Map((d?.por_hora ?? []).map((l) => [l.hora, l.minutos]))
  const horasUsadas = (d?.por_hora ?? []).filter((h) => h.minutos > 0).map((h) => h.hora)
  const hIni = Math.min(7, ...horasUsadas)
  const hFim = Math.max(20, ...horasUsadas)
  const t = d?.totais

  return (
    <div className="estatisticas">
      <p className="texto-fraco historico-intro">Para onde foi o seu tempo e quando você rende mais.</p>
      <div className="historico-filtros">
        <label className="campo">
          <span className="rotulo">PERÍODO</span>
          <SelectPixel value={periodo} aria-label="Período" onChange={setPeriodo}>
            {PERIODOS_ESTATISTICA.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.nome}
              </option>
            ))}
          </SelectPixel>
        </label>
        {periodo === 'personalizado' && (
          <>
            <label className="campo">
              <span className="rotulo">DE</span>
              <input type="date" value={deE} max={hoje} onChange={(e) => setDe(e.target.value)} />
            </label>
            <label className="campo">
              <span className="rotulo">ATÉ</span>
              <input type="date" value={ateE} max={hoje} onChange={(e) => setAte(e.target.value)} />
            </label>
          </>
        )}
        <FiltroGrupo grupos={grupos} valor={grupo} aoMudar={setGrupo} />
        <span className="texto-fraco historico-periodo estat-periodo">{`${dataPorExtenso(de)} até ${dataPorExtenso(ate)}`}</span>
      </div>
      {erro && <p className="texto-fraco historico-erro">{erro}</p>}

      {!d ? (
        <p className="texto-fraco">{carregando ? 'Calculando…' : 'Sem dados.'}</p>
      ) : (
        <>
          <div className="estat-totais">
            <div className="estat-total">
              <strong>{t.missoes}</strong>
              <span>missões concluídas</span>
            </div>
            <div className="estat-total">
              <strong>+{t.xp}</strong>
              <span>XP</span>
            </div>
            <div className="estat-total">
              <strong>{formatarMin(t.minutos)}</strong>
              <span>de cronômetro</span>
            </div>
            <div className="estat-total">
              <strong>{formatarMin(t.minutos_foco)}</strong>
              <span>em modo foco</span>
            </div>
          </div>

          {destaques(d).length > 0 && (
            <ul className="estat-destaques">
              {destaques(d).map((x) => (
                <li key={x.id}>{x.texto}</li>
              ))}
            </ul>
          )}

          <div className="estat-grade">
            <Cartao titulo="MISSÕES POR DIA" vazio={t.missoes === 0 && 'Nenhuma missão concluída no período.'}>
              <Colunas
                itens={diasDoPeriodo.map((x) => ({ chave: x, rotulo: x.slice(8, 10), titulo: dataCurta(x), valor: porDia.get(x) ?? 0 }))}
                rotuloCada={diasDoPeriodo.length > 45 ? 7 : diasDoPeriodo.length > 16 ? 3 : 1}
                classe={diasDoPeriodo.length > 45 ? 'colunas-finas' : ''}
              />
            </Cartao>

            <Cartao titulo="HORÁRIO QUE MAIS RENDE" vazio={t.minutos === 0 && 'Sem tempo de cronômetro no período.'}>
              <Colunas
                itens={Array.from({ length: hFim - hIni + 1 }, (_, i) => hIni + i).map((h) => ({ rotulo: `${h}`, titulo: `${h}h às ${h + 1}h`, valor: porHora.get(h) ?? 0 }))}
                formato={(v) => (v >= 60 ? formatarMin(v) : `${v}`)}
                rotuloCada={2}
              />
              <p className="texto-fraco estat-nota">Minutos de cronômetro por hora em que você começou.</p>
            </Cartao>

            <Cartao titulo="TEMPO POR GRUPO" vazio={d.por_grupo.length === 0 && 'Sem tempo de cronômetro no período.'}>
              <Barras itens={d.por_grupo.filter((g) => g.minutos > 0).map((g) => ({ rotulo: g.grupo || 'Sem grupo', valor: g.minutos }))} formato={formatarMin} />
            </Cartao>

            <Cartao titulo="TEMPO POR CONTEXTO" vazio={d.por_contexto.length === 0 && 'Sem tempo de cronômetro no período.'}>
              <Barras itens={d.por_contexto.filter((g) => g.minutos > 0).map((g) => ({ rotulo: g.contexto || 'Sem contexto', valor: g.minutos }))} formato={formatarMin} />
            </Cartao>

            <Cartao titulo="MISSÕES POR DIA DA SEMANA" vazio={t.missoes === 0 && 'Nenhuma missão concluída no período.'}>
              <Colunas itens={[1, 2, 3, 4, 5, 6, 0].map((dow) => ({ rotulo: NOMES_DOW[dow], valor: porDow.get(dow) ?? 0 }))} />
              <div className="estat-ranks">
                {['S', 'A', 'B', 'C'].map((r) => (
                  <span key={r} className="limite">
                    {r} · {d.por_rank[r] ?? 0}
                  </span>
                ))}
              </div>
            </Cartao>

            <Cartao
              titulo="ESTIMADO × REAL"
              vazio={d.estimativas.length === 0 && 'Ainda não há missões concluídas com estimativa e cronômetro no período. Coloque a estimativa ao criar a missão.'}
            >
              <ul className="estat-estimativas">
                {d.estimativas.map((e) => {
                  const max = Math.max(e.estimado, e.real, 1)
                  return (
                    <li key={e.rank}>
                      <span className={`rank-mini rank-mini-${e.rank}`}>{e.rank}</span>
                      <div className="estat-duas">
                        <span className="barra-trilho" title={`Estimado: ${formatarMin(e.estimado)}`}>
                          <span className="barra-valor-fill fill-estimado" style={{ width: `${(e.estimado / max) * 100}%` }} />
                        </span>
                        <span className="barra-trilho" title={`Real: ${formatarMin(e.real)}`}>
                          <span className="barra-valor-fill" style={{ width: `${(e.real / max) * 100}%` }} />
                        </span>
                      </div>
                      <span className="barra-numero">
                        {formatarMin(e.estimado)} → {formatarMin(e.real)}
                        <span className="texto-fraco"> ({e.missoes})</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
              {d.estimativas.length > 0 && <p className="texto-fraco estat-nota">Média por missão: barra clara = estimado, dourada = real.</p>}
            </Cartao>

            <Cartao titulo="HÁBITOS" vazio={d.habitos.length === 0 && 'Nenhum hábito ativo. Crie no Acampamento.'}>
              <table className="estat-tabela">
                <thead>
                  <tr>
                    <th>Hábito</th>
                    <th>+</th>
                    <th>−</th>
                    <th title="Dias em que bateu a meta do dia">Dias na meta</th>
                  </tr>
                </thead>
                <tbody>
                  {d.habitos.map((h) => (
                    <tr key={h.id}>
                      <td>
                        {h.icone} {h.nome}
                      </td>
                      <td>{h.tipo === 'ruim' ? '—' : h.mais}</td>
                      <td>{h.tipo === 'bom' ? '—' : h.menos}</td>
                      <td>{h.tipo === 'ruim' ? `${diasDoPeriodo.length - h.dias_limpos} limpos` : h.periodo === 'semana' ? `${h.mais}/${h.meta ?? 1} por sem.` : h.dias_meta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Cartao>
          </div>
        </>
      )}
      <EstatisticasContratos de={de} ate={ate} />
      <EstatisticasAcademia de={de} ate={ate} />
    </div>
  )
}
