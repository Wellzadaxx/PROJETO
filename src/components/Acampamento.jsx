import { useEffect, useState } from 'react'
import { useRotina } from '../lib/useRotina.js'
import { amanhaISO, dataPorExtenso, hojeISO } from '../lib/tempo.js'
import { LIMITES, LIMITE_DIARIAS, cabeNoDia, diasSemVagaDeDiaria } from '../lib/prioridade.js'
import { DIAS_SEMANA, descreverDias, horaCurta } from '../lib/contextos.js'
import Rank from './Rank.jsx'
import NovaMissao from './NovaMissao.jsx'
import FormDiaria from './FormDiaria.jsx'
import { Lapis } from './Icones.jsx'
import PainelHabitos from './PainelHabitos.jsx'
import SubAbas from './SubAbas.jsx'
import Limites from './Limites.jsx'

// Acampamento: planejar o dia seguinte e cuidar das Missões Diárias.
// Mensagem quando algum dia escolhido já tem o máximo de Diárias
function avisoDeDiarias(recorrencias, dias, ignorarId) {
  const cheios = diasSemVagaDeDiaria(recorrencias, dias, ignorarId)
  if (cheios.length === 0) return null
  const nomes = cheios.map((d) => DIAS_SEMANA.find((x) => x.valor === d).nome)
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]
  return `Limite de ${LIMITE_DIARIAS} Diárias por dia: ${lista} já ${cheios.length > 1 ? 'estão cheios' : 'está cheio'}. Tire esse dia ou pause outra Diária.`
}

