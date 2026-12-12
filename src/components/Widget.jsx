import { useEffect, useRef, useState } from 'react'
import { useMissoes } from '../lib/useMissoes.js'
import { usePersonagem } from '../lib/usePersonagem.js'
import { LIMITES, cabeNoDia, usoDoDia } from '../lib/prioridade.js'
import { ATRIBUTOS } from '../lib/rpg.js'
import { abrirAppPrincipal, arrastarJanela, esconderWidget, redimensionarWidget } from '../lib/desktop.js'
import Assistente from './Assistente.jsx'

// Janela do assistente no programa de Windows (sem barra, sempre por cima).
// Só o assistente: o app completo fica na outra janela.
export default function Widget() {
  const { missoes, emAndamento, emergencias, proximas, sessaoAberta, acoes } = useMissoes()
  const personagem = usePersonagem()
  const [aviso, setAviso] = useState(null)
  const timer = useRef(null)

  useEffect(() => {
    document.body.classList.add('corpo-widget')
    return () => clearTimeout(timer.current)
  }, [])

  function avisar(texto, tipo = 'sistema', acao = null) {
    clearTimeout(timer.current)
    setAviso({ texto, tipo, acao })
    timer.current = setTimeout(() => setAviso(null), acao ? 10000 : 4500)
  }

  async function tentar(fn, mensagemOk) {
    try {
      await fn()
      if (mensagemOk) avisar(mensagemOk)
      return true
    } catch (e) {
      avisar(e.message?.startsWith('Sem internet') ? e.message : `Algo deu errado: ${e.message}`, 'erro')
      return false
    }
  }

  async function adicionar(dados, limpar) {
    const uso = usoDoDia(missoes)
    if (!cabeNoDia(dados.rank, dados.emergencia, uso)) {
      avisar(`Limite de rank ${dados.rank} cheio hoje (${uso[dados.rank]}/${LIMITES[dados.rank]}). Planeje no app completo.`, 'erro')
      return false
    }
    const ok = await tentar(() => acoes.adicionar(dados), 'Nova missão registrada.')
    if (ok) limpar?.()
    return ok
  }

  async function concluir(m) {
    try {
      const { xp, confirmado } = await acoes.concluir(m.id)
      const atributo = ATRIBUTOS.find((a) => a.contexto === m.contexto)
      if (confirmado) await personagem.carregar()
      else personagem.somarLocal(xp, atributo?.nome)
      avisar(`Missão concluída: ${m.titulo}. +${xp} XP${confirmado ? '' : ' (sem internet)'}`)
    } catch (e) {
      avisar(`Algo deu errado: ${e.message}`, 'erro')
    }
  }

  return (
    <div className="widget moldura">
      <Assistente
        emAndamento={emAndamento}
        sessaoAberta={sessaoAberta}
        emergencias={emergencias}
        proximas={proximas}
        personagem={personagem}
        aviso={aviso}
        acoesAviso={{
          confirmar: () => {
            const fn = aviso?.acao?.fn
            setAviso(null)
            fn?.()
          },
          dispensar: () => setAviso(null)
        }}
        aoIniciar={(m) => tentar(() => acoes.iniciar(m.id))}
        aoPausar={(m) => tentar(() => acoes.pausar(m.id), 'Missão pausada.')}
        aoConcluir={concluir}
        aoAdiar={(m) => tentar(() => acoes.adiarParaAmanha(m.id), `"${m.titulo}" foi para amanhã.`)}
        aoRemover={(m) => tentar(() => acoes.excluir(m.id), 'Missão removida.')}
        aoMover={(m, direcao) => {
          const ids = proximas.map((x) => x.id)
          const i = ids.indexOf(m.id)
          const j = i + direcao
          if (i < 0 || j < 0 || j >= ids.length) return
          ;[ids[i], ids[j]] = [ids[j], ids[i]]
          tentar(() => acoes.reordenar(ids))
        }}
        aoAdicionar={adicionar}
        aoAbrirApp={abrirAppPrincipal}
        aoFechar={esconderWidget}
        aoMudarNivel={redimensionarWidget}
        aoArrastar={arrastarJanela}
      />
    </div>
  )
}
