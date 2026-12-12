import hashlib
import json
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
PACKS_DIR = DATA_DIR / "packs"
MANIFEST_PATH = PACKS_DIR / "manifest.json"
CORE_SEED_PATH = ROOT_DIR / "src" / "data" / "seed" / "core_compendium_seed.json"
FORBIDDEN_LEGACY_SEED_PATHS = (
    ROOT_DIR / "src" / "data" / "seed" / "compendium_seed.json",
    ROOT_DIR / "src" / "data" / "seed" / "books_pages_seed.json",
)

REQUIRED_CATEGORIES = {
    "ritual",
    "origin",
    "class",
    "track",
    "power",
    "weapon",
    "item",
    "skill",
    "condition",
    "creature",
    "rule",
}

EXPECTED_EXACT_COUNTS = {
    "class": 4,
    "skill": 28,
    "origin": 62,
    "track": 35,
    "ritual": 107,
    "condition": 39,
}

EXPECTED_MIN_COUNTS = {
    "weapon": 55,
    "item": 250,
    "power": 200,
    "creature": 180,
    "rule": 350,
}

EXPECTED_CORE_COUNTS = {
    "class": 3,
    "skill": 28,
    "condition": 37,
}


def compute_canonical_pack_sha256(book_id: str, entities: list, pages: list) -> str:
    payload = json.dumps(
        {"bookId": book_id, "entities": entities, "pages": pages},
        ensure_ascii=False,
        separators=(",", ":"),
        sort_keys=True,
    ).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def validate_core_seed() -> None:
    for forbidden in FORBIDDEN_LEGACY_SEED_PATHS:
        assert not forbidden.exists(), (
            f"Arquivo protegido não deve existir no bundle público: {forbidden}"
        )

    assert CORE_SEED_PATH.exists(), f"Missing core seed: {CORE_SEED_PATH}"
    core = json.loads(CORE_SEED_PATH.read_text(encoding="utf-8"))

    books = core.get("books", [])
    assert len(books) == 11, f"Core seed deve catalogar 11 livros, obteve {len(books)}"
    book_ids = {b["id"] for b in books}
    assert len(book_ids) == 11, f"Duplicate book ids in core seed: {book_ids}"
    assert "livro_base" in book_ids
    assert "sobrevivendo_ao_horror" in book_ids
    assert "arquivos_secretos_11" in book_ids

    for b in books:
        assert "pages" not in b, f"Core seed book {b['id']} não deve conter texto de páginas"

    core_entities = core.get("entities", [])
    assert len(core_entities) == 68, (
        f"Core seed deve conter exatamente 68 entidades essenciais, obteve {len(core_entities)}"
    )

    core_cat_counts: dict[str, int] = {}
    for ent in core_entities:
        assert ent.get("bookId") == "livro_base", (
            f"Core seed só pode conter entidades do livro_base, encontrou {ent.get('bookId')}"
        )
        cat = ent.get("category")
        assert cat in EXPECTED_CORE_COUNTS, (
            f"Core seed contém categoria proibida '{cat}' ({ent.get('id')})"
        )
        core_cat_counts[cat] = core_cat_counts.get(cat, 0) + 1

    for cat, expected in EXPECTED_CORE_COUNTS.items():
        actual = core_cat_counts.get(cat, 0)
        assert actual == expected, (
            f"Core seed categoria '{cat}' divergente: esperado {expected}, obteve {actual}"
        )


