import { useMemo, useState } from 'react'
import Rank from '../Rank.jsx'
import { hojeISO } from '../../lib/tempo.js'
import { quandoDaMissao } from './CartaoMissao.jsx'

export const TIPO_ARRASTE_MISSAO = 'text/x-missao-id'

const STATUS = { em_andamento: 'EM ANDAMENTO', pausada: 'PAUSADA' }

// Painel com as missões que já existem: arraste para o mural (ou toque para pôr no centro)
export default function PainelMissoes({ lista, noMural, carregando, aoAdicionar, aoFechar }) {
  const [busca, setBusca] = useState('')
  const grupos = useMemo(() => {
    const hoje = hojeISO()
    const termo = busca.trim().toLowerCase()
    const abertas = lista.filter((m) => m.status !== 'concluida' && (!termo || m.titulo.toLowerCase().includes(termo)))
    const porTitulo = (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')
    return [
      ['HOJE', abertas.filter((m) => m.data_planejada && m.data_planejada <= hoje).sort(porTitulo)],
      ['AGENDADAS', abertas.filter((m) => m.data_planejada && m.data_planejada > hoje).sort((a, b) => a.data_planejada.localeCompare(b.data_planejada) || porTitulo(a, b))],
      ['NO QUADRO', abertas.filter((m) => !m.data_planejada).sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || porTitulo(a, b))]
    ].filter(([, ms]) => ms.length > 0)
  }, [lista, busca])

  return (
    <aside className="painel-missoes" data-controle aria-label="Missões para pôr no mural">
      <div className="painel-missoes-topo">
        <h3>MISSÕES</h3>
        <button type="button" className="painel-missoes-fechar" aria-label="Fechar painel de missões" onClick={aoFechar}>
          ✕
        </button>
      </div>
      <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar missão…" aria-label="Buscar missão" />
      <div className="painel-missoes-lista">
        {carregando && lista.length === 0 && <p className="painel-missoes-dica">Carregando…</p>}
        {!carregando && grupos.length === 0 && <p className="painel-missoes-dica">{busca ? 'Nenhuma missão com esse nome.' : 'Nenhuma missão aberta.'}</p>}
        {grupos.map(([nome, ms]) => (
          <section key={nome} aria-label={nome}>
            <h4>{nome}</h4>
            {ms.map((m) => (
              <button
                key={m.id}
                type="button"
                className="painel-missao"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(TIPO_ARRASTE_MISSAO, m.id)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                onClick={() => aoAdicionar(m.id)}
                title="Arraste para o mural ou clique para pôr no centro"
              >
                <Rank rank={m.rank} tamanho="pequeno" />
                <span className="painel-missao-texto">
                  {m.titulo}
                  <small>
                    {STATUS[m.status] ?? quandoDaMissao(m)}
                    {noMural.has(m.id) ? ' · NO MURAL' : ''}
                  </small>
                </span>
              </button>
            ))}
          </section>
        ))}
      </div>
      <p className="painel-missoes-dica">Arraste para o mural ou clique para pôr no centro. Entra como ícone; dá para virar cartão.</p>
    </aside>
  )
}
