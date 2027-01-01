import React from 'react';
import {
  AbsoluteFill,
  Audio,
  getStaticFiles,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { COPY, SceneCopy } from './copy';
import { AnimatedBackground } from './components/AnimatedBackground';
import { CtaBadge } from './components/CtaBadge';
import { DesktopFrame } from './components/DesktopFrame';
import { EndCard } from './components/EndCard';
import { GlitchText } from './components/GlitchText';
import { PhoneFrame } from './components/PhoneFrame';
import { TacticalHudOverlay } from './components/TacticalHudOverlay';
import { VIDEO_THEME } from './components/theme';

/**
 * Cena 1 (0-4s): Tela preta, estática/glitch, o logo surge + frase de abertura
 */
const IntroGlitchScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const logoScale = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 12, stiffness: 110 },
  });

  const glitchBurst =
    (frame > 4 && frame < 14) || (frame > 55 && frame < 62);
  const glitchShift = glitchBurst ? Math.sin(frame * 12) * 8 : 0;

  return (
    <AbsoluteFill>
      <AnimatedBackground accentColor={VIDEO_THEME.primary} intensity={1.3} />

      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isPortrait ? '80px 56px 120px 56px' : '60px 140px',
          textAlign: 'center',
          gap: 28,
        }}
      >
        <div
          style={{
            padding: '7px 18px',
            borderRadius: 999,
            backgroundColor: 'rgba(220, 38, 38, 0.18)',
            border: '1px solid rgba(220, 38, 38, 0.6)',
            color: '#FDA4AF',
            fontFamily: "'Consolas', 'Courier New', monospace",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: '0.18em',
          }}
        >
          {COPY.scenes.intro.tag}
        </div>

        <div
          style={{
            transform: `scale(${interpolate(logoScale, [0, 1], [0.5, 1])}) translateX(${glitchShift}px)`,
            opacity: logoScale,
            padding: 16,
            borderRadius: 36,
            background: 'rgba(18, 21, 30, 0.85)',
            border: '2px solid #DC2626',
            boxShadow: '0 0 70px rgba(220, 38, 38, 0.55)',
          }}
        >
          <Img
            src={staticFile('icon.png')}
            style={{
              width: isPortrait ? 164 : 148,
              height: isPortrait ? 164 : 148,
              borderRadius: 26,
              display: 'block',
            }}
          />
        </div>

        <GlitchText
          text={COPY.scenes.intro.title}
          fontSize={isPortrait ? 52 : 60}
          align="center"
          delay={14}
          maxWidth={isPortrait ? 900 : 1200}
        />

        <div
          style={{
            color: VIDEO_THEME.textSecondary,
            fontFamily: "'Consolas', 'Courier New', monospace",
            fontSize: 18,
            letterSpacing: '0.14em',
            opacity: interpolate(frame, [20, 40], [0, 0.9], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          {COPY.scenes.intro.subtitle}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * Card flutuante Picture-in-Picture com captura real complementar (ex: PDF oficial, 7 Temas)
 */
const SecondaryPipCard: React.FC<{
  image: string;
  label?: string;
  accentColor: string;
  isDesktopPrimary: boolean;
  isPortrait: boolean;
}> = ({ image, label, accentColor, isDesktopPrimary, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const staticFiles = getStaticFiles();
  const exists = staticFiles.some(
    (f) => f.name.replace(/\\/g, '/') === image.replace(/\\/g, '/')
  );
  if (!exists) return null;

  const pop = spring({
    frame: Math.max(0, frame - 22),
    fps,
    config: { damping: 14, stiffness: 115 },
  });

  const floatY = Math.cos(frame * 0.07) * 5;
  const scale = interpolate(pop, [0, 1], [0.8, 1]);
  const opacity = interpolate(pop, [0, 1], [0, 1]);

  // Portrait card for 7 Temas (473x785), landscape card for PDF preview (1100x880)
  const cardWidth = isDesktopPrimary
    ? isPortrait
      ? 200
      : 196
    : isPortrait
      ? 310
      : 316;
  const cardHeight = isDesktopPrimary
    ? isPortrait
      ? 330
      : 324
    : isPortrait
      ? 244
      : 248;

  const posStyle: React.CSSProperties = isDesktopPrimary
    ? {
        right: isPortrait ? -18 : -22,
        bottom: isPortrait ? -26 : -14,
      }
    : {
        right: isPortrait ? -115 : -82,
        bottom: isPortrait ? 28 : 34,
      };

  return (
    <div
      style={{
        position: 'absolute',
        ...posStyle,
        width: cardWidth,
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: '#0C0E15',
        border: `2px solid ${accentColor}`,
        boxShadow: `0 22px 50px rgba(0, 0, 0, 0.9), 0 0 28px ${accentColor}44`,
        transform: `translateY(${floatY}px) scale(${scale})`,
        opacity,
        zIndex: 15,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {label && (
        <div
          style={{
            padding: '5px 10px',
            backgroundColor: '#12151E',
            borderBottom: `1px solid ${accentColor}55`,
            fontFamily: "'Consolas', 'Courier New', monospace",
            fontSize: 10.5,
            fontWeight: 800,
            color: '#F9FAFB',
            letterSpacing: '0.06em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {label}
        </div>
      )}
      <Img
        src={staticFile(image)}
        style={{
          width: cardWidth,
          height: cardHeight,
          objectFit: 'cover',
          objectPosition: 'center top',
          display: 'block',
        }}
      />
    </div>
  );
};

/**
 * Cenas 2 a 7: Moldura 3D (Celular Android ou PC Desktop PWA) com imagens reais + Textos animados + Highlights + PiP + CTA
 */
const ShowcaseScene: React.FC<{
  scene: SceneCopy;
  index: number;
}> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;
  const isEven = index % 2 === 0;
  const isDesktop = scene.device === 'desktop';

  const subProgress = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 15, stiffness: 110 },
  });

  const hasSecondary = Boolean(scene.secondaryImage);

  return (
    <AbsoluteFill>
      <AnimatedBackground accentColor={scene.accentColor} intensity={1.08} />

      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: isPortrait
            ? 'column'
            : isEven
              ? 'row'
              : 'row-reverse',
          alignItems: 'center',
          justifyContent: isPortrait ? 'flex-start' : 'space-between',
          padding: isPortrait
            ? '78px 52px 128px 52px'
            : isDesktop
              ? '60px 84px'
              : '60px 108px',
          gap: isPortrait ? 24 : isDesktop ? 44 : 60,
          boxSizing: 'border-box',
        }}
      >
        {/* Text Column */}
        <div
          style={{
            flex: isPortrait ? '0 0 auto' : isDesktop ? '1 1 43%' : '1 1 52%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: isPortrait ? 'center' : 'flex-start',
            textAlign: isPortrait ? 'center' : 'left',
            gap: isPortrait ? 14 : 20,
            maxWidth: isPortrait ? '100%' : isDesktop ? 760 : 820,
            zIndex: 5,
          }}
        >
          {/* Scene tactical tag + Device badge */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: isPortrait ? 'center' : 'flex-start',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                padding: '7px 18px',
                borderRadius: 999,
                backgroundColor: `${scene.accentColor}26`,
                border: `1px solid ${scene.accentColor}`,
                color: VIDEO_THEME.text,
                fontFamily: "'Consolas', 'Courier New', monospace",
                fontSize: isPortrait ? 17 : 16,
                fontWeight: 800,
                letterSpacing: '0.14em',
              }}
            >
              {scene.tag}
            </div>

            {scene.deviceBadge && (
              <div
                style={{
                  padding: '7px 14px',
                  borderRadius: 999,
                  backgroundColor: isDesktop
                    ? 'rgba(56, 189, 248, 0.16)'
                    : 'rgba(16, 185, 129, 0.16)',
                  border: `1px solid ${isDesktop ? '#38BDF8' : '#10B981'}`,
                  color: isDesktop ? '#BAE6FD' : '#A7F3D0',
                  fontFamily: "'Consolas', 'Courier New', monospace",
                  fontSize: isPortrait ? 15 : 14,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                }}
              >
                {scene.deviceBadge}
              </div>
            )}
          </div>

          {/* Main animated headline */}
          <GlitchText
            text={scene.title}
            fontSize={isPortrait ? 48 : isDesktop ? 54 : 60}
            accentColor={scene.accentColor}
            align={isPortrait ? 'center' : 'left'}
            delay={4}
          />

          {/* Subtitle */}
          <div
            style={{
              color: VIDEO_THEME.textSecondary,
              fontSize: isPortrait ? 24 : isDesktop ? 24 : 26,
              lineHeight: 1.38,
              fontWeight: 500,
              fontFamily: "'Segoe UI', 'Inter', system-ui, sans-serif",
              opacity: subProgress,
              transform: `translateY(${interpolate(subProgress, [0, 1], [18, 0])}px)`,
              maxWidth: isPortrait ? 880 : 740,
            }}
          >
            {scene.subtitle}
          </div>

          {/* Staggered Tactical Highlight Pills */}
          {scene.highlights && scene.highlights.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: isPortrait ? 'center' : 'flex-start',
                gap: 10,
                marginTop: 2,
              }}
            >
              {scene.highlights.map((item, hIdx) => {
                const pillPop = spring({
                  frame: Math.max(0, frame - (14 + hIdx * 5)),
                  fps,
                  config: { damping: 14, stiffness: 125 },
                });
                return (
                  <span
                    key={item}
                    style={{
                      padding: isPortrait ? '7px 14px' : '7px 15px',
                      borderRadius: 10,
                      backgroundColor: 'rgba(18, 21, 30, 0.85)',
                      border: `1px solid ${scene.accentColor}77`,
                      color: '#F3F4F6',
                      fontSize: isPortrait ? 16 : 16,
                      fontWeight: 700,
                      fontFamily: "'Segoe UI', 'Inter', system-ui, sans-serif",
                      opacity: interpolate(pillPop, [0, 1], [0, 1]),
                      transform: `translateY(${interpolate(pillPop, [0, 1], [12, 0])}px)`,
                    }}
                  >
                    ✦ {item}
                  </span>
                );
              })}
            </div>
          )}

          {/* Discreet CTA during middle scenes */}
          {scene.showFloatingCta && (
            <div style={{ marginTop: isPortrait ? 4 : 10 }}>
              <CtaBadge compact delay={18} accentColor={scene.accentColor} />
            </div>
          )}
        </div>

        {/* 3D Device Frame Column + Optional Real Picture-in-Picture Card */}
        <div
          style={{
            flex: isPortrait
              ? '1 1 auto'
              : isDesktop
                ? '0 0 830px'
                : '0 0 470px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isDesktop ? (
              <DesktopFrame
                clip={scene.clip}
                image={scene.image}
                imageMotion={scene.imageMotion}
                screenType={scene.screenType}
                accentColor={scene.accentColor}
                tiltDirection={isPortrait ? 'center' : isEven ? 'left' : 'right'}
                scale={isPortrait ? 1.0 : hasSecondary ? 0.91 : 0.95}
              />
            ) : (
              <PhoneFrame
                clip={scene.clip}
                image={scene.image}
                imageMotion={scene.imageMotion}
                screenType={scene.screenType}
                accentColor={scene.accentColor}
                tiltDirection={isPortrait ? 'center' : isEven ? 'left' : 'right'}
                scale={isPortrait ? (hasSecondary ? 0.94 : 1.0) : 1.02}
              />
            )}

            {scene.secondaryImage && (
              <SecondaryPipCard
                image={scene.secondaryImage}
                label={scene.secondaryLabel}
                accentColor={scene.accentColor}
                isDesktopPrimary={isDesktop}
                isPortrait={isPortrait}
              />
            )}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * Flash cromático paranormal sincronizado com os drops da trilha sonora (4.0s e 23.5s)
 */
