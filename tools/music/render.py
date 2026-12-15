# 불과 얼음 — 배경음악 생성기
# 외부 음원 없이 파이썬(numpy/scipy)으로 곡을 "연주"해서 mp3로 만든다.
# 사용: python3 tools/music/render.py src/assets/music [곡 이름...]   (numpy, scipy, ffmpeg 필요)
# 곡 악보는 같은 폴더의 songs.py
# 각 곡은 무틈 반복(루프)되도록 끝의 잔향·여운을 앞으로 접어 넣는다.
import sys, os, json, subprocess
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve

SR = 44100
RNG = np.random.default_rng(7)

# ---------------------------------------------------------------- 기본 도구
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(name):
    """'C#5', 'Bb3' → midi"""
    pc = NAMES[name[0]]
    i = 1
    while i < len(name) and name[i] in '#b':
        pc += 1 if name[i] == '#' else -1
        i += 1
    return pc + 12 * (int(name[i:]) + 1)

_filt = {}
def lp(x, fc, order=2):
    fc = min(fc, SR * 0.45)
    k = ('l', round(fc), order)
    if k not in _filt: _filt[k] = butter(order, fc / (SR / 2), 'low')
    b, a = _filt[k]; return lfilter(b, a, x)
def hp(x, fc, order=2):
    k = ('h', round(fc), order)
    if k not in _filt: _filt[k] = butter(order, fc / (SR / 2), 'high')
    b, a = _filt[k]; return lfilter(b, a, x)
def bp(x, lo, hi, order=2):
    hi = min(hi, SR * 0.45)
    k = ('b', round(lo), round(hi), order)
    if k not in _filt: _filt[k] = butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band')
    b, a = _filt[k]; return lfilter(b, a, x)

def env(n, dur, a=0.01, d=0.1, s=0.8, r=0.2):
    """ADSR. dur = 누르고 있는 시간(초), n = 전체 길이(여운 포함)"""
    t = np.arange(n) / SR
    e = np.empty(n)
    a = max(a, 1e-4)
    att = t < a
    e[att] = t[att] / a
    dec = ~att
    e[dec] = s + (1 - s) * np.exp(-(t[dec] - a) / max(d, 1e-4) * 3)
    rel = t >= dur
    if rel.any():
        lvl = e[np.argmax(rel)] if rel.any() else s
        e[rel] = lvl * np.exp(-(t[rel] - dur) / max(r, 1e-4) * 4.6)
    return e

def phase(f, n, vib=0.0, vib_rate=5.5, vib_delay=0.25, bend=None):
    t = np.arange(n) / SR
    fr = np.full(n, f, dtype=float)
    if vib:
        depth = vib * np.clip((t - vib_delay) / 0.3, 0, 1)
        fr *= 1 + depth * np.sin(2 * np.pi * vib_rate * t + RNG.random() * 6)
    if bend is not None:
        amt, time = bend
        fr *= 1 + amt * np.exp(-t / time)
    return np.cumsum(fr) / SR + RNG.random()

def saw(ph): return 2 * (ph % 1.0) - 1
def sq(ph): return np.where(ph % 1.0 < 0.5, 1.0, -1.0)
def sine(ph): return np.sin(2 * np.pi * ph)
def noise(n): return RNG.standard_normal(n)

def N(dur): return int(dur * SR)

# ---------------------------------------------------------------- 악기 (모노 또는 (2,n) 스테레오)
def i_pad(f, dur, v, bright=2200, a=0.6, r=1.4):
    n = N(dur + r)
    L = np.zeros(n); R = np.zeros(n)
    for k, c in enumerate([-14, -7, 0, 7, 14]):
        w = saw(phase(f * 2 ** (c / 1200), n))
        if k % 2: L += w
        else: R += w
        if k == 2: L += w * 0.5; R += w * 0.5
    e = env(n, dur, a, 0.8, 0.85, r)
    return np.stack([lp(L, bright), lp(R, bright)]) * e * v * 0.18

def i_glass(f, dur, v):  # 수정·얼음: 맑은 패드 (삼각파 + 높은 배음)
    n = N(dur + 1.8)
    L = np.zeros(n); R = np.zeros(n)
    for k, c in enumerate([-6, 6]):
        ph = phase(f * 2 ** (c / 1200), n, vib=0.002, vib_rate=0.8, vib_delay=0)
        w = (2 * np.abs(saw(ph)) - 1) + 0.25 * sine(ph * 2) + 0.12 * sine(ph * 3)
        (L if k == 0 else R)[:] += w
    e = env(n, dur, 0.9, 1.0, 0.8, 1.8)
    return np.stack([L, R]) * e * v * 0.22

def i_strings(f, dur, v, stac=False):
    if stac:
        n = N(dur + 0.12)
        w = sum(saw(phase(f * 2 ** (c / 1200), n)) for c in (-8, 0, 8))
        return lp(w, 3200) * env(n, dur * 0.6, 0.004, 0.09, 0.35, 0.08) * v * 0.16
    n = N(dur + 0.5)
    L = np.zeros(n); R = np.zeros(n)
    for k, c in enumerate([-9, -3, 3, 9]):
        w = saw(phase(f * 2 ** (c / 1200), n, vib=0.003, vib_rate=5.2 + k * 0.3))
        (L if k % 2 else R)[:] += w
    e = env(n, dur, 0.14, 0.3, 0.88, 0.45)
    return np.stack([lp(L, 3000), lp(R, 3000)]) * e * v * 0.14

