// Lê título, descrição e imagem de capa de um site (para salvar como referência em Contratos).
// Só para quem está logado: a chave pública sozinha não basta (o token da sessão é conferido aqui).
import { createClient } from 'npm:@supabase/supabase-js@2'
// Cuidados: só http/https, nada de endereços internos, no máximo 8 s e 600 KB de página.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } })

async function logado(req: Request): Promise<boolean> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token || !token.includes('.')) return false
  const { data, error } = await auth.auth.getUser(token)
  return !error && !!data?.user
}

const LIMITE_BYTES = 600 * 1024
const TEMPO_MS = 8000

// Endereços que não podem ser lidos (rede interna, a própria máquina, metadados de nuvem)
function hostProibido(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true
  if (h.includes(':')) return true // endereço IPv6 escrito direto: não há motivo para um site público usar
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (!m) return false
  const [a, b] = [Number(m[1]), Number(m[2])]
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
}

function validar(texto: unknown): URL | null {
  try {
    const u = new URL(String(texto ?? '').trim())
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    if (u.username || u.password || hostProibido(u.hostname)) return null
    if (u.port && !['80', '443', '8080', '8443'].includes(u.port)) return null
    return u
  } catch {
    return null
  }
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
function decodificar(t: string): string {
  return t
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

// <meta property="og:title" content="..."> em qualquer ordem de atributos
function meta(html: string, nomes: string[]): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const chave = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase()
    if (!chave || !nomes.includes(chave)) continue
    const valor = tag.match(/\bcontent\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/\bcontent\s*=\s*'([^']*)'/i)?.[1]
    if (valor && valor.trim()) return decodificar(valor)
  }
  return null
}

async function lerAte(resposta: Response, limite: number): Promise<string> {
  const leitor = resposta.body?.getReader()
  if (!leitor) return ''
  const partes: Uint8Array[] = []
  let total = 0
  while (total < limite) {
    const { done, value } = await leitor.read()
    if (done || !value) break
    partes.push(value)
    total += value.length
  }
  leitor.cancel().catch(() => {})
  const tudo = new Uint8Array(Math.min(total, limite))
  let pos = 0
  for (const p of partes) {
    const pedaco = p.subarray(0, Math.min(p.length, tudo.length - pos))
    tudo.set(pedaco, pos)
    pos += pedaco.length
    if (pos >= tudo.length) break
  }
  const tipo = resposta.headers.get('content-type') ?? ''
  const charset = tipo.match(/charset=([\w-]+)/i)?.[1]?.toLowerCase() ?? 'utf-8'
  try {
    return new TextDecoder(charset).decode(tudo)
  } catch {
    return new TextDecoder('utf-8').decode(tudo)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return responder({ erro: 'Use POST.' }, 405)
  if (!(await logado(req))) return responder({ erro: 'Entre na sua conta para ler links.' }, 401)
  let corpo: { url?: string }
  try {
    corpo = await req.json()
  } catch {
    return responder({ erro: 'Corpo inválido.' }, 400)
  }
  let alvo = validar(corpo.url)
  if (!alvo) return responder({ erro: 'Link inválido. Use um endereço que comece com http:// ou https://.' }, 400)

  const controle = new AbortController()
  const timer = setTimeout(() => controle.abort(), TEMPO_MS)
  try {
    // segue até 4 redirecionamentos, conferindo cada destino
    let resposta: Response | null = null
    for (let i = 0; i < 5; i++) {
      resposta = await fetch(alvo, {
        redirect: 'manual',
        signal: controle.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DiarioDeMissoes/1.0; +https://wellzadaxx.github.io/PROJETO/)', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.6' }
      })
      const destino = resposta.status >= 300 && resposta.status < 400 ? resposta.headers.get('location') : null
      if (!destino) break
      resposta.body?.cancel().catch(() => {})
      const proximo = validar(new URL(destino, alvo).toString())
      if (!proximo) return responder({ erro: 'O link redireciona para um endereço que não pode ser lido.' }, 400)
      alvo = proximo
      if (i === 4) return responder({ erro: 'Redirecionamentos demais.' }, 400)
    }
    if (!resposta || !resposta.ok) return responder({ url: alvo.toString(), site: alvo.hostname.replace(/^www\./, ''), aviso: `O site respondeu ${resposta?.status ?? 'nada'}: salve com o título que quiser.` })
    const tipo = resposta.headers.get('content-type') ?? ''
    if (!/html|xml/i.test(tipo)) {
      resposta.body?.cancel().catch(() => {})
      return responder({ url: alvo.toString(), site: alvo.hostname.replace(/^www\./, ''), imagem: /^image\//i.test(tipo) ? alvo.toString() : null })
    }
    const html = await lerAte(resposta, LIMITE_BYTES)
    const titulo = meta(html, ['og:title', 'twitter:title']) ?? (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ? decodificar(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)![1]) : null)
    const descricao = meta(html, ['og:description', 'twitter:description', 'description'])
    const site = meta(html, ['og:site_name']) ?? alvo.hostname.replace(/^www\./, '')
    let imagem = meta(html, ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src', 'image'])
    if (imagem) {
      try {
        const u = new URL(imagem, alvo)
        imagem = u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
      } catch {
        imagem = null
      }
    }
    return responder({
      url: alvo.toString(),
      titulo: titulo?.slice(0, 300) ?? null,
      descricao: descricao?.slice(0, 1000) ?? null,
      site: site?.slice(0, 200) ?? null,
      imagem: imagem && imagem.length <= 2000 ? imagem : null
    })
  } catch (e) {
    const tempo = (e as Error)?.name === 'AbortError'
    return responder({ url: alvo.toString(), site: alvo.hostname.replace(/^www\./, ''), aviso: tempo ? 'O site demorou demais para responder.' : 'Não consegui abrir esse site.' })
  } finally {
    clearTimeout(timer)
  }
})
