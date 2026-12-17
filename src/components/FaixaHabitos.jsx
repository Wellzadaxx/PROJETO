// Faixa de hábitos no Hoje e no assistente: + e − com um toque, contagem e meta
export function textoMeta(h, s) {
  if (h.tipo === 'ruim') return s.hojeMenos > 0 ? `${s.hojeMenos}× hoje` : s.sequencia > 0 ? `${s.sequencia}d limpo` : 'hoje limpo'
  const alvo = h.meta ?? 1
  return `${s.periodoMais}/${alvo}${h.periodo === 'semana' ? ' sem' : ''}`
}

export function BotaoHabito({ habito: h, situacao: s, aoMarcar, compacto = false }) {
  const nome = `${h.icone ? `${h.icone} ` : ''}${h.nome}`
  return (
    <div className={`habito-chip ${s.metaBatida ? 'habito-ok' : ''} ${s.hojeMenos > 0 && h.tipo !== 'bom' ? 'habito-recaida' : ''} ${compacto ? 'habito-chip-compacto' : ''}`}>
      {h.tipo !== 'bom' && (
        <button type="button" className="habito-botao habito-menos" aria-label={`Marcar − em ${h.nome}`} title={`Marcar − em ${h.nome}`} onClick={() => aoMarcar(h, -1)}>
          −
        </button>
      )}
      <span className="habito-nome" title={`${nome}${s.sequencia ? ` · sequência de ${s.sequencia} ${h.periodo === 'semana' ? 'semana(s)' : 'dia(s)'}` : ''}`}>
        {nome}
        <span className="habito-conta">{textoMeta(h, s)}</span>
        {s.sequencia > 1 && <span className="habito-seq">🔥{s.sequencia}</span>}
      </span>
      {h.tipo !== 'ruim' && (
        <button type="button" className="habito-botao habito-mais" aria-label={`Marcar + em ${h.nome}`} title={`Marcar + em ${h.nome}`} onClick={() => aoMarcar(h, 1)}>
          +
        </button>
      )}
    </div>
  )
}

export default function FaixaHabitos({ habitos, aoMarcar, aoGerenciar, compacto = false }) {
  if (habitos.ativos.length === 0) {
    if (compacto || !aoGerenciar) return null
    return (
      <section className="faixa-habitos faixa-habitos-vazia" aria-label="Hábitos">
        <span className="texto-fraco">Hábitos: água, treino, estudo… marque com um toque e ganhe XP.</span>
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={aoGerenciar}>
          Criar hábito
        </button>
      </section>
    )
  }
  return (
    <section className={`faixa-habitos ${compacto ? 'faixa-habitos-compacta' : ''}`} aria-label="Hábitos de hoje">
      {!compacto && <span className="rotulo faixa-habitos-rotulo">HÁBITOS</span>}
      <div className="habitos-lista">
        {habitos.ativos.map((h) => (
          <BotaoHabito key={h.id} habito={h} situacao={habitos.situacaoDe(h)} aoMarcar={aoMarcar} compacto={compacto} />
        ))}
      </div>
      {aoGerenciar && !compacto && (
        <button type="button" className="botao-link faixa-habitos-gerenciar" onClick={aoGerenciar}>
          Gerenciar ›
        </button>
      )}
    </section>
  )
}
