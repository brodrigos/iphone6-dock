"""Command line entry: python -m dock [serve] | --update | --check-update."""

from __future__ import annotations

import argparse
import sys

from . import read_version
from . import updater


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if "--update" in argv:
        return updater.main([a for a in argv if a in ("--force", "--check")])
    if "--version" in argv:
        print(read_version())
        return 0

    parser = argparse.ArgumentParser(prog="iphone6-dock", description="Dock station server for the iPhone 6.")
    parser.add_argument("--host", default=None, help="Endereco de escuta (padrao: 0.0.0.0 para acessar pelo Wi-Fi)")
    parser.add_argument("--port", type=int, default=None, help="Porta (padrao: 8787)")
    parser.add_argument("--version", action="store_true", help="Mostra a versao")
    parser.add_argument("--update", action="store_true", help="Baixa e instala a ultima release")
    parser.add_argument("--check-update", action="store_true", help="So verifica se ha atualizacao")
    parser.add_argument("--force", action="store_true", help="Reinstala a mesma release")
    args = parser.parse_args(argv)

    if args.check_update:
        return updater.main(["--check"])
    if args.update:
        return updater.main(["--force"] if args.force else [])
    from .server import run

    try:
        run(host=args.host, port=args.port)
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
