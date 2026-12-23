import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase.js'
import { useMissoes } from '../lib/useMissoes.js'
import { amanhaISO, formatarDuracao, hojeISO, hojePorExtenso } from '../lib/tempo.js'
import { LIMITES, cabeNoDia, ordemSugerida, usoDoDia } from '../lib/prioridade.js'
import { Chama, Espada, Mais } from './Icones.jsx'
import Rank from './Rank.jsx'
import EmAndamento from './EmAndamento.jsx'
import ListaOrdenavel from './ListaOrdenavel.jsx'
import NovaMissao from './NovaMissao.jsx'
import EditarMissao from './EditarMissao.jsx'
import Matriz from './Matriz.jsx'
import Acampamento from './Acampamento.jsx'
import Quadro, { ID_TITULO_QUADRO } from './Quadro.jsx'
import Murais, { EVENTO_NOVO_MURAL } from './mural/Murais.jsx'
import { EVENTO_CRIAR } from './mural/EditorMural.jsx'
import MissaoItem from './MissaoItem.jsx'
import { CONTEXTOS } from '../lib/contextos.js'
import { usePersonagem } from '../lib/usePersonagem.js'
import { ATRIBUTOS } from '../lib/rpg.js'
import Personagem, { nomeDoUsuario } from './Personagem.jsx'
import SubiuNivel from './SubiuNivel.jsx'
import Assistente from './Assistente.jsx'
import { temJanelaFlutuante, useJanelaFlutuante } from '../lib/useJanelaFlutuante.js'
import { useConexao } from '../lib/offline.js'
import { emTauri, mostrarWidget } from '../lib/desktop.js'
import { useFoco } from '../lib/useFoco.js'
import { EVENTO_FOCAR, formatarRestante } from '../lib/foco.js'
import TelaFoco from './TelaFoco.jsx'
import CapturaRapida from './CapturaRapida.jsx'
import { anotarNaCaixa, useCaixa } from '../lib/caixa.js'
import { ABRIR_DIARIO, useDiario } from '../lib/diario.js'
import { ouvirMudancas as ouvirCanal } from '../lib/canal.js'
import ProtecaoErro from './ProtecaoErro.jsx'
import { ABRIR_TREINO, CHAVE_ABRIR_TREINO, useTreinoAgora } from '../lib/treino.js'
import { notificar } from '../lib/foco.js'
import DialogoDiario from './DialogoDiario.jsx'
import RecadoAmanha from './RecadoAmanha.jsx'
import RevisaoSemana from './RevisaoSemana.jsx'
import { ABRIR_REVISAO, useRevisoes } from '../lib/revisao.js'
import FiltroGrupo from './FiltroGrupo.jsx'
import { SEM_GRUPO, gruposDaLista, passaGrupo, usePreferenciaLocal } from '../lib/grupos.js'
import Historico from './Historico.jsx'
import Limites from './Limites.jsx'
import { minutosDaMissao, minutosDisponiveis, textoDaCarga } from '../lib/estimativa.js'
import PlanejarDia from './PlanejarDia.jsx'
import { ABRIR_PLANEJAR, usePlanejamento } from '../lib/planejamento.js'
import FaixaHabitos from './FaixaHabitos.jsx'
import { useHabitos } from '../lib/habitos.js'
import Estatisticas from './Estatisticas.jsx'
import ImportarLista from './ImportarLista.jsx'
import AgendaDia from './AgendaDia.jsx'
import { blocoDeAgora, useExpediente } from '../lib/agenda.js'
import CartaoChefao from './CartaoChefao.jsx'
import PainelConquistas from './PainelConquistas.jsx'
import PainelSeuDia from './PainelSeuDia.jsx'
import Registros from './Registros.jsx'
import Ajustes from './Ajustes.jsx'
import SubAbas from './SubAbas.jsx'
import Academia from './Academia.jsx'
import Contratos, { RetornoFeito } from './Contratos.jsx'
import { CHAVE_COMPARTILHADO } from './Referencias.jsx'
import { extrairLink } from '../lib/contratosRegras.js'
import { ehMissaoDeRetorno, empresaDaMissao } from '../lib/contratos.js'
import { useChefao, useConquistas, useOuro } from '../lib/tesouro.js'
import { acaoCopiarAviso, conferirPassos } from '../lib/pedidoPor.js'

// Menu: 5 seções + Ajustes. Cada seção pode ter abas internas (o valor de `aba` é sempre a aba interna)
const SECOES = [
  { id: 'hoje', nome: 'Hoje', titulo: 'Hoje', abas: [['hoje', 'Hoje']] },
  { id: 'quadro', nome: 'Quadro', titulo: 'Quadro de Missões', abas: [['quadro', 'Lista'], ['mural', 'Mural'], ['matriz', 'Matriz']] },
  { id: 'acampamento', nome: 'Acampamento', curto: 'Acampar', titulo: 'Acampamento', abas: [['acampamento', 'Acampamento']] },
  { id: 'progresso', nome: 'Progresso', titulo: 'Progresso', abas: [['historico', 'Histórico'], ['estatisticas', 'Estatísticas'], ['conquistas', 'Conquistas'], ['registros', 'Diário e revisões']] },
  { id: 'contratos', nome: 'Contratos', titulo: 'Contratos', abas: [['empresas', 'Empresas'], ['funil', 'Funil'], ['projetos', 'Projetos'], ['referencias', 'Referências']] },
  { id: 'academia', nome: 'Academia', titulo: 'Academia', abas: [['treino', 'Treino'], ['dieta', 'Dieta'], ['alimentos', 'Alimentos'], ['exercicios', 'Exercícios']] },
  { id: 'heroi', nome: 'Herói', titulo: 'Herói', abas: [['personagem', 'Ficha'], ['tesouro', 'Tesouro']] },
  { id: 'ajustes', nome: 'Ajustes', titulo: 'Ajustes', abas: [['ajustes', 'Ajustes']] }
]
const secaoDe = (aba) => SECOES.find((s) => s.abas.some(([id]) => id === aba)) ?? SECOES[0]
const SUBTITULOS = {
  quadro: 'Tudo o que precisa fazer uma vez. Agende quando couber.',
  mural: 'Ideias soltas, notas e rascunhos.',
  matriz: 'Importante × urgente: o que fazer agora, agendar, delegar ou deixar.',
  acampamento: 'Planeje o dia seguinte e suas rotinas',
  historico: 'Missões concluídas, com filtro por data.',
  estatisticas: 'Tempo por grupo, horários que mais rendem e hábitos.',
  conquistas: 'Marcos da jornada. Cada um dá XP.',
  registros: 'O que você escreveu no diário, as revisões e o foco da semana.',
  tesouro: 'Ganhe ouro com XP e troque por recompensas suas.',
  ajustes: 'Horas de trabalho, foco, lembretes e notificações.',
  empresas: 'Empresas abordadas, agrupadas por ramo, com o histórico de cada conversa.',
  referencias: 'Sites de exemplo e prints, agrupados por ramo.',
  projetos: 'Sites que você faz: conceitos para abordar e sites fechados com clientes.',
  funil: 'Uma coluna por etapa. Arraste a empresa (ou use as setas) quando ela avançar.',
  treino: 'Rotinas, registro das séries e progressão de carga.',
  dieta: 'Metas, registro do dia e plano alimentar.',
  alimentos: 'Calorias e macros de 1.064 alimentos, por 100 g ou por medida.',
  exercicios: 'Exercícios com músculos trabalhados, equipamento e dica de execução.'
}
const ABAS_COM_FORMULARIO = ['hoje', 'matriz']

