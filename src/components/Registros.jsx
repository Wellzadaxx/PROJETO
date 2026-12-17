import PainelDiario from './PainelDiario.jsx'
import PainelRevisao from './PainelRevisao.jsx'
import PainelFoco from './PainelFoco.jsx'

// Progresso → Diário e revisões: o que foi escrito e as horas de foco da semana
export default function Registros({ diario, revisoes, personagem, foco, avisar, aoEditarDiario, aoAbrirRevisao }) {
  return (
    <div className="registros">
      <PainelDiario diario={diario} avisar={avisar} aoEditar={aoEditarDiario} parte="registro" />
      <div className="registros-coluna">
        <PainelRevisao revisoes={revisoes} avisar={avisar} aoAbrir={aoAbrirRevisao} parte="registro" />
        <PainelFoco focoSemana={personagem.focoSemana} foco={foco} avisar={avisar} parte="registro" />
      </div>
    </div>
  )
}
