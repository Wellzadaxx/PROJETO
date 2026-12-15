import { useState } from 'react'
import { EVENTO_FOCAR } from '../lib/foco.js'
import { useQuadro } from '../lib/useQuadro.js'
import { LIMITES, QUADRANTES, cabeNoDia, quadrante } from '../lib/prioridade.js'
import { CONTEXTOS, horaCurta } from '../lib/contextos.js'
import { dataCurta, hojeISO, nomeDoDia, nomeDoDiaFrase, situacaoDoPrazo } from '../lib/tempo.js'
import NovaMissao from './NovaMissao.jsx'
import CaixaEntrada from './CaixaEntrada.jsx'
import OrganizarCaixa from './OrganizarCaixa.jsx'
import AgendarMissao from './AgendarMissao.jsx'
import EditarMissao from './EditarMissao.jsx'
import Rank from './Rank.jsx'
import { Lapis } from './Icones.jsx'
import EtiquetaPrazo from './EtiquetaPrazo.jsx'
import { EtiquetaGrupo, EtiquetaPassos, EtiquetaPedido } from './EtiquetasMissao.jsx'
import FiltroGrupo from './FiltroGrupo.jsx'
import { SEM_GRUPO, gruposDaLista, passaGrupo, separarPorGrupo, usePreferenciaLocal } from '../lib/grupos.js'
import { SelectPixel } from './SelectPixel.jsx'
import { contarNomes } from '../lib/pedidoPor.js'

export const ID_TITULO_QUADRO = 'quadro-titulo'

function Meta({ m }) {
  const q = quadrante(m)
  return (
    <div className="missao-meta">
      {q !== 'agendar' && <span className={`quadrante quadrante-${q}`}>■ {QUADRANTES[q].nome}</span>}
      {m.contexto && <span className="contexto">{m.contexto}</span>}
      <EtiquetaGrupo missao={m} />
      <EtiquetaPedido missao={m} />
      <EtiquetaPassos missao={m} />
      {m.hora_planejada && <span className="etiqueta etiqueta-azul">ÀS {horaCurta(m.hora_planejada)}</span>}
      <EtiquetaPrazo prazo={m.prazo} />
      {m.notas && <span title={m.notas}>com notas</span>}
    </div>
  )
}

// Quadro de Missões: lista de tudo o que precisa ser feito uma vez, sem dia marcado.
// Daqui você escolhe o dia (e a hora) de cada missão, respeitando o limite do dia.
const focarNaMissao = (m) => window.dispatchEvent(new CustomEvent(EVENTO_FOCAR, { detail: { missaoId: m.id } }))

