#!/usr/bin/env python3
"""Crossfade a generated WAV into a seamless loop and encode an MP3."""
import argparse
import subprocess
import wave

import numpy as np


def read_wav(path):
    with wave.open(path, "rb") as w:
        sr = w.getframerate()
        channels = w.getnchannels()
        width = w.getsampwidth()
        raw = w.readframes(w.getnframes())
    if width == 2:
        data = np.frombuffer(raw, dtype="<i2").reshape(-1, channels).astype(np.float32) / 32768.0
    elif width == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        v = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16)) << 8 >> 8
        data = (v.astype(np.float32) / 8388608.0).reshape(-1, channels)
    elif width == 4:
        data = np.frombuffer(raw, dtype="<i4").reshape(-1, channels).astype(np.float32) / 2147483648.0
    else:
        raise SystemExit(f"unsupported sample width: {width}")
    return sr, data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--fade", type=float, default=2.0)
    ap.add_argument("--peak", type=float, default=0.82)
    args = ap.parse_args()

    sr, data = read_wav(args.input)
    fade = min(int(sr * args.fade), len(data) // 3)
    if fade < 1 or len(data) <= fade * 2:
        raise SystemExit("source too short for crossfade")
    if len(data) > 30 * sr:
        # generated 30 s tracks: fold the last 2 s into the head
        pass
    x = np.linspace(0.0, np.pi, fade, dtype=np.float32)
    start_w = (0.5 - 0.5 * np.cos(x))[:, None]
    end_w = 1.0 - start_w
    head = data[:fade] * start_w + data[-fade:] * end_w
    loop = np.concatenate([head, data[fade:-fade]], axis=0)
    peak = float(np.max(np.abs(loop)))
    if peak > 1e-6:
        loop = loop / peak * args.peak
    tmp = "/tmp/akiyama_music_loop.wav"
    with wave.open(tmp, "wb") as w:
        w.setnchannels(data.shape[1])
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((loop * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-codec:a", "libmp3lame", "-b:a", "160k", args.output], check=True)
    print(f"OK {args.output} loop={loop.shape[0] / sr:.2f}s source={len(data) / sr:.2f}s")


if __name__ == "__main__":
    main()
