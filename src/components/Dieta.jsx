import { useEffect, useMemo, useState } from 'react'
import { formatarNumero } from '../lib/academia.js'
import { agruparRefeicoes, calcularMetas, diferenca, refeicaoDaHora, somar, textoMedida } from '../lib/dieta.js'
import { useAjusteSemanal, useDiaDieta, useDiasDeTreino, useMeusAlimentos, usePerfilDieta, usePlanos, useReceitas, useRecentes, useRefeicoesSalvas } from '../lib/dietaDados.js'
import { planoDoDia } from '../lib/dietaPlano.js'
import { PainelPeso, PlanoDoDia, PlanosAlimentares } from './DietaPlano.jsx'
import { hojeISO, somarDias } from '../lib/tempo.js'
import AdicionarAlimento from './DietaAdicionar.jsx'
import { HABITOS_AUTO, useHabitos } from '../lib/habitos.js'
import { Cadastros, PerfilMetas } from './DietaCadastros.jsx'

const nomeDoDia = (data, hoje) => {
  if (data === hoje) return 'Hoje'
  if (data === somarDias(hoje, -1)) return 'Ontem'
  return new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

function BarraMeta({ nome, consumido, meta, unidade, casas = 0 }) {
  const pct = meta ? Math.min(100, (consumido / meta) * 100) : 0
  const passou = meta && consumido > meta * 1.05
  return (
    <div className={`barra-meta ${passou ? 'barra-meta-passou' : ''}`}>
      <div className="barra-meta-topo">
        <span className="barra-meta-nome">{nome}</span>
        <span>
          <strong>{formatarNumero(consumido, casas)}</strong>
          {meta ? (
            <span className="texto-fraco">
              {' '}
              / {formatarNumero(meta)} {unidade}
            </span>
          ) : (
            <span className="texto-fraco"> {unidade}</span>
          )}
        </span>
      </div>
      {meta ? (
        <>
          <div className="barra-meta-trilho" role="progressbar" aria-label={nome} aria-valuemin={0} aria-valuemax={meta} aria-valuenow={Math.round(consumido)}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <span className="barra-meta-dif texto-fraco">{diferenca(consumido, meta, unidade)}</span>
        </>
      ) : null}
    </div>
  )
}

function ItemRegistro({ r, acoes, avisar }) {
  const [editando, setEditando] = useState(false)
  const [gramas, setGramas] = useState(String(r.gramas))
  return (
    <li className="registro-item">
      <div className="registro-item-principal">
        <span className="registro-item-nome">{r.nome}</span>
        <span className="texto-fraco">
          {r.medida ? `${r.medida} · ` : ''}
          {formatarNumero(r.gramas, 1)} g
        </span>
      </div>
      <div className="registro-item-numeros">
        <span className="macro-kcal">{formatarNumero(r.kcal)} kcal</span>
        <span className="texto-fraco">
          P {formatarNumero(r.proteina_g, 1)} · C {formatarNumero(r.carboidrato_g, 1)} · G {formatarNumero(r.lipidios_g, 1)}
        </span>
      </div>
      <div className="registro-item-botoes">
        <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Mudar quantidade de ${r.nome}`} aria-expanded={editando} onClick={() => setEditando(!editando)}>
          ✎
        </button>
        <button
          type="button"
          className="botao-icone botao-icone-pequeno"
          aria-label={`Tirar ${r.nome}`}
          onClick={() => acoes.apagar(r.id).catch((e) => avisar(e.message, 'erro'))}
        >
          ✕
        </button>
      </div>
      {editando && (
        <form
          className="registro-editar"
          onSubmit={async (e) => {
            e.preventDefault()
            const g = Number(gramas.replace(',', '.'))
            if (!(g > 0 && g <= 10000)) return avisar('Digite uma quantidade entre 1 e 10.000 g.', 'erro')
            try {
              await acoes.mudarQuantidade(r.id, g, g === Number(r.gramas) ? r.medida : null)
              setEditando(false)
            } catch (er) {
              avisar(er.message, 'erro')
            }
          }}
        >
          <label className="campo">
            <span className="rotulo">QUANTIDADE (G)</span>
            <input type="text" inputMode="decimal" aria-label={`Gramas de ${r.nome}`} value={gramas} onChange={(e) => setGramas(e.target.value.replace(/[^\d.,]/g, ''))} autoFocus />
          </label>
          <button type="submit" className="botao botao-ouro botao-pequeno">
            Salvar
          </button>
        </form>
      )}
    </li>
  )
}

// Hábitos que se marcam sozinhos quando o dia fecha dentro da meta
function HabitosAutoDieta({ avisar, temMetas }) {
  const habitos = useHabitos()
  const [ligando, setLigando] = useState(null)
  const ativos = new Set(habitos.ativos.filter((h) => h.auto).map((h) => h.auto))
  const faltam = Object.entries(HABITOS_AUTO).filter(([k]) => !ativos.has(k))
  if (habitos.carregando && !habitos.habitos.length) return null
  return (
    <section className="painel habitos-auto" aria-label="Hábitos automáticos">
      <h2 className="painel-titulo">HÁBITOS AUTOMÁTICOS</h2>
      {faltam.length === 0 ? (
        <p className="texto-fraco">"Registrar a alimentação" e "Bater a proteína" estão ligados: eles se marcam sozinhos quando o dia fecha e dão XP em Disciplina. Aparecem com os outros hábitos no Hoje.</p>
      ) : (
        <>
          <p className="texto-fraco">Ligue e eles se marcam sozinhos quando o dia fecha dentro da meta, com XP em Disciplina, junto com os seus outros hábitos.</p>
          <ul className="lista cadastros-lista">
            {faltam.map(([k, h]) => (
              <li key={k} className="cadastro-item">
                <span>
                  <strong>
                    {h.icone} {h.nome}
                  </strong>
                  <span className="texto-fraco"> · {h.regra}</span>
                </span>
                <button
                  type="button"
                  className="botao botao-contorno botao-pequeno"
                  disabled={ligando === k || (k === 'dieta_proteina' && !temMetas)}
                  title={k === 'dieta_proteina' && !temMetas ? 'Defina o perfil e as metas primeiro' : undefined}
                  onClick={async () => {
                    setLigando(k)
                    try {
                      await habitos.ligarAuto(k)
                      avisar(`"${h.nome}" ligado.`, 'sucesso')
                    } catch (e) {
                      avisar(e.message, 'erro')
                    } finally {
                      setLigando(null)
                    }
                  }}
                >
                  Ligar
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

// ---------- Aba Dieta ----------
export default function Dieta({ avisar }) {
  const hoje = hojeISO()
  const [data, setData] = useState(hoje)
  const perfil = usePerfilDieta()
  const dia = useDiaDieta(data)
  const recentes = useRecentes(hoje)
  const meus = useMeusAlimentos()
  const receitas = useReceitas()
  const salvas = useRefeicoesSalvas()
  const planos = usePlanos()
  const diasTreino = useDiasDeTreino()
  const ajusteLigado = !!perfil.perfil?.ajuste_semanal
  const ajuste = useAjusteSemanal(ajusteLigado, hoje)
  const [tela, setTela] = useState('diario') // diario | perfil | adicionar | cadastros
  const [refeicaoAlvo, setRefeicaoAlvo] = useState(null)
  const [pulouPerfil, setPulouPerfil] = useState(() => sessionStorage.getItem('dm-dieta-sem-perfil') === '1')

  const metas = useMemo(() => (perfil.perfil ? calcularMetas(perfil.perfil) : null), [perfil.perfil])
  const refeicoes = useMemo(() => agruparRefeicoes(dia.registros), [dia.registros])
  const total = useMemo(() => somar(dia.registros), [dia.registros])
  const diaDeTreino = diasTreino.includes(new Date(`${data}T12:00:00`).getDay())
  const plano = planoDoDia(planos.lista, diaDeTreino)
  const atualizarTotal = ajuste.acoes.atualizarTotal
  useEffect(() => {
    if (ajusteLigado && !dia.carregando) atualizarTotal(data, Math.round(total.kcal))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ajusteLigado, data, total.kcal, dia.carregando])

  if (tela === 'perfil' || (!perfil.carregando && !perfil.perfil && !pulouPerfil && tela === 'diario'))
    return (
      <PerfilMetas
        perfil={perfil.perfil}
        aoCancelar={() => {
          sessionStorage.setItem('dm-dieta-sem-perfil', '1')
          setPulouPerfil(true)
          setTela('diario')
        }}
        aoSalvar={async (p) => {
          try {
            await perfil.salvar(p)
            avisar('Metas salvas.', 'sucesso')
            setTela('diario')
          } catch (e) {
            avisar(e.message, 'erro')
          }
        }}
      />
    )

  if (tela === 'planos') return <PlanosAlimentares planos={planos} metas={metas} meus={meus} receitas={receitas} avisar={avisar} aoVoltar={() => setTela('diario')} />

  if (tela === 'cadastros') return <Cadastros meus={meus} receitas={receitas} salvas={salvas} avisar={avisar} aoVoltar={() => setTela('diario')} />

  if (tela === 'adicionar')
    return (
      <AdicionarAlimento
        refeicaoInicial={refeicaoAlvo}
        refeicoesDoDia={refeicoes.map((r) => r.nome)}
        dia={dia}
        recentes={recentes.recentes}
        frequencia={recentes.frequencia}
        meus={meus}
        receitas={receitas}
        salvas={salvas}
        avisar={avisar}
        aoFechar={() => {
          setTela('diario')
          recentes.carregar()
        }}
      />
    )

  const abrirAdicionar = (refeicao) => {
    setRefeicaoAlvo(refeicao ?? (data === hoje ? refeicaoDaHora() : refeicoes.at(-1)?.nome ?? 'Almoço'))
    setTela('adicionar')
  }

  const salvarRefeicao = async (r) => {
    const nome = window.prompt('Nome da refeição salva (ex.: Café padrão):', r.nome)
    if (!nome?.trim()) return
    try {
      await salvas.salvar({
        nome: nome.trim().slice(0, 60),
        itens: r.itens.map(({ ref_tipo, ref_id, nome: n, gramas, medida, kcal, proteina_g, carboidrato_g, lipidios_g, fibra_g, sodio_mg }) => ({ ref_tipo, ref_id, nome: n, gramas, medida, kcal, proteina_g, carboidrato_g, lipidios_g, fibra_g, sodio_mg }))
      })
      avisar(`"${nome.trim()}" salva: registre de uma vez em "Adicionar".`, 'sucesso')
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const registrarPlanejada = async (r) => {
    try {
      await dia.acoes.adicionar(
        r.nome,
        r.itens.map((i) => ({ item: { tipo: i.tipo, id: i.id, nome: i.nome, por100: i.por100 }, gramas: Number(i.gramas), medida: i.medida_g && i.qtd_medida ? textoMedida(i.qtd_medida, i.medida) : null }))
      )
      avisar(`${r.nome} registrado como planejado. Se trocou algo, edite só aquele item.`, 'sucesso')
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const aceitarAjuste = async (pr) => {
    try {
      await perfil.salvar({ ...perfil.perfil, meta_kcal_manual: null, meta_kcal_ajustada: pr.proposta })
      await ajuste.acoes.decidir({ semana: pr.semana, gasto_real: pr.gastoReal, meta_anterior: pr.metaAtual, meta_proposta: pr.proposta, dias_completos: pr.diasCompletos, pesagens: pr.pesagens, tendencia_inicio: pr.tendenciaInicio, tendencia_fim: pr.tendenciaFim, decisao: 'aceita' })
      avisar(`Nova meta: ${formatarNumero(pr.proposta)} kcal.`, 'sucesso')
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const copiarAnterior = async () => {
    const anterior = somarDias(data, -1)
    if (dia.registros.length && !window.confirm(`Este dia já tem registros. Somar a eles tudo o que foi registrado em ${nomeDoDia(anterior, hoje).toLowerCase()}?`)) return
    try {
      const n = await dia.acoes.copiarDe(anterior)
      avisar(n ? `${n} ${n === 1 ? 'item copiado' : 'itens copiados'} de ${nomeDoDia(anterior, hoje).toLowerCase()}.` : `Nada registrado em ${nomeDoDia(anterior, hoje).toLowerCase()}.`, n ? 'sucesso' : undefined)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  return (
    <div className="dieta">
      <div className="dieta-topo">
        <div className="dieta-dias" role="group" aria-label="Dia do diário">
          <button type="button" className="botao-icone" aria-label="Dia anterior" onClick={() => setData(somarDias(data, -1))}>
            ◀
          </button>
          <strong className="dieta-dia-nome">{nomeDoDia(data, hoje)}</strong>
          <button type="button" className="botao-icone" aria-label="Dia seguinte" disabled={data >= hoje} onClick={() => setData(somarDias(data, 1))}>
            ▶
          </button>
          {data !== hoje && (
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setData(hoje)}>
              Hoje
            </button>
          )}
        </div>
        <div className="linha-botoes">
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setTela('perfil')}>
            {perfil.perfil ? 'Perfil e metas' : 'Definir metas'}
          </button>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setTela('planos')}>
            Plano alimentar
          </button>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setTela('cadastros')}>
            Receitas e alimentos
          </button>
        </div>
      </div>

      <section className="painel dieta-resumo" aria-label="Total do dia">
        <BarraMeta nome="Calorias" consumido={total.kcal} meta={metas?.kcal} unidade="kcal" />
        <div className="dieta-macros">
          <BarraMeta nome="Proteína" consumido={total.proteina_g} meta={metas?.proteina_g} unidade="g" casas={1} />
          <BarraMeta nome="Carboidrato" consumido={total.carboidrato_g} meta={metas?.carboidrato_g} unidade="g" casas={1} />
          <BarraMeta nome="Gordura" consumido={total.lipidios_g} meta={metas?.lipidios_g} unidade="g" casas={1} />
        </div>
        <p className="texto-fraco dieta-extras">
          Fibra {formatarNumero(total.fibra_g ?? 0, 1)} g · sódio {formatarNumero(total.sodio_mg ?? 0)} mg
          {!metas && ' · defina o perfil para ver as metas'}
        </p>
      </section>

      {ajusteLigado && <PainelPeso data={data} hoje={hoje} ajuste={ajuste} perfil={perfil.perfil} metas={metas} aoAceitar={aceitarAjuste} avisar={avisar} />}

      <PlanoDoDia plano={plano} diaDeTreino={diaDeTreino} refeicoesDoDia={refeicoes.map((r) => r.nome)} aoRegistrar={registrarPlanejada} />

      {refeicoes.length === 0 && (
        <section className="painel dieta-vazio">
          <p className="texto-suave">{dia.carregando ? 'Carregando…' : 'Nada registrado neste dia.'}</p>
          <div className="linha-botoes">
            <button type="button" className="botao botao-ouro" onClick={() => abrirAdicionar()}>
              + Adicionar alimento
            </button>
            <button type="button" className="botao botao-contorno" onClick={copiarAnterior}>
              Copiar o dia anterior
            </button>
          </div>
        </section>
      )}

      {refeicoes.map((r) => (
        <section key={r.nome} className="painel refeicao" aria-label={`Refeição ${r.nome}`}>
          <div className="refeicao-topo">
            <h2 className="refeicao-nome">{r.nome}</h2>
            <span className="texto-fraco">
              {formatarNumero(r.total.kcal)} kcal · P {formatarNumero(r.total.proteina_g, 1)} g
            </span>
          </div>
          <ul className="lista refeicao-itens">
            {r.itens.map((it) => (
              <ItemRegistro key={it.id} r={it} acoes={dia.acoes} avisar={avisar} />
            ))}
          </ul>
          <div className="linha-botoes">
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => abrirAdicionar(r.nome)}>
              + Alimento
            </button>
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => salvarRefeicao(r)}>
              Salvar refeição
            </button>
          </div>
        </section>
      ))}

      {refeicoes.length > 0 && (
        <div className="linha-botoes dieta-rodape">
          <button type="button" className="botao botao-ouro" onClick={() => abrirAdicionar('')}>
            + Refeição
          </button>
          <button type="button" className="botao botao-contorno" onClick={copiarAnterior}>
            Copiar o dia anterior
          </button>
        </div>
      )}

      <HabitosAutoDieta avisar={avisar} temMetas={!!metas} />
    </div>
  )
}
