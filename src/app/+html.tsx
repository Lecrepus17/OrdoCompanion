import { ScrollViewStyleReset } from 'expo-router/html';
import React from 'react';

// Root HTML template for Expo Web
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <title>Ordo Companion — Ordem Paranormal RPG</title>
        <meta name="description" content="Compêndio, fichas automáticas com PDF oficial, armaria tática, mesa virtual (VTT), rolador de dados e IA G.L.I.T.C.H. offline para Ordem Paranormal RPG (Web/PC e Android)." />
        <link rel="canonical" href="https://ordo-companion.expo.app/" />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="pt_BR" />
        <meta property="og:site_name" content="Ordo Companion" />
        <meta property="og:url" content="https://ordo-companion.expo.app/" />
        <meta property="og:title" content="Ordo Companion — Grimório Tático & Fichas para Ordem Paranormal RPG" />
        <meta property="og:description" content="Compêndio, fichas automáticas com PDF oficial, armaria tática, mesa virtual (VTT), rolador de dados e IA G.L.I.T.C.H. offline para Ordem Paranormal RPG (Web/PC e Android)." />
        <meta property="og:image" content="https://ordo-companion.expo.app/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Ordo Companion — Compêndio, Fichas Assistidas e G.L.I.T.C.H. (IA)" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Ordo Companion — Grimório Tático & Fichas para Ordem Paranormal RPG" />
        <meta name="twitter:description" content="Compêndio, fichas automáticas com PDF oficial, armaria tática, mesa virtual (VTT), rolador de dados e IA G.L.I.T.C.H. offline para Ordem Paranormal RPG." />
        <meta name="twitter:image" content="https://ordo-companion.expo.app/og-image.png" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <meta name="application-name" content="Ordo Companion" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="color-scheme" content="dark light" />
        <meta name="theme-color" content="#0A0A0C" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/png" sizes="192x192" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/icon-512.png" />
        <script src="https://accounts.google.com/gsi/client" async defer></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                if (typeof window === 'undefined') return;
                window.__ordoDeferredPwaPrompt = window.__ordoDeferredPwaPrompt || null;
                window.addEventListener('beforeinstallprompt', function (event) {
                  event.preventDefault();
                  window.__ordoDeferredPwaPrompt = event;
                  try {
                    window.dispatchEvent(new CustomEvent('ordo:pwa-install-ready'));
                  } catch (e) {}
                });
                window.addEventListener('appinstalled', function () {
                  window.__ordoDeferredPwaPrompt = null;
                  try {
                    window.dispatchEvent(new CustomEvent('ordo:pwa-installed'));
                  } catch (e) {}
                });
                if (
                  typeof navigator !== 'undefined' &&
                  'serviceWorker' in navigator &&
                  (window.location.protocol === 'http:' || window.location.protocol === 'https:')
                ) {
                  window.addEventListener('load', function () {
                    navigator.serviceWorker.register('/sw.js').then(function (reg) {
                      if (reg && typeof reg.update === 'function') {
                        reg.update().catch(function () {});
                      }
                    }).catch(function () {});
                  });
                }
              })();
            `,
          }}
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              /* Otimizações gerais para mobile web e toque */
              html, body, #root {
                height: 100%;
                width: 100%;
                margin: 0;
                padding: 0;
                overscroll-behavior-y: none;
                -webkit-tap-highlight-color: transparent;
                -webkit-touch-callout: none;
              }
              /* Garante que safe area insets sejam respeitados */
              :root {
                --sat: env(safe-area-inset-top, 0px);
                --sar: env(safe-area-inset-right, 0px);
                --sab: env(safe-area-inset-bottom, 0px);
                --sal: env(safe-area-inset-left, 0px);
              }
              /* Scrollbars elegantes e discretas */
              ::-webkit-scrollbar {
                width: 6px;
                height: 6px;
              }
              ::-webkit-scrollbar-track {
                background: rgba(0, 0, 0, 0.1);
              }
              ::-webkit-scrollbar-thumb {
                background: rgba(255, 255, 255, 0.18);
                border-radius: 4px;
              }
              ::-webkit-scrollbar-thumb:hover {
                background: rgba(255, 255, 255, 0.32);
              }
              /* Indicador de foco visível para acessibilidade via teclado (WCAG 2.1) */
              :focus-visible {
                outline: 2px solid #EF4444;
                outline-offset: 2px;
                border-radius: 4px;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
