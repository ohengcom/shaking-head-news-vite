/**
 * Zero-asset Web Audio API gentle harmonic chime synthesizer.
 *
 * Enables genuine eyes-off-screen 20-second far gaze without peeking at a
 * visual countdown timer, and offers subtle optional stage transition chimes.
 * Uses zero external audio files and zero network requests.
 */

type AudioContextConstructor = typeof AudioContext

class SoundCueEngine {
  private ctx: AudioContext | null = null

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (this.ctx) return this.ctx
    const Ctor: AudioContextConstructor | undefined =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext
    if (!Ctor) return null
    try {
      this.ctx = new Ctor()
      return this.ctx
    } catch {
      return null
    }
  }

  /** Call inside a user click/keypress handler to satisfy browser autoplay policies. */
  public unlock(): void {
    const ctx = this.getContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {})
    }
  }

  /** Suspend audio hardware gently when routine returns to idle. */
  public suspend(): void {
    if (!this.ctx || this.ctx.state !== 'running') return
    void this.ctx.suspend().catch(() => {})
  }

  private scheduleOscillator(
    ctx: AudioContext,
    freqHz: number,
    options: {
      delaySec?: number
      durationSec?: number
      peakGain?: number
      type?: OscillatorType
    }
  ): void {
    const delay = options.delaySec ?? 0
    const duration = options.durationSec ?? 0.75
    const peakGain = options.peakGain ?? 0.06
    const type = options.type ?? 'sine'

    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freqHz, now)

    // Soft attack & warm exponential release (zero pop/click)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + duration + 0.04)
  }

  private playTone(
    freqHz: number,
    options: {
      delaySec?: number
      durationSec?: number
      peakGain?: number
      type?: OscillatorType
    } = {}
  ): void {
    const ctx = this.getContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          this.scheduleOscillator(ctx, freqHz, options)
        })
        .catch(() => {})
      return
    }
    this.scheduleOscillator(ctx, freqHz, options)
  }

  /** Warm ascending double note when starting a 3-minute routine. */
  public playRoutineStart(): void {
    this.playTone(523.25, { delaySec: 0, durationSec: 0.55, peakGain: 0.055 }) // C5
    this.playTone(659.25, { delaySec: 0.14, durationSec: 0.7, peakGain: 0.05 }) // E5
  }

  /** Ultra-gentle single bell pulse when transitioning between major movement stages. */
  public playStageCue(): void {
    this.playTone(587.33, { delaySec: 0, durationSec: 0.42, peakGain: 0.035 }) // D5
  }

  /** Soft bowl chord signaling: look 6 meters away from the screen for 20 seconds. */
  public playFarGazeStart(): void {
    this.playTone(392.0, { delaySec: 0, durationSec: 1.25, peakGain: 0.06 }) // G4
    this.playTone(587.33, { delaySec: 0.06, durationSec: 1.15, peakGain: 0.045 }) // D5
  }

  /** Whisper-soft midpoint note at 10s reminding user to blink naturally. */
  public playFarGazeMidpoint(): void {
    this.playTone(493.88, { delaySec: 0, durationSec: 0.7, peakGain: 0.03 }) // B4
  }

  /** Serene 3-note closing chord signaling the 20s far gaze is complete. */
  public playRoutineComplete(): void {
    this.playTone(523.25, { delaySec: 0, durationSec: 0.9, peakGain: 0.055 }) // C5
    this.playTone(659.25, { delaySec: 0.16, durationSec: 1.0, peakGain: 0.05 }) // E5
    this.playTone(783.99, { delaySec: 0.34, durationSec: 1.35, peakGain: 0.055 }) // G5
  }
}

export const soundCues = new SoundCueEngine()
