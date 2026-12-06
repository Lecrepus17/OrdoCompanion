import React from 'react';
import {
  getStaticFiles,
  Img,
  interpolate,
  OffthreadVideo,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { ImageMotionConfig } from '../copy';
import { VIDEO_THEME } from './theme';

export type ScreenMockType =
  | 'home'
  | 'compendio'
  | 'agentes'
  | 'dados'
  | 'armaria'
  | 'oraculo';

interface PhoneFrameProps {
  clip?: string;
  image?: string;
  imageMotion?: ImageMotionConfig;
  screenType?: ScreenMockType;
  accentColor?: string;
  tiltDirection?: 'left' | 'right' | 'center';
  scale?: number;
  staticPreview?: boolean;
}

const EXACT_HEADER_TITLES: Record<ScreenMockType, string> = {
  home: 'Guia Ordem Paranormal',
  compendio: 'Acervo de Livros (11 PDFs)',
  agentes: 'Fichas de Agentes',
  dados: 'Rolador Ordem Paranormal',
  armaria: 'Armaria & Modificações',
  oraculo: 'G.L.I.T.C.H. Paranormal',
};

/**
 * Barra de status Android limpa para o topo da moldura quando exibindo captura real
 */
const AndroidStatusBar: React.FC = () => (
  <div
    style={{
      height: 24,
      backgroundColor: '#0B0D14',
      padding: '0 18px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      fontFamily: "'Segoe UI', 'Inter', system-ui, sans-serif",
      fontSize: 10.5,
      fontWeight: 700,
      color: 'rgba(243, 244, 246, 0.85)',
      flexShrink: 0,
      borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    }}
  >
    <span>12:00</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 9.5, opacity: 0.85 }}>5G</span>
      <div
        style={{
          width: 18,
          height: 9,
          borderRadius: 2.5,
          border: '1px solid rgba(243,244,246,0.75)',
          padding: 1.5,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 1,
            backgroundColor: '#10B981',
          }}
        />
      </div>
    </div>
  </div>
);

const MinimalFallbackScreen: React.FC<{
  screenType: ScreenMockType;
  accentColor: string;
}> = ({ screenType, accentColor }) => (
  <div
    style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      gap: 12,
      textAlign: 'center',
      backgroundColor: VIDEO_THEME.background,
      color: VIDEO_THEME.text,
      fontFamily: "'Segoe UI', 'Inter', system-ui, sans-serif",
    }}
  >
    <Img
      src={staticFile('icon.png')}
      style={{
        width: 68,
        height: 68,
        borderRadius: 16,
        border: `2px solid ${accentColor}`,
      }}
    />
    <div style={{ fontSize: 16, fontWeight: 800 }}>
      {EXACT_HEADER_TITLES[screenType]}
    </div>
    <div style={{ fontSize: 12, color: VIDEO_THEME.textSecondary }}>
      Ordo Companion • Android APK
    </div>
  </div>
);