const DropFlashLayer: React.FC = () => {
  const frame = useCurrentFrame();

  const flashAt = (centerFrame: number) => {
    const dist = Math.abs(frame - centerFrame);
    if (dist > 7) return 0;
    return interpolate(dist, [0, 7], [0.42, 0]);
  };

  const intensity = Math.max(flashAt(120), flashAt(705));
  if (intensity <= 0.01) return null;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        mixBlendMode: 'screen',
        background:
          'radial-gradient(circle at center, rgba(220, 38, 38, 0.75) 0%, rgba(168, 85, 247, 0.45) 45%, transparent 80%)',
        opacity: intensity,
        zIndex: 30,
      }}
    />
  );
};

function getHudMetadataForFrame(frame: number): {
  accentColor: string;
  chapter?: string;
  statusLabel: string;
} {
  if (frame < 120) {
    return {
      accentColor: COPY.scenes.intro.accentColor,
      statusLabel: 'TRANSMISSÃO INTERCEPTADA // PROTOCOLO VERÍSSIMO',
    };
  }
  if (frame < 270) {
    return {
      accentColor: COPY.scenes.home.accentColor,
      chapter: COPY.scenes.home.chapter,
      statusLabel: 'ORDO REALITAS // SINAL ATIVO',
    };
  }
  if (frame < 480) {
    return {
      accentColor: COPY.scenes.compendio.accentColor,
      chapter: COPY.scenes.compendio.chapter,
      statusLabel: 'ORDO REALITAS // ACERVO OFFLINE',
    };
  }
  if (frame < 697) {
    return {
      accentColor: COPY.scenes.agentes.accentColor,
      chapter: COPY.scenes.agentes.chapter,
      statusLabel: 'ORDO REALITAS // FICHAS & PDF',
    };
  }
  if (frame < 847) {
    return {
      accentColor: COPY.scenes.dados.accentColor,
      chapter: COPY.scenes.dados.chapter,
      statusLabel: 'ORDO REALITAS // ROLADOR OFICIAL',
    };
  }
  if (frame < 1027) {
    return {
      accentColor: COPY.scenes.armaria.accentColor,
      chapter: COPY.scenes.armaria.chapter,
      statusLabel: 'ORDO REALITAS // ARMARIA & TEMAS',
    };
  }
  if (frame < 1177) {
    return {
      accentColor: COPY.scenes.oraculo.accentColor,
      chapter: COPY.scenes.oraculo.chapter,
      statusLabel: 'ORDO REALITAS // G.L.I.T.C.H. IA',
    };
  }
  return {
    accentColor: COPY.scenes.end.accentColor,
    statusLabel: 'ORDO COMPANION // OPEN SOURCE',
  };
}

