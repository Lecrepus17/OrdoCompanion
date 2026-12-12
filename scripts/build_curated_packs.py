"""
Particionador de Packs Curados (SOL-ERR-004 — Lote 6).

Lê `data/compendium_seed.json` e `data/books_pages_seed.json` (locais e fora do Git) e gera:
1. `data/packs/<bookId>.pack.json` (11 arquivos, fora do Git) para hospedagem em Storage privado.
2. `data/packs/manifest.json` (metadados e checksums SHA-256 dos packs).
3. `data/packs/proofs_registry.json` (assinaturas criptográficas reais de posse dos PDFs em `pdfs/`).
4. `src/data/seed/core_compendium_seed.json` (único seed versionado no Git/bundle: catálogo + 68 entidades essenciais).

Remove `src/data/seed/compendium_seed.json` e `src/data/seed/books_pages_seed.json` do código-fonte
para garantir que nenhum texto integral protegido permaneça no repositório público ou no bundle.
"""

from __future__ import annotations

import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
PACKS_DIR = DATA_DIR / "packs"
COMPENDIUM_PATH = DATA_DIR / "compendium_seed.json"
BOOKS_PAGES_PATH = DATA_DIR / "books_pages_seed.json"
PDFS_DIR = ROOT_DIR / "pdfs"

SRC_SEED_DIR = ROOT_DIR / "src" / "data" / "seed"
CORE_SEED_PATH = SRC_SEED_DIR / "core_compendium_seed.json"
LEGACY_SRC_COMPENDIUM = SRC_SEED_DIR / "compendium_seed.json"
LEGACY_SRC_PAGES = SRC_SEED_DIR / "books_pages_seed.json"

SCHEMA_VERSION = 1
DEFAULT_PACK_VERSION = "2026.12.08-v1"
PROOF_SAMPLE_WINDOW_BYTES = 65536
CORE_BOOK_ID = "livro_base"
CORE_CATEGORIES = {"class", "skill", "condition"}

# Edições oficiais históricas que podem não estar presentes na pasta local pdfs/
LEGACY_OFFICIAL_EDITIONS: List[Dict[str, Any]] = [
    {
        "bookId": "livro_base",
        "editionLabel": "Livro Base (edição anterior ~62MB)",
        "fileName": "Livro base.pdf",
        "fileSize": 62824575,
        "fullSha256": "5659d6b2a28f6149c837cf55f6bc0ee8012cd3b51ce790ce61db723c9636f2a7",
        "pageCount": 322,
    }
]


