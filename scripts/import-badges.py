#!/usr/bin/env python3
"""Reduce las imágenes originales de insignias y las deja listas para la web y la app.

Uso: python3 scripts/import-badges.py <carpeta con comunidad-01.png, …>
"""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parent.parent
out = root / "public" / "insignias"
manifest = root / "lib" / "badge-images.json"
out.mkdir(parents=True, exist_ok=True)
images = json.loads(manifest.read_text()) if manifest.exists() else {}
pattern = re.compile(r"^(comunidad|conector|mentor|speaker|explorador|colaborador)-\d{2}$")

for source in sorted(Path(sys.argv[1]).iterdir()):
    if source.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp"):
        continue
    if not pattern.match(source.stem):
        print("Nombre no reconocido, se omite:", source.name)
        continue
    target = out / f"{source.stem}.webp"
    Image.open(source).convert("RGB").resize((320, 320), Image.LANCZOS).save(target, "WEBP", quality=86, method=6)
    # La huella cambia la dirección cuando se reemplaza la imagen, y el teléfono la vuelve a bajar.
    images[source.stem] = hashlib.sha1(target.read_bytes()).hexdigest()[:8]
    print(source.name, "->", target.relative_to(root), f"{target.stat().st_size // 1024} KB")

manifest.write_text(json.dumps(dict(sorted(images.items())), indent=2) + "\n")
print(len(images), "de 45 insignias con imagen")

# La app las lleva empaquetadas para pintarlas al instante; con huella distinta las baja de la web.
app = root.parent / "icsf_flutter"
if app.exists():
    assets = app / "assets" / "insignias"
    assets.mkdir(parents=True, exist_ok=True)
    for name in images:
        shutil.copyfile(out / f"{name}.webp", assets / f"{name}.webp")
    rows = "".join(f"  '{name}': '{stamp}',\n" for name, stamp in sorted(images.items()))
    (app / "lib" / "badge_assets.dart").write_text(
        "// Generado por icsf-app/scripts/import-badges.py. No editar a mano.\n"
        f"const badgeAssets = <String, String>{{\n{rows}}};\n"
    )
    print("Copiadas a la app; falta armar el APK.")