def i_tremolo(f, dur, v):  # 현악 트레몰로 (긴박)
    n = N(dur + 0.3)
    t = np.arange(n) / SR
    w = sum(saw(phase(f * 2 ** (c / 1200), n)) for c in (-6, 0, 6))
    trem = 0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 7 * t))
    return lp(w, 2800) * trem * env(n, dur, 0.08, 0.3, 0.9, 0.3) * v * 0.1

def i_pluck(f, dur, v, bright=1.0, decay=1.0, body=True):
    """하프·기타: 감쇠가 다른 배음들의 합 (높은 배음이 빨리 사라진다)"""
    ln = min(dur + 1.2, 3.5) * decay
    n = N(ln)
    t = np.arange(n) / SR
    out = np.zeros(n)
    K = int(min(14, (SR * 0.45) / f))
    for k in range(1, K + 1):
        amp = (1 / k ** (1.4 - 0.4 * bright)) * (0.7 + 0.3 * RNG.random())
        dk = (0.9 + 0.35 * k * k / bright) / decay
        out += amp * np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t + RNG.random() * 6) * np.exp(-t * dk)
    a = np.clip(t / 0.002, 0, 1)
    # 손을 떼면 빨리 멈춘다
    off = t > dur + 0.25
    out[off] *= np.exp(-(t[off] - dur - 0.25) * 12)
    if body: out = lp(out, 5000)
    return out * a * v * 0.25

def i_oud(f, dur, v):
    n = N(min(dur + 0.8, 2.5))
    t = np.arange(n) / SR
    ph = phase(f, n, bend=(0.012, 0.03))
    out = np.zeros(n)
    for k in range(1, int(min(16, SR * 0.45 / f)) + 1):
        out += (1 / k ** 0.9) * np.sin(2 * np.pi * ph * k + RNG.random()) * np.exp(-t * (2.2 + 0.55 * k * k))
    off = t > dur + 0.15
    out[off] *= np.exp(-(t[off] - dur - 0.15) * 10)
    return bp(out, 120, 4200) * np.clip(t / 0.0015, 0, 1) * v * 0.3

def i_bell(f, dur, v, ratio=3.5, idx=3.0, decay=1.6):
    n = N(min(dur + 2.5, 4.5))
    t = np.arange(n) / SR
    m = np.sin(2 * np.pi * f * ratio * t) * idx * np.exp(-t * 3)
    out = np.sin(2 * np.pi * f * t + m) * np.exp(-t * decay)
    out += 0.3 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t * decay * 2)
    return out * np.clip(t / 0.002, 0, 1) * v * 0.2

def i_celesta(f, dur, v):
    return i_bell(f, dur, v, ratio=1.0, idx=1.4, decay=2.6) * 1.1

def i_epiano(f, dur, v):
    n = N(dur + 1.0)
    t = np.arange(n) / SR
    m = np.sin(2 * np.pi * f * t) * 1.8 * np.exp(-t * 4)
    out = np.sin(2 * np.pi * f * t + m) * np.exp(-t * 1.1)
    out += 0.15 * np.sin(2 * np.pi * f * 7.1 * t) * np.exp(-t * 20)
    off = t > dur
    out[off] *= np.exp(-(t[off] - dur) * 6)
    return out * np.clip(t / 0.003, 0, 1) * v * 0.22

def i_flute(f, dur, v):
    n = N(dur + 0.25)
    ph = phase(f, n, vib=0.005, vib_rate=5.0, vib_delay=0.3)
    w = sine(ph) + 0.18 * sine(ph * 2) + 0.06 * sine(ph * 3)
    breath = bp(noise(n), f * 1.5, f * 3.5) * 0.06
    e = env(n, dur, 0.06, 0.2, 0.9, 0.18)
    return (w + breath) * e * v * 0.2

def i_brass(f, dur, v):
    n = N(dur + 0.2)
    t = np.arange(n) / SR
    ph = phase(f, n, vib=0.004, vib_rate=5.5, vib_delay=0.35, bend=(-0.015, 0.03))
    w = saw(ph) + saw(phase(f * 1.004, n)) * 0.7
    dark, bright = lp(w, 700), lp(w, 4200)
    fe = np.clip(t / 0.05, 0, 1) * (0.55 + 0.45 * np.exp(-t * 3))
    e = env(n, dur, 0.03, 0.25, 0.85, 0.12)
    return (dark + (bright - dark) * fe) * e * v * 0.16

def i_choir(f, dur, v, vowel='ah'):
    n = N(dur + 1.0)
    F = {'ah': ((730, 1.0), (1090, 0.5), (2440, 0.2)), 'oo': ((300, 1.0), (870, 0.35), (2240, 0.08))}[vowel]
    L = np.zeros(n); R = np.zeros(n)
    for k, c in enumerate([-10, -4, 4, 10]):
        src = saw(phase(f * 2 ** (c / 1200), n, vib=0.006, vib_rate=4.6 + 0.4 * k, vib_delay=0.1))
        w = sum(g * bp(src, fc * 0.85, fc * 1.15) for fc, g in F)
        (L if k % 2 else R)[:] += w
    e = env(n, dur, 0.35, 0.5, 0.9, 0.9)
    return np.stack([L, R]) * e * v * 0.35