export const PhoneFrame: React.FC<PhoneFrameProps> = ({
  clip,
  image,
  imageMotion,
  screenType = 'home',
  accentColor = VIDEO_THEME.primary,
  tiltDirection = 'left',
  scale = 1,
  staticPreview = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const entrance = staticPreview
    ? 1
    : spring({
        frame: frame + 3,
        fps,
        config: { damping: 14, stiffness: 100, mass: 0.9 },
      });

  const staticFiles = getStaticFiles();
  const hasFile = (relPath?: string) =>
    Boolean(
      relPath &&
        staticFiles.some(
          (f) => f.name.replace(/\\/g, '/') === relPath.replace(/\\/g, '/')
        )
    );

  const clipExists = hasFile(clip);
  const imageExists = hasFile(image);

  const baseRotateY =
    tiltDirection === 'left' ? -13 : tiltDirection === 'right' ? 13 : 0;
  const floatY = staticPreview ? 0 : Math.sin(frame * 0.06) * 7;
  const rotateY = staticPreview
    ? baseRotateY
    : baseRotateY + Math.cos(frame * 0.04) * 2.2;
  const rotateX = staticPreview ? 4 : 4 + Math.sin(frame * 0.05) * 1.5;

  const entryScale = interpolate(entrance, [0, 1], [0.84, 1]) * scale;
  const entryOpacity = interpolate(entrance, [0, 1], [0, 1]);

  // Ken Burns suave sobre screenshot real
  const kbProgress = staticPreview
    ? 0
    : interpolate(frame, [0, Math.max(120, durationInFrames)], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const kbZoom = interpolate(
    kbProgress,
    [0, 1],
    [imageMotion?.zoomFrom ?? 1.0, imageMotion?.zoomTo ?? 1.045]
  );
  const kbPanY = interpolate(
    kbProgress,
    [0, 1],
    [imageMotion?.panYFrom ?? 0, imageMotion?.panYTo ?? -8]
  );

  // Brilho especular diagonal percorrendo o vidro no início da cena
  const sweepX = staticPreview
    ? -150
    : interpolate(frame, [10, 56], [-140, 220], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const sweepOpacity = staticPreview
    ? 0
    : interpolate(frame, [10, 24, 42, 56], [0, 0.22, 0.22, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });

  return (
    <div
      style={{
        perspective: 1400,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: entryOpacity,
        transform: `translateY(${floatY}px) scale(${entryScale})`,
      }}
    >
      <div
        style={{
          width: 390,
          height: 830,
          borderRadius: 48,
          padding: 13,
          background:
            'linear-gradient(145deg, #2A3042 0%, #0E1017 55%, #1F2433 100%)',
          boxShadow: `
            0 35px 80px rgba(0, 0, 0, 0.82),
            0 0 55px ${accentColor}44,
            inset 0 0 0 2px rgba(255, 255, 255, 0.14)
          `,
          transform: `rotateY(${rotateY}deg) rotateX(${rotateX}deg)`,
          transformStyle: 'preserve-3d',
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        {/* Inner screen bezel */}
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 37,
            overflow: 'hidden',
            position: 'relative',
            backgroundColor: VIDEO_THEME.background,
            border: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Punch-hole camera */}
          <div
            style={{
              position: 'absolute',
              top: 6,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 12,
              height: 12,
              borderRadius: '50%',
              backgroundColor: '#050508',
              border: '1px solid rgba(255,255,255,0.16)',
              zIndex: 12,
            }}
          />

          {clipExists && clip ? (
            <OffthreadVideo
              src={staticFile(clip)}
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          ) : imageExists && image ? (
            <>
              <AndroidStatusBar />
              <div
                style={{
                  flex: 1,
                  width: '100%',
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: VIDEO_THEME.background,
                }}
              >
                <Img
                  src={staticFile(image)}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: imageMotion?.fit ?? 'cover',
                    objectPosition: imageMotion?.objectPosition ?? 'center top',
                    transform: `scale(${kbZoom}) translateY(${kbPanY}px)`,
                    transformOrigin: 'center top',
                    display: 'block',
                  }}
                />
              </div>
            </>
          ) : (
            <MinimalFallbackScreen
              screenType={screenType}
              accentColor={accentColor}
            />
          )}

          {/* Animated diagonal glass light sweep */}
          {!staticPreview && sweepOpacity > 0 && (
            <div
              style={{
                position: 'absolute',
                top: -40,
                bottom: -40,
                left: 0,
                width: '65%',
                background:
                  'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.45) 50%, transparent 100%)',
                transform: `translateX(${sweepX}%) skewX(-18deg)`,
                opacity: sweepOpacity,
                pointerEvents: 'none',
                zIndex: 10,
              }}
            />
          )}

          {/* Subtle glass reflection overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(115deg, rgba(255,255,255,0.09) 0%, transparent 38%, transparent 100%)',
              pointerEvents: 'none',
              zIndex: 9,
            }}
          />
        </div>
      </div>
    </div>
  );
};