export const PromoVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const hasMusicFile = getStaticFiles().some(
    (f) => f.name.replace(/\\/g, '/') === 'music.mp3'
  );

  const transitionFrames = 15;
  const hud = getHudMetadataForFrame(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: VIDEO_THEME.background }}>
      <TransitionSeries>
        {/* 1. Intro (0-4s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.intro.durationInFrames}>
          <IntroGlitchScene />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />

        {/* 2. Home / Compêndio (4-9s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.home.durationInFrames}>
          <ShowcaseScene scene={COPY.scenes.home} index={0} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-right' })}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />

        {/* 3. Acervo de Livros 11 PDFs (9-16s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.compendio.durationInFrames}>
          <ShowcaseScene scene={COPY.scenes.compendio} index={1} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />

        {/* 4. Agentes + PDF Oficial (16-23.5s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.agentes.durationInFrames}>
          <ShowcaseScene scene={COPY.scenes.agentes} index={2} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-bottom' })}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />

        {/* 5. Rolador de Dados + CTA (23.5-28.5s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.dados.durationInFrames}>
          <ShowcaseScene scene={COPY.scenes.dados} index={3} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-right' })}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />

        {/* 6. Armaria Tática & 7 Temas Paranormais (28.5-34.5s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.armaria.durationInFrames}>
          <ShowcaseScene scene={COPY.scenes.armaria} index={4} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />

        {/* 7. G.L.I.T.C.H. Paranormal (34.5-39.5s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.oraculo.durationInFrames}>
          <ShowcaseScene scene={COPY.scenes.oraculo} index={5} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />

        {/* 8. EndCard (39.5-45s) */}
        <TransitionSeries.Sequence durationInFrames={COPY.scenes.end.durationInFrames}>
          <EndCard />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <DropFlashLayer />
      <TacticalHudOverlay
        accentColor={hud.accentColor}
        chapter={hud.chapter}
        statusLabel={hud.statusLabel}
      />

      {/* Background Music with 1s fade-in and 2s fade-out when public/music.mp3 is present */}
      {hasMusicFile && (
        <Audio
          src={staticFile('music.mp3')}
          volume={(f) => {
            const fadeIn = interpolate(f, [0, fps], [0, 0.85], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const fadeOut = interpolate(
              f,
              [durationInFrames - fps * 2, durationInFrames],
              [0.85, 0],
              {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }
            );
            return Math.min(fadeIn, fadeOut);
          }}
        />
      )}
    </AbsoluteFill>
  );
};

