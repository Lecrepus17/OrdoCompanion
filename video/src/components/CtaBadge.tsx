import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COPY } from '../copy';
import { VIDEO_THEME } from './theme';

interface CtaBadgeProps {
  compact?: boolean;
  delay?: number;
  accentColor?: string;
  staticPreview?: boolean;
}

export const CtaBadge: React.FC<CtaBadgeProps> = ({
  compact = false,
  delay = 10,
  accentColor = VIDEO_THEME.primary,
  staticPreview = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const progress = staticPreview
    ? 1
    : spring({
        frame: Math.max(0, frame - delay),
        fps,
        config: { damping: 14, stiffness: 120 },
      });

  const scale = interpolate(progress, [0, 1], [0.88, 1]);
  const opacity = interpolate(progress, [0, 1], [0, 1]);
  const glow = staticPreview
    ? 0.55
    : interpolate(Math.sin(frame * 0.12), [-1, 1], [0.35, 0.75]);

  if (compact) {
    return (
      <div
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: isPortrait ? 'center' : 'flex-start',
          gap: 6,
          padding: '11px 18px',
          borderRadius: 14,
          backgroundColor: 'rgba(18, 21, 30, 0.92)',
          border: `1.5px solid ${accentColor}`,
          boxShadow: `0 10px 30px ${accentColor}33`,
          transform: `scale(${scale})`,
          opacity,
          fontFamily: "'Segoe UI', 'Inter', system-ui, sans-serif",
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              display: 'inline-block',
              width: 9,
              height: 9,
              borderRadius: '50%',
              backgroundColor: '#10B981',
              boxShadow: '0 0 10px #10B981',
              flexShrink: 0,
            }}
          />
          <span
            style={{
              color: VIDEO_THEME.text,
              fontSize: isPortrait ? 19 : 18,
              fontWeight: 800,
              letterSpacing: '0.01em',
            }}
          >
            {COPY.ctaShort}
          </span>
        </div>
        <span
          style={{
            color: '#FDE047',
            fontSize: isPortrait ? 15 : 15,
            fontWeight: 600,
            fontFamily: "'Consolas', 'Courier New', monospace",
            letterSpacing: '0.02em',
          }}
        >
          {COPY.repoReleasesUrl}
        </span>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: staticPreview ? 'flex-start' : 'center',
        gap: 12,
        padding: staticPreview ? '18px 26px' : isPortrait ? '18px 24px' : '20px 32px',
        borderRadius: 18,
        backgroundColor: 'rgba(14, 17, 26, 0.94)',
        border: `2px solid ${accentColor}`,
        boxShadow: `0 14px 40px rgba(220, 38, 38, ${glow * 0.45})`,
        transform: `scale(${scale})`,
        opacity,
        fontFamily: "'Segoe UI', 'Inter', system-ui, sans-serif",
        maxWidth: '100%',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <span
          style={{
            display: 'inline-block',
            width: 11,
            height: 11,
            borderRadius: '50%',
            backgroundColor: '#10B981',
            boxShadow: '0 0 12px #10B981',
            flexShrink: 0,
          }}
        />
        <span
          style={{
            color: VIDEO_THEME.text,
            fontSize: staticPreview ? 23 : isPortrait ? 24 : 26,
            fontWeight: 800,
            letterSpacing: '0.01em',
            whiteSpace: isPortrait ? 'normal' : 'nowrap',
            textAlign: staticPreview ? 'left' : 'center',
          }}
        >
          {COPY.ctaPhrase}
        </span>
      </div>

      {/* Dual platform links: Web App + GitHub APK */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: staticPreview ? 'flex-start' : 'center',
          gap: 10,
        }}
      >
        <div
          style={{
            padding: '7px 14px',
            borderRadius: 10,
            backgroundColor: 'rgba(56, 189, 248, 0.14)',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            color: '#BAE6FD',
            fontSize: staticPreview ? 16 : isPortrait ? 17 : 18,
            fontWeight: 700,
            fontFamily: "'Consolas', 'Courier New', monospace",
            whiteSpace: 'nowrap',
          }}
        >
          🌐 {COPY.webAppUrl}
        </div>
        <div
          style={{
            padding: '7px 14px',
            borderRadius: 10,
            backgroundColor: 'rgba(250, 204, 21, 0.12)',
            border: '1px solid rgba(250, 204, 21, 0.45)',
            color: '#FDE047',
            fontSize: staticPreview ? 15 : isPortrait ? 15 : 17,
            fontWeight: 700,
            fontFamily: "'Consolas', 'Courier New', monospace",
            whiteSpace: 'nowrap',
          }}
        >
          📲 {COPY.repoReleasesUrl}
        </div>
      </div>
    </div>
  );
};
