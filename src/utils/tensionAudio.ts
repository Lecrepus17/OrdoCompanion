import { Platform } from 'react-native';

export type TensionPhase = 'normal' | 'warning' | 'critical' | 'expired';

export type SoundPadPresetId =
  | 'rain'
  | 'static'
  | 'heartbeat'
  | 'drone'
  | 'bell'
  | 'alert';

export interface SoundPadPreset {
  id: SoundPadPresetId;
  label: string;
  icon: string;
  mode: 'loop' | 'oneshot';
  description: string;
  accentColor: string;
}

export interface LocalAudioTrack {
  id: string;
  name: string;
  objectUrl: string;
  loop: boolean;
}

/**
 * Catálogo enxuto de 6 presets 100% procedurais (0 KB no bundle/APK).
 * Nenhum .mp3/.wav é embutido no aplicativo.
 */
export const SOUND_PAD_PRESETS: SoundPadPreset[] = [
  {
    id: 'rain',
    label: 'Chuva Noturna',
    icon: 'rainy-outline',
    mode: 'loop',
    description: 'Chiado suave de tempestade contínua (procedural)',
    accentColor: '#38BDF8',
  },
  {
    id: 'static',
    label: 'Estática Paranormal',
    icon: 'radio-outline',
    mode: 'loop',
    description: 'Interferência sutil de frequência do Outro Lado',
    accentColor: '#A855F7',
  },
  {
    id: 'heartbeat',
    label: 'Batimento Cardíaco',
    icon: 'heart-outline',
    mode: 'loop',
    description: 'Pulso grave rítmico para cenas de tensão',
    accentColor: '#EF4444',
  },
  {
    id: 'drone',
    label: 'Zumbido da Membrana',
    icon: 'pulse-outline',
    mode: 'loop',
    description: 'Tom grave contínuo de ambiente inquietante',
    accentColor: '#F59E0B',
  },
  {
    id: 'bell',
    label: 'Sino / Impacto',
    icon: 'notifications-outline',
    mode: 'oneshot',
    description: 'Toque único metálico para revelações ou virada',
    accentColor: '#10B981',
  },
  {
    id: 'alert',
    label: 'Alarme Tático',
    icon: 'warning-outline',
    mode: 'oneshot',
    description: 'Sinal sonoro rápido de emergência ou tempo esgotado',
    accentColor: '#F97316',
  },
];

export const TENSION_TIMER_PRESETS_SEC = [60, 180, 300, 600] as const;

export function formatTensionSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTensionPhase(remainingSeconds: number, totalSeconds: number): TensionPhase {
  if (remainingSeconds <= 0) return 'expired';
  if (remainingSeconds <= 30) return 'critical';
  if (totalSeconds > 0 && remainingSeconds <= Math.ceil(totalSeconds * 0.35)) return 'warning';
  return 'normal';
}

/**
 * Calcula o tempo restante ao vivo de um Timer de Tensão espelhado no VTT a partir de `endsAtIso`.
 */
export function resolveLiveTensionRemainingSeconds(
  timer: { remainingSeconds: number; isRunning: boolean; endsAtIso?: string } | null | undefined,
  nowMs = Date.now()
): number {
  if (!timer) return 0;
  const fallback = Math.max(0, Math.floor(timer.remainingSeconds || 0));
  if (!timer.isRunning || !timer.endsAtIso) {
    return fallback;
  }
  const endMs = Date.parse(timer.endsAtIso);
  if (!Number.isFinite(endMs)) {
    return fallback;
  }
  return Math.max(0, Math.ceil((endMs - nowMs) / 1000));
}

export function isWebAudioSupported(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return false;
  }
  const w = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
  return Boolean(w.AudioContext || w.webkitAudioContext);
}

interface ActiveLoopHandle {
  stop: () => void;
  setVolume: (vol: number) => void;
}

/**
 * Motor enxuto de áudio tático:
 * - No Web/PC: sintetiza os 6 presets via Web Audio API + toca áudios locais importados pelo Mestre.
 * - No Android/iOS nativo: blindado contra acesso a DOM/WebAudio sem causar erro.
 */
export class TensionSoundEngine {
  private ctx: any = null;
  private volume = 0.55;
  private activeLoops = new Map<SoundPadPresetId, ActiveLoopHandle>();
  private activeLocalTrackId: string | null = null;
  private localTracks: LocalAudioTrack[] = [];
  private localAudioElements = new Map<string, any>();

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(nextVol: number): void {
    this.volume = Math.min(1, Math.max(0, nextVol));
    this.activeLoops.forEach((h) => h.setVolume(this.volume));
    this.localAudioElements.forEach((el) => {
      try {
        el.volume = this.volume;
      } catch {}
    });
  }

