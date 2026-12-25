#!/usr/bin/env python3
"""Проверяет по заголовку FLAC, что звук длится ровно 60 секунд."""
import pathlib, sys
d = (pathlib.Path(__file__).resolve().parent.parent / "site" / "minute.flac").read_bytes()
assert d[:4] == b"fLaC", "это не FLAC"
v = int.from_bytes(d[18:26], "big")          # STREAMINFO
rate, total = v >> 44, v & ((1 << 36) - 1)
print(f"{total} сэмплов / {rate} Гц = {total / rate:.9f} с")
sys.exit(0 if total == rate * 60 else 1)
