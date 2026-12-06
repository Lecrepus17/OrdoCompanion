# 🎬 Ordo Companion — Vídeo Promocional (Remotion)

Projeto isolado em **Remotion (React + TypeScript)** para geração do vídeo promocional multiplataforma (**Android APK + PC Web / Desktop PWA**) do **Ordo Companion** nos formatos:
- **16:9 (`1920x1080`, 30fps, 45s)**: LinkedIn, YouTube, X
- **9:16 (`1080x1920`, 30fps, 45s)**: Instagram Reels, TikTok, YouTube Shorts
- **Discord (`1280x720`, comprimido < 10 MB)**: Discord (sem Nitro)
- **Thumbnail (`1920x1080`)**: Capa de alta resolução com **PC Desktop PWA (Compêndio real) + Celular Android (Ficha real)** juntos

---

## 📱💻 Cenas Híbridas (Celular + PC com Imagens Reais)

O storyboard alterna entre a moldura **Celular 3D (`PhoneFrame.tsx`)** e a moldura **PC Desktop PWA Standalone 3D (`DesktopFrame.tsx`)** usando capturas reais em alta resolução (`video/public/screenshots/`):
- **Cena 2 — Compêndio Unificado (`home`)**: 📱 Android APK (`screenshots/mobile-compendio.png`)
- **Cena 3 — Acervo de Livros & 11 PDFs (`compendio`)**: 💻 PC Web / Desktop PWA (`screenshots/desktop-livros.png`)
- **Cena 4 — Fichas de Agentes + PDF Oficial (`agentes`)**: 📱 Android APK (`screenshots/mobile-agentes.png`) + PiP (`screenshots/desktop-ficha-pdf.png`)
- **Cena 5 — Rolador de Dados (`dados`)**: 📱 Android APK (`screenshots/mobile-dados.png`)
- **Cena 6 — Armaria Tática & 7 Temas Paranormais (`armaria`)**: 💻 PC Web / Desktop PWA (`screenshots/desktop-armaria.png`) + PiP (`screenshots/mobile-temas.png`)
- **Cena 7 — G.L.I.T.C.H. Paranormal (`oraculo`)**: 💻 PC Web / Desktop PWA (`screenshots/desktop-glitch.png`)

> **Prioridade de Mídia:** Se existir um `.mp4` gravado em `video/public/clips/`, ele tem prioridade sobre a imagem estática. Caso contrário, exibe a captura real (`video/public/screenshots/`) com animação Ken Burns e reflexo de vidro.

---

## 🚀 Como Usar

### 1. Instalar dependências (apenas na primeira vez)
```powershell
cd video
npm install
```

### 2. Atualizar Capturas Reais do App (Web/Desktop + Mobile Viewport)
Após rodar `npm run build:pc` na raiz (que gera `dist/`), capture as telas reais em 2x Retina automaticamente via Chrome Headless:
```powershell
cd video
npm run capture:web
```
Os arquivos são salvos em `video/public/screenshots/`.

### 3. Abrir o Studio Interativo (Prévia em tempo real)
```powershell
cd video
npm run studio
```

### 4. Capturar Clipes de Vídeo no Emulador (Opcional)
- **Emulador Android** (`Medium_Phone_API_37.0`):
  ```powershell
  cd video
  npm run capture
  ```

### 5. Música de Fundo
A faixa atual está em:
```
video/public/music.mp3
```
*(45.0s exatos, com fade-in de 1s, fade-out de 2s e flashes sincronizados nos drops em 4.0s e 23.5s).*

### 6. Editar Textos, Dispositivos e Frases
Todos os textos, dispositivos (`'phone' | 'desktop'`), destaques, imagens e durações ficam centralizados em `video/src/copy.ts`.

### 7. Renderizar Todos os Formatos
```powershell
cd video
npm run render:all
```
Os arquivos finais serão gerados em `video/out/`.
