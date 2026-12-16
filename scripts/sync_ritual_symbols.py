#!/usr/bin/env python3
"""
Sincroniza os símbolos oficiais de Ordem Paranormal do Google Drive para
`data/simbolos_drive/` (originais em alta resolução, ignorados no Git) e gera
o bundle otimizado `src/data/officialRitualSymbols.json` para uso offline no app
(Android APK, PC Web/PWA e impressão em lote A4).

Uso:
  python scripts/sync_ritual_symbols.py
  python scripts/sync_ritual_symbols.py --build-only
"""

from __future__ import annotations

import argparse
import base64
import concurrent.futures
import io
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
DRIVE_FOLDER_URL = "https://drive.google.com/drive/folders/1tz9vJfidVTaFC-kZ5W2rBeKjdykRILnl"
RAW_SYMBOLS_DIR = ROOT_DIR / "data" / "simbolos_drive"
OUTPUT_JSON_PATH = ROOT_DIR / "src" / "data" / "officialRitualSymbols.json"
MAX_ENTRY_DATA_URI_BYTES = 48 * 1024

DRIVE_SUBFOLDERS: List[Tuple[str, str, str]] = [
    ("Geral", "1CyeGvBmdC7aq-_m7ydTbodfjwa6Wvua1", "elements"),
    ("Invocação", "1MxWuTuxkVsdiL8eaamAv6-nF4KGEv3-4", "invocations"),
    ("Rituais", "1T0ba8HtYoKKlmkgxnDhhRkn4SgPpCzB_", "rituals"),
]

# Mapeamento canônico de nomes do Drive (normalizados) -> chaves do app/compêndio
RITUAL_NAME_ALIASES: Dict[str, str] = {
    "consumir manacial": "consumir manancial",
    "ouvir os surrurros": "ouvir os sussurros",
    "fisico aprimorado": "aprimorar fisico",
    "aprimoramento mental": "aprimorar mente",
    "amaldicoar arma com sangue": "amaldicoar arma:sangue",
    "amaldicoar arma com morte": "amaldicoar arma:morte",
    "controle mental (emissao)": "controle mental",
    "controle mental emissao": "controle mental_alt",
    "controle mental (absorcao)": "controle mental absorcao",
    "controle mental absorcao": "controle mental absorcao_alt",
    "ligacao telepatica (emissao)": "ligacao telepatica",
    "ligacao telepatica (absorcao)": "ligacao telepatica absorcao",
    "vinculo de sangue 1": "vinculo de sangue",
    "vinculo de sangue 2": "vinculo de sangue 2",
}

ELEMENT_KEY_MAP: Dict[str, str] = {
    "sangue": "sangue",
    "morte": "morte",
    "conhecimento": "conhecimento",
    "energia": "energia",
    "medo": "medo",
    "outro lado": "outro_lado",
    "calamidade": "calamidade",
    "sigilos": "sigilos",
    "transcendencia": "transcendencia",
}


def normalize_key(text: str) -> str:
    nfd = unicodedata.normalize("NFD", text or "")
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    cleaned = re.sub(r"\s+", " ", stripped).strip().lower()
    return cleaned


def run_gdrive_cmd(args: List[str], timeout: int = 120) -> subprocess.CompletedProcess:
    cmd = ["gdrive"] + args
    return subprocess.run(
        cmd,
        cwd=str(ROOT_DIR),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        shell=(os.name == "nt"),
    )


def list_drive_folder(folder_id: str) -> List[Dict[str, Any]]:
    res = run_gdrive_cmd(["readonly", "ls", folder_id, "--max", "0", "--json"], timeout=60)
    if res.returncode != 0:
        raise RuntimeError(
            f"Falha ao listar pasta {folder_id} no Drive: {res.stderr.strip() or res.stdout.strip()}"
        )
    stdout = res.stdout.strip()
    start = stdout.find("[")
    if start < 0:
        return []
    return json.loads(stdout[start:])


