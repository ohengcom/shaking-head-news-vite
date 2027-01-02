/**
 * Calm, zero-asset bilingual voice guidance engine using the Web Speech API
 * (window.speechSynthesis).
 *
 * Key guarantees:
 * 1. Every script is written with body-sensation wellness wording (never KYC-like
 *    face-verification commands) and strictly budgeted to finish well within its
 *    routine slot window.
 * 2. Exposes `isSpeaking()` with a hard safety deadline so the routine clock can
 *    wait gracefully at phase boundaries if an OS voice speaks slower than average,
 *    preventing mid-sentence cutoffs without ever freezing the routine.
 * 3. Pure helpers (`getVoiceCueText`, `estimateSpeechDurationSec`, `pickBestVoice`)
 *    are 100% unit-testable in Vitest.
 */

import type { BilingualText } from '@/src/data/authority-exercises'
import type { Language } from '@/src/types/brief'

const VOICE_CUE_SCRIPTS: Record<string, BilingualText | null> = {
  // 0. Prep (6s)
  prep: {
    zh: '开始三分钟肩颈放松。坐直沉肩，放松下颌。',
    en: 'Starting your break. Sit tall, drop shoulders, soften your jaw.',
  },

  // 1. Neck rotation (4s cue / 10s hold / 3s center)
  'rotation-0-cue': {
    zh: '双肩不动，顺着左侧简报慢慢看过去。',
    en: 'Shoulders still, gently look toward the left card.',
  },
  'rotation-0-hold': {
    zh: '停稳呼吸，轻松阅读。',
    en: 'Settle in, breathe, and read.',
  },
  'rotation-0-center': {
    zh: '慢慢回正。',
    en: 'Return slowly.',
  },
  'rotation-1-cue': {
    zh: '换右侧，顺着右边简报慢慢看。',
    en: 'Now look gently toward the right card.',
  },
  // Stay quiet on repeated reading holds so users can read peacefully
  'rotation-1-hold': null,
  'rotation-1-center': {
    zh: '慢慢回正。',
    en: 'Back to center.',
  },
  'rotation-2-cue': {
    zh: '再顺着左侧简报慢慢舒展。',
    en: 'Gently turn toward the left card again.',
  },
  'rotation-2-hold': null,
  'rotation-2-center': {
    zh: '慢慢回正。',
    en: 'Back to center.',
  },
  'rotation-3-cue': {
    zh: '最后一次，慢慢看右侧简报。',
    en: 'Last turn, look toward the right card.',
  },
  'rotation-3-hold': null,
  'rotation-3-center': {
    zh: '回正放松。',
    en: 'Return and relax.',
  },

  // 2. Chin tuck (4s intro / 5s hold / 4s relax)
  'chin_tuck-intro': {
    zh: '看示范动画，准备下巴水平后缩。',
    en: 'Watch the demo for horizontal chin tucks.',
  },
  'chin_tuck-0-hold': {
    zh: '呼气，像推抽屉一样水平微收五秒。',
    en: 'Exhale, glide your chin straight back for five seconds.',
  },
  'chin_tuck-0-relax': {
    zh: '吸气，轻柔回位。',
    en: 'Inhale, release softly.',
  },
  'chin_tuck-1-hold': {
    zh: '呼气，眼睛平视，水平轻收。',
    en: 'Exhale, eyes level, glide back.',
  },
  'chin_tuck-1-relax': {
    zh: '吸气，放松。',
    en: 'Inhale, relax.',
  },
  'chin_tuck-2-hold': {
    zh: '最后一次，呼气水平轻收。',
    en: 'Last one, exhale and glide back.',
  },
  'chin_tuck-2-relax': {
    zh: '吸气，自然放松。',
    en: 'Inhale and soften.',
  },

  // 3. Scapular retraction (4s intro / 5s hold / 4s relax)
  'scapular-intro': {
    zh: '看示范动画，准备肩胛骨后缩。',
    en: 'Watch the demo for scapular retraction.',
  },
  'scapular-0-hold': {
    zh: '呼气，双肩向后下沉轻夹五秒。',
    en: 'Exhale, draw shoulder blades back and down.',
  },
  'scapular-0-relax': {
    zh: '吸气，松开肩背。',
    en: 'Inhale, soften shoulders.',
  },
  'scapular-1-hold': {
    zh: '呼气，向后轻夹。',
    en: 'Exhale, draw back gently.',
  },
  'scapular-1-relax': {
    zh: '吸气，放松。',
    en: 'Inhale, release.',
  },
  'scapular-2-hold': {
    zh: '最后一次，呼气轻夹。',
    en: 'Last rep, exhale and squeeze.',
  },
  'scapular-2-relax': {
    zh: '吸气，自然放松。',
    en: 'Inhale and relax.',
  },

  // 4A. Block 3 default: Lateral flexion (4s cue / 10s tilted hold / 3s center)
  'block3-lat-0-cue': {
    zh: '左耳轻靠左肩，右肩保持下沉。',
    en: 'Left ear toward left shoulder, keep shoulders low.',
  },
  'block3-lat-0-hold': {
    zh: '卡片已倾斜，放松双肩阅读。',
    en: 'Card is tilted. Drop shoulders and read.',
  },
  'block3-lat-0-center': {
    zh: '慢慢回正。',
    en: 'Return upright.',
  },
  'block3-lat-1-cue': {
    zh: '换右侧，右耳轻靠右肩。',
    en: 'Switch sides, right ear toward right shoulder.',
  },
  'block3-lat-1-hold': null,
  'block3-lat-1-center': {
    zh: '慢慢回正。',
    en: 'Return upright.',
  },

  // 4B. Block 3 swappable: Shoulder shrug & drop (4s intro / 2.5s up / 3.5s drop)
  'block3-shrug-intro': {
    zh: '耸肩后沉放松，共五轮。',
    en: 'Shoulder shrug and drop, five cycles.',
  },
  'block3-shrug-0-up': {
    zh: '吸气，轻提双肩。',
    en: 'Inhale, lift shoulders.',
  },
  'block3-shrug-0-drop': {
    zh: '呼气，彻底沉肩。',
    en: 'Exhale, drop shoulders down.',
  },
  'block3-shrug-1-up': { zh: '吸气轻提。', en: 'Inhale, lift.' },
  'block3-shrug-1-drop': { zh: '呼气沉肩。', en: 'Exhale, drop.' },
  'block3-shrug-2-up': { zh: '吸气轻提。', en: 'Inhale, lift.' },
  'block3-shrug-2-drop': { zh: '呼气沉肩。', en: 'Exhale, drop.' },
  'block3-shrug-3-up': { zh: '吸气轻提。', en: 'Inhale, lift.' },
  'block3-shrug-3-drop': { zh: '呼气沉肩。', en: 'Exhale, drop.' },
  'block3-shrug-4-up': { zh: '最后一次轻提。', en: 'Last lift.' },
  'block3-shrug-4-drop': { zh: '长呼气，放松双肩。', en: 'Long exhale, relax.' },

  // 4C. Block 3 swappable: Extra scapular set (4s intro / 6s hold / 4s relax)
  'block3-scap-intro': {
    zh: '加练一组肩胛骨后缩。',
    en: 'Extra set of scapular retraction.',
  },
  'block3-scap-0-hold': {
    zh: '呼气，肩胛骨轻夹六秒。',
    en: 'Exhale, squeeze shoulder blades for six seconds.',
  },
  'block3-scap-0-relax': { zh: '吸气，放松。', en: 'Inhale, release.' },
  'block3-scap-1-hold': { zh: '呼气，后缩轻夹。', en: 'Exhale, squeeze gently.' },
  'block3-scap-1-relax': { zh: '吸气，放松。', en: 'Inhale, release.' },
  'block3-scap-2-hold': { zh: '最后一次，呼气夹紧。', en: 'Last rep, exhale and hold.' },
  'block3-scap-2-relax': { zh: '吸气，自然放松。', en: 'Inhale and relax.' },

  // 4D. Block 3 swappable: Gentle forward flexion (4s cue / 10s hold / 3s center)
  'block3-flex-0-cue': {
    zh: '双肩挺直，顺着下方卡片舒展后颈。',
    en: 'Shoulders tall, stretch the back of your neck.',
  },
  'block3-flex-0-hold': {
    zh: '温和保持后颈舒展。',
    en: 'Hold this gentle stretch.',
  },
  'block3-flex-0-center': {
    zh: '缓慢抬头回正。',
    en: 'Lift smoothly back up.',
  },
  'block3-flex-1-cue': {
    zh: '再来一次，轻柔舒展后颈。',
    en: 'Once more, gently stretch the back of your neck.',
  },
  'block3-flex-1-hold': null,
  'block3-flex-1-center': {
    zh: '缓慢抬头回正。',
    en: 'Lift back to eye level.',
  },

  // 5. Eyes-off-screen 20s far gaze (10s start / 10s mid)
  'far_gaze-start': {
    zh: '最后二十秒，移开视线望向窗外远景，让双眼休息。',
    en: 'Final twenty seconds. Look away toward a distant view to rest your eyes.',
  },
  'far_gaze-mid': {
    zh: '还有十秒，继续远眺放松眼睛。',
    en: 'Ten seconds left. Keep gazing into the distance.',
  },

  // 6. Complete
  complete: {
    zh: '三分钟放松完成，双肩放轻松。',
    en: 'Three-minute break complete. Enjoy the rest of your work.',
  },
}

