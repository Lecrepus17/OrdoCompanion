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
import { COPY, type ImageMotionConfig } from '../copy';
import type { ScreenMockType } from './PhoneFrame';
import { VIDEO_THEME } from './theme';

interface DesktopFrameProps {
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

const DesktopTitleBar: React.FC = () => (
  <div
    style={{
      height: 30,
      backgroundColor: '#07080D',
      borderBottom: `1px solid ${VIDEO_THEME.border}`,
      padding: '0 12px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      flexShrink: 0,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <Img
        src={staticFile('icon.png')}
        style={{ width: 16, height: 16, borderRadius: 4 }}
      />
      <span
        style={{
          fontSize: 10,
          fontWeight: 800,
          fontFamily: "'Consolas', 'Courier New', monospace",
          letterSpacing: '0.08em',
          color: VIDEO_THEME.textSecondary,
        }}
      >
        ORDO COMPANION // DESKTOP PWA STANDALONE
      </span>
    </div>

    <div
      style={{
        padding: '2px 10px',
        borderRadius: 999,
        backgroundColor: 'rgba(16, 185, 129, 0.14)',
        border: '1px solid rgba(16, 185, 129, 0.55)',
        color: '#6EE7B7',
        fontSize: 9,
        fontWeight: 800,
        fontFamily: "'Consolas', 'Courier New', monospace",
        letterSpacing: '0.05em',
      }}
    >
      🌐 {COPY.webAppUrl} • OFFLINE
    </div>

    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        color: VIDEO_THEME.textSecondary,
        fontSize: 11,
        fontWeight: 700,
      }}
    >
      <span>—</span>
      <span>□</span>
      <span style={{ color: '#FDA4AF' }}>✕</span>
    </div>
  </div>
);

const MinimalDesktopFallback: React.FC<{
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
      gap: 14,
      backgroundColor: VIDEO_THEME.background,
      color: VIDEO_THEME.text,
      fontFamily: "'Segoe UI', 'Inter', system-ui, sans-serif",
      textAlign: 'center',
    }}
  >
    <Img
      src={staticFile('icon.png')}
      style={{
        width: 72,
        height: 72,
        borderRadius: 18,
        border: `2px solid ${accentColor}`,
      }}
    />
    <div style={{ fontSize: 20, fontWeight: 800 }}>
      {EXACT_HEADER_TITLES[screenType]}
    </div>
    <div style={{ fontSize: 13, color: VIDEO_THEME.textSecondary }}>
      Ordo Companion • PC Web / Desktop PWA
    </div>
  </div>
);

export const DesktopFrame: React.FC<DesktopFrameProps> = ({
  clip,
  image,
  imageMotion,
  screenType = 'compendio',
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
    tiltDirection === 'left' ? -9 : tiltDirection === 'right' ? 9 : 0;
  const floatY = staticPreview ? 0 : Math.sin(frame * 0.06) * 6;
  const rotateY = staticPreview
    ? baseRotateY
    : baseRotateY + Math.cos(frame * 0.04) * 1.8;
  const rotateX = staticPreview ? 3 : 3 + Math.sin(frame * 0.05) * 1.2;

  const entryScale = interpolate(entrance, [0, 1], [0.86, 1]) * scale;
  const entryOpacity = interpolate(entrance, [0, 1], [0, 1]);

  const kbProgress = staticPreview
    ? 0
    : interpolate(frame, [0, Math.max(120, durationInFrames)], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const kbZoom = interpolate(
    kbProgress,
    [0, 1],
    [imageMotion?.zoomFrom ?? 1.0, imageMotion?.zoomTo ?? 1.04]
  );
  const kbPanY = interpolate(
    kbProgress,
    [0, 1],
    [imageMotion?.panYFrom ?? 0, imageMotion?.panYTo ?? -6]
  );

  const sweepX = staticPreview
    ? -150
    : interpolate(frame, [10, 56], [-120, 200], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const sweepOpacity = staticPreview
    ? 0
    : interpolate(frame, [10, 24, 42, 56], [0, 0.18, 0.18, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });

  return (
    <div
      style={{
        perspective: 1600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: entryOpacity,
        transform: `translateY(${floatY}px) scale(${entryScale})`,
      }}
    >
      <div
        style={{
          width: 820,
          height: 548,
          borderRadius: 20,
          padding: 10,
          background:
            'linear-gradient(145deg, #2A3042 0%, #0E1017 55%, #1F2433 100%)',
          boxShadow: `
            0 35px 80px rgba(0, 0, 0, 0.85),
            0 0 60px ${accentColor}44,
            inset 0 0 0 1.5px rgba(255, 255, 255, 0.14)
          `,
          transform: `rotateY(${rotateY}deg) rotateX(${rotateX}deg)`,
          transformStyle: 'preserve-3d',
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 13,
            overflow: 'hidden',
            position: 'relative',
            backgroundColor: VIDEO_THEME.background,
            border: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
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
              <DesktopTitleBar />
              <div
                style={{
                  flex: 1,
                  width: '100%',
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: '#0E0A0C',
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
            <>
              <DesktopTitleBar />
              <MinimalDesktopFallback
                screenType={screenType}
                accentColor={accentColor}
              />
            </>
          )}

          {/* Animated diagonal glass light sweep */}
          {!staticPreview && sweepOpacity > 0 && (
            <div
              style={{
                position: 'absolute',
                top: -40,
                bottom: -40,
                left: 0,
                width: '55%',
                background:
                  'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%)',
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
                'linear-gradient(115deg, rgba(255,255,255,0.06) 0%, transparent 36%, transparent 100%)',
              pointerEvents: 'none',
              zIndex: 9,
            }}
          />
        </div>
      </div>
    </div>
  );
};
