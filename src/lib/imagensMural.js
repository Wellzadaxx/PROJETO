import { supabase } from './supabase.js'

const BUCKET = 'mural'
const LADO_MAXIMO = 1920
const QUALIDADE = 0.82
const TAMANHO_MAXIMO_ORIGINAL = 25 * 1024 * 1024
const CHAVE_LINKS = 'dm-mural-links-v1'
const VALIDADE_LINK = 7 * 24 * 60 * 60 // 7 dias, em segundos

export const SEM_INTERNET_IMAGEM = 'Sem internet: imagens novas precisam de conexão para enviar.'

// Reduz para no máximo 1920 px no lado maior e converte para WebP (ou JPEG, se o navegador não fizer WebP)
export async function comprimirImagem(arquivo) {
  if (!arquivo.type.startsWith('image/')) throw new Error('Esse arquivo não é uma imagem.')
  if (arquivo.size > TAMANHO_MAXIMO_ORIGINAL) throw new Error('Imagem grande demais (máximo 25 MB).')
  let bitmap
  try {
    bitmap = await createImageBitmap(arquivo)
  } catch {
    throw new Error('Não consegui abrir essa imagem.')
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height))
  const largura = Math.max(1, Math.round(bitmap.width * escala))
  const altura = Math.max(1, Math.round(bitmap.height * escala))
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0, largura, altura)
  bitmap.close?.()
  const paraBlob = (tipo) => new Promise((ok) => canvas.toBlob(ok, tipo, QUALIDADE))
  let blob = await paraBlob('image/webp')
  if (!blob || blob.type !== 'image/webp') blob = await paraBlob('image/jpeg')
  if (!blob) throw new Error('Não consegui preparar a imagem.')
  return { blob, largura, altura }
}

async function usuarioId() {
  const { data } = await supabase.auth.getSession()
  const id = data.session?.user?.id
  if (!id) throw new Error('Sessão expirada: entre de novo.')
  return id
}

// Envia para <usuário>/<mural>/<id>.<ext> e devolve o caminho
export async function enviarImagem(muralId, blob) {
  if (!navigator.onLine) throw new Error(SEM_INTERNET_IMAGEM)
  const uid = await usuarioId()
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
  const caminho = `${uid}/${muralId}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) throw new Error(error.message)
  return caminho
}

// ---- Links assinados (a pasta é privada) com cache no aparelho ----
function lerLinks() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_LINKS) || '{}')
  } catch {
    return {}
  }
}
function gravarLinks(links) {
  try {
    // guarda só os ainda válidos
    const agora = Date.now()
    const limpos = Object.fromEntries(Object.entries(links).filter(([, v]) => v.expira > agora))
    localStorage.setItem(CHAVE_LINKS, JSON.stringify(limpos))
  } catch {
    // sem espaço
  }
}
const emAndamento = new Map()

export async function linkDaImagem(caminho) {
  const links = lerLinks()
  const salvo = links[caminho]
  // Reaproveita o mesmo link (o navegador e o app guardam a imagem em cache por ele)
  if (salvo && salvo.expira - Date.now() > 60 * 60 * 1000) return salvo.url
  if (!navigator.onLine) return salvo?.url ?? null
  if (emAndamento.has(caminho)) return emAndamento.get(caminho)
  const pedido = supabase.storage
    .from(BUCKET)
    .createSignedUrl(caminho, VALIDADE_LINK)
    .then(({ data, error }) => {
      emAndamento.delete(caminho)
      if (error || !data?.signedUrl) return salvo?.url ?? null
      const atual = lerLinks()
      atual[caminho] = { url: data.signedUrl, expira: Date.now() + VALIDADE_LINK * 1000 }
      gravarLinks(atual)
      return data.signedUrl
    })
  emAndamento.set(caminho, pedido)
  return pedido
}

// ---- Limpeza ----
async function listarPasta(muralId) {
  const uid = await usuarioId()
  const pasta = `${uid}/${muralId}`
  const { data, error } = await supabase.storage.from(BUCKET).list(pasta, { limit: 1000 })
  if (error) throw new Error(error.message)
  return { pasta, arquivos: data.filter((a) => a.id) }
}

// Apaga imagens que nenhum elemento usa mais (só as com mais de 10 minutos, para não
// pegar uma que outro aparelho acabou de enviar)
export async function limparImagensOrfas(muralId, caminhosEmUso) {
  if (!navigator.onLine) return 0
  const { pasta, arquivos } = await listarPasta(muralId)
  const limite = Date.now() - 10 * 60 * 1000
  const orfas = arquivos
    .filter((a) => !caminhosEmUso.has(`${pasta}/${a.name}`) && new Date(a.created_at).getTime() < limite)
    .map((a) => `${pasta}/${a.name}`)
  if (orfas.length) await supabase.storage.from(BUCKET).remove(orfas)
  return orfas.length
}

export async function apagarImagensDoMural(muralId) {
  const { pasta, arquivos } = await listarPasta(muralId)
  if (arquivos.length) {
    const { error } = await supabase.storage.from(BUCKET).remove(arquivos.map((a) => `${pasta}/${a.name}`))
    if (error) throw new Error(error.message)
  }
}

// Copia uma imagem para a pasta de outro mural (usado ao duplicar)
export async function copiarImagem(caminho, muralDestino) {
  const uid = await usuarioId()
  const nome = caminho.split('/').pop()
  const destino = `${uid}/${muralDestino}/${nome}`
  const { error } = await supabase.storage.from(BUCKET).copy(caminho, destino)
  if (error) throw new Error(error.message)
  return destino
}