export default function Hoje({ usuario }) {
  const { missoes, emAndamento, emergencias, proximas, concluidas, sessaoAberta, carregando, erro, ultimaSincronizacao, carregar, acoes } = useMissoes()
  const conexao = useConexao()
  // Aba aberta: continua a mesma ao recarregar a página (só nesta aba do navegador)
  const [aba, setAbaEstado] = useState(() => sessionStorage.getItem('dm-aba') || 'hoje') // 'hoje' | 'quadro' | 'mural' | 'matriz' | 'acampamento' | 'personagem'
  const setAba = (nova) => {
    sessionStorage.setItem('dm-aba', nova)
    sessionStorage.setItem(`dm-sub-${secaoDe(nova).id}`, nova)
    setAbaEstado(nova)
    setMenuMural(false)
  }
  const secao = secaoDe(aba)
  // Abre a seção na última aba interna usada nela
  const abrirSecao = (id) => {
    const sec = SECOES.find((x) => x.id === id)
    const ultima = sessionStorage.getItem(`dm-sub-${id}`)
    setAba(sec.abas.some(([a]) => a === ultima) ? ultima : sec.abas[0][0])
  }
  const abrirAcampamento = (parte) => {
    sessionStorage.setItem('dm-acamp-aba', parte)
    setAba('acampamento')
  }

  const [filtro, setFiltro] = useState('') // contexto ('' = todos)
  const [filtroGrupo, setFiltroGrupo] = useState('') // grupo ('' = todos)
  const [versaoRotina, setVersaoRotina] = useState(0)
  const personagem = usePersonagem()
  const flutuante = useJanelaFlutuante()
  const [subiu, setSubiu] = useState(null)
  const [retornoFeito, setRetornoFeito] = useState(null) // empresa da missão "Retornar: …" que acabou de ser concluída
  const [editando, setEditando] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [mostrarConcluidas, setMostrarConcluidas] = useState(false)
  const [novaNoCelular, setNovaNoCelular] = useState(false)
  const [menuMural, setMenuMural] = useState(false)
  const [telaFoco, setTelaFoco] = useState(false)
  const [captura, setCaptura] = useState(false)
  const caixa = useCaixa()
  const naCaixa = caixa.itens.length
  const diario = useDiario()
  const [diaDiario, setDiaDiario] = useState(null) // dia aberto no diálogo do diário
  const revisoes = useRevisoes()
  const [revisando, setRevisando] = useState(false)
  const [planejando, setPlanejando] = useState(false)
  const [importando, setImportando] = useState(false)
  const planejamento = usePlanejamento()
  const habitos = useHabitos()
  const expediente = useExpediente()
  const ouro = useOuro()
  const conquistas = useConquistas()
  const treinoAgora = useTreinoAgora()
  const chefao = useChefao()

  // XP mudou: confere conquistas novas e atualiza ouro e chefão
  const xpVisto = useRef(null)
  useEffect(() => {
    if (!personagem.carregado) return
    if (xpVisto.current === personagem.xpTotal) return
    const primeiraVez = xpVisto.current === null
    xpVisto.current = personagem.xpTotal
    const t = setTimeout(async () => {
      ouro.carregar()
      if (!primeiraVez) chefao.carregar()
      await verificarConquistas()
    }, primeiraVez ? 1500 : 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personagem.xpTotal, personagem.carregado])
  async function verificarConquistas() {
    const novas = await conquistas.verificar()
    if (novas.length) {
      const xp = novas.reduce((s, c) => s + c.xp, 0)
      avisar(`🏆 ${novas.length === 1 ? 'Conquista' : `${novas.length} conquistas`}: ${novas.map((c) => `${c.icone} ${c.nome}`).join(', ')} · +${xp} XP`, 'sucesso', { rotulo: 'Ver', fn: () => setAba('conquistas') })
      personagem.carregar()
    }
  }
  // Contratos não dão XP direto: conversa registrada, proposta, contrato fechado e portfólio conferem as conquistas
  useEffect(
    () =>
      ouvirCanal((tipo) => {
        if (tipo === 'contratos-progresso') setTimeout(verificarConquistas, 600)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const [visao, setVisao] = usePreferenciaLocal('dm-hoje-visao', 'lista')

  async function marcarHabito(h, valor) {
    try {
      const xp = await habitos.marcar(h, valor)
      const s = habitos.situacaoDe(h)
      avisar(
        valor > 0 ? `+1 em ${h.nome}${xp ? ` · +${xp} XP` : ''}` : `− registrado em ${h.nome}. Amanhã é outro dia.`,
        valor > 0 ? 'sucesso' : 'sistema',
        { rotulo: 'Desfazer', fn: () => habitos.desfazer(h, valor).then(() => xp && personagem.carregar()).catch((e) => avisar(e.message, 'erro')) }
      )
      if (xp) personagem.carregar()
      return s
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }
  const timerAviso = useRef(null)
  const foco = useFoco({
    missoes,
    sessaoAberta,
    acoes,
    aoTerminarFoco: ({ missao, xp, confirmado, erro, pausa }) => {
      if (erro) return avisar(`Não consegui fechar o foco: ${erro.message}`, 'erro')
      const atributo = ATRIBUTOS.find((a) => a.contexto === missao?.contexto)
      if (xp > 0) {
        if (confirmado) personagem.carregar()
        else personagem.somarLocal(xp, atributo?.nome)
      }
      const minPausa = pausa ? Math.round((new Date(pausa.fim) - new Date(pausa.inicio)) / 60000) : 0
      avisar(
        `Foco concluído${missao ? `: ${missao.titulo}` : ''}.` +
          (xp > 0 ? ` +${xp} XP${atributo ? ` ${atributo.nome}` : ''}.` : '') +
          (pausa && !pausa.avisada ? ` Pausa${pausa.longa ? ' longa' : ''} de ${minPausa} min.` : '')
      )
    },
    aoTerminarPausa: () => avisar('A pausa acabou. Bora voltar ao foco?')
  })
  // Valores mais recentes para o ouvinte de "focar" vindo do Quadro/Mural
  const recentes = useRef({})
  const recentesDiario = useRef({})
  recentesDiario.current = diario
  const recentesRevisao = useRef({})
  recentesRevisao.current = revisoes
  recentes.current = { missoes, foco, uso: usoDoDia(missoes) }

  function avisar(texto, tipo = 'sistema', acao = null) {
    clearTimeout(timerAviso.current)
    setAviso({ texto, tipo, acao })
    timerAviso.current = setTimeout(() => setAviso(null), acao ? 10000 : 4500)
  }
  useEffect(() => () => clearTimeout(timerAviso.current), [])

  // Link compartilhado pelo celular (menu Compartilhar → Diário de Missões): vira uma referência em Contratos
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    if (!p.has('link') && !p.has('texto')) return
    const texto = p.get('texto') ?? ''
    const url = extrairLink(p.get('link')) ?? extrairLink(texto)
    window.history.replaceState(null, '', window.location.pathname)
    if (!url) {
      avisar('Não achei um link no que foi compartilhado.', 'erro')
      return
    }
    const resto = texto.replace(url, '').replace(/\s+/g, ' ').trim()
    sessionStorage.setItem(CHAVE_COMPARTILHADO, JSON.stringify({ url, titulo: p.get('titulo') ?? '', notas: resto }))
    setAba('referencias')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Contagem do foco no título da aba do navegador
  const tituloFoco = foco.fase === 'foco' ? `${formatarRestante(foco.sessao.restante)} · Foco` : foco.fase === 'pausa' ? `${foco.pausa.acabou ? 'Pausa acabou' : `${formatarRestante(foco.pausa.restante)} · Pausa`}` : ''
  useEffect(() => {
    document.title = tituloFoco ? `${tituloFoco} — Diário de Missões` : 'Diário de Missões'
  }, [tituloFoco])
  useEffect(() => () => (document.title = 'Diário de Missões'), [])
  useEffect(() => {
    if (!foco.fase) setTelaFoco(false)
  }, [foco.fase])

  // Diário de bordo: abrir pela notificação (?diario=1) ou pelo assistente do Windows
  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.get('diario') || url.searchParams.get('revisao') || url.searchParams.get('planejar')) {
      if (url.searchParams.get('diario')) setDiaDiario(hojeISO())
      if (url.searchParams.get('revisao')) setRevisando(true)
      if (url.searchParams.get('planejar')) {
        setAba('hoje')
        setPlanejando(true)
      }
      url.searchParams.delete('diario')
      url.searchParams.delete('revisao')
      url.searchParams.delete('planejar')
      window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    }
    return ouvirCanal((tipo) => {
      if (tipo === ABRIR_REVISAO) return setRevisando(true)
      if (tipo === ABRIR_PLANEJAR) {
        setAba('hoje')
        return setPlanejando(true)
      }
      if (tipo === ABRIR_TREINO) {
        const dia = localStorage.getItem(CHAVE_ABRIR_TREINO)
        localStorage.removeItem(CHAVE_ABRIR_TREINO)
        if (dia) sessionStorage.setItem('dm-treino-iniciar', dia)
        return setAba('treino')
      }
      if (tipo !== ABRIR_DIARIO) return
      setAba('hoje')
      setDiaDiario(hojeISO())
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Lembrete do diário no horário escolhido (uma vez por dia, com o app aberto)
  useEffect(() => {
    function conferir() {
      const { prefs, escritoHoje, carregando } = recentesDiario.current
      if (carregando || !prefs.diario_ativo || escritoHoje) return
      const agora = new Date()
      const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
      if (hora < prefs.diario_hora || localStorage.getItem('dm-diario-avisado') === hojeISO()) return
      localStorage.setItem('dm-diario-avisado', hojeISO())
      avisar('Hora do diário de bordo: 2 ou 3 linhas sobre o dia.', 'sistema', { rotulo: 'Escrever', fn: () => setDiaDiario(hojeISO()) })
      if (document.hidden) notificar('Diário de bordo', 'Como foi o dia? Escreva 2 ou 3 linhas.', 'dm-diario')
    }
    // Revisão da semana: uma vez no dia marcado, depois da hora
    function conferirRevisao() {
      const r = recentesRevisao.current
      if (r.carregando || !r.naHora || localStorage.getItem('dm-revisao-avisada') === hojeISO()) return
      localStorage.setItem('dm-revisao-avisada', hojeISO())
      avisar('Hora da revisão da semana: uns 10 minutos para fechar a semana.', 'sistema', { rotulo: 'Começar', fn: () => setRevisando(true) })
      if (document.hidden) notificar('Revisão da semana', '10 minutos para olhar a semana e deixar a próxima organizada.', 'dm-revisao')
    }
    const idRevisao = setInterval(conferirRevisao, 60_000)
    const primeiraRevisao = setTimeout(conferirRevisao, 6000)
    const id = setInterval(conferir, 60_000)
    const primeiro = setTimeout(conferir, 3000)
    return () => {
      clearInterval(id)
      clearTimeout(primeiro)
      clearInterval(idRevisao)
      clearTimeout(primeiraRevisao)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function salvarDiario(dia, campos) {
    const { xp, confirmado } = await diario.salvar(dia, campos)
    if (xp > 0) personagem.carregar()
    avisar(
      `Diário de ${dia === hojeISO() ? 'hoje' : 'bordo'} salvo.` +
        (xp > 0 ? ` +${xp} XP.` : '') +
        (confirmado ? '' : ' (sem internet: sobe quando a conexão voltar)')
    )
  }

  // Ctrl+Shift+Espaço dentro do app: anotar rápido na caixa
  useEffect(() => {
    function tecla(e) {
      if (e.ctrlKey && e.shiftKey && e.code === 'Space') {
        e.preventDefault()
        setCaptura(true)
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  // Focar numa missão do Quadro ou do Mural: traz para hoje (respeitando o limite do dia) e começa o foco
  useEffect(() => {
    async function ouvir(e) {
      const id = e.detail?.missaoId
      if (!id) return
      const { missoes: lista, foco: f, uso: usoAgora } = recentes.current
      let alvo = lista.find((m) => m.id === id)
      try {
        if (!alvo) {
          const { data, error } = await supabase.from('missoes').select('*').eq('id', id).single()
          if (error) throw error
          if (data.status === 'concluida') return avisar('Essa missão já foi concluída.', 'erro')
          if (!data.emergencia && !cabeNoDia(data.rank, false, usoAgora)) {
            return avisar(`Não cabe hoje: limite de rank ${data.rank} (${usoAgora[data.rank]}/${LIMITES[data.rank]}). Abra a missão e escolha outro dia.`, 'erro')
          }
          const { error: erroData } = await supabase.from('missoes').update({ data_planejada: hojeISO() }).eq('id', id)
          if (erroData) throw erroData
          alvo = data
        }
        await f.focar(alvo)
        setAba('hoje')
        setTelaFoco(true)
      } catch (erro) {
        avisar(navigator.onLine ? `Não consegui começar o foco: ${erro.message}` : 'Sem internet: para focar numa missão do Quadro, conecte-se primeiro.', 'erro')
      }
    }
    window.addEventListener(EVENTO_FOCAR, ouvir)
    return () => window.removeEventListener(EVENTO_FOCAR, ouvir)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Quando a fila offline é enviada: avisa e atualiza o XP com o que o banco confirmou
  useEffect(() => {
    if (!ultimaSincronizacao) return
    personagem.carregar()
    const { enviadas, falhas } = ultimaSincronizacao
    if (falhas.length > 0) {
      avisar(`Conexão de volta. ${enviadas} ${enviadas === 1 ? 'alteração enviada' : 'alterações enviadas'}, ${falhas.length} não puderam ser salvas (a missão pode ter sido apagada em outro aparelho).`, 'erro')
    } else if (enviadas > 0) {
      avisar(`Conexão de volta. ${enviadas} ${enviadas === 1 ? 'alteração sincronizada' : 'alterações sincronizadas'}.`)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimaSincronizacao])

  // Executa uma ação e mostra o erro, se houver. Devolve false quando falha.
  async function tentar(fn, mensagemOk) {
    try {
      await fn()
      if (mensagemOk) avisar(mensagemOk)
      return true
    } catch (e) {
      avisar(/^(Sem internet|Limite de)/.test(e.message ?? '') ? e.message : `Algo deu errado: ${e.message}`, 'erro')
      return false
    }
  }

  const uso = usoDoDia(missoes)
  const abertas = [emAndamento, ...emergencias, ...proximas].filter(Boolean)
  const total = abertas.length + concluidas.length
  const tempoHoje = concluidas.reduce((s, m) => s + m.tempo_gasto_seg, 0)
  const progresso = total ? Math.round((concluidas.length / total) * 100) : 0
  const gruposHoje = gruposDaLista(abertas)
  const grupoAtivo = filtroGrupo === SEM_GRUPO || gruposHoje.includes(filtroGrupo) ? filtroGrupo : ''
  const filtrando = Boolean(filtro || grupoAtivo)
  const filtrar = (lista) => (filtrando ? lista.filter((m) => (!filtro || m.contexto === filtro) && passaGrupo(m, grupoAtivo)) : lista)
  const emergenciasVisiveis = filtrar(emergencias)
  const proximasVisiveis = filtrar(proximas)

  // Adiciona respeitando o limite do dia. `limpar` esvazia o formulário.
  async function adicionar(dados, limpar) {
    if (!cabeNoDia(dados.rank, dados.emergencia, uso)) {
      avisar(
        `Limite de rank ${dados.rank} atingido hoje (${uso[dados.rank]}/${LIMITES[dados.rank]}). Marque como Emergência ou planeje para amanhã.`,
        'erro',
        {
          rotulo: 'Planejar para amanhã',
          fn: async () => {
            const ok = await tentar(() => acoes.adicionar({ ...dados, data_planejada: amanhaISO() }), 'Missão planejada para amanhã.')
            if (ok) limpar?.()
          }
        }
      )
      return false
    }
    const ok = await tentar(() => acoes.adicionar(dados), dados.emergencia ? 'Missão de Emergência registrada.' : 'Nova missão registrada.')
    // Aviso de dia cheio (só avisa): quando esta missão faz o dia passar das horas disponíveis
    const disponivel = minutosDisponiveis(hojeISO())
    const depois = uso.min + minutosDaMissao(dados)
    if (ok && depois > disponivel && uso.min <= disponivel) {
      avisar(`Dia cheio: ${textoDaCarga(depois, disponivel)}. Dá para seguir, mas talvez algo precise ir para amanhã.`, 'sistema')
    }
    if (ok && dados.emergencia && (dados.rank === 'A' || dados.rank === 'S')) {
      const pequena = proximas.find((m) => m.rank === 'C' && m.status === 'pendente')
      if (pequena) {
        avisar(`Emergência grande no dia. Quer adiar "${pequena.titulo}" para amanhã?`, 'sistema', {
          rotulo: 'Adiar para amanhã',
          fn: () => tentar(() => acoes.adiarParaAmanha(pequena.id), 'Missão adiada para amanhã.')
        })
      }
    }
    return ok
  }

  // Salva uma edição sem deixar estourar o limite do dia.
  // Devolve true ou o texto do erro (mostrado dentro da janela de edição).
  async function salvar(id, campos) {
    const original = missoes.find((m) => m.id === id)
    const entraHoje = campos.data_planejada <= hojeISO()
    const mudouAlgo =
      !original ||
      original.rank !== campos.rank ||
      (original.emergencia && !campos.emergencia) ||
      original.data_planejada > hojeISO()
    if (entraHoje && !campos.emergencia && mudouAlgo) {
      const usoSemEla = usoDoDia(missoes, id)
      if (!cabeNoDia(campos.rank, false, usoSemEla)) {
        return `Não cabe hoje: limite de rank ${campos.rank} (${usoSemEla[campos.rank]}/${LIMITES[campos.rank]}). Escolha outro dia, outro rank ou marque como Emergência.`
      }
    }
    try {
      // Saindo de hoje com o cronômetro ligado: pausa antes, para o tempo não correr escondido
      const saiDeHoje = !campos.data_planejada || campos.data_planejada > hojeISO()
      if (saiDeHoje && original?.status === 'em_andamento') await acoes.pausar(id)
      await acoes.salvar(id, campos)
      avisar(campos.data_planejada ? 'Missão atualizada.' : `"${campos.titulo}" foi guardada no Quadro.`)
      return true
    } catch (e) {
      return `Algo deu errado: ${e.message}`
    }
  }

  const handlers = {
    aoTreinar: (m) => {
      sessionStorage.setItem('dm-treino-iniciar', m.rotina_dia_id)
      setAba('treino')
    },
    aoIniciar: (m) =>
      tentar(() => acoes.iniciar(m.id), emAndamento && emAndamento.id !== m.id ? `"${emAndamento.titulo}" foi pausada.` : null),
    aoConcluir: async (m, { forcar = false } = {}) => {
      if (!forcar && !conferirPassos(m, avisar, () => handlers.aoConcluir(m, { forcar: true }))) return false
      try {
        const nivelAntes = personagem.nivel
        const tituloAntes = personagem.titulo
        const estavaCarregado = personagem.carregado
        const { xp, confirmado } = await acoes.concluir(m.id)
        const atributo = ATRIBUTOS.find((a) => a.contexto === m.contexto)
        const nova = confirmado ? await personagem.carregar() : personagem.somarLocal(xp, atributo?.nome)
        const ehChefe = confirmado && chefao.chefe?.missao?.id === m.id && !chefao.chefe.derrotado_em
        if (ehChefe) chefao.carregar()
        avisar(
          `Missão concluída: ${m.titulo}. +${xp} XP${atributo ? ` · +${xp} ${atributo.nome}` : ''}` +
            (confirmado ? '' : ' (sem internet: será confirmado quando a conexão voltar)') +
            (m.pedido_por ? ` Pedida por ${m.pedido_por}.` : '') +
            (ehChefe ? ' ☠ Chefão da semana derrotado: +30 XP e 15 de ouro!' : ''),
          'sistema',
          acaoCopiarAviso(m, avisar)
        )
        if (estavaCarregado && nova.nivel > nivelAntes) {
          setSubiu({ nivel: nova.nivel, rank: nova.rank, novoTitulo: nova.titulo !== tituloAntes ? nova.titulo : null })
        }
        // Retorno de Contratos feito: pede para registrar como foi a conversa
        if (ehMissaoDeRetorno(m)) {
          empresaDaMissao(m.id).then((empresa) => empresa && setRetornoFeito(empresa))
        }
        return true
      } catch (e) {
        avisar(`Algo deu errado: ${e.message}`, 'erro')
        return false
      }
    },
    aoEditar: (m) => setEditando(m),
    aoFocar: async (m) => {
      const ok = await tentar(() => foco.focar(m), emAndamento && emAndamento.id !== m.id ? `"${emAndamento.titulo}" foi pausada.` : null)
      if (ok) setTelaFoco(true)
      return ok
    }
  }

  // Props do assistente flutuante
  const propsAssistente = {
    treinoAgora,
    aoTreinar: (m) => handlers.aoTreinar(m),
    aoAbrirTreino: () => setAba('treino'),
    emAndamento,
    sessaoAberta,
    emergencias,
    proximas,
    personagem,
    aviso,
    acoesAviso: {
      confirmar: () => {
        const fn = aviso?.acao?.fn
        setAviso(null)
        fn?.()
      },
      dispensar: () => setAviso(null)
    },
    aoIniciar: handlers.aoIniciar,
    aoFocar: (m) => tentar(() => foco.focar(m)),
    diarioPendente:
      diario.prefs.diario_ativo &&
      !diario.escritoHoje &&
      `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` >= diario.prefs.diario_hora,
    aoEscreverDiario: () => setDiaDiario(hojeISO()),
    revisaoPendente: revisoes.naHora,
    aoRevisar: () => setRevisando(true),
    planejarPendente: planejamento.naHora,
    agoraAgenda: blocoDeAgora(missoes),
    habitos,
    aoMarcarHabito: marcarHabito,
    aoPlanejar: () => setPlanejando(true),
    aoAnotar: async (texto) => {
      try {
        const item = await anotarNaCaixa(texto)
        avisar(item.enviado ? 'Anotado na caixa de entrada.' : 'Anotado na caixa (sem internet).')
        return true
      } catch (e) {
        avisar(e.message, 'erro')
        return false
      }
    },
    foco,
    aoPausar: (m) => tentar(() => acoes.pausar(m.id), foco.fase === 'foco' && foco.sessao?.missao_id === m.id ? 'Foco encerrado.' : 'Missão pausada.'),
    aoConcluir: handlers.aoConcluir,
    aoAdiar: (m) => tentar(() => acoes.adiarParaAmanha(m.id), `"${m.titulo}" foi para amanhã.`),
    aoRemover: (m) => tentar(() => acoes.excluir(m.id), 'Missão removida.'),
    aoMover: (m, direcao) => {
      const ids = proximas.map((x) => x.id)
      const i = ids.indexOf(m.id)
      const j = i + direcao
      if (i < 0 || j < 0 || j >= ids.length) return
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
      tentar(() => acoes.reordenar(ids))
    },
    aoAdicionar: adicionar,
    // Nível 3: traz a janela principal para a frente (no painel, só fecha o painel)
    aoAbrirApp:
      flutuante.modo === 'janela'
        ? () => {
            setAba('hoje')
            window.focus()
          }
        : flutuante.fechar
  }

  return (
    <div className="app">
      <header className="topo">
        <div className="topo-marca">
          <Espada tamanho={28} />
          <span className="titulo-medieval topo-titulo">Diário de Missões</span>
        </div>
        {(!conexao.online || conexao.pendentes > 0) && (
          <span
            className={`status-conexao ${!conexao.online ? 'status-offline' : 'status-sincronizando'}`}
            role="status"
            title={!conexao.online ? 'Sem internet: o que você fizer fica guardado no aparelho e é enviado quando a conexão voltar' : 'Enviando as alterações feitas sem internet'}
          >
            {!conexao.online ? 'OFFLINE' : 'SINCRONIZANDO'}
            {conexao.pendentes > 0 && ` · ${conexao.pendentes} ${conexao.pendentes === 1 ? 'alteração guardada' : 'alterações guardadas'}`}
          </span>
        )}
        {foco.fase && (
          <button type="button" className={`topo-foco ${foco.fase === 'pausa' ? 'topo-foco-pausa' : ''}`} onClick={() => setTelaFoco(true)} title="Abrir a tela de foco">
            {foco.fase === 'foco' ? `FOCO ${formatarRestante(foco.sessao.restante)}` : foco.pausa.acabou ? 'PAUSA ACABOU' : `PAUSA ${formatarRestante(foco.pausa.restante)}`}
          </button>
        )}
        <button type="button" className="topo-rpg" onClick={() => setAba('personagem')} title="Abrir Personagem">
          <span className="topo-sequencia" title="Sequência de dias">
            <Chama tamanho={20} /> {personagem.sequencia.atual}
          </span>
          <span className="topo-ouro" title="Ouro (gaste na loja do Personagem)">
            <span className="moeda moeda-pequena" aria-hidden="true" /> {ouro.saldo}
          </span>
          <span className="topo-nivel">
            <span className="topo-nivel-texto">
              <span>Nível {personagem.nivel} · Rank {personagem.rank}</span>
              <span className="topo-xp">{personagem.xpNoNivel}/{personagem.xpParaProximo} XP</span>
            </span>
            <span className="barra barra-fina" aria-hidden="true">
              <span className="barra-preenchida" style={{ width: `${Math.round((personagem.xpNoNivel / personagem.xpParaProximo) * 100)}%` }} />
            </span>
          </span>
        </button>
        <button type="button" className={`botao-icone topo-ajustes so-celular ${aba === 'ajustes' ? 'topo-ajustes-ativo' : ''}`} aria-label="Ajustes" title="Ajustes" onClick={() => setAba('ajustes')}>
          ⚙
        </button>
        <div className="topo-direita">
          <span className="topo-email" title={usuario.email}>{nomeDoUsuario(usuario)}</span>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => supabase.auth.signOut()}>
            Sair
          </button>
        </div>
      </header>

      <div className={`layout ${aba === 'mural' ? 'layout-mural' : ''} ${aba === 'hoje' ? '' : 'layout-sem-lateral'}`}>
        <nav className="navegacao" aria-label="Navegação">
          {SECOES.map((sec) => {
            const ativa = secao.id === sec.id
            return (
              <button
                key={sec.id}
                type="button"
                className={`nav-item ${ativa ? 'nav-ativo' : ''} ${sec.id === 'ajustes' ? 'nav-ajustes' : ''}`}
                aria-current={ativa ? 'page' : undefined}
                onClick={() => abrirSecao(sec.id)}
              >
                {ativa ? '▸ ' : ''}
                {sec.id === 'ajustes' ? '⚙ ' : ''}
                {sec.nome}
                {sec.id === 'quadro' && naCaixa > 0 && (
                  <span className="nav-contador" title={`${naCaixa} na caixa de entrada`} aria-label={`${naCaixa} na caixa de entrada`}>
                    {naCaixa}
                  </span>
                )}
              </button>
            )
          })}
          <button
            type="button"
            className="nav-assistente"
            onClick={emTauri ? mostrarWidget : flutuante.modo ? flutuante.fechar : flutuante.abrir}
            title={
              temJanelaFlutuante
                ? 'Abre uma janela pequena que fica sempre por cima dos outros programas'
                : 'Seu navegador não tem janela flutuante: abre um painel nesta página'
            }
          >
            {emTauri ? 'Mostrar assistente' : flutuante.modo ? 'Fechar assistente' : 'Abrir assistente'}
          </button>
        </nav>

        <main className="principal">
          {aba !== 'mural' && (
          <div className="cabecalho-dia">
            <div>
              <h1 className="titulo-medieval titulo-dia">{secao.titulo}</h1>
              <div className="texto-suave data-extenso">{aba === 'personagem' ? `${personagem.titulo} · ${personagem.xpTotal.toLocaleString('pt-BR')} XP` : SUBTITULOS[aba] ?? hojePorExtenso()}</div>
            </div>
            {ABAS_COM_FORMULARIO.includes(aba) && (
            <Limites uso={uso} rotulo="Limite de missões por rank e horas planejadas hoje" dia={hojeISO()} />
            )}
          </div>
          )}

          {secao.abas.length > 1 && (
            <SubAbas
              abas={secao.abas.map(([id, nome]) => [id, nome, id === 'quadro' ? naCaixa : id === 'conquistas' ? null : undefined])}
              valor={aba}
              aoMudar={setAba}
              rotulo={`Partes de ${secao.nome}`}
              className={aba === 'mural' ? 'sub-abas-mural' : ''}
            />
          )}

          {erro && <p className="msg msg-erro" role="alert">Não consegui carregar as missões: {erro}</p>}

          {aba === 'mural' ? (
            <Murais tentar={tentar} avisar={avisar} />
          ) : aba === 'historico' ? (
            <Historico avisar={avisar} />
          ) : aba === 'estatisticas' ? (
            <ProtecaoErro key={aba} tela="estatisticas" aoVoltar={() => setAba('hoje')}>
              <Estatisticas />
            </ProtecaoErro>
          ) : aba === 'conquistas' ? (
            <PainelConquistas conquistas={conquistas} />
          ) : aba === 'registros' ? (
            <Registros diario={diario} revisoes={revisoes} personagem={personagem} foco={foco} avisar={avisar} aoEditarDiario={setDiaDiario} aoAbrirRevisao={() => setRevisando(true)} />
          ) : aba === 'personagem' || aba === 'tesouro' ? (
            <Personagem usuario={usuario} personagem={personagem} avisar={avisar} ouro={ouro} parte={aba === 'tesouro' ? 'tesouro' : 'ficha'} />
          ) : secao.id === 'contratos' ? (
            <ProtecaoErro key={aba} tela={`contratos/${aba}`} aoVoltar={() => setAba('hoje')}>
              <Contratos
                parte={aba}
                avisar={avisar}
                aoAbrirMural={(id) => {
                  sessionStorage.setItem('dm-mural-aberto', id)
                  setAba('mural')
                }}
              />
            </ProtecaoErro>
          ) : secao.id === 'academia' ? (
            <ProtecaoErro key={aba} tela={`academia/${aba}`} aoVoltar={() => setAba('hoje')}>
              <Academia
                parte={aba}
                aoMudarParte={setAba}
                avisar={avisar}
                aoTreinoConcluido={() => {
                  carregar()
                  personagem.carregar()
                }}
              />
            </ProtecaoErro>
          ) : aba === 'ajustes' ? (
            <Ajustes usuario={usuario} personagem={personagem} foco={foco} diario={diario} revisoes={revisoes} planejamento={planejamento} avisar={avisar} />
          ) : aba === 'quadro' ? (
            <Quadro usoHoje={uso} tentar={tentar} avisar={avisar} aoMudarHoje={carregar} caixa={caixa} />
          ) : aba === 'acampamento' ? (
            <Acampamento
              pendentesHoje={[...emergencias, ...proximas]}
              usoHoje={uso}
              versao={versaoRotina}
              tentar={tentar}
              avisar={avisar}
              aoMudarHoje={carregar}
              aoEditar={handlers.aoEditar}
              aoAbrirQuadro={() => setAba('quadro')}
              habitos={habitos}
            />
          ) : aba === 'matriz' ? (
            <Matriz missoes={abertas} aoEditar={handlers.aoEditar} />
          ) : (
            <>
              <div className="filtro-contexto" role="group" aria-label="Filtrar por contexto">
                {['', ...CONTEXTOS].map((c) => (
                  <button key={c || 'todos'} type="button" className={`filtro ${filtro === c ? 'filtro-ativo' : ''}`} aria-pressed={filtro === c} onClick={() => setFiltro(c)}>
                    {c || 'Todos'}
                  </button>
                ))}
                <FiltroGrupo grupos={gruposHoje} valor={grupoAtivo} aoMudar={setFiltroGrupo} />
                <div className="visao-hoje" role="group" aria-label="Ver como">
                  <button type="button" className={`filtro filtro-pequeno ${visao === 'lista' ? 'filtro-ativo' : ''}`} aria-pressed={visao === 'lista'} onClick={() => setVisao('lista')}>
                    ☰ Lista
                  </button>
                  <button type="button" className={`filtro filtro-pequeno ${visao === 'agenda' ? 'filtro-ativo' : ''}`} aria-pressed={visao === 'agenda'} onClick={() => setVisao('agenda')}>
                    ◷ Agenda
                  </button>
                </div>
              </div>

              {emergenciasVisiveis.map((m) => (
                <section key={m.id} className="faixa-emergencia" aria-label="Missão de emergência">
                  <Chama tamanho={26} />
                  <div className="faixa-texto">
                    <span className="rotulo rotulo-brasa">MISSÃO DE EMERGÊNCIA · FORA DO LIMITE</span>
                    <div className="faixa-titulo">{m.titulo}</div>
                    <div className="faixa-meta">Rank {m.rank}{m.status === 'pausada' ? ' · pausada' : ''}</div>
                  </div>
                  <div className="faixa-botoes">
                    <button type="button" className="botao botao-brasa" onClick={() => handlers.aoIniciar(m)}>
                      {m.status === 'pausada' ? 'Retomar' : 'Iniciar'}
                    </button>
                    <button type="button" className="botao botao-contorno" onClick={() => handlers.aoEditar(m)}>
                      Editar
                    </button>
                  </div>
                </section>
              ))}

              <FaixaHabitos habitos={habitos} aoMarcar={marcarHabito} aoGerenciar={() => abrirAcampamento('habitos')} />
              {planejamento.pendente && !planejamento.carregando && (
                <section className="faixa-planejar" aria-label="Planejar o dia">
                  <div>
                    <span className="rotulo">PLANEJAR O DIA</span>
                    <span className="texto-suave"> 3 minutos para escolher o que cabe hoje e por onde começar · +5 XP</span>
                  </div>
                  <button type="button" className="botao botao-ouro" onClick={() => setPlanejando(true)}>
                    Planejar
                  </button>
                </section>
              )}
              <RecadoAmanha recado={diario.recado} foco={revisoes.focoDaSemana} />
              <EmAndamento
                missao={emAndamento}
                sessao={sessaoAberta}
                foco={foco}
                aoPausar={(m) => tentar(() => acoes.pausar(m.id), foco.fase === 'foco' && foco.sessao?.missao_id === m.id ? 'Foco encerrado.' : 'Missão pausada.')}
                aoConcluir={handlers.aoConcluir}
                aoFocar={handlers.aoFocar}
                aoAbrirFoco={() => setTelaFoco(true)}
                avisar={avisar}
                pausada={proximas.find((m) => m.status === 'pausada') ?? null}
                aoRetomar={handlers.aoIniciar}
              />

              {visao === 'agenda' && (
                <AgendaDia
                  missoes={missoes}
                  emAndamento={emAndamento}
                  acoes={acoes}
                  expediente={expediente}
                  avisar={avisar}
                  aoIniciar={handlers.aoIniciar}
                  aoEditar={handlers.aoEditar}
                />
              )}
              <section aria-label="Próximas missões" className={`lista-secao ${visao === 'agenda' ? 'lista-secao-agenda' : ''}`}>
                <div className="lista-cabecalho">
                  <h2 className="rotulo" title="Arraste pela alça para reordenar">PRÓXIMAS</h2>
                  {proximas.length > 1 && !filtrando && (
                    <button
                      type="button"
                      className="botao botao-contorno botao-pequeno"
                      onClick={() => tentar(() => acoes.reordenar(ordemSugerida(proximas).map((m) => m.id)), 'Ordem sugerida aplicada.')}
                    >
                      Sugerir ordem
                    </button>
                  )}
                </div>
                {carregando ? (
                  <p className="texto-suave">Carregando missões…</p>
                ) : proximasVisiveis.length === 0 ? (
                  <p className="vazio">{grupoAtivo ? 'Nenhuma missão deste grupo na fila.' : filtro ? `Nenhuma missão de ${filtro} na fila.` : 'Nenhuma missão na fila. Adicione a primeira abaixo.'}</p>
                ) : filtrando ? (
                  <ul className="lista">
                    {proximasVisiveis.map((m) => (
                      <MissaoItem key={m.id} missao={m} {...handlers} />
                    ))}
                  </ul>
                ) : (
                  <ListaOrdenavel
                    missoes={proximas}
                    handlers={handlers}
                    aoReordenar={(ids) => tentar(() => acoes.reordenar(ids))}
                  />
                )}

                {concluidas.length > 0 && (
                  <div className="concluidas">
                    <button type="button" className="concluidas-botao" aria-expanded={mostrarConcluidas} onClick={() => setMostrarConcluidas(!mostrarConcluidas)}>
                      {concluidas.length} {concluidas.length === 1 ? 'concluída' : 'concluídas'} hoje {mostrarConcluidas ? '▴' : '▾'}
                    </button>
                    <button type="button" className="concluidas-historico" onClick={() => setAba('historico')}>
                      Ver histórico ›
                    </button>
                    {mostrarConcluidas && (
                      <ul className="lista">
                        {concluidas.map((m) => (
                          <li key={m.id} className="missao missao-concluida">
                            <Rank rank={m.rank} />
                            <div className="missao-texto">
                              <div className="missao-titulo">{m.titulo}</div>
                              <div className="missao-meta">
                                {m.tempo_gasto_seg > 0 ? `${formatarDuracao(m.tempo_gasto_seg)} de missão` : 'concluída sem cronômetro'}
                              </div>
                            </div>
                            <button type="button" className="botao botao-contorno" onClick={async () => {
                                if (await tentar(() => acoes.reabrir(m.id), 'Missão reaberta. O XP dela foi devolvido.')) {
                                  personagem.carregar()
                                  chefao.carregar()
                                  ouro.carregar()
                                }
                              }}>
                              Desfazer
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {ABAS_COM_FORMULARIO.includes(aba) && <NovaMissao className="so-pc" aoAdicionar={adicionar} />}
        </main>

        {aba === 'hoje' && (
          <aside className="lateral">
            <PainelSeuDia
              concluidas={concluidas.length}
              total={total}
              progresso={progresso}
              tempoHoje={tempoHoje}
              personagem={personagem}
              diario={diario}
              revisoes={revisoes}
              aoAbrirDiario={() => setDiaDiario(hojeISO())}
              aoAbrirRevisao={() => setRevisando(true)}
            />
            <CartaoChefao chefao={chefao} avisar={avisar} />
          </aside>
        )}
      </div>

      <nav className="barra-celular" aria-label="Navegação">
        <button type="button" className={`barra-celular-item ${secao.id === 'hoje' ? 'nav-ativo-celular' : ''}`} onClick={() => abrirSecao('hoje')}>Hoje</button>
        <button type="button" className={`barra-celular-item ${secao.id === 'quadro' ? 'nav-ativo-celular' : ''}`} onClick={() => abrirSecao('quadro')}>
          Quadro
          {naCaixa > 0 && (
            <span className="nav-contador" aria-label={`${naCaixa} na caixa de entrada`}>
              {naCaixa}
            </span>
          )}
        </button>
        <button type="button" className={`barra-celular-item ${secao.id === 'acampamento' ? 'nav-ativo-celular' : ''}`} onClick={() => abrirSecao('acampamento')}>Acampar</button>
        <button
          type="button"
          className="botao-mais"
          aria-label={aba === 'quadro' ? 'Guardar no Quadro' : aba === 'mural' ? 'Criar no mural' : 'Nova missão'}
          onClick={() => {
            // No Mural: com um mural aberto, oferece nota ou texto; na lista, cria um mural novo
            if (aba === 'mural') {
              if (sessionStorage.getItem('dm-mural-aberto')) setMenuMural((v) => !v)
              else window.dispatchEvent(new Event(EVENTO_NOVO_MURAL))
              return
            }
            // No Quadro, o + leva ao campo de guardar missão (sem data)
            if (aba === 'quadro') {
              const campo = document.getElementById(ID_TITULO_QUADRO)
              campo?.scrollIntoView({ block: 'center' })
              campo?.focus()
            } else setNovaNoCelular(true)
          }}
        >
          <Mais tamanho={24} />
        </button>
        <button type="button" className={`barra-celular-item ${secao.id === 'contratos' ? 'nav-ativo-celular' : ''}`} onClick={() => abrirSecao('contratos')}>Contratos</button>
        <button type="button" className={`barra-celular-item ${secao.id === 'academia' ? 'nav-ativo-celular' : ''}`} onClick={() => abrirSecao('academia')}>Academia</button>
        <button type="button" className={`barra-celular-item ${secao.id === 'progresso' ? 'nav-ativo-celular' : ''}`} onClick={() => abrirSecao('progresso')}>Progresso</button>
        <button type="button" className={`barra-celular-item ${secao.id === 'heroi' ? 'nav-ativo-celular' : ''}`} onClick={() => abrirSecao('heroi')}>Herói</button>
      </nav>

      {menuMural && aba === 'mural' && (
        <div className="menu-mural-celular" role="menu" aria-label="Criar no mural">
          {[
            ['nota', 'Nova nota'],
            ['texto', 'Novo texto'],
            ['forma', 'Nova forma'],
            ['foto', 'Enviar foto'],
            ['missao', 'Ligar missão']
          ].map(([tipo, rotulo]) => (
            <button
              key={tipo}
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuMural(false)
                window.dispatchEvent(new CustomEvent(EVENTO_CRIAR, { detail: tipo }))
              }}
            >
              {rotulo}
            </button>
          ))}
        </div>
      )}

      {novaNoCelular && (
        <div className="folha-celular" role="dialog" aria-modal="true" aria-label="Nova missão">
          <CapturaRapida
            autoFocus={false}
            rotulo="ANOTAR NA CAIXA (ORGANIZA DEPOIS)"
            aoColarLista={() => {
              setNovaNoCelular(false)
              setImportando(true)
            }}
            aoAnotar={(item) => {
              setNovaNoCelular(false)
              avisar(item.enviado ? 'Anotado na caixa. Organize pelo Quadro.' : 'Anotado na caixa (sem internet).')
            }}
          />
          <p className="rotulo folha-ou">OU CRIE A MISSÃO PARA HOJE</p>
          <NovaMissao
            autoFocus
            aoAdicionar={async (dados, limpar) => {
              const ok = await adicionar(dados, () => {
                limpar?.()
                setNovaNoCelular(false)
              })
              if (ok) setNovaNoCelular(false)
              return ok
            }}
          />
          <button type="button" className="botao botao-contorno" onClick={() => setNovaNoCelular(false)}>Fechar</button>
        </div>
      )}

      {editando && (
        <EditarMissao
          missao={editando}
          aoFechar={() => setEditando(null)}
          aoConcluir={(m) => handlers.aoConcluir(m, { forcar: true })}
          aoSalvar={async (id, campos) => {
            const r = await salvar(id, campos)
            if (r === true) setVersaoRotina((v) => v + 1)
            return r
          }}
          aoExcluir={async (id) => {
            const ok = await tentar(() => acoes.excluir(id), 'Missão excluída.')
            if (ok) setVersaoRotina((v) => v + 1)
            return ok
          }}
        />
      )}

      {flutuante.modo === 'janela' && flutuante.container && createPortal(<Assistente {...propsAssistente} aoMudarNivel={flutuante.redimensionar} />, flutuante.container)}
      {flutuante.modo === 'pagina' && (
        <div className="assistente-pagina moldura" role="complementary" aria-label="Assistente">
          <Assistente {...propsAssistente} aoFechar={flutuante.fechar} />
        </div>
      )}

      {subiu && <SubiuNivel evento={subiu} aoFechar={() => setSubiu(null)} />}
      {retornoFeito && !subiu && <RetornoFeito empresa={retornoFeito} avisar={avisar} aoFechar={() => setRetornoFeito(null)} />}
      {importando && <ImportarLista avisar={avisar} aoFechar={() => setImportando(false)} />}
      {planejando && (
        <PlanejarDia
          missoes={missoes}
          acoes={acoes}
          planejamento={planejamento}
          avisar={avisar}
          aoMudarHoje={carregar}
          aoFechar={() => {
            setPlanejando(false)
            personagem.carregar()
          }}
          aoComecar={(m) => handlers.aoIniciar(m)}
        />
      )}
      {revisando && (
        <RevisaoSemana
          revisoes={revisoes}
          caixa={caixa}
          avisar={avisar}
          aoMudarHoje={carregar}
          aoFechar={() => setRevisando(false)}
          aoConcluida={({ xp, confirmado }) => {
            if (xp > 0) personagem.carregar()
            avisar(`Revisão da semana concluída.${xp > 0 ? ` +${xp} XP.` : ''}${confirmado ? '' : ' (sem internet: sobe quando a conexão voltar)'}`)
          }}
        />
      )}
      {diaDiario && (
        <DialogoDiario
          key={diaDiario}
          dia={diaDiario}
          entrada={diario.porDia[diaDiario]}
          missoesLocais={concluidas}
          fechamento={{
            total: abertas.length + concluidas.length,
            concluidas: concluidas.length,
            sobraram: abertas.filter((m) => !m.recorrencia_id && m.status !== 'em_andamento'),
            aoMoverSobra: async () => {
              const lista = abertas.filter((m) => !m.recorrencia_id && m.status !== 'em_andamento')
              for (const m of lista) await acoes.adiarParaAmanha(m.id)
              avisar(`${lista.length} ${lista.length === 1 ? 'missão foi' : 'missões foram'} para amanhã.`)
              return true
            }
          }}
          aoSalvar={salvarDiario}
          aoFechar={() => setDiaDiario(null)}
        />
      )}
      {captura && (
        <div className="captura-fundo" role="dialog" aria-modal="true" aria-label="Anotar na caixa de entrada" onClick={(e) => e.target === e.currentTarget && setCaptura(false)}>
          <div className="captura-caixa moldura">
            <CapturaRapida
              aoColarLista={() => {
                setCaptura(false)
                setImportando(true)
              }}
              aoCancelar={() => setCaptura(false)}
              aoAnotar={(item) => {
                setCaptura(false)
                avisar(item.enviado ? 'Anotado na caixa de entrada.' : 'Anotado na caixa (sem internet: sobe quando a conexão voltar).', 'sistema', {
                  rotulo: 'Ver caixa',
                  fn: () => setAba('quadro')
                })
              }}
            />
          </div>
        </div>
      )}
      {telaFoco && foco.fase && (
        <TelaFoco
          foco={foco}
          aoFechar={() => setTelaFoco(false)}
          aoConcluir={handlers.aoConcluir}
          aoEncerrarFoco={(m) => tentar(() => foco.encerrarFoco(m), 'Foco encerrado.')}
          avisar={avisar}
        />
      )}

      {aviso && (
        <div className={`aviso aviso-${aviso.tipo}`} role="status">
          <div>
            {aviso.tipo === 'sistema' && <span className="aviso-prefixo">[SISTEMA]</span>} {aviso.texto}
          </div>
          {aviso.acao && (
            <div className="aviso-acoes">
              <button
                type="button"
                className="botao botao-ouro botao-pequeno"
                onClick={() => {
                  const fn = aviso.acao.fn
                  setAviso(null)
                  fn()
                }}
              >
                {aviso.acao.rotulo}
              </button>
              <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setAviso(null)}>
                Agora não
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