const SAMPLE_PROMPTS: BilingualText = {
  zh: '语音引导已开启。接下来我会同步提示动作节奏，等每句说完再进入下一步。',
  en: 'Voice guidance is ready. Each step waits calmly for its spoken cue to finish.',
}

/**
 * Conservative estimate of spoken duration (seconds) at our ~1.02x rate.
 * Used both for safety timeout calculation and automated unit-test slot budgeting.
 */
export function estimateSpeechDurationSec(text: string, language: Language): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  if (language === 'zh') {
    const chars = trimmed.replace(/\s+/g, '').length
    return Number((0.25 + chars / 5.0).toFixed(2))
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length
  return Number((0.25 + words / 2.8).toFixed(2))
}

export interface VoiceLike {
  name: string
  lang: string
  localService?: boolean
  default?: boolean
}

/**
 * Pure voice selector: favors natural / neural voices matching the active language,
 * then exact locale matches (`zh-CN`, `en-US`), then any matching language family.
 */
export function pickBestVoice<T extends VoiceLike>(
  voices: readonly T[],
  language: Language
): T | null {
  if (!voices || voices.length === 0) return null

  const preferredPrefix = language === 'zh' ? 'zh' : 'en'
  const exactLocale = language === 'zh' ? 'zh-cn' : 'en-us'
  const naturalKeywords =
    language === 'zh'
      ? [
          'xiaoxiao',
          'xiaoyi',
          'yunxi',
          'tingting',
          'meijia',
          'sinji',
          'natural',
          'neural',
          'google 普通话',
        ]
      : ['aria', 'jenny', 'samantha', 'ava', 'allison', 'natural', 'neural', 'google us english']

  const matching = voices.filter((v) =>
    v.lang.toLowerCase().replace('_', '-').startsWith(preferredPrefix)
  )
  if (matching.length === 0) return null

  const scoreVoice = (voice: T): number => {
    const langNorm = voice.lang.toLowerCase().replace('_', '-')
    const nameNorm = voice.name.toLowerCase()
    let score = 0

    if (langNorm === exactLocale) score += 40
    else if (language === 'zh' && (langNorm === 'zh-hans' || langNorm === 'zh-hans-cn')) score += 38
    else if (language === 'en' && langNorm === 'en-gb') score += 28
    else score += 15

    if (naturalKeywords.some((kw) => nameNorm.includes(kw))) score += 50
    if (
      nameNorm.includes('online') ||
      nameNorm.includes('enhanced') ||
      nameNorm.includes('premium')
    ) {
      score += 12
    }
    if (voice.localService) score += 5
    if (voice.default) score += 4

    return score
  }

  let best = matching[0]
  let bestScore = scoreVoice(best)
  for (let i = 1; i < matching.length; i += 1) {
    const candidate = matching[i]
    const s = scoreVoice(candidate)
    if (s > bestScore) {
      best = candidate
      bestScore = s
    }
  }
  return best
}

