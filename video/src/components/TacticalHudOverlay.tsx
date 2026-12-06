import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { VIDEO_THEME } from './theme';

interface TacticalHudOverlayProps {
  accentColor: string;
  chapter?: string;
  statusLabel?: string;
}

export const TacticalHudOverlay: React.FC<TacticalHudOverlayProps> = ({
  accentColor,
  chapter,
  statusLabel = 'ORDO REALITAS // SINAL ATIVO',
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;

  const progressPct = interpolate(frame, [0, durationInFrames - 1], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const dotPulse = interpolate(Math.sin(frame * 0.2), [-1, 1], [0.45, 1]);

  const cornerSize = isPortrait ? 24 : 26;
  const cornerInsetX = isPortrait ? 26 : 28;
  const cornerInsetTop = isPortrait ? 38 : 24;
  const cornerInsetBottom = isPortrait ? 86 : 24;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 25 }}>
      {/* Progress bar: top on 9:16 (Reels/TikTok safe), bottom on 16:9 */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          ...(isPortrait ? { top: 0 } : { bottom: 0 }),
          height: 4,
          backgroundColor: 'rgba(255, 255, 255, 0.08)',
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${VIDEO_THEME.primary}, ${accentColor})`,
            boxShadow: `0 0 12px ${accentColor}`,
          }}
        />
      </div>

      {/* Top tactical micro-HUD */}
      <div
        style={{
          position: 'absolute',
          top: isPortrait ? 22 : 16,
          left: isPortrait ? 34 : 38,
          right: isPortrait ? 34 : 38,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: "'Consolas', 'Courier New', monospace",
          fontSize: isPortrait ? 14 : 13,
          fontWeight: 700,
          letterSpacing: '0.14em',
          color: 'rgba(243, 244, 246, 0.65)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              backgroundColor: accentColor,
              opacity: dotPulse,
              boxShadow: `0 0 10px ${accentColor}`,
            }}
          />
          <span>{statusLabel}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {chapter && (
            <span
              style={{
                padding: '2px 8px',
                borderRadius: 6,
                backgroundColor: `${accentColor}24`,
                border: `1px solid ${accentColor}77`,
                color: '#F9FAFB',
              }}
            >
              MÓDULO {chapter}
            </span>
          )}
          <span style={{ opacity: 0.72 }}>ANDROID • WEB/PC</span>
        </div>
      </div>

      {/* Subtle corner brackets */}
      <div
        style={{
          position: 'absolute',
          top: cornerInsetTop,
          left: cornerInsetX,
          width: cornerSize,
          height: cornerSize,
          borderTop: `2px solid ${accentColor}55`,
          borderLeft: `2px solid ${accentColor}55`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: cornerInsetTop,
          right: cornerInsetX,
          width: cornerSize,
          height: cornerSize,
          borderTop: `2px solid ${accentColor}55`,
          borderRight: `2px solid ${accentColor}55`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: cornerInsetBottom,
          left: cornerInsetX,
          width: cornerSize,
          height: cornerSize,
          borderBottom: `2px solid ${accentColor}55`,
          borderLeft: `2px solid ${accentColor}55`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: cornerInsetBottom,
          right: cornerInsetX,
          width: cornerSize,
          height: cornerSize,
          borderBottom: `2px solid ${accentColor}55`,
          borderRight: `2px solid ${accentColor}55`,
        }}
      />
    </AbsoluteFill>
  );
};