export default function Quadro({ usoHoje, tentar, avisar, aoMudarHoje, caixa }) {
  const { semData, porDia, usoDaData, carregando, erro, acoes } = useQuadro()
  const [filtro, setFiltro] = useState('')
  const [pedido, setPedido] = useState('')
  const [grupo, setGrupo] = useState('')
  const [separar, setSeparar] = usePreferenciaLocal('dm-quadro-separar-grupo', true)
  const [agendando, setAgendando] = useState(null)
  const [editando, setEditando] = useState(null)
  const [organizando, setOrganizando] = useState(null) // id do item da caixa

  const hoje = hojeISO()
  const usoDe = (data, ignorarId) => (data === hoje ? usoHoje : usoDaData(data, ignorarId))
  const todas = [...semData, ...porDia.flatMap((g) => g.missoes)]
  const nomes = contarNomes(todas)
  // "Pedidos de…": um nome que sumiu (todas concluídas) deixa de filtrar
  const pedidoAtivo = nomes.includes(pedido) ? pedido : ''
  const grupos = gruposDaLista(todas)
  const grupoAtivo = grupo === SEM_GRUPO || grupos.includes(grupo) ? grupo : ''
  const passa = (m) => (!filtro || m.contexto === filtro) && (!pedidoAtivo || m.pedido_por?.trim() === pedidoAtivo) && passaGrupo(m, grupoAtivo)
  const visiveis = semData.filter(passa)
  const diasVisiveis = porDia.map((g) => ({ ...g, missoes: g.missoes.filter(passa) })).filter((g) => g.missoes.length > 0)

  async function adicionar(dados, limpar) {
    const ok = await tentar(() => acoes.adicionar(dados), 'Missão guardada no Quadro.')
    if (ok) limpar?.()
    return ok
  }

  async function agendar(m, escolha) {
    const uso = usoDe(escolha.data, m.id)
    if (!cabeNoDia(m.rank, m.emergencia, uso)) {
      return `${nomeDoDiaFrase(escolha.data)} já está cheio no rank ${m.rank} (${uso[m.rank]}/${LIMITES[m.rank]}).`
    }
    const quando = `${nomeDoDia(escolha.data).toLowerCase()}${escolha.hora ? ` às ${escolha.hora.slice(0, 5)}` : ''}`
    const ok = await tentar(() => acoes.agendar(m.id, escolha), `"${m.titulo}" agendada para ${quando}.`)
    if (ok && escolha.data === hoje) aoMudarHoje()
    return ok
  }

  async function devolver(m) {
    await tentar(() => acoes.devolver(m.id), `"${m.titulo}" voltou para o Quadro.`)
  }

  async function salvar(id, campos) {
    const m = [...semData, ...porDia.flatMap((g) => g.missoes)].find((x) => x.id === id)
    if (campos.data_planejada && !campos.emergencia) {
      const mudouDia = campos.data_planejada !== m?.data_planejada
      const mudouRank = campos.rank !== m?.rank
      if (mudouDia || mudouRank) {
        const uso = usoDe(campos.data_planejada, id)
        if (!cabeNoDia(campos.rank, false, uso)) {
          return `${nomeDoDiaFrase(campos.data_planejada)} já está cheio no rank ${campos.rank} (${uso[campos.rank]}/${LIMITES[campos.rank]}). Escolha outro dia ou deixe sem dia.`
        }
      }
    }
    try {
      await acoes.salvar(id, campos)
      avisar('Missão atualizada.')
      if (campos.data_planejada && campos.data_planejada <= hoje) aoMudarHoje()
      return true
    } catch (e) {
      return e.message.startsWith('Sem internet') ? e.message : `Algo deu errado: ${e.message}`
    }
  }

  return (
    <div className="quadro">
      {caixa && <CaixaEntrada caixa={caixa} avisar={avisar} aoOrganizar={setOrganizando} />}
      {organizando && caixa?.itens.length > 0 && (
        <OrganizarCaixa
          itens={caixa.itens}
          inicialId={organizando}
          caixa={caixa}
          avisar={avisar}
          aoMudarHoje={aoMudarHoje}
          conferirDia={(dia, rank) => {
            const uso = usoDe(dia)
            return cabeNoDia(rank, false, uso) ? null : `${dia === hoje ? 'Hoje' : nomeDoDiaFrase(dia)} já está cheio no rank ${rank} (${uso[rank]}/${LIMITES[rank]}). Escolha outro dia ou mande para o Quadro.`
          }}
          aoFechar={() => setOrganizando(null)}
        />
      )}
      <NovaMissao
        rotulo="GUARDAR NO QUADRO"
        textoBotao="Guardar"
        comPrazo
        comPedido
        semEmergencia
        idTitulo={ID_TITULO_QUADRO}
        aoAdicionar={adicionar}
      />

      <div className="filtro-contexto" role="group" aria-label="Filtrar por contexto">
        {['', ...CONTEXTOS].map((c) => (
          <button key={c || 'todos'} type="button" className={`filtro ${filtro === c ? 'filtro-ativo' : ''}`} aria-pressed={filtro === c} onClick={() => setFiltro(c)}>
            {c || 'Todos'}
          </button>
        ))}
        <FiltroGrupo grupos={grupos} valor={grupoAtivo} aoMudar={setGrupo} />
        {nomes.length > 0 && (
          <label className="filtro-pedido">
            <span className="rotulo">PEDIDOS DE</span>
            <SelectPixel value={pedidoAtivo} aria-label="Filtrar por quem pediu" onChange={setPedido}>
              <option value="">Todos</option>
              {nomes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </SelectPixel>
          </label>
        )}
      </div>

      {erro && <p className="msg msg-erro" role="alert">Não consegui carregar o Quadro: {erro}</p>}

      <section className="painel-secao" aria-labelledby="titulo-sem-dia">
        <div className="secao-titulo-linha">
          <h2 id="titulo-sem-dia" className="secao-titulo secao-titulo-menor">
            Sem dia marcado <span className="contador">{visiveis.length}</span>
          </h2>
          {grupos.length > 0 && !grupoAtivo && (
            <label className="alternar-grupo">
              <input type="checkbox" checked={separar} onChange={(e) => setSeparar(e.target.checked)} />
              <span>Separar por grupo</span>
            </label>
          )}
        </div>
        <p className="texto-suave secao-ajuda">
          Prazo mais perto aparece primeiro. Quando decidir quando fazer, toque em Agendar.
        </p>
        {carregando ? (
          <p className="texto-suave">Carregando…</p>
        ) : visiveis.length === 0 ? (
          <p className="vazio">{pedidoAtivo ? `Nada pedido por ${pedidoAtivo} sem dia marcado.` : grupoAtivo ? 'Nada deste grupo sem dia marcado.' : filtro ? `Nada de ${filtro} no Quadro.` : 'O Quadro está vazio. Guarde aqui tudo o que precisa fazer.'}</p>
        ) : (
          (separar && grupos.length > 0 && !grupoAtivo ? separarPorGrupo(visiveis) : [{ grupo: null, missoes: visiveis }]).map((bloco) => (
          <div key={bloco.grupo ?? 'todas'} className={bloco.grupo === null ? undefined : 'bloco-grupo'}>
          {bloco.grupo !== null && (
            <h3 className="rotulo bloco-grupo-titulo">
              {bloco.grupo ? `◆ ${bloco.grupo.toUpperCase()}` : 'SEM GRUPO'} <span className="contador">{bloco.missoes.length}</span>
            </h3>
          )}
          <ul className="lista">
            {bloco.missoes.map((m) => (
              <li key={m.id} className={`missao ${situacaoDoPrazo(m.prazo)?.tipo === 'vencido' ? 'missao-vencida' : ''}`}>
                <Rank rank={m.rank} />
                <div className="missao-texto">
                  <div className="missao-titulo">{m.titulo}</div>
                  <Meta m={m} />
                </div>
                <div className="missao-acoes">
                  <button type="button" className="botao botao-ouro" onClick={() => setAgendando(m)}>
                    Agendar
                  </button>
                  <button type="button" className="botao botao-contorno" title="Trazer para hoje e começar um bloco de foco" onClick={() => focarNaMissao(m)}>
                    Focar
                  </button>
                  <button type="button" className="botao-icone" aria-label={`Editar ${m.titulo}`} title="Editar" onClick={() => setEditando(m)}>
                    <Lapis tamanho={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          </div>
          ))
        )}
      </section>

      <section className="painel-secao" aria-labelledby="titulo-agendadas">
        <h2 id="titulo-agendadas" className="secao-titulo secao-titulo-menor">Agendadas</h2>
        <p className="texto-suave secao-ajuda">As dos próximos dias. As de hoje já estão na tela Hoje.</p>
        {!carregando && diasVisiveis.length === 0 ? (
          <p className="vazio">Nada agendado para os próximos dias.</p>
        ) : (
          diasVisiveis.map((g) => (
            <div key={g.data} className="quadro-dia">
              <h3 className="rotulo quadro-dia-titulo">
                {nomeDoDia(g.data) === 'Amanhã' ? `AMANHÃ · ${dataCurta(g.data).toUpperCase()}` : dataCurta(g.data).toUpperCase()}
              </h3>
              <ul className="lista">
                {g.missoes.map((m) => (
                  <li key={m.id} className="missao">
                    <Rank rank={m.rank} />
                    <div className="missao-texto">
                      <div className="missao-titulo">{m.titulo}</div>
                      <Meta m={m} />
                    </div>
                    <div className="missao-acoes">
                      <button type="button" className="botao botao-contorno" onClick={() => setAgendando(m)}>
                        Mudar dia
                      </button>
                      <button type="button" className="botao botao-contorno" title="Trazer para hoje e começar um bloco de foco" onClick={() => focarNaMissao(m)}>
                        Focar
                      </button>
                      <button type="button" className="botao botao-contorno" onClick={() => devolver(m)}>
                        Voltar ao Quadro
                      </button>
                      <button type="button" className="botao-icone" aria-label={`Editar ${m.titulo}`} title="Editar" onClick={() => setEditando(m)}>
                        <Lapis tamanho={18} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      {agendando && (
        <AgendarMissao
          missao={agendando}
          usoDe={(data) => usoDe(data, agendando.id)}
          aoAgendar={(escolha) => agendar(agendando, escolha)}
          aoFechar={() => setAgendando(null)}
        />
      )}
      {editando && (
        <EditarMissao
          missao={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={salvar}
          aoExcluir={(id) => tentar(() => acoes.excluir(id), 'Missão excluída.')}
        />
      )}
    </div>
  )
}
