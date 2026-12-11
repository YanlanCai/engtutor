/** 發音：優先用字典提供的真人錄音，沒有就用瀏覽器內建語音合成。 */
let currentAudio: HTMLAudioElement | null = null

export function speak(text: string, opts: { accent?: string; rate?: number; audioUrl?: string } = {}) {
  const { accent = 'en-US', rate = 0.95, audioUrl } = opts
  currentAudio?.pause()
  if (audioUrl) {
    currentAudio = new Audio(audioUrl)
    currentAudio.play().catch(() => speakTts(text, accent, rate))
    return
  }
  speakTts(text, accent, rate)
}

function speakTts(text: string, accent: string, rate: number) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = accent
  u.rate = rate
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === accent)
  if (voice) u.voice = voice
  speechSynthesis.speak(u)
}
