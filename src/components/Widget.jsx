import { useEffect, useRef, useState } from 'react'
import { useMissoes } from '../lib/useMissoes.js'
import { usePersonagem } from '../lib/usePersonagem.js'
import { LIMITES, cabeNoDia, usoDoDia } from '../lib/prioridade.js'
import { ATRIBUTOS } from '../lib/rpg.js'
import { abrirAppPrincipal, arrastarJanela, redimensionarWidget } from '../lib/desktop.js'
import Assistente from './Assistente.jsx'
import IconeWidget from './IconeWidget.jsx'
import { useFoco } from '../lib/useFoco.js'
import { acaoCopiarAviso, conferirPassos } from '../lib/pedidoPor.js'
import { anotarNaCaixa } from '../lib/caixa.js'
import { ABRIR_DIARIO, useDiario } from '../lib/diario.js'
import { ABRIR_REVISAO, useRevisoes } from '../lib/revisao.js'
import { ABRIR_PLANEJAR, usePlanejamento } from '../lib/planejamento.js'
import { useHabitos } from '../lib/habitos.js'
import { blocoDeAgora } from '../lib/agenda.js'
import { avisarTodos } from '../lib/canal.js'
import { ABRIR_TREINO, CHAVE_ABRIR_TREINO, useTreinoAgora } from '../lib/treino.js'

// Janela do assistente no programa de Windows (sem barra, sempre por cima).
// Começa como um ícone; o clique abre o painel com as opções.
export default function Widget() {
  const { missoes, emAndamento, emergencias, proximas, sessaoAberta, acoes } = useMissoes()
  const planejamento = usePlanejamento()
  const habitos = useHabitos()
  const treinoAgora = useTreinoAgora()
  const personagem = usePersonagem()
  const [aviso, setAviso] = useState(null)
  const [aberto, setAberto] = useState(false)
  const timer = useRef(null)
  const diario = useDiario()
  const revisoes = useRevisoes()
  const [, setRelogio] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setRelogio((v) => v + 1), 60_000)
    return () => clearInterval(id)
  }, [])
  const agora = new Date()
  const horaAgora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
  const diarioPendente = !diario.carregando && diario.prefs.diario_ativo && !diario.escritoHoje && horaAgora >= diario.prefs.diario_hora
  const escreverDiario = async () => {
    avisarTodos(ABRIR_DIARIO)
    await abrirAppPrincipal()
  }
  const foco = useFoco({
    missoes,
    sessaoAberta,
    acoes,
    aoTerminarFoco: ({ missao, xp, confirmado, erro }) => {
      if (erro) return avisar(`Não consegui fechar o foco: ${erro.message}`, 'erro')
      const atributo = ATRIBUTOS.find((a) => a.contexto === missao?.contexto)
      if (xp > 0) {
        if (confirmado) personagem.carregar()
        else personagem.somarLocal(xp, atributo?.nome)
      }
      avisar(`Foco concluído${xp > 0 ? `: +${xp} XP` : ''}. Hora da pausa.`)
    },
    aoTerminarPausa: () => avisar('A pausa acabou. Bora voltar?')
  })

  useEffect(() => {
    document.body.classList.add('corpo-widget')
    // Garante o tamanho de ícone ao iniciar (inclusive em versões antigas do programa)
    redimensionarWidget('icone').catch(() => {})
    return () => clearTimeout(timer.current)
  }, [])

  async function abrir() {
    await redimensionarWidget('compacto').catch(() => {})
    setAberto(true)
  }

  async function recolher() {
    await redimensionarWidget('icone').catch(() => {})
    setAberto(false)
  }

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

  async function concluir(m, forcar = false) {
    if (!forcar && !conferirPassos(m, avisar, () => concluir(m, true))) return
    try {
      const { xp, confirmado } = await acoes.concluir(m.id)
      const atributo = ATRIBUTOS.find((a) => a.contexto === m.contexto)
      if (confirmado) await personagem.carregar()
      else personagem.somarLocal(xp, atributo?.nome)
      avisar(`Missão concluída: ${m.titulo}. +${xp} XP${confirmado ? '' : ' (sem internet)'}`, 'sistema', acaoCopiarAviso(m, avisar))
    } catch (e) {
      avisar(`Algo deu errado: ${e.message}`, 'erro')
    }
  }

  if (!aberto) {
    const inicio = emAndamento && sessaoAberta?.missao_id === emAndamento.id ? sessaoAberta.inicio : null
    return (
      <IconeWidget
        aoAbrir={abrir}
        aoArrastar={arrastarJanela}
        emAndamento={emAndamento}
        inicio={inicio}
        emergencias={emergencias.length}
        lembrete={
          !revisoes.carregando && revisoes.naHora
            ? 'revisão da semana pendente'
            : diarioPendente
              ? 'diário de bordo de hoje ainda não escrito'
              : ''
        }
        foco={
          foco.fase === 'foco'
            ? { fase: 'foco', restante: foco.sessao.restante, duracao: foco.sessao.duracao, acabou: false }
            : foco.fase === 'pausa'
              ? { fase: 'pausa', restante: foco.pausa.restante, duracao: foco.pausa.duracao, acabou: foco.pausa.acabou }
              : null
        }
      />
    )
  }

  return (
    <div className="widget moldura">
      <Assistente
        cargaMin={usoDoDia(missoes).min}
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
        aoFocar={(m) => tentar(() => foco.focar(m))}
        aoAnotar={async (texto) => {
          try {
            const item = await anotarNaCaixa(texto)
            avisar(item.enviado ? 'Anotado na caixa de entrada.' : 'Anotado na caixa (sem internet).')
            return true
          } catch (e) {
            avisar(e.message, 'erro')
            return false
          }
        }}
        foco={foco}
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
        diarioPendente={diarioPendente}
        aoEscreverDiario={escreverDiario}
        planejarPendente={!planejamento.carregando && planejamento.naHora}
        habitos={habitos}
        agoraAgenda={blocoDeAgora(missoes)}
        aoMarcarHabito={async (h, valor) => {
          try {
            const xp = await habitos.marcar(h, valor)
            avisar(valor > 0 ? `+1 em ${h.nome}${xp ? ` · +${xp} XP` : ''}` : `− em ${h.nome}`, 'sucesso')
          } catch (e) {
            avisar(e.message, 'erro')
          }
        }}
        aoPlanejar={async () => {
          avisarTodos(ABRIR_PLANEJAR)
          await abrirAppPrincipal()
        }}
        revisaoPendente={!revisoes.carregando && revisoes.naHora}
        aoRevisar={async () => {
          avisarTodos(ABRIR_REVISAO)
          await abrirAppPrincipal()
        }}
        treinoAgora={treinoAgora}
        aoTreinar={async (m) => {
          try {
            localStorage.setItem(CHAVE_ABRIR_TREINO, m.rotina_dia_id)
          } catch {
            // sem armazenamento: abre só a aba
          }
          avisarTodos(ABRIR_TREINO)
          await abrirAppPrincipal()
        }}
        aoAbrirTreino={async () => {
          avisarTodos(ABRIR_TREINO)
          await abrirAppPrincipal()
        }}
        aoFechar={recolher}
        rotuloFechar="Recolher para o ícone"
        simboloFechar="–"
        aoMudarNivel={redimensionarWidget}
        aoArrastar={arrastarJanela}
      />
    </div>
  )
}