def download_single_file(file_id: str, dest_path: Path, expected_size: int = 0) -> Tuple[bool, str]:
    if dest_path.exists() and dest_path.stat().st_size > 0:
        if expected_size <= 0 or dest_path.stat().st_size == expected_size:
            return True, f"skip:{dest_path.name}"

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    last_err = ""
    rate_backoffs = [5, 12, 25, 45]
    for attempt in range(5):
        if dest_path.exists() and dest_path.stat().st_size == 0:
            dest_path.unlink(missing_ok=True)
        res = run_gdrive_cmd(
            ["readonly", "download", file_id, "--out", str(dest_path)],
            timeout=120,
        )
        if res.returncode == 0 and dest_path.exists() and dest_path.stat().st_size > 0:
            time.sleep(0.3)
            return True, f"ok:{dest_path.name}"
        last_err = res.stderr.strip() or res.stdout.strip() or f"exit {res.returncode}"
        if attempt < 4:
            is_rate_limit = any(
                tok in last_err.lower()
                for tok in ("ratelimitexceeded", "quota exceeded", "error 403", "429")
            )
            delay = rate_backoffs[attempt] if is_rate_limit else 1.5 * (attempt + 1)
            print(f"   ⏳ Retry {attempt + 1}/4 para {dest_path.name} em {delay}s...", flush=True)
            time.sleep(delay)

    return False, f"err:{dest_path.name} ({last_err})"


def download_all_drive_folders() -> Dict[str, int]:
    counts: Dict[str, int] = {}
    for folder_name, folder_id, _bucket in DRIVE_SUBFOLDERS:
        items = list_drive_folder(folder_id)
        png_items = [
            it for it in items
            if str(it.get("mimeType", "")).startswith("image/")
            or str(it.get("name", "")).lower().endswith((".png", ".webp", ".jpg", ".jpeg"))
        ]
        target_dir = RAW_SYMBOLS_DIR / folder_name
        target_dir.mkdir(parents=True, exist_ok=True)
        print(f"📥 [{folder_name}] {len(png_items)} arquivos no Drive...", flush=True)

        failures: List[str] = []
        downloaded = 0
        skipped = 0
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            futures = []
            for item in png_items:
                fid = str(item["id"])
                fname = str(item["name"])
                fsize = int(item.get("size") or 0)
                futures.append(
                    pool.submit(download_single_file, fid, target_dir / fname, fsize)
                )
            for fut in concurrent.futures.as_completed(futures):
                ok, msg = fut.result()
                if ok:
                    if msg.startswith("skip:"):
                        skipped += 1
                    else:
                        downloaded += 1
                else:
                    failures.append(msg)

        if failures:
            raise RuntimeError(f"Falha ao baixar arquivos de {folder_name}: {failures[:5]}")
        counts[folder_name] = len(png_items)
        print(f"   ✔ {folder_name}: {downloaded} baixados, {skipped} já existentes (total {len(png_items)}).", flush=True)
    return counts


def inspect_sample_luminance(path: Path) -> Optional[float]:
    if not path.exists():
        return None
    with Image.open(path) as im:
        rgba = im.convert("RGBA")
        # Reduz para inspeção rápida sem varrer milhões de pixels
        rgba.thumbnail((128, 128), Image.Resampling.BILINEAR)
        pixels = list(rgba.getdata())
        opaque = [0.299 * r + 0.587 * g + 0.114 * b for r, g, b, a in pixels if a > 40]
        if not opaque:
            return None
        return sum(opaque) / len(opaque)


