"""An original background bed for the social cut, made from scratch so there is no licence to clear.
   python video/music.py [seconds]  ->  video/out/bed.wav
   100 bpm, A minor: soft pads, a sub bass, a plucked arpeggio, a light kick and hats. Same output every run."""
import sys, os, wave
import numpy as np

SR, BPM = 48000, 100
BEAT = 60 / BPM
total = float(sys.argv[1]) if len(sys.argv) > 1 else 64
n = int(total * SR)
t = np.arange(n) / SR
rng = np.random.default_rng(7)
hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)
def low(x, f, up=False):  # gentle 12 dB per octave filter, done on the spectrum so numpy is enough
    r = (np.fft.rfftfreq(len(x), 1 / SR) / f) ** 2
    return np.fft.irfft(np.fft.rfft(x) * (r if up else 1) / np.sqrt(1 + r ** 2), len(x))
high = lambda x, f: low(x, f, True)

def place(track, sound, at):
    i = int(at * SR)
    if i < n: track[i:i + len(sound)] += sound[:n - i]

# One chord per bar (4 beats): Am, F, C, G.
chords = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]]
bar = 4 * BEAT
bars = int(np.ceil(total / bar))
pad, bass, pluck, drums = (np.zeros(n) for _ in range(4))

for b in range(bars):
    notes = chords[b % 4]
    m = int(bar * SR); tt = np.arange(m) / SR
    env = np.minimum(1, tt / 0.6) * np.minimum(1, (bar - tt) / 0.5)            # slow in, slow out
    chord = sum(np.sin(2 * np.pi * hz(k) * tt * d) for k in notes for d in (0.997, 1.003)) / 6
    chord += 0.3 * sum(np.sign(np.sin(2 * np.pi * hz(k) * tt)) for k in notes) / 3  # a little edge, filtered below
    place(pad, chord * env, b * bar)
    root = hz(notes[0] - 12)
    place(bass, np.sin(2 * np.pi * root * tt) * np.minimum(1, tt / 0.02) * np.minimum(1, (bar - tt) / 0.2), b * bar)
    if b >= 4:                                                                   # arpeggio joins after the intro
        for s in range(8):
            k = (notes + [notes[0] + 12])[[0, 2, 1, 3, 2, 1, 3, 2][s]] + 12
            m2 = int(0.5 * SR); t2 = np.arange(m2) / SR
            place(pluck, np.sin(2 * np.pi * hz(k) * t2) * np.exp(-t2 * 9) * (0.9 if s % 2 == 0 else 0.6), b * bar + s * BEAT / 2)
    if b >= 2:
        for beat in range(4):
            m3 = int(0.3 * SR); t3 = np.arange(m3) / SR
            place(drums, np.sin(2 * np.pi * (45 * t3 + 60 * (1 - np.exp(-t3 * 30)) / 30)) * np.exp(-t3 * 14) * np.minimum(1, t3 / 0.004), b * bar + beat * BEAT)   # kick: a falling sine
            if b >= 4:
                m4 = int(0.06 * SR)
                place(drums, high(rng.standard_normal(m4), 7000) * np.exp(-np.arange(m4) / SR * 70) * 0.18, b * bar + (beat + 0.5) * BEAT)  # off-beat hat

pad = low(pad, 1400)
pluck = low(pluck, 3500)
delay = int(0.75 * BEAT * SR)                                                    # dotted-eighth echo on the arpeggio
echo = np.zeros(n); echo[delay:] = pluck[:-delay] * 0.35; echo[2 * delay:] += pluck[:-2 * delay] * 0.12
pluck += echo
x = t % BEAT
duck = 1 - 0.35 * np.exp(-x * 9) * (1 - np.exp(-x * 150)) * (t >= 2 * bar)  # eased in, or every beat would click                     # pads breathe with the kick
mix = 0.5 * pad * duck + 0.38 * low(bass, 200) + 0.22 * pluck + 0.5 * drums
mix *= np.minimum(1, t / 1.5) * np.minimum(1, (total - t) / 3.5)                 # fade in, long fade out
mix = np.tanh(mix * 1.3)
mix = mix / np.max(np.abs(mix)) * 0.7
assert mix.shape[0] == n and np.isfinite(mix).all()
out = os.path.join(os.path.dirname(__file__), "out", "bed.wav")
with wave.open(out, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(np.repeat((mix * 32767).astype("<i2")[:, None], 2, axis=1).tobytes())
print(out, round(total, 1), "s")
