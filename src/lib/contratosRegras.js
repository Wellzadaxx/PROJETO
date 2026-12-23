import { hojeISO } from './tempo.js'
// Contratos: regras puras (sem banco), para a tela e para os testes
export const ETAPAS = [
  { valor: 'a_contatar', nome: 'A contatar' },
  { valor: 'contatado', nome: 'Contatado' },
  { valor: 'respondeu', nome: 'Respondeu' },
  { valor: 'proposta', nome: 'Proposta enviada' },
  { valor: 'fechado', nome: 'Fechado' },
  { valor: 'perdido', nome: 'Perdido' }
]
export const nomeEtapa = (v) => ETAPAS.find((e) => e.valor === v)?.nome ?? v

export const CANAIS = [
  { valor: 'whatsapp', nome: 'WhatsApp' },
  { valor: 'presencial', nome: 'Presencial' },
  { valor: 'ligacao', nome: 'Ligação' },
  { valor: 'instagram', nome: 'Instagram' },
  { valor: 'email', nome: 'E-mail' },
  { valor: 'outro', nome: 'Outro' }
]
export const nomeCanal = (v) => CANAIS.find((c) => c.valor === v)?.nome ?? v

export const RESULTADOS = [
  { valor: 'sem_resposta', nome: 'Sem resposta' },
  { valor: 'respondeu', nome: 'Respondeu' },
  { valor: 'interessado', nome: 'Interessado' },
  { valor: 'sem_interesse', nome: 'Sem interesse' },
  { valor: 'proposta', nome: 'Proposta enviada' },
  { valor: 'fechou', nome: 'Fechou' }
]
export const nomeResultado = (v) => RESULTADOS.find((r) => r.valor === v)?.nome ?? v

export const ORIGENS = [
  { valor: 'visita', nome: 'Visita' },
  { valor: 'google_maps', nome: 'Google Maps' },
  { valor: 'indicacao', nome: 'Indicação' },
  { valor: 'instagram', nome: 'Instagram' },
  { valor: 'outro', nome: 'Outro' }
]

export const CORES_RAMO = [
  { valor: 'ouro', nome: 'Ouro', cor: '#c9a45c' },
  { valor: 'pergaminho', nome: 'Pergaminho', cor: '#d8c9a3' },
  { valor: 'azul', nome: 'Azul', cor: '#6fb6ff' },
  { valor: 'verde', nome: 'Verde', cor: '#7fbf7f' },
  { valor: 'brasa', nome: 'Brasa', cor: '#e0896a' },
  { valor: 'roxo', nome: 'Roxo', cor: '#b9a2d9' }
]
export const corDoRamo = (v) => (CORES_RAMO.find((c) => c.valor === v) ?? CORES_RAMO[0]).cor

// ---------- Funções puras (testadas sem banco) ----------