def encode_optimized_png_data_uri(
    img_path: Path,
    target_dim: int = 144,
    quantize_colors: int = 48,
) -> str:
    with Image.open(img_path) as raw:
        im = raw.convert("RGBA")
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)

        w, h = im.size
        max_side = max(1, w, h)
        usable_dim = max(16, int(round(target_dim * 0.92)))
        scale = min(usable_dim / w, usable_dim / h)
        new_w = max(1, int(round(w * scale)))
        new_h = max(1, int(round(h * scale)))
        resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)

        canvas = Image.new("RGBA", (target_dim, target_dim), (0, 0, 0, 0))
        dx = (target_dim - new_w) // 2
        dy = (target_dim - new_h) // 2
        canvas.paste(resized, (dx, dy), resized)

        for colors in (quantize_colors, 32, 16):
            quantized = canvas.quantize(
                colors=colors,
                method=Image.Quantize.FASTOCTREE,
                dither=Image.Dither.NONE,
            )
            buf = io.BytesIO()
            quantized.save(buf, format="PNG", optimize=True)
            data = buf.getvalue()
            b64 = base64.b64encode(data).decode("ascii")
            data_uri = f"data:image/png;base64,{b64}"
            raw_bytes = (len(b64) * 3) // 4
            if raw_bytes <= MAX_ENTRY_DATA_URI_BYTES:
                return data_uri

        # Fallback: menor dimensão ainda nítida
        small = canvas.resize((96, 96), Image.Resampling.LANCZOS).quantize(
            colors=24,
            method=Image.Quantize.FASTOCTREE,
            dither=Image.Dither.NONE,
        )
        buf = io.BytesIO()
        small.save(buf, format="PNG", optimize=True)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/png;base64,{b64}"


def pair_folder_files(folder_dir: Path) -> Dict[str, Dict[str, Path]]:
    pairs: Dict[str, Dict[str, Path]] = {}
    if not folder_dir.exists():
        return pairs

    for f in sorted(folder_dir.iterdir()):
        if not f.is_file() or f.suffix.lower() not in (".png", ".webp", ".jpg", ".jpeg"):
            continue
        stem = f.stem
        is_black = False
        if stem.lower().endswith(" em preto"):
            is_black = True
            base_name = stem[:-9].strip()
        else:
            base_name = stem.strip()

        norm = normalize_key(base_name)
        slot = pairs.setdefault(norm, {})
        if is_black:
            slot["onLight"] = f
        else:
            slot["onDark"] = f
    return pairs


def build_symbols_bundle(ritual_dim: int = 144, element_dim: int = 112, colors: int = 48) -> Dict[str, Any]:
    samples = [
        ("Geral/Sangue.png", RAW_SYMBOLS_DIR / "Geral" / "Sangue.png"),
        ("Geral/Sangue em Preto.png", RAW_SYMBOLS_DIR / "Geral" / "Sangue em Preto.png"),
        ("Rituais/Armadura de Sangue.png", RAW_SYMBOLS_DIR / "Rituais" / "Armadura de Sangue.png"),
        ("Rituais/Armadura de Sangue em Preto.png", RAW_SYMBOLS_DIR / "Rituais" / "Armadura de Sangue em Preto.png"),
    ]
    print("\n🔍 Inspeção de luminância média dos pixels opacos (0=preto, 255=branco):")
    for label, spath in samples:
        lum = inspect_sample_luminance(spath)
        if lum is not None:
            print(f"   • {label}: luminância={lum:.1f}")

    bundle: Dict[str, Any] = {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "sourceFolderUrl": DRIVE_FOLDER_URL,
        "elements": {},
        "invocations": {},
        "rituals": {},
    }

    # 1. Geral -> elements
    geral_pairs = pair_folder_files(RAW_SYMBOLS_DIR / "Geral")
    for norm_name, paths in sorted(geral_pairs.items()):
        target_key = ELEMENT_KEY_MAP.get(norm_name, norm_name.replace(" ", "_"))
        entry: Dict[str, str] = {}
        if "onLight" in paths:
            entry["onLight"] = encode_optimized_png_data_uri(paths["onLight"], element_dim, colors)
        if "onDark" in paths:
            entry["onDark"] = encode_optimized_png_data_uri(paths["onDark"], element_dim, colors)
        if "onLight" not in entry and "onDark" in entry:
            entry["onLight"] = entry["onDark"]
        if "onDark" not in entry and "onLight" in entry:
            entry["onDark"] = entry["onLight"]
        bundle["elements"][target_key] = entry

    # 2. Invocação -> invocations
    inv_pairs = pair_folder_files(RAW_SYMBOLS_DIR / "Invocação")
    for norm_name, paths in sorted(inv_pairs.items()):
        entry = {}
        if "onLight" in paths:
            entry["onLight"] = encode_optimized_png_data_uri(paths["onLight"], ritual_dim, colors)
        if "onDark" in paths:
            entry["onDark"] = encode_optimized_png_data_uri(paths["onDark"], ritual_dim, colors)
        if "onLight" not in entry and "onDark" in entry:
            entry["onLight"] = entry["onDark"]
        if "onDark" not in entry and "onLight" in entry:
            entry["onDark"] = entry["onLight"]
        bundle["invocations"][norm_name] = entry

    # 3. Rituais -> rituals (deduplicando erros de digitação / duplicatas do Drive)
    rit_pairs = pair_folder_files(RAW_SYMBOLS_DIR / "Rituais")
    for norm_name, paths in sorted(rit_pairs.items()):
        mapped_key = RITUAL_NAME_ALIASES.get(norm_name, norm_name)
        if mapped_key.endswith("_alt"):
            # Ignora duplicata minúscula se a versão principal já existe
            canonical = mapped_key[:-4]
            if canonical in bundle["rituals"]:
                continue
            mapped_key = canonical

        entry = {}
        if "onLight" in paths:
            entry["onLight"] = encode_optimized_png_data_uri(paths["onLight"], ritual_dim, colors)
        if "onDark" in paths:
            entry["onDark"] = encode_optimized_png_data_uri(paths["onDark"], ritual_dim, colors)
        if "onLight" not in entry and "onDark" in entry:
            entry["onLight"] = entry["onDark"]
        if "onDark" not in entry and "onLight" in entry:
            entry["onDark"] = entry["onLight"]

        bundle["rituals"][mapped_key] = entry

    # Garante chave padrão de Amaldiçoar Arma caso elemento não seja passado
    if "amaldicoar arma:sangue" in bundle["rituals"] and "amaldicoar arma" not in bundle["rituals"]:
        bundle["rituals"]["amaldicoar arma"] = bundle["rituals"]["amaldicoar arma:sangue"]

    return bundle


