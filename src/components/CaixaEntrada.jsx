import { DIAS_PARADO, diasNaCaixa } from '../lib/caixa.js'
import { hojeISO, nomeDoDiaFrase } from '../lib/tempo.js'
import { useState } from 'react'
import CapturaRapida from './CapturaRapida.jsx'
import ImportarLista from './ImportarLista.jsx'

// Topo do Quadro: o que foi anotado rápido e ainda não foi organizado
export default function CaixaEntrada({ caixa, avisar, aoOrganizar }) {
  const { itens, carregando } = caixa
  const [importando, setImportando] = useState(false)
  return (
    <section className="painel-secao caixa-entrada moldura-fina" aria-labelledby="titulo-caixa">
      <div className="caixa-topo">
        <h2 id="titulo-caixa" className="secao-titulo secao-titulo-menor">
          Caixa de entrada <span className="contador">{itens.length}</span>
        </h2>
        {itens.length > 0 && (
          <button type="button" className="botao botao-ouro" onClick={() => aoOrganizar(itens[0].id)}>
            Organizar {itens.length === 1 ? 'o item' : `os ${itens.length}`}
          </button>
        )}
      </div>
      <p className="texto-suave secao-ajuda">
        Anote na hora do pedido e organize depois. Itens da caixa não contam no limite do dia. No Windows: Ctrl+Shift+Espaço de qualquer programa.
      </p>
      {importando && <ImportarLista avisar={avisar} aoFechar={() => setImportando(false)} />}
      <CapturaRapida autoFocus={false} rotulo="ANOTAR NA CAIXA" aoColarLista={() => setImportando(true)} aoAnotar={(item) => avisar(item.enviado ? 'Anotado na caixa.' : 'Anotado na caixa (sem internet: sobe quando a conexão voltar).')} />
      {!carregando && itens.length > 0 && (
        <ul className="lista caixa-lista">
          {itens.map((i) => {
            const dias = diasNaCaixa(i)
            return (
              <li key={i.id} className="caixa-item">
                <div className="missao-texto">
                  <div className="missao-titulo">{i.titulo}</div>
                  <div className="missao-meta">
                    {i.pedido_por && <span className="etiqueta etiqueta-pedido">↳ {i.pedido_por}</span>}
                    {i.dia_sugerido && i.dia_sugerido >= hojeISO() && (
                      <span className="etiqueta etiqueta-azul">SUGERIDO: {i.dia_sugerido === hojeISO() ? 'HOJE' : nomeDoDiaFrase(i.dia_sugerido).toUpperCase()}</span>
                    )}
                    {dias >= DIAS_PARADO ? (
                      <span className="etiqueta etiqueta-brasa" title="Parado na caixa: decida o destino">HÁ {dias} DIAS</span>
                    ) : (
                      <span className="texto-fraco">{dias === 0 ? 'hoje' : 'ontem'}</span>
                    )}
                    {i.pendente && <span className="etiqueta">SEM INTERNET</span>}
                  </div>
                </div>
                <button type="button" className="botao botao-contorno" onClick={() => aoOrganizar(i.id)} aria-label={`Organizar ${i.titulo}`}>
                  Organizar
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