def i_organ(f, dur, v):
    n = N(dur + 0.35)
    ph = phase(f, n)
    w = sum(g * sine(ph * m) for m, g in ((0.5, 0.5), (1, 1), (2, 0.6), (3, 0.3), (4, 0.35), (6, 0.12), (8, 0.15)))
    ph2 = phase(f * 1.003, n)
    w2 = sum(g * sine(ph2 * m) for m, g in ((1, 0.6), (2, 0.4), (4, 0.2)))
    e = env(n, dur, 0.02, 0.1, 1.0, 0.3)
    return np.stack([w, w2]) * e * v * 0.08

def i_bass(f, dur, v, cut=650):
    n = N(dur + 0.1)
    ph = phase(f, n)
    w = sine(ph) * 0.9 + lp(saw(ph), cut) * 0.6
    return w * env(n, dur, 0.004, 0.25, 0.75, 0.07) * v * 0.42

def i_sub(f, dur, v):
    n = N(dur + 0.6)
    ph = phase(f, n)
    return (sine(ph) + 0.25 * lp(saw(ph), 300)) * env(n, dur, 0.3, 0.5, 0.9, 0.6) * v * 0.35

def i_drone(f, dur, v):
    n = N(dur + 1.5)
    t = np.arange(n) / SR
    w = saw(phase(f, n)) + saw(phase(f * 1.006, n)) + 0.6 * saw(phase(f * 2.003, n))
    a, b = lp(w, 250), lp(w, 900)
    mix = 0.5 + 0.5 * np.sin(2 * np.pi * 0.15 * t + RNG.random() * 6)
    return (a + (b - a) * mix) * env(n, dur, 1.2, 1, 0.9, 1.5) * v * 0.16

def i_pulse(f, dur, v):
    n = N(dur + 0.08)
    ph = phase(f, n)
    w = sq(ph) * 0.5 + saw(phase(f * 1.005, n)) * 0.5
    return lp(w, 2300) * env(n, dur * 0.8, 0.003, 0.08, 0.4, 0.06) * v * 0.12

# 타악기 (f는 무시)
def d_kick(f, dur, v):
    n = N(0.45); t = np.arange(n) / SR
    fr = 45 + 115 * np.exp(-t / 0.035)
    w = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.16)
    w[:N(0.004)] += noise(N(0.004)) * 0.4
    return w * v * 0.75
def d_snare(f, dur, v):
    n = N(0.3); t = np.arange(n) / SR
    w = bp(noise(n), 900, 7000) * np.exp(-t / 0.06) * 0.6 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04) * 0.6
    return w * v * 0.55
def d_hat(f, dur, v):
    n = N(0.08); t = np.arange(n) / SR
    return hp(noise(n), 7500) * np.exp(-t / 0.018) * v * 0.22
def d_ohat(f, dur, v):
    n = N(0.4); t = np.arange(n) / SR
    return hp(noise(n), 6500) * np.exp(-t / 0.12) * v * 0.16
def d_crash(f, dur, v):
    n = N(2.5); t = np.arange(n) / SR
    w = hp(noise(n), 3500) * np.exp(-t / 0.7) + bp(noise(n), 5000, 9000) * np.exp(-t / 0.3) * 0.5
    return np.stack([w, np.roll(w, 400)]) * v * 0.16
def d_taiko(f, dur, v):
    n = N(1.2); t = np.arange(n) / SR
    fr = 52 + 60 * np.exp(-t / 0.05)
    w = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.35) + lp(noise(n), 500) * np.exp(-t / 0.06) * 0.35
    return w * v * 0.8
def d_tom(f, dur, v):
    base = f if f else 110
    n = N(0.5); t = np.arange(n) / SR
    fr = base + base * 0.6 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.18) * v * 0.55
def d_doum(f, dur, v):
    n = N(0.5); t = np.arange(n) / SR
    fr = 85 + 40 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.2) * v * 0.6
def d_tek(f, dur, v):
    n = N(0.12); t = np.arange(n) / SR
    w = bp(noise(n), 2000, 6000) * np.exp(-t / 0.02) + np.sin(2 * np.pi * 620 * t) * np.exp(-t / 0.03) * 0.4
    return w * v * 0.35
def d_shaker(f, dur, v):
    n = N(0.1); t = np.arange(n) / SR
    e = np.clip(t / 0.015, 0, 1) * np.exp(-t / 0.03)
    return bp(noise(n), 5000, 11000) * e * v * 0.2
def d_timp(f, dur, v):
    base = f if f else 73
    n = N(2.0); t = np.arange(n) / SR
    w = np.sin(2 * np.pi * base * t) + 0.5 * np.sin(2 * np.pi * base * 1.5 * t) * np.exp(-t * 2) + lp(noise(n), 300) * np.exp(-t / 0.05) * 0.3
    return w * np.exp(-t / 0.7) * v * 0.45
def d_boom(f, dur, v):  # 멀리서 울리는 낮은 쿵 (얼음·어둠)
    n = N(2.5); t = np.arange(n) / SR
    fr = 38 + 25 * np.exp(-t / 0.1)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.9) * np.clip(t / 0.01, 0, 1) * v * 0.6