export default function Acampamento({ pendentesHoje, usoHoje, versao, tentar, avisar, aoMudarHoje, aoEditar, aoAbrirQuadro, habitos = null }) {
  // Aba interna: amanhã | diárias | hábitos (lembra a última nesta aba do navegador)
  const [parte, setParte] = useState(() => sessionStorage.getItem('dm-acamp-aba') || 'amanha')
  const mudarParte = (p) => {
    sessionStorage.setItem('dm-acamp-aba', p)
    setParte(p)
  }
  const { missoesAmanha, recorrencias, diariasDeAmanha, usoAmanha, carregando, erro, carregar, acoes } = useRotina()
  const [editandoDiaria, setEditandoDiaria] = useState(null)
  const [confirmarExclusao, setConfirmarExclusao] = useState(null)

  // Recarrega quando algo muda fora daqui (ex.: edição de uma missão)
  useEffect(() => {
    if (versao > 0) carregar()
  }, [versao, carregar])

  async function planejar(dados, limpar) {
    if (!cabeNoDia(dados.rank, dados.emergencia, usoAmanha)) {
      avisar(
        `Amanhã já está cheio no rank ${dados.rank} (${usoAmanha[dados.rank]}/${LIMITES[dados.rank]}). Escolha outro rank ou marque como Emergência.`,
        'erro'
      )
      return false
    }
    const ok = await tentar(() => acoes.adicionarAmanha(dados), 'Missão planejada para amanhã.')
    if (ok) limpar?.()
    return ok
  }

  async function levarParaAmanha(m) {
    if (!m.emergencia && !cabeNoDia(m.rank, false, usoAmanha)) {
      avisar(`Amanhã já está cheio no rank ${m.rank} (${usoAmanha[m.rank]}/${LIMITES[m.rank]}).`, 'erro')
      return
    }
    const ok = await tentar(() => acoes.moverPara(m.id, amanhaISO()), `"${m.titulo}" vai para amanhã.`)
    if (ok) aoMudarHoje()
  }

  async function trazerParaHoje(m) {
    if (!m.emergencia && !cabeNoDia(m.rank, false, usoHoje)) {
      avisar(`Hoje já está cheio no rank ${m.rank} (${usoHoje[m.rank]}/${LIMITES[m.rank]}).`, 'erro')
      return
    }
    const ok = await tentar(() => acoes.moverPara(m.id, hojeISO()), `"${m.titulo}" voltou para hoje.`)
    if (ok) aoMudarHoje()
  }

  // Mexer numa diária pode criar a missão de hoje: recarrega a tela Hoje também.
  async function comDiaria(fn, mensagem) {
    const ok = await tentar(fn, mensagem)
    if (ok) aoMudarHoje()
    return ok
  }

  return (
    <div className="acampamento">
      <SubAbas
        rotulo="Partes do Acampamento"
        valor={parte}
        aoMudar={mudarParte}
        abas={[
          ['amanha', 'Amanhã', missoesAmanha.length || null],
          ['diarias', 'Missões diárias', recorrencias.filter((r) => r.ativa).length || null],
          ['habitos', 'Hábitos', habitos?.ativos?.length || null]
        ]}
      />
      {parte === 'amanha' && (
      <>
      <section className="painel-secao" aria-labelledby="titulo-amanha">
        <div className="secao-cabecalho">
          <div>
            <h2 id="titulo-amanha" className="secao-titulo">Amanhã</h2>
            <div className="texto-suave data-extenso">{dataPorExtenso(amanhaISO())}</div>
          </div>
          <Limites
            uso={usoAmanha}
            dia={amanhaISO()}
            rotulo="Limite de missões por rank amanhã"
            extra={
              <span
                className={`limite limite-diarias ${diariasDeAmanha.length >= LIMITE_DIARIAS ? 'limite-cheio' : ''}`}
                title={`Diárias amanhã: ${diariasDeAmanha.length} de ${LIMITE_DIARIAS} (limite separado)`}
              >
                DIÁRIAS · {diariasDeAmanha.length}/{LIMITE_DIARIAS}
              </span>
            }
          />
        </div>

        {erro && <p className="msg msg-erro" role="alert">{erro}</p>}

        {carregando ? (
          <p className="texto-suave">Carregando…</p>
        ) : missoesAmanha.length === 0 && diariasDeAmanha.length === 0 ? (
          <p className="vazio">Nada planejado para amanhã ainda.</p>
        ) : (
          <ul className="lista">
            {diariasDeAmanha.map((r) => (
              <li key={`d-${r.id}`} className="missao missao-prevista">
                <Rank rank={r.rank} />
                <div className="missao-texto">
                  <div className="missao-titulo">{r.titulo}</div>
                  <div className="missao-meta">
                    <span className="etiqueta etiqueta-ouro">DIÁRIA{r.horario_limite ? ` · ATÉ ${horaCurta(r.horario_limite)}` : ''}</span>
                    {r.contexto && <span className="contexto">{r.contexto}</span>}
                    <span>aparece sozinha amanhã</span>
                  </div>
                </div>
              </li>
            ))}
            {missoesAmanha.map((m) => (
              <li key={m.id} className="missao">
                <Rank rank={m.rank} />
                <div className="missao-texto">
                  <div className="missao-titulo">{m.titulo}</div>
                  <div className="missao-meta">
                    {m.emergencia && <span className="etiqueta etiqueta-brasa">EMERGÊNCIA</span>}
                    {m.hora_planejada && <span className="etiqueta etiqueta-azul">ÀS {horaCurta(m.hora_planejada)}</span>}
                    {m.contexto && <span className="contexto">{m.contexto}</span>}
                  </div>
                </div>
                <div className="missao-acoes">
                  <button type="button" className="botao botao-contorno" onClick={() => trazerParaHoje(m)}>
                    Trazer para hoje
                  </button>
                  <button type="button" className="botao-icone" aria-label={`Editar ${m.titulo}`} title="Editar" onClick={() => aoEditar(m)}>
                    <Lapis tamanho={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <NovaMissao rotulo="NOVA MISSÃO PARA AMANHÃ" textoBotao="Planejar" aoAdicionar={planejar} />
        {aoAbrirQuadro && (
          <p className="texto-suave secao-ajuda">
            Tem coisas guardadas para fazer?{' '}
            <button type="button" className="botao-link" onClick={aoAbrirQuadro}>
              Escolher do Quadro de Missões
            </button>
          </p>
        )}
      </section>

      <section className="painel-secao" aria-labelledby="titulo-pendentes">
        <h2 id="titulo-pendentes" className="secao-titulo secao-titulo-menor">Pendentes de hoje</h2>
        <p className="texto-suave secao-ajuda">
          O que não terminar hoje passa sozinho para amanhã. Se já sabe que não vai dar, leve agora.
        </p>
        {pendentesHoje.length === 0 ? (
          <p className="vazio">Nenhuma pendente hoje.</p>
        ) : (
          <ul className="lista">
            {pendentesHoje.map((m) => (
              <li key={m.id} className="missao">
                <Rank rank={m.rank} />
                <div className="missao-texto">
                  <div className="missao-titulo">{m.titulo}</div>
                  <div className="missao-meta">
                    {m.contexto && <span className="contexto">{m.contexto}</span>}
                    {m.status === 'pausada' && <span className="etiqueta etiqueta-azul">PAUSADA</span>}
                  </div>
                </div>
                <div className="missao-acoes">
                  <button type="button" className="botao botao-contorno" onClick={() => levarParaAmanha(m)}>
                    Levar para amanhã
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      </>
      )}

      {parte === 'habitos' && habitos && <PainelHabitos habitos={habitos} avisar={avisar} />}

      {parte === 'diarias' && (
      <section className="painel-secao" aria-labelledby="titulo-diarias">
        <h2 id="titulo-diarias" className="secao-titulo secao-titulo-menor">Missões Diárias</h2>
        <p className="texto-suave secao-ajuda">
          Aparecem sozinhas na tela Hoje nos dias escolhidos e têm limite próprio de {LIMITE_DIARIAS} por dia, sem ocupar vaga das outras missões. Rotinas da manhã podem ter um horário limite.
        </p>
        {recorrencias.length > 0 && (
          <ul className="lista">
            {recorrencias.map((r) =>
              editandoDiaria === r.id ? (
                <li key={r.id}>
                  <FormDiaria
                    inicial={r}
                    validar={(dados) => (r.ativa ? avisoDeDiarias(recorrencias, dados.dias_semana, r.id) : null)}
                    aoCancelar={() => setEditandoDiaria(null)}
                    aoSalvar={async (dados) => {
                      const ok = await comDiaria(() => acoes.salvarDiaria(r.id, dados), 'Missão Diária atualizada.')
                      if (ok) setEditandoDiaria(null)
                      return ok
                    }}
                  />
                </li>
              ) : (
                <li key={r.id} className={`missao ${r.ativa ? '' : 'missao-inativa'}`}>
                  <Rank rank={r.rank} />
                  <div className="missao-texto">
                    <div className="missao-titulo">{r.titulo}</div>
                    <div className="missao-meta">
                      <span>{descreverDias(r.dias_semana)}</span>
                      {r.horario_limite && <span>até {horaCurta(r.horario_limite)}</span>}
                      {r.contexto && <span className="contexto">{r.contexto}</span>}
                      {!r.ativa && <span className="etiqueta etiqueta-azul">PAUSADA</span>}
                    </div>
                  </div>
                  <div className="missao-acoes">
                    <button
                      type="button"
                      className="botao botao-contorno"
                      onClick={() => {
                        const problema = !r.ativa && avisoDeDiarias(recorrencias, r.dias_semana, r.id)
                        if (problema) return avisar(problema, 'erro')
                        comDiaria(() => acoes.alternarDiaria(r), r.ativa ? 'Diária pausada.' : 'Diária reativada.')
                      }}
                    >
                      {r.ativa ? 'Pausar' : 'Reativar'}
                    </button>
                    <button type="button" className="botao-icone" aria-label={`Editar ${r.titulo}`} title="Editar" onClick={() => setEditandoDiaria(r.id)}>
                      <Lapis tamanho={18} />
                    </button>
                    <button
                      type="button"
                      className={`botao ${confirmarExclusao === r.id ? 'botao-perigo' : 'botao-contorno'}`}
                      onClick={() => {
                        if (confirmarExclusao !== r.id) return setConfirmarExclusao(r.id)
                        setConfirmarExclusao(null)
                        comDiaria(() => acoes.excluirDiaria(r.id), 'Missão Diária excluída.')
                      }}
                    >
                      {confirmarExclusao === r.id ? 'Confirmar' : 'Excluir'}
                    </button>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
        <FormDiaria
          validar={(dados) => avisoDeDiarias(recorrencias, dados.dias_semana)}
          aoSalvar={(dados) => comDiaria(() => acoes.criarDiaria(dados), 'Missão Diária criada.')}
        />
      </section>
      )}
    </div>
  )
}