def validate_packs() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    packs_meta = manifest.get("packs", {})
    assert len(packs_meta) == 11, f"Expected 11 packs in manifest, got {len(packs_meta)}"

    all_entities = []
    books = []
    total_pages = 0

    for bid, meta in packs_meta.items():
        pack_path = PACKS_DIR / meta["packFile"]
        assert pack_path.exists(), f"Missing pack file: {pack_path}"
        pack = json.loads(pack_path.read_text(encoding="utf-8"))
        assert pack.get("schemaVersion") == 1, f"Pack {bid} schemaVersion inválido"
        assert pack.get("bookId") == bid, f"Pack {bid} bookId inconsistente"
        assert pack.get("packVersion") == meta.get("packVersion"), f"Pack {bid} versão divergente"

        ents = pack.get("entities", [])
        pgs = pack.get("pages", [])
        expected_sha = compute_canonical_pack_sha256(bid, ents, pgs)
        assert pack.get("contentSha256") == expected_sha, f"Pack {bid} checksum corrompido"
        assert meta.get("contentSha256") == expected_sha, f"Manifest {bid} checksum divergente"

        book = pack.get("book", {})
        assert book.get("id") == bid
        assert len(pgs) > 0, f"Pack {bid} sem páginas"

        for ent in ents:
            assert ent.get("bookId") == bid, f"Entidade {ent.get('id')} com bookId divergente em {bid}"
            pno = ent.get("pageNumber", 1)
            assert 1 <= pno <= len(pgs), f"Entity {ent.get('id')} page {pno} out of range for {bid}"

        books.append(book)
        all_entities.extend(ents)
        total_pages += len(pgs)

    assert len(all_entities) >= 1300, f"Expected >= 1300 entities, got {len(all_entities)}"

    seen_ids = set()
    category_counts: dict[str, int] = {}
    dice_re = re.compile(r"^\d+d\d+(?:[+-]\d+)?$")

    for ent in all_entities:
        eid = ent.get("id")
        assert eid, f"Entity without id: {ent}"
        assert eid not in seen_ids, f"Duplicate entity id: {eid}"
        seen_ids.add(eid)

        cat = ent.get("category")
        assert cat in REQUIRED_CATEGORIES, f"Entity {eid} has invalid category {cat}"
        category_counts[cat] = category_counts.get(cat, 0) + 1

        name = ent.get("name")
        assert name and isinstance(name, str), f"Entity {eid} has empty/invalid name: {name}"
        assert "\n" not in name, f"Entity {eid} name contains newline: {repr(name)}"
        assert not name.endswith(("•", "▸", "◆")), f"Entity {eid} name has bullet suffix: {name}"

        if cat == "creature":
            assert not any(bad in name for bad in ("•", "Criatura •", "Animal •", "Pessoa •")), (
                f"Creature {eid} has corrupted name: {name}"
            )
            assert ent.get("vd") is not None, f"Creature {eid} missing VD"

        if cat == "origin":
            assert ent.get("powerName"), f"Origin {eid} missing powerName"
            assert "\n" not in ent["powerName"], f"Origin {eid} powerName has newline: {ent['powerName']}"
            assert ent.get("trainedSkills"), f"Origin {eid} missing trainedSkills"

        if cat == "ritual":
            assert ent.get("circle") in (1, 2, 3, 4), f"Ritual {eid} has invalid circle: {ent.get('circle')}"
            assert ent.get("execution"), f"Ritual {eid} missing execution"
            assert ent.get("range"), f"Ritual {eid} missing range"

        for field in ("subCategory", "element", "powerName"):
            val = ent.get(field)
            if val and isinstance(val, str):
                assert "\n" not in val, f"Entity {eid} field {field} contains newline: {repr(val)}"

        for df in ent.get("diceFormulas", []):
            assert dice_re.match(df), f"Entity {eid} has malformed dice formula: {df}"

    for cat, expected in EXPECTED_EXACT_COUNTS.items():
        actual = category_counts.get(cat, 0)
        assert actual == expected, f"Category '{cat}' count mismatch: expected {expected}, got {actual}"

    for cat, min_val in EXPECTED_MIN_COUNTS.items():
        actual = category_counts.get(cat, 0)
        assert actual >= min_val, f"Category '{cat}' count too low: expected >= {min_val}, got {actual}"

    print(f"  - Packs curados validados: {len(books)} livros / {total_pages} páginas")
    print(f"  - Entidades únicas nos packs: {len(all_entities)}")
    for cat in sorted(category_counts.keys()):
        print(f"      {cat}: {category_counts[cat]}")


def test_database() -> None:
    validate_core_seed()
    print("[TEST PASS] Núcleo essencial (core_compendium_seed.json) validado: 68 entidades livres e 0 textos protegidos no bundle.")

    if MANIFEST_PATH.exists():
        validate_packs()
    else:
        print("[INFO] data/packs/manifest.json ausente (ambiente CI/fork público); validação dos packs locais ignorada.")


if __name__ == "__main__":
    test_database()
