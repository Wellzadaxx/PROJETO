import { dataCurta } from '../lib/tempo.js'

// Conquistas: as obtidas em cor, as que faltam em cinza com o progresso
export default function PainelConquistas({ conquistas }) {
  const lista = [...conquistas.lista].sort((a, b) => (b.obtida_em ? 1 : 0) - (a.obtida_em ? 1 : 0) || b.atual / b.meta - a.atual / a.meta)
  const obtidas = lista.filter((c) => c.obtida_em).length
  return (
    <section className="painel" aria-labelledby="titulo-conquistas">
      <h2 id="titulo-conquistas" className="painel-titulo">
        CONQUISTAS <span className="contador">{obtidas}/{lista.length}</span>
      </h2>
      {lista.length === 0 ? (
        <p className="texto-fraco painel-nota">Carregando…</p>
      ) : (
        <ul className="conquistas">
          {lista.map((c) => (
            <li key={c.chave} className={`conquista ${c.obtida_em ? 'conquista-obtida' : ''}`} title={`${c.descricao} · +${c.xp} XP`}>
              <span className="conquista-icone" aria-hidden="true">
                {c.icone}
              </span>
              <span className="conquista-texto">
                <strong>{c.nome}</strong>
                <span className="texto-fraco">{c.descricao}</span>
                {c.obtida_em ? (
                  <span className="conquista-data">Obtida em {dataCurta(c.obtida_em.slice(0, 10))} · +{c.xp} XP</span>
                ) : (
                  <span className="conquista-progresso">
                    <span className="barra barra-fina">
                      <span className="barra-preenchida" style={{ width: `${Math.round((c.atual / c.meta) * 100)}%` }} />
                    </span>
                    <span className="texto-fraco">
                      {c.atual}/{c.meta}
                    </span>
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
