import { supabase } from '../lib/supabase.js'
import PainelHoras from './PainelHoras.jsx'
import PainelFoco from './PainelFoco.jsx'
import PainelDiario from './PainelDiario.jsx'
import PainelRevisao from './PainelRevisao.jsx'
import PainelNotificacoes from './PainelNotificacoes.jsx'
import LinhaVersao from './LinhaVersao.jsx'

// Todas as configurações num lugar só
export default function Ajustes({ usuario, personagem, foco, diario, revisoes, planejamento, avisar }) {
  return (
    <div className="ajustes">
      <PainelHoras avisar={avisar} planejamento={planejamento} />
      <div className="ajustes-coluna">
        <PainelFoco focoSemana={personagem.focoSemana} foco={foco} avisar={avisar} parte="ajustes" />
        <section className="painel" aria-labelledby="titulo-lembretes-rotina">
          <h2 id="titulo-lembretes-rotina" className="painel-titulo">
            DIÁRIO E REVISÃO
          </h2>
          <span className="rotulo">DIÁRIO DE BORDO</span>
          <PainelDiario diario={diario} avisar={avisar} parte="lembrete" />
          <span className="rotulo">REVISÃO DA SEMANA</span>
          <PainelRevisao revisoes={revisoes} avisar={avisar} parte="lembrete" />
        </section>
      </div>
      <PainelNotificacoes avisar={avisar} />
      <section className="painel painel-largo ajustes-conta" aria-labelledby="titulo-conta">
        <h2 id="titulo-conta" className="painel-titulo">
          CONTA
        </h2>
        <p className="texto-suave">{usuario?.email}</p>
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => supabase.auth.signOut()}>
          Sair da conta
        </button>
        <LinhaVersao />
      </section>
    </div>
  )
}