  public getActivePresetIds(): SoundPadPresetId[] {
    return Array.from(this.activeLoops.keys());
  }

  public getLocalTracks(): LocalAudioTrack[] {
    return [...this.localTracks];
  }

  public getActiveLocalTrackId(): string | null {
    return this.activeLocalTrackId;
  }

  private ensureWebContext(): any {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    if (this.ctx) {
      try {
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
          this.ctx.resume();
        }
      } catch {}
      return this.ctx;
    }
    const w = window as unknown as { AudioContext?: any; webkitAudioContext?: any };
    const Ctor = w.AudioContext || w.webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  public togglePreset(presetId: SoundPadPresetId): {
    supported: boolean;
    playing: boolean;
    reason?: string;
  } {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return {
        supported: false,
        playing: false,
        reason: 'Mesa de som procedural disponível no PC/Web para manter o APK leve.',
      };
    }

    const preset = SOUND_PAD_PRESETS.find((p) => p.id === presetId);
    if (!preset) {
      return { supported: false, playing: false, reason: 'Preset não encontrado.' };
    }

    if (preset.mode === 'loop' && this.activeLoops.has(presetId)) {
      this.stopPreset(presetId);
      return { supported: true, playing: false };
    }

    const ctx = this.ensureWebContext();
    if (!ctx) {
      return {
        supported: false,
        playing: false,
        reason: 'Web Audio API indisponível neste navegador.',
      };
    }

    if (preset.mode === 'oneshot') {
      this.playOneShotWeb(ctx, presetId);
      return { supported: true, playing: false };
    }