/**
 * Resolve concise, calm spoken guidance for a given deterministic `audioCueKey`.
 * Returns `null` for intentional quiet periods (such as repeated reading holds).
 */
export function getVoiceCueText(audioCueKey: string, language: Language): string | null {
  if (!audioCueKey) return null
  const entry = VOICE_CUE_SCRIPTS[audioCueKey]
  if (!entry) return null
  return entry[language]
}

export function isVoiceGuidanceSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  )
}

class VoiceGuidanceEngine {
  private voices: SpeechSynthesisVoice[] = []
  private voicesListenerBound = false
  private activeUtterance: SpeechSynthesisUtterance | null = null
  private pendingTimer: ReturnType<typeof setTimeout> | null = null
  private speakingUntilMs = 0
  private speakRequestedAtMs = 0
  private hasUtteranceStarted = false
  private isUtteranceActive = false

  private getSynth(): SpeechSynthesis | null {
    if (!isVoiceGuidanceSupported()) return null
    return window.speechSynthesis
  }

  private ensureVoicesLoaded(): SpeechSynthesisVoice[] {
    const synth = this.getSynth()
    if (!synth) return []

    const list = synth.getVoices()
    if (list.length > 0) {
      this.voices = list
    }

    if (!this.voicesListenerBound && typeof synth.addEventListener === 'function') {
      this.voicesListenerBound = true
      synth.addEventListener('voiceschanged', () => {
        const updated = synth.getVoices()
        if (updated.length > 0) {
          this.voices = updated
        }
      })
    }

    return this.voices
  }

