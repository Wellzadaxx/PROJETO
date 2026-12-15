// Atalho para o diário de bordo de hoje (lateral no PC, faixa no celular)
export default function CartaoDiario({ diario, aoAbrir, className = '' }) {
  const { hoje, escritoHoje, prefs } = diario
  const agora = new Date()
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
  const naHora = prefs.diario_ativo && !escritoHoje && hora >= prefs.diario_hora
  const primeira = hoje?.fiz?.split('\n').find((l) => l.trim()) ?? hoje?.amanha
  return (
    <section className={`painel cartao-diario ${naHora ? 'cartao-diario-hora' : ''} ${className}`} aria-labelledby={`titulo-diario-${className || 'pc'}`}>
      <h2 id={`titulo-diario-${className || 'pc'}`} className="painel-titulo">
        DIÁRIO DE BORDO
      </h2>
      {escritoHoje ? (
        <p className="texto-suave cartao-diario-texto" title={primeira}>
          ✓ Escrito hoje{primeira ? `: ${primeira.replace(/^-\s*/, '')}` : ''}
        </p>
      ) : (
        <p className="texto-suave cartao-diario-texto">{naHora ? 'Hora de fechar o dia: 2 ou 3 linhas.' : `Ainda não escrito hoje${prefs.diario_ativo ? ` · lembrete às ${prefs.diario_hora}` : ''}.`}</p>
      )}
      <button type="button" className={`botao ${naHora ? 'botao-ouro' : 'botao-contorno'} botao-pequeno`} onClick={aoAbrir}>
        {escritoHoje ? 'Editar' : 'Escrever'}
      </button>
    </section>
  )
}