/**
 * Thumbnail 1920x1080 dedicada para capa (com imagens reais do Compêndio PC + Ficha Celular)
 */
export const ThumbnailStill: React.FC = () => {
  return (
    <AbsoluteFill>
      <AnimatedBackground accentColor={VIDEO_THEME.primary} intensity={1.3} />
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '60px 80px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 24,
            maxWidth: 810,
            zIndex: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <Img
              src={staticFile('icon.png')}
              style={{
                width: 84,
                height: 84,
                borderRadius: 20,
                border: '2px solid #DC2626',
                boxShadow: '0 0 32px rgba(220, 38, 38, 0.45)',
              }}
            />
            <div>
              <div
                style={{
                  color: '#FDA4AF',
                  fontFamily: 'monospace',
                  fontSize: 16,
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                }}
              >
                ANDROID APK & PC (WEB / DESKTOP PWA) • GRATUITO & OPEN SOURCE
              </div>
              <div
                style={{
                  color: VIDEO_THEME.text,
                  fontSize: 54,
                  fontWeight: 900,
                  fontFamily: "'Segoe UI', sans-serif",
                }}
              >
                ORDO COMPANION
              </div>
            </div>
          </div>

          <div
            style={{
              color: VIDEO_THEME.text,
              fontSize: 44,
              fontWeight: 800,
              lineHeight: 1.18,
              fontFamily: "'Segoe UI', sans-serif",
            }}
          >
            O Grimório Tático Definitivo para Ordem Paranormal RPG
          </div>

          <div
            style={{
              color: VIDEO_THEME.textSecondary,
              fontSize: 24,
              lineHeight: 1.4,
              fontFamily: "'Segoe UI', sans-serif",
            }}
          >
            11 livros oficiais • Fichas + PDF • Armaria • Rolador • 10 Temas × 14 Estilos • IA Paranormal Offline
          </div>

          <CtaBadge delay={0} staticPreview />
        </div>

        {/* Duo Showcase: PC Desktop PWA (Compêndio Real) ao fundo/direita + Celular Android (Ficha Arthur Cervero) à frente/esquerda */}
        <div
          style={{
            position: 'relative',
            width: 880,
            height: 780,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              position: 'absolute',
              right: -24,
              top: 85,
              zIndex: 2,
            }}
          >
            <DesktopFrame
              image="screenshots/desktop-compendio.png"
              imageMotion={{ objectPosition: 'center top' }}
              screenType="compendio"
              accentColor="#38BDF8"
              tiltDirection="left"
              scale={0.77}
              staticPreview
            />
          </div>

          <div
            style={{
              position: 'absolute',
              left: 0,
              bottom: -20,
              zIndex: 5,
              filter: 'drop-shadow(0 28px 50px rgba(0, 0, 0, 0.9))',
            }}
          >
            <PhoneFrame
              image="screenshots/mobile-agentes.png"
              imageMotion={{ objectPosition: 'center top' }}
              screenType="agentes"
              accentColor="#DC2626"
              tiltDirection="left"
              scale={0.76}
              staticPreview
            />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
