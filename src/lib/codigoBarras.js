// Leitura do código de barras pela câmera e busca no Open Food Facts.
// Usa o leitor do próprio navegador quando existe (Chrome no Android); senão carrega o ZXing só nessa hora.

const FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

export function cameraDisponivel() {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

// Começa a ler; chama aoLer(codigo) uma vez e devolve uma função para parar a câmera
export async function iniciarLeitura(video, aoLer) {
  let parado = false
  let lido = false
  const avisar = (codigo) => {
    if (lido || parado) return
    lido = true
    aoLer(String(codigo))
  }
  if ('BarcodeDetector' in window) {
    const suportados = await window.BarcodeDetector.getSupportedFormats().catch(() => [])
    if (FORMATOS.some((f) => suportados.includes(f))) {
      const detector = new window.BarcodeDetector({ formats: FORMATOS.filter((f) => suportados.includes(f)) })
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      video.srcObject = stream
      await video.play().catch(() => {})
      const passo = async () => {
        if (parado || lido) return
        try {
          const achados = await detector.detect(video)
          if (achados[0]?.rawValue) return avisar(achados[0].rawValue)
        } catch {
          // quadro ainda sem imagem
        }
        setTimeout(passo, 200)
      }
      passo()
      return () => {
        parado = true
        stream.getTracks().forEach((t) => t.stop())
      }
    }
  }
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')])
  const dicas = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]]])
  const leitor = new BrowserMultiFormatReader(dicas, { delayBetweenScanAttempts: 150 })
  const controles = await leitor.decodeFromConstraints({ video: { facingMode: 'environment' }, audio: false }, video, (resultado) => {
    if (resultado) avisar(resultado.getText())
  })
  if (parado) controles.stop()
  return () => {
    parado = true
    controles.stop()
  }
}

// Produto no Open Food Facts (null se não existir); erro se não houver internet
export async function buscarNoOpenFoodFacts(codigo) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 12000)
  try {
    const campos = 'code,product_name,product_name_pt,brands,nutriments,serving_quantity,serving_size'
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(codigo)}.json?fields=${campos}`, { signal: ctrl.signal })
    if (r.status === 404) return null
    if (!r.ok) throw new Error(`Open Food Facts respondeu ${r.status}`)
    const j = await r.json()
    return j.status === 1 || j.product ? j.product : null
  } finally {
    clearTimeout(t)
  }
}