def compute_canonical_pack_sha256(
    book_id: str,
    entities: List[Dict[str, Any]],
    pages: List[Dict[str, Any]],
) -> str:
    payload = json.dumps(
        {"bookId": book_id, "entities": entities, "pages": pages},
        ensure_ascii=False,
        separators=(",", ":"),
        sort_keys=True,
    ).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def compute_pdf_proof_from_file(pdf_path: Path) -> Dict[str, Any]:
    """
    Calcula fullSha256 + prova determinística por amostragem de 3 janelas (head/mid/tail de 64KB + size uint64 BE),
    compatível byte a byte com `buildPdfPossessionProof` no aplicativo TypeScript.
    """
    size = pdf_path.stat().st_size
    full_hasher = hashlib.sha256()
    with pdf_path.open("rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            full_hasher.update(chunk)

        head_len = min(PROOF_SAMPLE_WINDOW_BYTES, size)
        f.seek(0)
        head = f.read(head_len)

        mid_off = max(0, (size // 2) - (PROOF_SAMPLE_WINDOW_BYTES // 2))
        mid_len = min(PROOF_SAMPLE_WINDOW_BYTES, max(0, size - mid_off))
        f.seek(mid_off)
        mid = f.read(mid_len)

        tail_off = max(0, size - PROOF_SAMPLE_WINDOW_BYTES)
        tail_len = min(PROOF_SAMPLE_WINDOW_BYTES, max(0, size - tail_off))
        f.seek(tail_off)
        tail = f.read(tail_len)

    head_sha = hashlib.sha256(head).hexdigest()
    mid_sha = hashlib.sha256(mid).hexdigest()
    tail_sha = hashlib.sha256(tail).hexdigest()

    sample_hasher = hashlib.sha256()
    sample_hasher.update(head)
    sample_hasher.update(mid)
    sample_hasher.update(tail)
    sample_hasher.update(size.to_bytes(8, "big"))

    return {
        "fileSize": size,
        "fullSha256": full_hasher.hexdigest(),
        "sampleSha256": sample_hasher.hexdigest(),
        "chunkHashes": {
            "headSha256": head_sha,
            "midSha256": mid_sha,
            "tailSha256": tail_sha,
        },
    }


BOOK_PDF_ALIASES: Dict[str, List[str]] = {
    "livro_base": ["livro base.pdf", "livro-base-v1-3.pdf", "livro_base.pdf"],
}


def _find_local_pdf_for_book(book: Dict[str, Any]) -> Optional[Path]:
    bid = (book.get("id") or "").strip().lower()
    file_name = (book.get("fileName") or "").strip()
    candidates = []
    if file_name:
        candidates.append(file_name.lower())
    candidates.extend(BOOK_PDF_ALIASES.get(bid, []))
    for base_dir in (PDFS_DIR, ROOT_DIR):
        if not base_dir.exists():
            continue
        for cand_name in candidates:
            exact = base_dir / cand_name
            if exact.exists() and exact.is_file():
                return exact
        for cand in base_dir.glob("*.pdf"):
            if cand.name.lower() in candidates:
                return cand
    return None


def build_curated_packs(pack_version: str = DEFAULT_PACK_VERSION) -> Dict[str, Any]:
    if not COMPENDIUM_PATH.exists():
        raise FileNotFoundError(f"Arquivo não encontrado: {COMPENDIUM_PATH}")
    if not BOOKS_PAGES_PATH.exists():
        raise FileNotFoundError(f"Arquivo não encontrado: {BOOKS_PAGES_PATH}")

    comp_data = json.loads(COMPENDIUM_PATH.read_text(encoding="utf-8"))
    pages_data = json.loads(BOOKS_PAGES_PATH.read_text(encoding="utf-8"))

    books: List[Dict[str, Any]] = comp_data.get("books", [])
    entities: List[Dict[str, Any]] = comp_data.get("entities", [])
    pages_by_book: Dict[str, Dict[str, Any]] = pages_data.get("books", {})
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    PACKS_DIR.mkdir(parents=True, exist_ok=True)
    SRC_SEED_DIR.mkdir(parents=True, exist_ok=True)

    entities_by_book: Dict[str, List[Dict[str, Any]]] = {}
    for ent in entities:
        bid = ent.get("bookId", "")
        entities_by_book.setdefault(bid, []).append(ent)

    manifest_books: Dict[str, Dict[str, Any]] = {}
    core_books: List[Dict[str, Any]] = []
    proofs_by_book: Dict[str, List[Dict[str, Any]]] = {}

    for legacy in LEGACY_OFFICIAL_EDITIONS:
        proofs_by_book.setdefault(legacy["bookId"], []).append(dict(legacy))

    for book in books:
        bid = book["id"]
        book_entities = entities_by_book.get(bid, [])
        book_pages_entry = pages_by_book.get(bid, {})
        book_pages = book_pages_entry.get("pages", [])

        category_counts: Dict[str, int] = {}
        default_unlocked_count = 0
        for ent in book_entities:
            cat = ent.get("category", "rule")
            category_counts[cat] = category_counts.get(cat, 0) + 1
            if bid == CORE_BOOK_ID and cat in CORE_CATEGORIES:
                default_unlocked_count += 1

        content_sha256 = compute_canonical_pack_sha256(bid, book_entities, book_pages)

        pack_payload = {
            "schemaVersion": SCHEMA_VERSION,
            "packVersion": pack_version,
            "generatedAt": generated_at,
            "bookId": bid,
            "book": {
                "id": bid,
                "title": book.get("title", ""),
                "fileName": book.get("fileName", f"{bid}.pdf"),
                "pageCount": book.get("pageCount", len(book_pages)),
                "toc": book.get("toc", []),
            },
            "entityCount": len(book_entities),
            "pageCount": len(book_pages),
            "categoryCounts": category_counts,
            "entities": book_entities,
            "pages": book_pages,
            "contentSha256": content_sha256,
        }

        pack_file = PACKS_DIR / f"{bid}.pack.json"
        pack_text = json.dumps(pack_payload, ensure_ascii=False, separators=(",", ":"))
        pack_file.write_text(pack_text, encoding="utf-8")

        manifest_books[bid] = {
            "bookId": bid,
            "title": book.get("title", ""),
            "fileName": book.get("fileName", f"{bid}.pdf"),
            "packFile": f"{bid}.pack.json",
            "packVersion": pack_version,
            "schemaVersion": SCHEMA_VERSION,
            "entityCount": len(book_entities),
            "pageCount": len(book_pages),
            "categoryCounts": category_counts,
            "contentSha256": content_sha256,
            "sizeBytes": pack_file.stat().st_size,
        }

        core_books.append(
            {
                "id": bid,
                "title": book.get("title", ""),
                "fileName": book.get("fileName", f"{bid}.pdf"),
                "pageCount": book.get("pageCount", len(book_pages)),
                "toc": book.get("toc", []),
                "entityCount": len(book_entities),
                "defaultUnlockedEntityCount": default_unlocked_count,
                "categoryCounts": category_counts,
                "packVersion": pack_version,
                "packContentSha256": content_sha256,
            }
        )

        pdf_path = _find_local_pdf_for_book(book)
        if pdf_path is not None:
            proof_info = compute_pdf_proof_from_file(pdf_path)
            proofs_by_book.setdefault(bid, []).insert(
                0,
                {
                    "bookId": bid,
                    "editionLabel": f"{book.get('title', bid)} (PDF oficial local)",
                    "fileName": pdf_path.name,
                    "pageCount": book.get("pageCount", len(book_pages)),
                    **proof_info,
                },
            )

    manifest_payload = {
        "schemaVersion": SCHEMA_VERSION,
        "packVersion": pack_version,
        "generatedAt": generated_at,
        "totalBooks": len(books),
        "totalEntities": len(entities),
        "totalPages": sum(len(pages_by_book.get(b["id"], {}).get("pages", [])) for b in books),
        "packs": manifest_books,
    }
    (PACKS_DIR / "manifest.json").write_text(
        json.dumps(manifest_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    proofs_payload = {
        "schemaVersion": SCHEMA_VERSION,
        "generatedAt": generated_at,
        "sampleWindowBytes": PROOF_SAMPLE_WINDOW_BYTES,
        "books": proofs_by_book,
    }
    (PACKS_DIR / "proofs_registry.json").write_text(
        json.dumps(proofs_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # Núcleo essencial livre (somente 3 classes, 28 perícias e 37 condições do Livro Base)
    core_entities = [
        ent
        for ent in entities
        if ent.get("bookId") == CORE_BOOK_ID and ent.get("category") in CORE_CATEGORIES
    ]
    core_payload = {
        "version": comp_data.get("version", "1.1.0"),
        "schemaVersion": SCHEMA_VERSION,
        "packVersion": pack_version,
        "generatedAt": generated_at,
        "stats": {
            "coreEntities": len(core_entities),
            "catalogBooks": len(core_books),
            "totalCatalogEntities": len(entities),
        },
        "books": core_books,
        "entities": core_entities,
    }
    CORE_SEED_PATH.write_text(
        json.dumps(core_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # Remove sementes protegidas antigas de src/data/seed/
    for legacy_path in (LEGACY_SRC_COMPENDIUM, LEGACY_SRC_PAGES):
        if legacy_path.exists():
            legacy_path.unlink()
            print(f"[CLEANUP] Removido seed protegido do bundle: {legacy_path}")

    print("=== PACKS CURADOS & NÚCLEO BASE GERADOS COM SUCESSO ===")
    print(f"  - Packs individuais: {len(manifest_books)} em {PACKS_DIR}")
    print(f"  - Provas registradas: {sum(len(v) for v in proofs_by_book.values())} edições em {PACKS_DIR / 'proofs_registry.json'}")
    print(f"  - Núcleo livre no bundle: {CORE_SEED_PATH} ({len(core_entities)} entidades essenciais, {CORE_SEED_PATH.stat().st_size / 1024:.1f} KB)")

    return {
        "manifest": manifest_payload,
        "core": core_payload,
        "proofs": proofs_payload,
    }


if __name__ == "__main__":
    build_curated_packs()
