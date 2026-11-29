"""Extrae los textos traducibles de los datos (docs/datos/*.json) a docs/datos/i18n/es/<archivo>.json.

Qué se extrae: docs/datos/i18n/campos.json. El resultado es la referencia que se traduce a ca/ y en/
con la misma forma exacta. Uso, desde la raíz:  python scripts/i18n/extraer.py
Con --crear-faltantes, además crea ca/<archivo>.json y en/<archivo>.json como copia de es si no existen
(punto de partida para traducir; validar.py avisa de los que siguen sin traducir).
"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "docs/datos"
I18N = DATOS / "i18n"


def extraer(dato, spec):
    """Devuelve solo los textos que pide spec, con la forma que usa src/i18n/datos.ts para superponerlos."""
    if spec == 1:
        return dato
    if isinstance(spec, dict) and "_clave" in spec:
        clave = spec["_clave"]
        campos = {k: v for k, v in spec.items() if k != "_clave"}
        if clave == "#":
            return [extraer(x, campos) for x in dato]
        return {str(x[clave]): extraer(x, campos) for x in dato}
    if isinstance(spec, dict):
        salida = {}
        for k, sub in spec.items():
            if isinstance(dato, dict) and k in dato and dato[k] not in (None, "", [], {}):
                salida[k] = extraer(dato[k], sub)
        return salida
    raise ValueError(f"spec no válida: {spec!r}")


def main():
    campos = json.loads((I18N / "campos.json").read_text(encoding="utf-8"))
    (I18N / "es").mkdir(parents=True, exist_ok=True)
    for archivo, spec in campos.items():
        if archivo.startswith("_"):
            continue
        fuente = json.loads((DATOS / f"{archivo}.json").read_text(encoding="utf-8"))
        texto = json.dumps(extraer(fuente, spec), ensure_ascii=False, indent=1) + "\n"
        (I18N / "es" / f"{archivo}.json").write_text(texto, encoding="utf-8", newline="\n")
        if "--crear-faltantes" in sys.argv:
            for idioma in ("ca", "en"):
                destino = I18N / idioma / f"{archivo}.json"
                destino.parent.mkdir(parents=True, exist_ok=True)
                if not destino.exists():
                    destino.write_text(texto, encoding="utf-8", newline="\n")
    print("Textos extraídos a docs/datos/i18n/es/.")


if __name__ == "__main__":
    main()
