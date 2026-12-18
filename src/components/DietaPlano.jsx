import { useDeferredValue, useMemo, useState } from 'react'
import { buscarAlimentos, formatarNumero, useBaseAlimentos } from '../lib/academia.js'
import { REFEICOES_SUGERIDAS, diferenca, textoMedida } from '../lib/dieta.js'
import { ajustarQuantidades, calcularAjuste, qtdMedidaRedonda, segundaDe, tendencia, totaisDoPlano } from '../lib/dietaPlano.js'
import { buscarProprios, itemDaBase, itemMeu, itemReceita } from '../lib/dietaDados.js'
import { somarDias } from '../lib/tempo.js'

const DIAS_PLANO = [
  ['todos', 'Todos os dias'],
  ['treino', 'Dias de treino'],
  ['descanso', 'Dias de descanso']
]
const nomeDias = (d) => Object.fromEntries(DIAS_PLANO)[d]
const n1 = (v) => formatarNumero(v, 1)

// Busca compacta na base, nos seus alimentos e nas receitas
function SeletorAlimento({ meus, receitas, aoEscolher, rotulo }) {
  const base = useBaseAlimentos()
  const [texto, setTexto] = useState('')
  const busca = useDeferredValue(texto)
  const lista = useMemo(() => {
    if (!busca.trim()) return []
    const proprios = buscarProprios([...receitas.map(itemReceita), ...meus.map(itemMeu)], busca)
    const daBase = base.indice ? buscarAlimentos(base.indice.alimentos, busca, { limite: 12 }).map((a) => itemDaBase(a, base.indice)) : []
    return [...proprios, ...daBase].slice(0, 14)
  }, [busca, meus, receitas, base.indice])
  return (
    <div className="seletor-alimento">
      <input type="search" className="campo-busca" placeholder="Buscar alimento para o plano…" aria-label={rotulo} value={texto} onChange={(e) => setTexto(e.target.value)} />
      {lista.length > 0 && (
        <ul className="lista resultados-alimentos resultados-compactos">
          {lista.map((c) => (
            <li key={`${c.tipo}:${c.id}`}>
              <button
                type="button"
                className="resultado-alimento"
                onClick={() => {
                  aoEscolher(c)
                  setTexto('')
                }}
              >
                <span className="resultado-alimento-nome">{c.nome}</span>
                <span className="texto-fraco">
                  {c.detalhe} · {formatarNumero(c.por100.kcal)} kcal/100 g
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Item do plano a partir de um alimento: começa pela primeira medida caseira, se houver
function itemDoPlano(c) {
  const m = c.medidas?.[0]
  return { tipo: c.tipo, id: c.id, nome: c.nome, por100: c.por100, gramas: m ? m.gramas : 100, medida: m?.medida ?? null, medida_g: m?.gramas ?? null, qtd_medida: m ? 1 : null, ajustavel: false }
}

function Totais({ totais, metas }) {
  const linhas = [
    ['Calorias', 'kcal', 'kcal', 0],
    ['Proteína', 'proteina_g', 'g', 1],
    ['Carboidrato', 'carboidrato_g', 'g', 1],
    ['Gordura', 'lipidios_g', 'g', 1]
  ]
  return (
    <ul className="lista plano-totais" aria-label="Totais do plano">
      {linhas.map(([nome, k, un, casas]) => (
        <li key={k}>
          <span className="barra-meta-nome">{nome}</span> <strong>{formatarNumero(totais[k], casas)}</strong>
          {metas ? (
            <span className="texto-fraco">
              {' '}
              / {formatarNumero(metas[k])} {un} · {diferenca(totais[k], metas[k], un)}
            </span>
          ) : (
            <span className="texto-fraco"> {un}</span>
          )}
        </li>
      ))}
    </ul>
  )
}

// ---------- Editor de um plano ----------
function EditorPlano({ plano, metas, meus, receitas, aoSalvar, aoCancelar, aoApagar, avisar }) {
  const [nome, setNome] = useState(plano?.nome ?? 'Meu plano')
  const [dias, setDias] = useState(plano?.dias ?? 'todos')
  const [refeicoes, setRefeicoes] = useState(() => plano?.refeicoes ?? ['Café da manhã', 'Almoço', 'Lanche da tarde', 'Jantar'].map((n) => ({ nome: n, itens: [] })))
  const [salvando, setSalvando] = useState(false)
  const totais = totaisDoPlano(refeicoes)
  const mudarRef = (ir, fn) => setRefeicoes((l) => l.map((r, i) => (i === ir ? fn(r) : r)))
  const mudarItem = (ir, ii, campos) => mudarRef(ir, (r) => ({ ...r, itens: r.itens.map((x, j) => (j === ii ? { ...x, ...campos } : x)) }))

  const ajustar = () => {
    if (!metas) return avisar('Defina o perfil e as metas antes de ajustar.', 'erro')
    try {
      const r = ajustarQuantidades(refeicoes, metas.kcal, metas.proteina_g)
      setRefeicoes(r.refeicoes)
      avisar(
        `Ajustado: ${formatarNumero(r.depois.kcal)} kcal e ${formatarNumero(r.depois.proteina_g)} g de proteína.${r.soCalorias ? ' Com um item ajustável só dá para acertar as calorias; marque também uma fonte de proteína.' : ''}${r.limitados.length ? ` ${r.limitados.map((n) => n.split(',')[0]).join(' e ')} chegou ao limite de 3× a quantidade: marque mais itens como ajustáveis ou adicione alimentos.` : ''}`,
        'sucesso'
      )
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  return (
    <div className="editor-plano">
      <section className="painel" aria-label="Plano alimentar">
        <h2 className="painel-titulo">{plano?.id ? 'EDITAR PLANO' : 'NOVO PLANO'}</h2>
        <label className="campo">
          <span className="rotulo">NOME DO PLANO</span>
          <input type="text" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <fieldset className="assistente-pergunta">
          <legend className="rotulo">VALE PARA</legend>
          <div className="filtro-linha" role="group" aria-label="Vale para">
            {DIAS_PLANO.map(([v, n]) => (
              <button key={v} type="button" className={`filtro ${dias === v ? 'filtro-ativo' : ''}`} aria-pressed={dias === v} onClick={() => setDias(v)}>
                {n}
              </button>
            ))}
          </div>
        </fieldset>
        <Totais totais={totais} metas={metas} />
        <p className="texto-fraco painel-nota">Marque como ajustável o que pode mudar de quantidade (arroz, frango, aveia). "Ajustar quantidades" mexe só nesses até bater calorias e proteína, em medidas de verdade.</p>
        <div className="linha-botoes">
          <button type="button" className="botao botao-ouro" onClick={ajustar}>
            Ajustar quantidades
          </button>
        </div>
      </section>
      {refeicoes.map((r, ir) => {
        const t = totaisDoPlano([r])
        return (
          <section key={ir} className="painel plano-refeicao" aria-label={`Plano ${r.nome || 'refeição'}`}>
            <div className="refeicao-topo">
              <input className="plano-refeicao-nome" type="text" maxLength={40} aria-label="Nome da refeição do plano" value={r.nome} onChange={(e) => mudarRef(ir, (x) => ({ ...x, nome: e.target.value }))} />
              <span className="texto-fraco">
                {formatarNumero(t.kcal)} kcal · P {n1(t.proteina_g)} g
              </span>
              <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Tirar a refeição ${r.nome}`} onClick={() => setRefeicoes((l) => l.filter((_, i) => i !== ir))}>
                ✕
              </button>
            </div>
            {r.itens.length > 0 && (
              <ul className="lista plano-itens">
                {r.itens.map((it, ii) => (
                  <li key={ii} className="plano-item">
                    <span className="plano-item-nome">
                      {it.nome}
                      <span className="texto-fraco">
                        {it.qtd_medida ? ` · ${textoMedida(it.qtd_medida, it.medida)}` : ''} · {formatarNumero((Number(it.por100.kcal) * Number(it.gramas)) / 100)} kcal
                      </span>
                    </span>
                    <span className="campo-numero-linha">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Gramas de ${it.nome} no plano`}
                        value={it.gramas}
                        onChange={(e) => {
                          const v = e.target.value.replace(/[^\d.,]/g, '').replace(',', '.')
                          mudarItem(ir, ii, { gramas: v, qtd_medida: Number(v) > 0 ? qtdMedidaRedonda(it, Number(v)) : null })
                        }}
                      />
                      <span className="texto-fraco">g</span>
                    </span>
                    <label className="plano-item-ajustavel">
                      <input type="checkbox" checked={!!it.ajustavel} onChange={(e) => mudarItem(ir, ii, { ajustavel: e.target.checked })} aria-label={`${it.nome} é ajustável`} />
                      <span>Ajustável</span>
                    </label>
                    <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Tirar ${it.nome} do plano`} onClick={() => mudarRef(ir, (x) => ({ ...x, itens: x.itens.filter((_, j) => j !== ii) }))}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <SeletorAlimento meus={meus} receitas={receitas} rotulo={`Adicionar alimento em ${r.nome}`} aoEscolher={(c) => mudarRef(ir, (x) => ({ ...x, itens: [...x.itens, itemDoPlano(c)] }))} />
          </section>
        )
      })}
      <div className="linha-botoes">
        {REFEICOES_SUGERIDAS.filter((n) => !refeicoes.some((r) => r.nome === n))
          .slice(0, 4)
          .map((n) => (
            <button key={n} type="button" className="botao botao-contorno botao-pequeno" onClick={() => setRefeicoes((l) => [...l, { nome: n, itens: [] }])}>
              + {n}
            </button>
          ))}
      </div>
      <div className="assistente-botoes">
        {plano?.id && (
          <button type="button" className="botao botao-contorno" onClick={aoApagar}>
            Apagar plano
          </button>
        )}
        <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
          Cancelar
        </button>
        <button
          type="button"
          className="botao botao-ouro"
          disabled={salvando}
          onClick={async () => {
            if (!nome.trim()) return avisar('Dê um nome ao plano.', 'erro')
            const limpas = refeicoes.filter((r) => r.nome.trim()).map((r) => ({ ...r, nome: r.nome.trim().slice(0, 40), itens: r.itens.filter((i) => Number(i.gramas) > 0).map((i) => ({ ...i, gramas: Number(i.gramas) })) }))
            setSalvando(true)
            try {
              await aoSalvar({ ...(plano?.id ? { id: plano.id } : {}), nome: nome.trim().slice(0, 60), dias, refeicoes: limpas, atualizado_em: new Date().toISOString() })
            } catch (e) {
              avisar(e.message, 'erro')
            } finally {
              setSalvando(false)
            }
          }}
        >
          {salvando ? 'Salvando…' : 'Salvar plano'}
        </button>
      </div>
    </div>
  )
}

// ---------- Lista de planos ----------
export function PlanosAlimentares({ planos, metas, meus, receitas, avisar, aoVoltar }) {
  const [editando, setEditando] = useState(undefined)
  if (editando !== undefined)
    return (
      <EditorPlano
        plano={editando}
        metas={metas}
        meus={meus.lista}
        receitas={receitas.lista}
        avisar={avisar}
        aoCancelar={() => setEditando(undefined)}
        aoApagar={async () => {
          if (!window.confirm(`Apagar o plano "${editando.nome}"? O que já foi registrado no diário continua lá.`)) return
          await planos.apagar(editando.id)
          setEditando(undefined)
        }}
        aoSalvar={async (linha) => {
          const outro = planos.lista.find((p) => p.dias === linha.dias && p.id !== linha.id && linha.dias !== 'todos')
          if (outro) avisar(`Atenção: "${outro.nome}" também vale para ${nomeDias(linha.dias).toLowerCase()}; o diário usa o primeiro.`)
          await planos.salvar(linha)
          setEditando(undefined)
          avisar('Plano salvo.', 'sucesso')
        }}
      />
    )
  return (
    <div className="dieta-cadastros">
      <div className="treino-cabecalho">
        <h2 className="treino-rotina-nome">Plano alimentar</h2>
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={aoVoltar}>
          Voltar ao diário
        </button>
      </div>
      <section className="painel">
        <p className="texto-suave">Monte as refeições que você costuma comer. No diário, cada refeição do plano entra com um toque em "Comi como planejado", e você edita só o que mudou. Dá para ter um plano para dias de treino e outro para descanso.</p>
        {planos.lista.length === 0 ? (
          <p className="texto-fraco">Nenhum plano ainda.</p>
        ) : (
          <ul className="lista cadastros-lista">
            {planos.lista.map((p) => {
              const t = totaisDoPlano(p.refeicoes)
              return (
                <li key={p.id} className="cadastro-item">
                  <span>
                    <strong>{p.nome}</strong>
                    <span className="texto-fraco">
                      {' '}
                      · {nomeDias(p.dias)} · {p.refeicoes.length} refeições · {formatarNumero(t.kcal)} kcal · P {formatarNumero(t.proteina_g)} g
                    </span>
                  </span>
                  <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando(p)}>
                    Editar
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <button type="button" className="botao botao-ouro" onClick={() => setEditando(null)}>
          + Plano
        </button>
      </section>
    </div>
  )
}

// ---------- Plano do dia no diário ----------
export function PlanoDoDia({ plano, diaDeTreino, refeicoesDoDia, aoRegistrar }) {
  if (!plano) return null
  return (
    <section className="painel plano-do-dia" aria-label="Plano do dia">
      <div className="evolucao-topo">
        <h2 className="painel-titulo">PLANO DO DIA</h2>
        <span className="texto-fraco">
          {plano.nome} · {diaDeTreino ? 'dia de treino' : 'dia de descanso'}
        </span>
      </div>
      <ul className="lista plano-dia-refeicoes">
        {plano.refeicoes
          .filter((r) => r.itens.length)
          .map((r) => {
            const t = totaisDoPlano([r])
            const feita = refeicoesDoDia.includes(r.nome)
            return (
              <li key={r.nome} className="plano-dia-refeicao">
                <span>
                  <strong>{r.nome}</strong>
                  <span className="texto-fraco">
                    {' '}
                    · {r.itens.map((i) => i.nome.split(',')[0]).join(', ')} · {formatarNumero(t.kcal)} kcal
                  </span>
                </span>
                {feita ? (
                  <span className="texto-ouro">✓ no diário</span>
                ) : (
                  <button type="button" className="botao botao-contorno botao-pequeno" aria-label={`Comi como planejado: ${r.nome}`} onClick={() => aoRegistrar(r)}>
                    Comi como planejado
                  </button>
                )}
              </li>
            )
          })}
      </ul>
    </section>
  )
}

// ---------- Peso, dia completo e ajuste semanal (só com o ajuste ligado) ----------
export function GraficoPeso({ serie }) {
  const L = 560
  const A = 120
  const m = { e: 40, d: 10, t: 10, b: 18 }
  const vals = serie.flatMap((p) => [p.peso, p.tendencia]).filter((v) => v != null)
  let min = Math.floor(Math.min(...vals) - 0.5)
  let max = Math.ceil(Math.max(...vals) + 0.5)
  if (max === min) max = min + 1
  const x = (i) => m.e + (serie.length === 1 ? 0 : (i * (L - m.e - m.d)) / (serie.length - 1))
  const y = (v) => m.t + (1 - (v - min) / (max - min)) * (A - m.t - m.b)
  return (
    <svg className="grafico-evolucao" viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Pesagens e peso de tendência">
      {[min, max].map((v) => (
        <text key={v} x={m.e - 6} y={y(v) + 4} textAnchor="end" className="grafico-rotulo">
          {v}
        </text>
      ))}
      <polyline points={serie.map((p, i) => `${x(i).toFixed(1)},${y(p.tendencia).toFixed(1)}`).join(' ')} className="grafico-linha grafico-linha-peso" />
      {serie.map((p, i) => (p.peso != null ? <rect key={i} x={x(i) - 2.5} y={y(p.peso) - 2.5} width="5" height="5" className="grafico-ponto-e1rm" /> : null))}
    </svg>
  )
}

export function PainelPeso({ data, hoje, ajuste, perfil, metas, aoAceitar, avisar }) {
  const [peso, setPeso] = useState('')
  const pesagemDoDia = ajuste.pesagens.find((p) => p.data === data)
  const completo = ajuste.completos.includes(data)
  const serie = useMemo(() => tendencia(ajuste.pesagens, hoje).filter((p) => p.data >= somarDias(hoje, -30)), [ajuste.pesagens, hoje])
  const ultima = serie.at(-1)
  const semana = serie.find((p) => p.data === somarDias(hoje, -7))
  const proposta = useMemo(
    () => (metas ? calcularAjuste({ pesagens: ajuste.pesagens, totais: ajuste.totais, completos: ajuste.completos, hoje, metaAtual: metas.kcal, perfil }) : null),
    [ajuste.pesagens, ajuste.totais, ajuste.completos, hoje, metas, perfil]
  )
  const decidida = ajuste.decisoes.find((d) => d.semana === segundaDe(hoje))
  return (
    <section className="painel painel-peso" aria-label="Peso e ajuste semanal">
      <h2 className="painel-titulo">PESO E AJUSTE SEMANAL</h2>
      <div className="peso-linha">
        <form
          className="linha-campos"
          onSubmit={async (e) => {
            e.preventDefault()
            const v = Number(peso.replace(',', '.'))
            if (!(v >= 30 && v <= 300)) return avisar('Digite o peso em kg (30 a 300).', 'erro')
            try {
              await ajuste.acoes.pesar(data, Math.round(v * 10) / 10)
              setPeso('')
              avisar('Pesagem registrada.', 'sucesso')
            } catch (er) {
              avisar(er.message, 'erro')
            }
          }}
        >
          <label className="campo">
            <span className="rotulo">PESO {data === hoje ? 'DE HOJE' : 'DESTE DIA'} (KG)</span>
            <input type="text" inputMode="decimal" aria-label="Peso do dia em kg" placeholder={pesagemDoDia ? n1(pesagemDoDia.peso_kg) : 'de manhã, em jejum'} value={peso} onChange={(e) => setPeso(e.target.value.replace(/[^\d.,]/g, ''))} />
          </label>
          <button type="submit" className="botao botao-contorno">
            {pesagemDoDia ? 'Corrigir' : 'Registrar'}
          </button>
        </form>
        <label className="dia-completo">
          <input type="checkbox" checked={completo} onChange={(e) => ajuste.acoes.marcarCompleto(data, e.target.checked).catch((er) => avisar(er.message, 'erro'))} />
          <span>Registrei tudo neste dia</span>
        </label>
      </div>
      {ultima && (
        <p className="texto-suave">
          Peso de tendência: <strong>{n1(ultima.tendencia)} kg</strong>
          {semana && <span className="texto-fraco"> ({ultima.tendencia - semana.tendencia >= 0 ? '+' : ''}{formatarNumero(ultima.tendencia - semana.tendencia, 2)} kg em 7 dias)</span>}
          <span className="texto-fraco"> · a tendência é uma média que ignora as oscilações de água de um dia para o outro.</span>
        </p>
      )}
      {serie.length > 1 && (
        <>
          <GraficoPeso serie={serie} />
          <p className="peso-legenda texto-fraco">
            <span className="legenda-e1rm">■ pesagens</span> · <span className="legenda-peso">— peso de tendência</span> · últimos 30 dias
          </p>
        </>
      )}
      {proposta && !proposta.pronto && !decidida && <p className="texto-fraco">Para o ajuste desta semana falta: {proposta.faltam.join('; ')}.</p>}
      {proposta?.pronto && !decidida && (
        <div className="ajuste-semana" aria-label="Ajuste da semana">
          <p>
            <strong>Ajuste da semana:</strong> nas 2 últimas semanas você comeu em média <strong>{formatarNumero(proposta.mediaKcal)} kcal</strong> ({proposta.diasCompletos} dias completos) e a tendência foi de {n1(proposta.tendenciaInicio)} para {n1(proposta.tendenciaFim)} kg. Gasto real estimado: <strong>{formatarNumero(proposta.gastoReal)} kcal</strong>.
          </p>
          <p>
            Nova meta proposta: <strong>{formatarNumero(proposta.proposta)} kcal</strong> <span className="texto-fraco">(hoje {formatarNumero(proposta.metaAtual)}; muda no máximo 150 por semana)</span>
          </p>
          {proposta.avisos.map((a) => (
            <p key={a} className="msg msg-aviso">
              {a}
            </p>
          ))}
          <div className="linha-botoes">
            <button type="button" className="botao botao-ouro botao-pequeno" onClick={() => aoAceitar(proposta)}>
              Aceitar nova meta
            </button>
            <button
              type="button"
              className="botao botao-contorno botao-pequeno"
              onClick={() =>
                ajuste.acoes
                  .decidir({ semana: proposta.semana, gasto_real: proposta.gastoReal, meta_anterior: proposta.metaAtual, meta_proposta: proposta.proposta, dias_completos: proposta.diasCompletos, pesagens: proposta.pesagens, tendencia_inicio: proposta.tendenciaInicio, tendencia_fim: proposta.tendenciaFim, decisao: 'mantida' })
                  .then(() => avisar('Meta mantida nesta semana.'))
                  .catch((e) => avisar(e.message, 'erro'))
              }
            >
              Manter a meta
            </button>
          </div>
        </div>
      )}
      {decidida && (
        <p className="texto-fraco">
          Ajuste desta semana: {decidida.decisao === 'aceita' ? `meta passou para ${formatarNumero(decidida.meta_proposta)} kcal` : 'meta mantida'} (gasto real {formatarNumero(decidida.gasto_real)} kcal).
        </p>
      )}
    </section>
  )
}
