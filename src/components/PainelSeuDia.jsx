import { NOMES_DIA_SEMANA } from '../lib/revisao.js'
import { formatarDuracao } from '../lib/tempo.js'

const agoraHHMM = () => {
  const a = new Date()
  return `${String(a.getHours()).padStart(2, '0')}:${String(a.getMinutes()).padStart(2, '0')}`
}

// Lateral do Hoje em um cartão só: progresso, XP e sequência, diário e revisão
export default function PainelSeuDia({ concluidas, total, progresso, tempoHoje, personagem, diario, revisoes, aoAbrirDiario, aoAbrirRevisao }) {
  const { escritoHoje, prefs: pd } = diario
  const diarioNaHora = pd.diario_ativo && !escritoHoje && agoraHHMM() >= pd.diario_hora
  const { feita, naHora: revisaoNaHora, prefs: pr } = revisoes
  const seq = personagem.sequencia
  const faltam = personagem.xpParaProximo - personagem.xpNoNivel

  return (
    <section className="painel seu-dia" aria-labelledby="titulo-seu-dia">
      <h2 id="titulo-seu-dia" className="painel-titulo">
        SEU DIA
      </h2>
      <div className="barra" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Missões concluídas hoje">
        <div className="barra-preenchida" style={{ width: `${progresso}%` }} />
      </div>
      <div className="painel-linha">
        <span>
          {concluidas} de {total} missões
        </span>
        <span>{formatarDuracao(tempoHoje)}</span>
      </div>
      <p className="seu-dia-sistema">
        <span className="texto-ouro">+{personagem.xpHoje} XP</span> hoje ·{' '}
        {seq.feitoHoje ? `chama de ${seq.atual} ${seq.atual === 1 ? 'dia' : 'dias'} ✓` : seq.atual > 0 ? `conclua 1 para manter ${seq.atual} ${seq.atual === 1 ? 'dia' : 'dias'}` : 'conclua 1 para acender a chama'} · faltam {faltam} XP para o nível{' '}
        {personagem.nivel + 1}
      </p>

      <ul className="seu-dia-rotinas">
        <li className={diarioNaHora ? 'rotina-na-hora' : ''}>
          <div>
            <strong>Diário de bordo</strong>
            <span className="texto-fraco">{escritoHoje ? '✓ escrito hoje' : diarioNaHora ? 'hora de fechar o dia' : pd.diario_ativo ? `lembrete às ${pd.diario_hora}` : 'ainda não escrito'}</span>
          </div>
          <button type="button" className={`botao ${diarioNaHora ? 'botao-ouro' : 'botao-contorno'} botao-pequeno`} onClick={aoAbrirDiario}>
            {escritoHoje ? 'Editar' : 'Escrever'}
          </button>
        </li>
        <li className={revisaoNaHora ? 'rotina-na-hora' : ''}>
          <div>
            <strong>Revisão da semana</strong>
            <span className="texto-fraco">
              {feita ? '✓ feita' : revisaoNaHora ? 'hora da revisão (~10 min)' : pr.revisao_ativo ? `${NOMES_DIA_SEMANA[pr.revisao_dia].toLowerCase()} às ${pr.revisao_hora}` : 'quando quiser'}
            </span>
          </div>
          <button type="button" className={`botao ${revisaoNaHora ? 'botao-ouro' : 'botao-contorno'} botao-pequeno`} onClick={aoAbrirRevisao}>
            {feita ? 'Rever' : 'Começar'}
          </button>
        </li>
      </ul>
    </section>
  )
}
