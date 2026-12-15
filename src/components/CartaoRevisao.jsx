import { NOMES_DIA_SEMANA } from '../lib/revisao.js'

// Atalho para a revisão da semana (lateral da tela Hoje)
export default function CartaoRevisao({ revisoes, aoAbrir }) {
  const { feita, naHora, prefs, focoDaSemana } = revisoes
  return (
    <section className={`painel cartao-diario ${naHora ? 'cartao-diario-hora' : ''}`} aria-labelledby="titulo-cartao-revisao">
      <h2 id="titulo-cartao-revisao" className="painel-titulo">
        REVISÃO DA SEMANA
      </h2>
      <p className="texto-suave cartao-diario-texto">
        {feita
          ? `✓ Feita${focoDaSemana ? ` · foco: ${focoDaSemana}` : ''}`
          : naHora
            ? 'Hora da revisão: uns 10 minutos para fechar a semana.'
            : prefs.revisao_ativo
              ? `Lembrete: ${NOMES_DIA_SEMANA[prefs.revisao_dia].toLowerCase()} às ${prefs.revisao_hora}. Dá para fazer em qualquer dia.`
              : 'Dá para fazer em qualquer dia.'}
      </p>
      <button type="button" className={`botao ${naHora ? 'botao-ouro' : 'botao-contorno'} botao-pequeno`} onClick={aoAbrir}>
        {feita ? 'Rever' : 'Começar revisão'}
      </button>
    </section>
  )
}