    const handle = this.startLoopWeb(ctx, presetId);
    if (handle) {
      this.activeLoops.set(presetId, handle);
      return { supported: true, playing: true };
    }
    return { supported: false, playing: false, reason: 'Falha ao iniciar síntese de áudio.' };
  }

  public stopPreset(presetId: SoundPadPresetId): void {
    const handle = this.activeLoops.get(presetId);
    if (handle) {
      try {
        handle.stop();
      } catch {}
      this.activeLoops.delete(presetId);
    }
  }

  private playOneShotWeb(ctx: any, presetId: 'bell' | 'alert' | SoundPadPresetId): void {
    try {
      const now = ctx.currentTime || 0;
      const gain = ctx.createGain();
      gain.connect(ctx.destination);

      if (presetId === 'bell') {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(528, now);
        osc.frequency.exponentialRampToValueAtTime(264, now + 1.2);
        gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.45), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        osc.connect(gain);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {}
        };
        osc.start(now);
        osc.stop(now + 1.45);
      } else {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(740, now);
        osc.frequency.setValueAtTime(560, now + 0.16);
        osc.frequency.setValueAtTime(740, now + 0.32);
        gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.28), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(gain);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {}
        };
        osc.start(now);
        osc.stop(now + 0.58);
      }
    } catch {}
  }

  private startLoopWeb(ctx: any, presetId: SoundPadPresetId): ActiveLoopHandle | null {
    try {
      const masterGain = ctx.createGain();
      masterGain.gain.value = this.volume * 0.35;
      masterGain.connect(ctx.destination);

      if (presetId === 'rain' || presetId === 'static') {
        const sampleRate = ctx.sampleRate || 44100;
        const length = sampleRate * 2;
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * (presetId === 'rain' ? 0.45 : 0.3);
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = presetId === 'rain' ? 'lowpass' : 'bandpass';
        filter.frequency.value = presetId === 'rain' ? 950 : 2100;

        source.connect(filter);
        filter.connect(masterGain);
        source.start();

        return {
          stop: () => {
            try {
              source.stop();
              source.disconnect();
              filter.disconnect();
              masterGain.disconnect();
            } catch {}
          },
          setVolume: (v) => {
            masterGain.gain.value = v * 0.35;
          },
        };
      }

      if (presetId === 'heartbeat') {
        const pulse = () => {
          try {
            const now = ctx.currentTime || 0;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(68, now);
            osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
            g.gain.setValueAtTime(Math.max(0.001, this.volume * 0.55), now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            osc.connect(g);
            g.connect(masterGain);
            osc.onended = () => {
              try {
                osc.disconnect();
                g.disconnect();
              } catch {}
            };
            osc.start(now);
            osc.stop(now + 0.24);
          } catch {}
        };
        pulse();
        const interval = setInterval(pulse, 920);
        return {
          stop: () => {
            clearInterval(interval);
            try {
              masterGain.disconnect();
            } catch {}
          },
          setVolume: () => {},
        };
      }

      // Drone grave
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 55;
      osc.connect(masterGain);
      osc.start();
      return {
        stop: () => {
          try {
            osc.stop();
            osc.disconnect();
            masterGain.disconnect();
          } catch {}
        },
        setVolume: (v) => {
          masterGain.gain.value = v * 0.35;
        },
      };
    } catch {
      return null;
    }
  }

  /**
   * Importa áudio local escolhido pelo Mestre no PC/Web (sem upload ou peso no bundle).
   */
  public importLocalAudioFile(): Promise<{ ok: boolean; track?: LocalAudioTrack; reason?: string }> {
    if (
      Platform.OS !== 'web' ||
      typeof document === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return Promise.resolve({
        ok: false,
        reason: 'Importação de áudio local disponível no PC/Web.',
      });
    }

    return new Promise((resolve) => {
      try {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'audio/*';
        input.style.display = 'none';

        let settled = false;
        let focusCleanupTimer: any = null;
        const onWindowFocus = () => {
          focusCleanupTimer = setTimeout(() => {
            if (!settled && (!input.files || input.files.length === 0)) {
              finish({ ok: false });
            }
          }, 400);
        };
        const cleanup = () => {
          if (focusCleanupTimer) clearTimeout(focusCleanupTimer);
          if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
            try {
              window.removeEventListener('focus', onWindowFocus);
            } catch {}
          }
          try {
            if (input.parentNode) input.parentNode.removeChild(input);
          } catch {}
        };
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('focus', onWindowFocus, { once: true });
        }
        const finish = (res: { ok: boolean; track?: LocalAudioTrack; reason?: string }) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(res);
        };

        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) {
            finish({ ok: false });
            return;
          }
          const objectUrl = URL.createObjectURL(file);
          const track: LocalAudioTrack = {
            id: `local_audio_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            objectUrl,
            loop: true,
          };
          this.localTracks.push(track);
          finish({ ok: true, track });
        };
        input.oncancel = () => finish({ ok: false });
        document.body.appendChild(input);
        input.click();
      } catch {
        resolve({ ok: false, reason: 'Não foi possível abrir o seletor de áudio.' });
      }
    });
  }

  public toggleLocalTrack(trackId: string): boolean {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof Audio === 'undefined') {
      return false;
    }

    if (this.activeLocalTrackId === trackId) {
      const el = this.localAudioElements.get(trackId);
      if (el) {
        try {
          el.pause();
          el.currentTime = 0;
        } catch {}
      }
      this.activeLocalTrackId = null;
      return false;
    }

    // Pausa faixa local anterior
    if (this.activeLocalTrackId) {
      const prev = this.localAudioElements.get(this.activeLocalTrackId);
      if (prev) {
        try {
          prev.pause();
          prev.currentTime = 0;
        } catch {}
      }
    }

    const track = this.localTracks.find((t) => t.id === trackId);
    if (!track) return false;

    let el = this.localAudioElements.get(trackId);
    if (!el) {
      el = new Audio(track.objectUrl);
      this.localAudioElements.set(trackId, el);
    }
    el.loop = track.loop;
    el.volume = this.volume;
    el.play?.().catch(() => {});
    this.activeLocalTrackId = trackId;
    return true;
  }

  public removeLocalTrack(trackId: string): void {
    const el = this.localAudioElements.get(trackId);
    if (el) {
      try {
        el.pause();
      } catch {}
      this.localAudioElements.delete(trackId);
    }
    if (this.activeLocalTrackId === trackId) {
      this.activeLocalTrackId = null;
    }
    const target = this.localTracks.find((t) => t.id === trackId);
    this.localTracks = this.localTracks.filter((t) => t.id !== trackId);
    if (
      target &&
      Platform.OS === 'web' &&
      typeof URL !== 'undefined' &&
      typeof URL.revokeObjectURL === 'function'
    ) {
      try {
        URL.revokeObjectURL(target.objectUrl);
      } catch {}
    }
  }

  public stopAll(): void {
    Array.from(this.activeLoops.keys()).forEach((id) => this.stopPreset(id));
    this.localAudioElements.forEach((el) => {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {}
    });
    this.activeLocalTrackId = null;
  }
}

export const tensionSoundEngine = new TensionSoundEngine();