  /**
   * Returns true while an active spoken cue is still playing (bounded by a hard
   * safety deadline and a startup grace window so a silent or broken OS
   * synthesizer can never stall transitions).
   */
  public isSpeaking(): boolean {
    if (this.pendingTimer !== null) return true
    const now = Date.now()
    if (!this.isUtteranceActive || now > this.speakingUntilMs) {
      this.isUtteranceActive = false
      this.hasUtteranceStarted = false
      return false
    }
    const synth = this.getSynth()
    if (!synth) return false
    if (synth.speaking || synth.pending) return true
    // If Chromium dropped `onend` after speech finished, stop gating immediately.
    if (this.hasUtteranceStarted) {
      this.isUtteranceActive = false
      this.hasUtteranceStarted = false
      return false
    }
    // If the OS synthesizer never actually started speaking within 800ms, don't hold transitions.
    if (now - this.speakRequestedAtMs > 800) {
      this.isUtteranceActive = false
      return false
    }
    return true
  }

  /** Call inside a user gesture to load available voices and clear stale speech queues. */
  public unlock(): void {
    const synth = this.getSynth()
    if (!synth) return
    this.ensureVoicesLoaded()
    if (synth.paused) {
      try {
        synth.resume()
      } catch {
        // Ignore browser resume quirk.
      }
    }
  }

  /** Immediately stop any active or queued spoken guidance. */
  public stop(): void {
    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer)
      this.pendingTimer = null
    }
    this.activeUtterance = null
    this.isUtteranceActive = false
    this.hasUtteranceStarted = false
    this.speakRequestedAtMs = 0
    this.speakingUntilMs = 0
    const synth = this.getSynth()
    if (!synth) return
    try {
      synth.cancel()
    } catch {
      // Ignore cancel errors cleanly.
    }
  }

  /** Speak a calm coaching phrase in the target language, replacing any prior utterance. */
  public speak(text: string, language: Language): void {
    const trimmed = text.trim()
    if (!trimmed) return

    const synth = this.getSynth()
    if (!synth) return

    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer)
      this.pendingTimer = null
    }

    const now = Date.now()
    const estimatedMs = Math.round(estimateSpeechDurationSec(trimmed, language) * 1000)
    // Hard safety cap: never block phase transitions longer than estimated length + 1.8s
    this.speakRequestedAtMs = now
    this.speakingUntilMs = now + estimatedMs + 1800
    this.hasUtteranceStarted = false
    this.isUtteranceActive = true

    const doSpeak = () => {
      const voices = this.ensureVoicesLoaded()
      const utterance = new SpeechSynthesisUtterance(trimmed)
      utterance.lang = language === 'zh' ? 'zh-CN' : 'en-US'
      utterance.rate = language === 'zh' ? 1.02 : 1.0
      utterance.pitch = 1.0
      utterance.volume = 0.92

      const chosen = pickBestVoice(voices, language)
      if (chosen) {
        utterance.voice = chosen
        utterance.lang = chosen.lang
      }

      utterance.onstart = () => {
        if (this.activeUtterance === utterance) {
          this.hasUtteranceStarted = true
        }
      }
      utterance.onend = () => {
        if (this.activeUtterance === utterance) {
          this.activeUtterance = null
          this.isUtteranceActive = false
          this.hasUtteranceStarted = false
          this.speakRequestedAtMs = 0
          this.speakingUntilMs = 0
        }
      }
      utterance.onerror = () => {
        if (this.activeUtterance === utterance) {
          this.activeUtterance = null
          this.isUtteranceActive = false
          this.hasUtteranceStarted = false
          this.speakRequestedAtMs = 0
          this.speakingUntilMs = 0
        }
      }

      // Retain strong reference so Chromium GC does not interrupt active speech.
      this.activeUtterance = utterance
      try {
        if (synth.paused) synth.resume()
        synth.speak(utterance)
      } catch {
        this.activeUtterance = null
        this.isUtteranceActive = false
        this.hasUtteranceStarted = false
        this.speakRequestedAtMs = 0
        this.speakingUntilMs = 0
      }
    }

    // Avoid Chromium's synchronous cancel()+speak() race while keeping first-click speech synchronous for Safari.
    if (synth.speaking || synth.pending) {
      try {
        synth.cancel()
      } catch {
        // Ignore cancel errors.
      }
      this.pendingTimer = setTimeout(() => {
        this.pendingTimer = null
        doSpeak()
      }, 35)
    } else {
      doSpeak()
    }
  }

  /** Speak the calm coaching cue mapped to a deterministic `audioCueKey` if applicable. */
  public speakCue(audioCueKey: string, language: Language): boolean {
    const text = getVoiceCueText(audioCueKey, language)
    if (!text) return false
    this.speak(text, language)
    return true
  }

  /** Play a short sample preview in Settings to verify system voice output. */
  public speakSample(language: Language): void {
    this.unlock()
    this.speak(SAMPLE_PROMPTS[language], language)
  }
}

export const voiceGuidance = new VoiceGuidanceEngine()
