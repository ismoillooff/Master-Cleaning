#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""

import os
import sys


def main() -> None:
    # Development is the default so a fresh clone runs without exporting
    # anything; production deployments set DJANGO_SETTINGS_MODULE explicitly
    # (see README "Production"). A production box that forgets to set it gets
    # a loud failure from production.py's required-env checks, never a silent
    # DEBUG=True.
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")

    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:  # pragma: no cover - environment problem
        raise ImportError(
            "Django topilmadi. Virtual muhit yoqilganini tekshiring:\n"
            "  .venv\\Scripts\\activate  (Windows)\n"
            "  source .venv/bin/activate  (macOS/Linux)"
        ) from exc

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