def main() -> int:
    parser = argparse.ArgumentParser(description="Sincroniza símbolos de Ordem Paranormal do Drive.")
    parser.add_argument("--build-only", action="store_true", help="Gera apenas o JSON a partir de data/simbolos_drive/")
    args = parser.parse_args()

    if not args.build_only:
        download_all_drive_folders()

    dim_candidates = [(144, 112, 48), (128, 104, 36), (112, 96, 32)]
    bundle: Dict[str, Any] = {}
    serialized = ""
    for r_dim, e_dim, cols in dim_candidates:
        bundle = build_symbols_bundle(ritual_dim=r_dim, element_dim=e_dim, colors=cols)
        serialized = json.dumps(bundle, ensure_ascii=False, separators=(",", ":"))
        size_kb = len(serialized.encode("utf-8")) / 1024.0
        print(f"📦 Bundle gerado ({r_dim}px, {cols} cores): {size_kb:.1f} KB")
        if size_kb <= 1850 or (r_dim, e_dim, cols) == dim_candidates[-1]:
            break

    OUTPUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_JSON_PATH.write_text(serialized, encoding="utf-8")

    # Verifica limite individual por símbolo
    max_entry = 0
    for section in ("elements", "invocations", "rituals"):
        for k, pair in bundle[section].items():
            for variant, uri in pair.items():
                b64 = uri.split(",", 1)[1] if "," in uri else ""
                b = (len(b64) * 3) // 4
                max_entry = max(max_entry, b)
                if b > MAX_ENTRY_DATA_URI_BYTES:
                    raise RuntimeError(f"Entrada excedeu 48KB: {section}.{k}.{variant} ({b} bytes)")

    print(
        f"✅ Salvo em {OUTPUT_JSON_PATH.relative_to(ROOT_DIR)}: "
        f"{len(bundle['elements'])} elementos, "
        f"{len(bundle['invocations'])} invocações, "
        f"{len(bundle['rituals'])} rituais (máx individual: {max_entry / 1024:.1f} KB)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