def i_piano(f, dur, v):
    """피아노 비슷한 소리: 해머 소리 + 높은 배음일수록 빨리 사라지는 현"""
    n = N(min(dur + 1.6, 6.0))
    t = np.arange(n) / SR
    out = np.zeros(n)
    K = int(min(10, SR * 0.45 / f))
    B = 0.0004
    for k in range(1, K + 1):
        fk = f * k * np.sqrt(1 + B * k * k)
        dk = 0.55 + 0.35 * k + f / 900
        out += (1 / k ** 1.25) * np.sin(2 * np.pi * fk * t + RNG.random() * 6) * (np.exp(-t * dk) * 0.8 + 0.2 * np.exp(-t * dk * 0.25))
    out += hp(noise(n), 2500) * np.exp(-t / 0.004) * 0.15
    off = t > dur
    out[off] *= np.exp(-(t[off] - dur) * 7)
    out = lp(out, 4500) * np.clip(t / 0.002, 0, 1)
    return np.stack([out, np.roll(out, 18)]) * v * 0.3

def i_riser(f, dur, v):
    """쉬익 차오르는 소리 (전투 구간 전환 전)"""
    n = N(dur)
    x = np.linspace(0, 1, n)
    w = lp(noise(n), 1200) * (1 - x) + hp(noise(n), 2500) * x
    return w * x ** 2.2 * v * 0.35

def d_impact(f, dur, v):
    """쾅: 깊은 타격 + 금속성 잔향 (전환점·보스 패턴)"""
    n = N(2.5); t = np.arange(n) / SR
    fr = 40 + 70 * np.exp(-t / 0.06)
    w = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.5) + lp(noise(n), 900) * np.exp(-t / 0.12) * 0.5
    w += bp(noise(n), 2000, 6000) * np.exp(-t / 0.5) * 0.15
    return w * v * 0.7


def d_tick(f, dur, v):
    """시계 째깍"""
    n = N(0.05); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2900 * t) * np.exp(-t / 0.006) + hp(noise(n), 5000) * np.exp(-t / 0.004) * 0.5) * v * 0.3

def d_anvil(f, dur, v):
    """모루 두드리는 쇳소리"""
    n = N(0.8); t = np.arange(n) / SR
    w = sum(g * np.sin(2 * np.pi * 820 * m * t) * np.exp(-t * (3 + m)) for m, g in ((1, 1), (2.76, 0.6), (5.4, 0.35), (8.93, 0.2)))
    return w * np.clip(t / 0.001, 0, 1) * v * 0.25

def i_cbell(f, dur, v):
    """금 간 종: 두 음이 살짝 어긋나 맥놀이가 생긴다"""
    return i_bell(f, dur, v * 0.7) + i_bell(f * 2 ** (38 / 1200), dur, v * 0.5)


def i_pizz(f, dur, v):
    """현 피치카토 (손가락으로 튕김)"""
    return i_pluck(f, 0.05, v, bright=0.9, decay=0.3) * 1.3

def i_fiddle(f, dur, v):
    """바이올린: 늦게 들어오는 비브라토 + 활 긁는 소리"""
    n = N(dur + 0.2)
    ph = phase(f, n, vib=0.007, vib_rate=6.0, vib_delay=0.18, bend=(-0.01, 0.04))
    w = saw(ph) * 0.8 + saw(ph * 1.002) * 0.4
    body = bp(w, 300, 900) * 0.8 + bp(w, 1800, 3600) * 0.9 + lp(w, 4500) * 0.3
    bow = bp(noise(n), 2000, 7000) * 0.05
    return (body + bow) * env(n, dur, 0.05, 0.2, 0.85, 0.15) * v * 0.22

def i_ocarina(f, dur, v):
    n = N(dur + 0.2)
    ph = phase(f, n, vib=0.006, vib_rate=5.2, vib_delay=0.25)
    w = sine(ph) + 0.06 * sine(ph * 3) + bp(noise(n), f * 0.8, min(f * 2.5, 18000)) * 0.1
    return w * env(n, dur, 0.04, 0.15, 0.85, 0.12) * v * 0.24

def i_reed(f, dur, v):
    """아코디언·반도네온: 살짝 어긋난 리드 두 개가 떨림을 만든다"""
    n = N(dur + 0.15)
    out = np.zeros(n)
    for c, g in ((-7, 1.0), (7, 1.0), (-1200, 0.45)):
        p = phase(f * 2 ** (c / 1200), n) % 1.0
        out += np.where(p < 0.32, 1.0, -0.47) * g
    return lp(out, 3200) * env(n, dur, 0.03, 0.15, 0.9, 0.1) * v * 0.09

def i_gamelan(f, dur, v):
    """가믈란 금속 건반: 두 짝이 일부러 어긋나 웅웅 맥놀이(옴박)"""
    n = N(min(dur + 2.0, 3.5)); t = np.arange(n) / SR
    L = np.zeros(n); R = np.zeros(n)
    for ch, df in ((L, 0.0), (R, 5.5)):
        for m, g, d in ((1, 1.0, 1.4), (2.01, 0.35, 3.0), (3.9, 0.2, 5.0), (5.6, 0.08, 8.0)):
            if (f + df) * m < SR * 0.45:
                ch += g * np.sin(2 * np.pi * (f + df) * m * t + RNG.random()) * np.exp(-t * d)
    a = np.clip(t / 0.002, 0, 1)
    return np.stack([L * a, R * a]) * v * 0.16

def d_gong(f, dur, v):
    n = N(5.0); t = np.arange(n) / SR
    base = f if f else 68
    w = sum(g * np.sin(2 * np.pi * base * m * t + RNG.random()) * np.exp(-t * d) for m, g, d in ((1, 1, 0.5), (1.47, 0.5, 0.8), (2.02, 0.35, 1.0), (2.83, 0.2, 1.6)))
    w *= np.clip(t / 0.03, 0, 1) * (1 + 0.15 * np.sin(2 * np.pi * 2.5 * t))
    return w * v * 0.45

