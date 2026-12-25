#!/usr/bin/env python3
"""Готовит звук часов из исходного видео: python3 prepare_audio.py video.mp4
Результат: ../site/minute.flac, ровно 60 с (2 646 000 сэмплов, 44100 Гц).
Нужны ffmpeg, numpy."""
import subprocess, sys, pathlib
import numpy as np

SR = 44100
N = 60 * SR
TICK = 0.78          # положение тика внутри секунды в исходной записи
out = pathlib.Path(__file__).resolve().parent.parent / "site" / "minute.flac"

raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vn", "-f", "f32le",
                      "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)[:N].copy()

# --- ремонт провала плёнки на 44,5 с ---
a, b = int(44.42 * SR), int(44.90 * SR)
ctx, fade = int(.35 * SR), int(.012 * SR)
ref = np.r_[x[a-ctx:a], x[b:b+ctx]].mean(1)
best = None
for sign in (-1, 1):
    for lag in range(int(.9 * SR), int(8 * SR), 21):
        L = sign * lag
        if a+L-ctx < 0 or b+L+ctx > N:
            continue
        c = np.r_[x[a+L-ctx:a+L], x[b+L:b+L+ctx]].mean(1)
        score = np.dot(ref, c) / (np.linalg.norm(ref) * np.linalg.norm(c) + 1e-9)
        if best is None or score > best[0]:
            best = (score, L)
score, L = best
w = np.ones(b - a + 2*fade)
w[:fade] = np.linspace(0, 1, fade)
w[-fade:] = np.linspace(1, 0, fade)
s = slice(a-fade, b+fade)
x[s] = x[s] * (1 - w[:, None]) + x[a-fade+L:b+fade+L] * w[:, None]
print(f"провал заменён фрагментом со сдвигом {L/SR:+.3f} с (сходство {score:.2f})")

# --- мягкое шумоподавление (со «взлётной полосой», чтобы не менять длину) ---
pad = SR
y = np.r_[x[-pad:], x, x[:pad]].astype(np.float32)
raw = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                      "-af", "highpass=f=30,afftdn=nr=6:nf=-55", "-f", "f32le", "-"],
                     input=y.tobytes(), capture_output=True, check=True).stdout
y = np.frombuffer(raw, np.float32).reshape(-1, 2)[pad:pad+N]
assert len(y) == N

# --- тики ровно на начало каждой секунды: круговой сдвиг ---
y = np.roll(y, int(round((1 - TICK) * SR)), axis=0)

subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                "-sample_fmt", "s16", "-c:a", "flac", "-compression_level", "12", str(out)],
               input=y.tobytes(), check=True)
print("готово:", out)