// "Doce Sabor Ltda." e "doce sabor" contam como o mesmo nome
export function normalizarNome(nome) {
  return String(nome ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(ltda|me|eireli|epp|s\/?a)\b\.?/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export const digitos = (texto) => String(texto ?? '').replace(/\D/g, '')

// Telefone sem DDI: compara pelos últimos 10 ou 11 dígitos (com ou sem o 55 do Brasil)
function chaveTelefone(texto) {
  const d = digitos(texto)
  if (d.length < 8) return ''
  return d.length > 11 && d.startsWith('55') ? d.slice(2) : d
}

// Empresas já cadastradas com o mesmo nome ou o mesmo telefone (menos a própria)
export function acharRepetidas(lista, { id, nome, whatsapp }) {
  const n = normalizarNome(nome)
  const t = chaveTelefone(whatsapp)
  if (!n && !t) return []
  return lista.filter((e) => e.id !== id && ((n && normalizarNome(e.nome) === n) || (t && chaveTelefone(e.whatsapp) === t)))
}

// Link do WhatsApp: número com DDD vira 55 + DDD + número
export function linkWhatsApp(numero) {
  const d = digitos(numero)
  if (d.length < 10) return null
  return `https://wa.me/${d.length <= 11 ? `55${d}` : d}`
}

// Aceita "@doce", "doce" ou o link inteiro
export function linkInstagram(texto) {
  const t = String(texto ?? '').trim()
  if (!t) return null
  const m = t.match(/instagram\.com\/([A-Za-z0-9._]+)/i)
  const usuario = (m ? m[1] : t.replace(/^@/, '')).replace(/[^A-Za-z0-9._]/g, '')
  return usuario ? `https://instagram.com/${usuario}` : null
}

export function linkSite(texto) {
  const t = String(texto ?? '').trim()
  if (!t) return null
  return /^https?:\/\//i.test(t) ? t : `https://${t}`
}

// Registrar um contato só faz a etapa andar para a frente; "sem interesse" não muda nada sozinho
const ORDEM = ETAPAS.map((e) => e.valor)
const ETAPA_DO_RESULTADO = { sem_resposta: 'contatado', respondeu: 'respondeu', interessado: 'respondeu', proposta: 'proposta', fechou: 'fechado' }
export function etapaAposContato(etapaAtual, resultado) {
  if (etapaAtual === 'fechado' || etapaAtual === 'perdido') return etapaAtual
  const alvo = ETAPA_DO_RESULTADO[resultado] ?? 'contatado'
  return ORDEM.indexOf(alvo) > ORDEM.indexOf(etapaAtual) ? alvo : etapaAtual
}

// Filtra por texto (nome, contato, telefone, endereço, notas), etapa e arquivadas
export function filtrarEmpresas(lista, { busca = '', etapa = '', arquivadas = false } = {}) {
  const termo = normalizarNome(busca)
  const tel = digitos(busca)
  return lista.filter((e) => {
    if (!!e.arquivada !== arquivadas) return false
    if (etapa && e.etapa !== etapa) return false
    if (!termo) return true
    const texto = normalizarNome([e.nome, e.contato_nome, e.endereco, e.instagram, e.email, e.notas].filter(Boolean).join(' '))
    return texto.includes(termo) || (tel.length >= 4 && digitos(e.whatsapp).includes(tel))
  })
}

// Agrupa por ramo, na ordem dos ramos; "Sem ramo" por último. Dentro: retorno mais próximo primeiro, depois nome
export function agruparPorRamo(empresas, ramos) {
  const porRamo = new Map(ramos.map((r) => [r.id, []]))
  const semRamo = []
  for (const e of empresas) (porRamo.get(e.ramo_id) ?? semRamo).push(e)
  const ordenar = (l) =>
    [...l].sort((a, b) => {
      if (a.proximo_retorno && b.proximo_retorno && a.proximo_retorno !== b.proximo_retorno) return a.proximo_retorno < b.proximo_retorno ? -1 : 1
      if (!!a.proximo_retorno !== !!b.proximo_retorno) return a.proximo_retorno ? -1 : 1
      return a.nome.localeCompare(b.nome, 'pt-BR')
    })
  const grupos = ordenarRamos(ramos).map((r) => ({ ramo: r, empresas: ordenar(porRamo.get(r.id)) }))
  grupos.push({ ramo: null, empresas: ordenar(semRamo) })
  return grupos
}

export const ordenarRamos = (ramos) => [...ramos].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'))

export function contarPorEtapa(empresas) {
  const c = Object.fromEntries(ETAPAS.map((e) => [e.valor, 0]))
  for (const e of empresas) if (!e.arquivada) c[e.etapa] = (c[e.etapa] ?? 0) + 1
  return c
}

// Último contato de cada empresa: { empresa_id: registro }
export function ultimosContatos(registros) {
  const m = {}
  for (const r of registros) if (!m[r.empresa_id] || r.quando > m[r.empresa_id].quando) m[r.empresa_id] = r
  return m
}

// Esperando resposta há quantos dias? (contatado ou proposta enviada, sem retorno marcado, último contato há 7+ dias)
export const DIAS_SEM_RESPOSTA = 7
export function diasSemResposta(empresa, ultimo, hoje) {
  if (!ultimo || empresa.arquivada || empresa.proximo_retorno) return null
  if (!['contatado', 'proposta'].includes(empresa.etapa)) return null
  const dia = hojeISO(new Date(ultimo.quando)) // dia do contato no fuso de São Paulo
  const dias = Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${dia}T12:00:00Z`)) / 86400000)
  return dias >= DIAS_SEM_RESPOSTA ? dias : null
}

// Etapa vizinha (para os botões de mover no funil)
export function etapaVizinha(etapa, direcao) {
  const i = ETAPAS.findIndex((e) => e.valor === etapa)
  return ETAPAS[i + direcao]?.valor ?? null
}

// Missão criada pelo próximo retorno de uma empresa
export const ehMissaoDeRetorno = (m) => m?.grupo === 'Contratos' && String(m.titulo ?? '').startsWith('Retornar: ')

// ---------- Referências (Fase 3) ----------

// Primeiro link http(s) de um texto (o que o celular manda ao compartilhar costuma vir assim)
export function extrairLink(texto) {
  const m = String(texto ?? '').match(/https?:\/\/[^\s<>"']+/i)
  return m ? m[0].replace(/[).,;:!?]+$/, '') : null
}

// "docesabor.com.br" vira "https://docesabor.com.br"; texto que não parece endereço volta null
export function normalizarLink(texto) {
  const t = String(texto ?? '').trim()
  if (!t) return null
  const comProtocolo = /^https?:\/\//i.test(t) ? t : /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(t) ? `https://${t}` : null
  if (!comProtocolo) return null
  try {
    const u = new URL(comProtocolo)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

export function dominio(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

// Agrupa referências por ramo (mesma ordem dos ramos; "Sem ramo" por último), mais novas primeiro
export function agruparReferencias(referencias, ramos) {
  const ordenadas = [...referencias].sort((a, b) => (a.criado_em < b.criado_em ? 1 : -1))
  const grupos = ordenarRamos(ramos).map((r) => ({ ramo: r, itens: ordenadas.filter((x) => x.ramo_id === r.id) }))
  grupos.push({ ramo: null, itens: ordenadas.filter((x) => !x.ramo_id || !ramos.some((r) => r.id === x.ramo_id)) })
  return grupos.filter((g) => g.itens.length)
}

export function filtrarReferencias(referencias, { busca = '', ramo = '' } = {}) {
  const termo = normalizarNome(busca)
  return referencias.filter((r) => {
    if (ramo === 'sem' ? r.ramo_id : ramo && r.ramo_id !== ramo) return false
    if (!termo) return true
    return normalizarNome([r.titulo, r.site, r.url, r.notas, r.descricao].filter(Boolean).join(' ')).includes(termo)
  })
}

// ---------- Projetos de site (Fase 4) ----------
export const TIPOS_PROJETO = [
  { valor: 'conceito', nome: 'Conceito', dica: 'Exemplo feito para abordar a empresa' },
  { valor: 'cliente', nome: 'Cliente', dica: 'Site fechado com o cliente' }
]
export const STATUS_PROJETO = [
  { valor: 'rascunho', nome: 'Rascunho' },
  { valor: 'construcao', nome: 'Em construção' },
  { valor: 'enviado', nome: 'Enviado ao cliente' },
  { valor: 'aprovado', nome: 'Aprovado' },
  { valor: 'no_ar', nome: 'No ar' }
]
export const nomeStatus = (v) => STATUS_PROJETO.find((s) => s.valor === v)?.nome ?? v
export const nomeTipo = (v) => TIPOS_PROJETO.find((t) => t.valor === v)?.nome ?? v

// Clientes primeiro; dentro de cada tipo, o que mudou por último
export function ordenarProjetos(projetos) {
  return [...projetos].sort((a, b) => (a.tipo !== b.tipo ? (a.tipo === 'cliente' ? -1 : 1) : a.atualizado_em < b.atualizado_em ? 1 : -1))
}

// "1.500", "1500,50", "R$ 2.000,00" → número; vazio → null; texto que não é valor → NaN
export function lerValor(texto) {
  const t = String(texto ?? '').replace(/R\$|\s/gi, '')
  if (!t) return null
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(t)) return NaN
  const n = /,/.test(t) || /\.\d{3}($|,)/.test(t) ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN
}

export const formatarValor = (n) => (n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))

// Empresa que acabou de fechar: o conceito dela pode virar projeto de cliente
export const conceitoParaConverter = (projetos, empresaId) => ordenarProjetos(projetos.filter((p) => p.empresa_id === empresaId && p.tipo === 'conceito'))[0] ?? null