def i_dbass(f, dur, v):
    """찌그러뜨린 베이스 (대장간·메탈)"""
    n = N(dur + 0.08)
    ph = phase(f, n)
    w = lp(saw(ph) + sq(ph * 0.5) * 0.5, 900)
    w = lp(np.tanh(w * 3.5), 2600)
    return w * env(n, dur, 0.003, 0.1, 0.85, 0.05) * v * 0.3

def d_kick808(f, dur, v):
    n = N(0.7); t = np.arange(n) / SR
    fr = 48 + 80 * np.exp(-t / 0.04)
    w = np.tanh(np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.35) * 1.6)
    return w * v * 0.7

def d_clap(f, dur, v):
    n = N(0.3); t = np.arange(n) / SR
    e = np.zeros(n)
    for k in range(3): e += (t >= k * 0.011) * np.exp(-np.maximum(t - k * 0.011, 0) / 0.008)
    e += (t >= 0.033) * np.exp(-np.maximum(t - 0.033, 0) / 0.09) * 0.8
    return bp(noise(n), 900, 3500) * e * v * 0.45

def i_lead(f, dur, v):
    """신스 리드 (신스웨이브)"""
    n = N(dur + 0.15)
    ph = phase(f, n, vib=0.004, vib_rate=5.5, vib_delay=0.3, bend=(-0.02, 0.02))
    w = saw(ph) + saw(phase(f * 1.006, n)) * 0.8 + sq(ph * 0.5) * 0.3
    return lp(w, 3800) * env(n, dur, 0.01, 0.2, 0.8, 0.12) * v * 0.12

def i_acid(f, dur, v):
    """꽥꽥거리는 애시드 베이스 (드럼앤베이스)"""
    n = N(dur + 0.05); t = np.arange(n) / SR
    w = saw(phase(f, n))
    fe = np.exp(-t / 0.09)
    out = lp(w, 300) + (lp(w, 2600) - lp(w, 300)) * fe + bp(w, f * 2.5, f * 4.5) * fe * 1.2
    return np.tanh(out * 1.5) * env(n, dur, 0.003, 0.1, 0.8, 0.04) * v * 0.3

def i_upright(f, dur, v):
    """콘트라베이스 피치카토"""
    n = N(min(dur + 0.4, 1.5)); t = np.arange(n) / SR
    w = sum((1 / k ** 1.6) * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.5 + k * 1.2)) for k in range(1, 7))
    w += np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t * 18) * 0.3
    return w * np.clip(t / 0.003, 0, 1) * v * 0.5

def d_brush(f, dur, v):
    n = N(0.25); t = np.arange(n) / SR
    e = np.clip(t / 0.03, 0, 1) * np.exp(-t / 0.08)
    return bp(noise(n), 3000, 9000) * e * v * 0.18

INST = {
    'pad': i_pad, 'glass': i_glass, 'strings': i_strings, 'stac': lambda f, d, v: i_strings(f, d, v, True),
    'trem': i_tremolo, 'harp': i_pluck, 'guitar': lambda f, d, v: i_pluck(f, d, v, bright=0.7, decay=0.8),
    'oud': i_oud, 'bell': i_bell, 'celesta': i_celesta, 'epiano': i_epiano, 'flute': i_flute, 'brass': i_brass,
    'choir': i_choir, 'ooh': lambda f, d, v: i_choir(f, d, v, 'oo'), 'organ': i_organ, 'bass': i_bass, 'sub': i_sub,
    'drone': i_drone, 'pulse': i_pulse,
    'kick': d_kick, 'snare': d_snare, 'hat': d_hat, 'ohat': d_ohat, 'crash': d_crash, 'taiko': d_taiko, 'tom': d_tom,
    'doum': d_doum, 'tek': d_tek, 'shaker': d_shaker, 'timp': d_timp, 'boom': d_boom, 'piano': i_piano, 'riser': i_riser, 'impact': d_impact, 'tick': d_tick, 'anvil': d_anvil, 'cbell': i_cbell,
    'pizz': i_pizz, 'fiddle': i_fiddle, 'ocarina': i_ocarina, 'reed': i_reed, 'gamelan': i_gamelan, 'gong': d_gong, 'dbass': i_dbass,
    'kick808': d_kick808, 'clap': d_clap, 'lead': i_lead, 'acid': i_acid, 'upright': i_upright, 'brush': d_brush,
}
# 섞는 비율: (음량, 좌우 -1..1, 잔향 보내기)
MIX = {
    'pad': (0.7, 0, 0.5), 'glass': (0.8, 0, 0.7), 'strings': (1.25, -0.15, 0.4), 'stac': (0.9, 0.25, 0.25), 'trem': (0.8, -0.3, 0.35),
    'harp': (1.0, 0.25, 0.4), 'guitar': (1.0, -0.1, 0.3), 'oud': (1.3, 0.1, 0.3), 'bell': (1.2, 0.3, 0.6), 'celesta': (1.1, -0.3, 0.6),
    'epiano': (0.9, 0.1, 0.5), 'flute': (1.3, 0.05, 0.45), 'brass': (1.4, 0.0, 0.35), 'choir': (0.8, 0, 0.6), 'ooh': (0.8, 0, 0.6),
    'organ': (0.7, 0, 0.55), 'bass': (0.55, 0, 0.05), 'sub': (0.45, 0, 0.05), 'drone': (0.5, 0, 0.3), 'pulse': (0.9, 0.35, 0.2),
    'kick': (0.55, 0, 0.05), 'snare': (0.8, 0.05, 0.25), 'hat': (0.6, 0.35, 0.1), 'ohat': (0.6, 0.35, 0.15), 'crash': (0.7, -0.2, 0.3),
    'taiko': (0.45, -0.1, 0.3), 'tom': (0.55, 0.2, 0.3), 'doum': (0.6, -0.1, 0.2), 'tek': (0.8, 0.3, 0.2), 'shaker': (0.6, -0.4, 0.15),
    'timp': (0.5, 0.1, 0.4), 'boom': (0.5, 0, 0.5), 'piano': (1.2, 0.05, 0.45), 'riser': (0.8, 0.2, 0.4), 'impact': (0.6, 0, 0.5), 'tick': (0.5, 0.3, 0.1), 'anvil': (0.5, -0.25, 0.3), 'cbell': (1.0, 0.2, 0.6),
    'pizz': (1.0, 0.3, 0.3), 'fiddle': (1.3, -0.1, 0.4), 'ocarina': (1.2, 0.05, 0.4), 'reed': (1.1, -0.15, 0.3), 'gamelan': (1.0, 0, 0.45),
    'gong': (0.8, 0, 0.5), 'dbass': (0.8, 0, 0.05), 'kick808': (0.6, 0, 0.05), 'clap': (0.7, 0.1, 0.3), 'lead': (1.2, 0.05, 0.35),
    'acid': (0.8, 0, 0.1), 'upright': (0.9, -0.05, 0.15), 'brush': (0.6, 0.3, 0.2),
}

# ---------------------------------------------------------------- 곡 만들기
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11), 'sus4': (0, 5, 7),
        'sus2': (0, 2, 7), 'dim': (0, 3, 6), '5': (0, 7, 12), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14)}
def chord(sym, octave=4):
    """'Dm' → 근음(midi), 음 목록 (근음이 octave 옥타브)"""
    i = 1
    while i < len(sym) and sym[i] in '#b': i += 1
    root = midi(sym[:i] + str(octave))
    q = QUAL[sym[i:]]
    return root, [root + x for x in q]

class Song:
    def __init__(self, bpm, bars, loop=True, tail=5.0, bar=16):
        """bar = 한 마디의 16분음표 수 (4/4=16, 3/4=12, 6/8=12, 5/4=20, 7/8=14, 9/8=18)"""
        self.bpm, self.bars, self.loop, self.bar = bpm, bars, loop, bar
        self.step = 60 / bpm / 4
        self.L = int(round(bars * bar * self.step * SR))
        self.tail = N(tail)
        self.ev = []  # (inst, start_step, dur_steps, midi or 0, vel)
    def add(self, inst, st, dur, m, vel=0.8): self.ev.append((inst, st, dur, m, vel))
    # 음표 글: 'D5 4 E5 2 r 2 | F5 8'  (숫자 = 16분음표 수)
    def mel(self, inst, bar, text, vel=0.8, tr=0, legato=1.0):
        st = bar * self.bar
        segs = text.split('|')
        for k, seg in enumerate(segs[:-1]):
            t = seg.split()
            tot = sum(float(d) for d in t[1::2])
            if abs(tot - self.bar) > 1e-6: print(f'  [경고] {inst} {bar}마디부터 {k}번째 마디 길이 {tot} != {self.bar}')
        tok = text.replace('|', ' ').split()
        for name, d in zip(tok[0::2], tok[1::2]):
            d = float(d)
            if name != 'r': self.add(inst, st, d * legato, midi(name) + tr, vel * (0.92 + 0.16 * RNG.random()))
            st += d
    def block(self, inst, bar, chords, per=1, octave=4, vel=0.7, dur=None, extra=()):
        for k, c in enumerate(chords):
            _, notes = chord(c, octave)
            for m in list(notes) + [notes[0] + e for e in extra]:
                self.add(inst, (bar + k * per) * self.bar, dur if dur else per * self.bar, m, vel)
    def arp(self, inst, bar, chords, per=1, octave=4, pat=(0, 1, 2, 3), rate=2, vel=0.6, hold=1.5, span=None):
        for k, c in enumerate(chords):
            _, notes = chord(c, octave)
            tones = sorted(set(notes[:3] + [notes[0] + 12, notes[1] + 12, notes[2] + 12]))
            steps = per * self.bar
            j = 0
            for s in range(0, steps, rate):
                if span and s >= span: break
                idx = pat[j % len(pat)]; j += 1
                if idx is None: continue
                m = tones[idx % len(tones)] + 12 * (idx // len(tones))
                acc = 1.0 if s % 8 == 0 else 0.8
                self.add(inst, (bar + k * per) * self.bar + s, rate * hold, m, vel * acc * (0.9 + 0.2 * RNG.random()))
    def bass(self, inst, bar, chords, per=1, octave=2, pat='x...x...x...x...', vel=0.8, length=None):
        """pat 기호: x 근음, o 옥타브 위, 5 다섯째 음, b 반음 위, . 쉼"""
        for k, c in enumerate(chords):
            root, notes = chord(c, octave)
            fifth = notes[2] if len(notes) > 2 and notes[2] - root == 7 else root + 7
            for rep in range(per):
                for s, ch in enumerate(pat):
                    if ch == '.': continue
                    m = {'x': root, 'o': root + 12, '5': fifth, 'b': root + 1, '3': notes[1]}[ch]
                    ln = length or next((j for j in range(1, 16) if s + j >= len(pat) or pat[s + j] != '.'), 1)
                    self.add(inst, (bar + k * per + rep) * self.bar + s, ln, m, vel * (1.0 if s % 4 == 0 else 0.82))
    def drums(self, bar, bars, **pats):
        for b in range(bars):
            for name, p in pats.items():
                pp = p if isinstance(p, str) else p[b % len(p)]
                for s, ch in enumerate(pp):
                    if ch in 'xXo':
                        v = {'X': 1.0, 'x': 0.8, 'o': 0.45}[ch]
                        self.add(name, (bar + b) * self.bar + s, 1, 0, v * (0.93 + 0.14 * RNG.random()))
    def hit(self, inst, bar, step=0, vel=0.9, m=0): self.add(inst, bar * self.bar + step, 4, m, vel)
    def hold(self, inst, bar, bars, name, every=4, vel=0.6):
        """긴 지속음: every 마디마다 다시 친다"""
        for b in range(bar, bar + bars, every): self.add(inst, b * self.bar, every * self.bar, midi(name), vel)

    def render(self, extras=None, rms_db=-21.0):
        total = self.L + self.tail
        bus = {}
        for inst, st, dur, m, vel in self.ev:
            f = hz(m) if m else 0
            w = INST[inst](f, dur * self.step, vel)
            if w.ndim == 1: w = w[None, :]
            s0 = int(round(st * self.step * SR))
            if s0 >= total: continue
            if inst not in bus: bus[inst] = np.zeros((2, total))
            ln = min(w.shape[1], total - s0)
            b = bus[inst]
            if w.shape[0] == 1: b[:, s0:s0 + ln] += w[0, :ln]
            else: b[:, s0:s0 + ln] += w[:, :ln]
        dry = np.zeros((2, total)); send = np.zeros((2, total))
        for inst, b in bus.items():
            g, pan, rv = MIX[inst]
            if b.shape[0] == 2 and np.allclose(b[0], b[1]):
                pl, pr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
                b = np.stack([b[0] * pl * 1.414, b[1] * pr * 1.414])
            dry += b * g
            send += b * g * rv
        wet = reverb(send, self.reverb_time if hasattr(self, 'reverb_time') else 2.4)
        full = np.zeros((2, max(total, wet.shape[1])))
        full[:, :total] += dry
        full[:, :wet.shape[1]] += wet * getattr(self, 'wet', 0.55)
        if self.loop:  # 루프: L을 넘는 여운·잔향을 앞으로 접어 넣는다
            out = full[:, :self.L].copy()
            for k in range(self.L, full.shape[1], self.L):
                seg = full[:, k:k + self.L]
                out[:, :seg.shape[1]] += seg
            if extras is not None: out += extras(self.L)
        else:
            out = full[:, :total]
            fade = N(1.0)
            out[:, -fade:] *= np.linspace(1, 0, fade)
        if getattr(self, 'tone', None): out = master(out, self.tone, self)
        out = hp(out, 35)
        # 저음이 너무 크면 낮은 대역만 줄인다 (전체가 위 대역보다 4dB 넘게 크지 않게)
        hi = hp(out, 180)
        low = out - hi
        e_hi, e_lo = np.mean(hi ** 2), np.mean(low ** 2)
        lim = e_hi * (10 ** 0.4 - 1)
        if e_lo > lim: out = hi + low * np.sqrt(lim / e_lo)
        # 크기 맞추기: 낮은 음을 뺀 소리(사람 귀·노트북 스피커가 듣는 대역) 기준
        rms = np.sqrt(np.mean(hp(out, 180) ** 2))
        out *= 10 ** (rms_db / 20) / max(rms, 1e-9)
        out = np.tanh(out * 1.1) / 1.1  # 부드러운 리미터
        return out.astype(np.float32)


def master(x, tone, song):
    """곡마다 다른 소리 질감 (지역의 개성). 반복 곡은 두 번 이어 붙여 처리한 뒤 뒤쪽을 써서 이음매가 생기지 않게 한다"""
    n = x.shape[1]
    y = np.concatenate([x, x], 1) if song.loop else x.copy()
    t = np.arange(y.shape[1]) / SR
    rms = np.sqrt(np.mean(y ** 2)) + 1e-9
    y = y / rms * 0.15
    if 'width' in tone:
        mid, side = (y[0] + y[1]) / 2, (y[0] - y[1]) / 2 * tone['width']
        y = np.stack([mid + side, mid - side])
    if 'lowcut' in tone: y = hp(y, tone['lowcut'])
    if 'highcut' in tone: y = lp(lp(y, tone['highcut']), tone['highcut'])
    if 'bright' in tone: y = y + tone['bright'] * hp(y, 3500)
    if 'mid' in tone: y = y + tone['mid'] * bp(y, 700, 3000)
    if 'low' in tone: y = y + tone['low'] * lp(y, 160)
    if 'drive' in tone:
        d = tone['drive']; y = np.tanh(y * d * 4) / (d * 4) * 1.0
    if 'pump' in tone:  # 킥이 울릴 때마다 나머지가 숨을 쉬듯 출렁인다 (4분음표마다)
        q = song.step * 4
        ph = (t % q)
        y = y * (1 - tone['pump'] * np.exp(-ph / (q * 0.35)))
    if 'wobble' in tone:  # 낡은 테이프: 음이 천천히 흔들린다 (반복 길이에 딱 맞는 주기)
        Lsec = n / SR
        cyc = max(1, round(Lsec / 1.6))
        dly = tone['wobble'] * (1 + np.sin(2 * np.pi * cyc * t / Lsec)) / 2
        idx = np.arange(y.shape[1]) - dly * SR
        y = np.stack([np.interp(idx, np.arange(y.shape[1]), ch) for ch in y])
    if 'crackle' in tone:
        c = crackle(y.shape[1] // (2 if song.loop else 1), tone['crackle'])
        y = y + (np.concatenate([c, c], 1) if song.loop else c)
    return y[:, n:] if song.loop else y

_irs = {}
def reverb(x, t60):
    if t60 not in _irs:
        n = N(t60)
        t = np.arange(n) / SR
        irs = []
        for ch in range(2):
            ir = noise(n) * np.exp(-6.9 * t / t60)
            ir = lp(ir, 5500) + lp(ir, 1500) * 0.6
            ir[:N(0.018)] = 0
            for d, g in ((0.011, 0.5), (0.019, 0.35), (0.027, 0.3), (0.041, 0.25)):
                ir[N(d + 0.003 * ch)] += g * 3
            irs.append(ir / np.sqrt(np.sum(ir ** 2)) * 0.9)
        _irs[t60] = irs
    L, R = _irs[t60]
    return np.stack([fftconvolve(x[0], L), fftconvolve(x[1], R)])

# 이어지는 소리층: 루프 길이에 맞춰 이음매 없이
def loop_noise(n, lo, hi):
    a = bp(noise(n * 2), lo, hi)
    return a[n:]
def crackle(n, amount=1.0):  # 모닥불
    out = lp(loop_noise(n, 80, 600), 500) * 0.05
    k = int(n / SR * 9 * amount)
    pos = RNG.integers(0, n - 2000, k)
    for p in pos:
        ln = int(RNG.integers(60, 600))
        click = hp(noise(ln), 1500) * np.exp(-np.arange(ln) / (ln / 4)) * RNG.uniform(0.05, 0.4)
        out[p:p + ln] += click
    return np.stack([out, np.roll(out, 300)]) * amount
def wind(n, lo=300, hi=1800, level=0.08, cycles=3):
    t = np.arange(n) / n
    w = loop_noise(n, lo, hi)
    m = 0.55 + 0.45 * np.sin(2 * np.pi * cycles * t)
    w2 = loop_noise(n, lo * 1.3, hi * 1.2)
    m2 = 0.55 + 0.45 * np.sin(2 * np.pi * (cycles + 1) * t + 2)
    return np.stack([w * m, w2 * m2]) * level
def thunder(n, bars_at, step, level=0.35):
    out = np.zeros((2, n))
    for st in bars_at:
        s0 = int(st * step * SR)
        ln = N(3.5)
        t = np.arange(ln) / SR
        w = lp(noise(ln), 220) * (np.clip(t / 0.15, 0, 1) * np.exp(-t / 1.1)) * level
        w += lp(noise(ln), 1200) * np.exp(-t / 0.15) * level * 0.3 * (RNG.random() < 0.5)
        for ch in range(2):
            idx = (np.arange(ln) + s0 + ch * 200) % n
            np.add.at(out[ch], idx, w)
    return out

if __name__ == '__main__':
    from songs import SONGS  # 같은 폴더
    outdir = sys.argv[1]
    only = sys.argv[2:] or None
    os.makedirs(outdir, exist_ok=True)
    manifest = {}
    mpath = os.path.join(outdir, 'manifest.json')
    if os.path.exists(mpath):
        manifest = json.load(open(mpath))
    for name, make in SONGS.items():
        if only and name not in only: continue
        song, extras = make()
        audio = song.render(extras, getattr(song, 'rms_db', -21.0))  # 조용해야 하는 곡은 rms_db를 낮게
        path = os.path.join(outdir, name + '.mp3')
        p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:',
                            '-c:a', 'libmp3lame', '-b:a', '80k', path], input=audio.T.tobytes(), capture_output=True)
        if p.returncode: raise SystemExit(p.stderr.decode())
        manifest[name] = {'loop': song.loop, 'len': round(audio.shape[1] / SR, 5)}
        pk = float(np.max(np.abs(audio)))
        print(f'{name:16s} {audio.shape[1] / SR:6.1f}s  peak {pk:.2f}  {os.path.getsize(path) / 1024:.0f}KB', flush=True)
    json.dump(manifest, open(mpath, 'w'), indent=1)
    # 게임이 읽는 곡 정보 (src/assets/music/index.ts)
    ts = ['// 자동 생성: tools/music/render.py (곡 길이와 반복 여부). 직접 고치지 말고 다시 렌더할 것',
          'export const MUSIC_INFO: Record<string, { loop: boolean; len: number }> = {']
    ts += [f"  {k}: {{ loop: {'true' if v['loop'] else 'false'}, len: {v['len']} }}," for k, v in manifest.items()]
    open(os.path.join(outdir, 'index.ts'), 'w').write('\n'.join(ts + ['};', '']))
