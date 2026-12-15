# 곡 악보. 마디 번호는 0부터. 숫자는 16분음표 수 (4 = 한 박, 16 = 한 마디)
from render import Song, crackle, wind, thunder, loop_noise, lp, np, chord

# ------------------------------------------------------------ 타이틀: 불과 얼음 (D 단조)
def title():
    s = Song(96, 32)
    s.reverb_time = 2.8
    intro = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A']
    A = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'A']
    B = ['Bb', 'C', 'Dm', 'Dm', 'Gm', 'C', 'F', 'A']
    out = ['Dm', 'Bb', 'F', 'C', 'Gm', 'Bb', 'A', 'A']
    s.block('pad', 0, intro, octave=3, vel=0.55)
    s.arp('celesta', 0, intro, octave=5, pat=(0, 2, 4, 2, 1, 3, 5, 3), rate=2, vel=0.45)
    s.hit('timp', 0, 0, 0.7, 38); s.hit('timp', 4, 0, 0.6, 38)
    s.block('ooh', 4, intro[4:], octave=4, vel=0.5)
    s.bass('sub', 0, intro, pat='x...............', vel=0.6, length=16)
    # 본 주제
    s.block('pad', 8, A + B, octave=3, vel=0.5)
    s.bass('bass', 8, A + B, pat='x.....x.x.......', vel=0.75)
    s.arp('stac', 8, A + B, octave=4, pat=(0, 1, 2, 1, 3, 1, 2, 1), rate=2, vel=0.5)
    s.mel('strings', 8, 'D5 6 E5 2 F5 4 A5 4 | G5 6 F5 2 D5 8 | C5 4 F5 4 A5 4 C6 4 | Bb5 6 A5 2 G5 8 |'
                         'F5 6 E5 2 D5 4 F5 4 | G5 4 A5 4 Bb5 8 | A5 4 G5 4 E5 4 C5 4 | E5 8 C#5 8', 0.85)
    s.mel('flute', 8, 'D5 6 E5 2 F5 4 A5 4 | G5 6 F5 2 D5 8 | C5 4 F5 4 A5 4 C6 4 | Bb5 6 A5 2 G5 8 |'
                       'F5 6 E5 2 D5 4 F5 4 | G5 4 A5 4 Bb5 8 | A5 4 G5 4 E5 4 C5 4 | E5 8 C#5 8', 0.4, tr=12)
    s.mel('brass', 16, 'D6 8 C6 4 Bb5 4 | C6 8 G5 8 | A5 6 Bb5 2 A5 4 F5 4 | D5 16 |'
                        'Bb5 6 A5 2 G5 4 D5 4 | E5 6 F5 2 G5 4 C5 4 | F5 4 A5 4 C6 4 F6 4 | E6 12 C#6 4', 0.75, tr=-12)
    s.mel('strings', 16, 'D6 8 C6 4 Bb5 4 | C6 8 G5 8 | A5 6 Bb5 2 A5 4 F5 4 | D5 16 |'
                          'Bb5 6 A5 2 G5 4 D5 4 | E5 6 F5 2 G5 4 C5 4 | F5 4 A5 4 C6 4 F6 4 | E6 12 C#6 4', 0.8)
    s.block('choir', 16, B, octave=4, vel=0.45)
    s.drums(8, 16, taiko=['X.......x..x....', 'X.......x...x.x.'], tom=['................', '............x.x.'],
            shaker='x.o.x.o.x.o.x.o.')
    s.hit('crash', 8, 0, 0.8); s.hit('crash', 16, 0, 0.9)
    # 잔잔한 끝 (다시 처음으로)
    s.block('pad', 24, out, octave=3, vel=0.5)
    s.arp('harp', 24, out, octave=4, pat=(0, 1, 2, 3, 4, 3, 2, 1), rate=2, vel=0.5)
    s.block('ooh', 24, out, octave=4, vel=0.35)
    s.bass('sub', 24, out, pat='x...............', vel=0.55, length=16)
    s.mel('flute', 24, 'A5 8 F5 8 | G5 8 D5 8 | C5 8 F5 8 | E5 16 | D5 8 Bb4 8 | D5 8 F5 8 | E5 16 | r 16', 0.6)
    s.hit('timp', 30, 12, 0.4, 45); s.hit('timp', 31, 8, 0.5, 45); s.hit('timp', 31, 12, 0.6, 45)
    return s, None

# ------------------------------------------------------------ 야영: 모닥불 (G 장조)
def camp():
    s = Song(76, 24)
    s.reverb_time = 1.6
    A = ['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'D']
    B = ['C', 'D', 'G', 'Em', 'C', 'D', 'G', 'G']
    prog = A + B + A
    s.arp('guitar', 0, prog, octave=3, pat=(0, 2, 3, 2, 4, 2, 3, 2), rate=2, vel=0.6, hold=2.5)
    s.bass('bass', 0, prog, pat='x.......5.......', vel=0.45, length=7)
    s.block('pad', 0, prog, octave=3, vel=0.28)
    s.mel('celesta', 4, 'D6 4 B5 4 G5 8 | A5 4 F#5 4 D5 8 | G5 4 E5 4 B4 8 | C5 8 E5 8', 0.35)
    s.mel('flute', 8, 'E5 6 G5 2 C6 8 | A5 6 F#5 2 D5 8 | G5 4 B5 4 D6 4 B5 4 | A5 8 G5 8 |'
                       'E5 6 F#5 2 G5 8 | A5 4 B5 4 A5 4 F#5 4 | G5 16 | r 16', 0.7)
    s.mel('flute', 16, 'B4 4 D5 4 G5 6 F#5 2 | F#5 4 E5 4 D5 8 | E5 4 G5 4 B5 6 A5 2 | G5 8 E5 8 |'
                        'D5 4 G5 4 B5 4 D6 4 | C6 4 B5 4 A5 8 | G5 4 E5 4 C5 4 E5 4 | D5 8 F#5 4 A5 4', 0.75)
    s.drums(8, 16, doum=['x.......x.......'], shaker='..o...o...o...o.')
    return s, (lambda n: crackle(n, 1.0))

# ------------------------------------------------------------ 탐험: 이끼 숲 (A 도리안)
def explore_forest():
    s = Song(92, 24)
    prog = ['Am', 'D', 'Am', 'G', 'F', 'G', 'Am', 'Am'] * 3
    s.arp('harp', 0, prog, octave=4, pat=(0, 1, 2, 3, 4, 3, 2, 1), rate=2, vel=0.5)
    s.block('pad', 0, prog, octave=3, vel=0.4)
    s.bass('bass', 0, prog, pat='x.......x...5...', vel=0.55)
    s.mel('flute', 8, 'E5 4 A5 4 B5 4 C6 4 | D6 6 C6 2 A5 8 | B5 4 A5 4 E5 4 G5 4 | D5 8 r 4 B4 4 |'
                       'C5 4 F5 4 A5 6 G5 2 | G5 4 F#5 4 D5 8 | E5 4 A5 4 C6 4 B5 4 | A5 16', 0.75)
    s.mel('flute', 16, 'A5 6 G5 2 E5 8 | F#5 6 E5 2 D5 8 | C5 4 D5 4 E5 4 G5 4 | B4 8 D5 8 |'
                        'A5 6 G5 2 F5 4 E5 4 | D5 6 E5 2 G5 8 | E5 8 C5 4 B4 4 | A4 16', 0.7)
    s.block('strings', 16, prog[16:], octave=4, vel=0.35)
    s.drums(4, 20, doum=['x.......x.......', 'x.....x...x.....'], tek='....x.o.....x.o.', shaker='x.o.x.o.x.o.x.o.')
    return s, (lambda n: wind(n, 400, 2500, 0.025, 2))

# ------------------------------------------------------------ 탐험: 얼어붙은 동굴 (E 단조, 느리고 맑게)
def explore_ice():
    s = Song(80, 20)
    s.reverb_time = 3.6
    prog = ['Em', 'Cmaj7', 'Am', 'B'] * 5
    s.arp('celesta', 0, prog, octave=5, pat=(0, None, 2, None, 1, None, 4, 3), rate=2, vel=0.4)
    s.block('glass', 0, prog, octave=4, vel=0.5)
    s.block('ooh', 4, prog[4:], octave=4, vel=0.35)
    s.bass('sub', 0, prog, pat='x...............', vel=0.45, length=16)
    s.mel('bell', 4, 'B5 8 F#5 8 | G5 8 E5 8 | C6 8 B5 4 A5 4 | F#5 16 | E6 6 D6 2 B5 8 | G5 8 B5 8 | A5 8 E5 8 | D#5 16', 0.6)
    s.mel('bell', 12, 'G5 4 B5 4 E6 8 | E6 4 D6 4 B5 8 | C6 4 B5 4 A5 4 E5 4 | F#5 8 D#5 8 | B5 16 | G5 16 | A5 16 | F#5 8 r 8', 0.55)
    s.mel('flute', 12, 'E5 16 | E5 16 | C5 16 | B4 16 | E5 16 | E5 16 | C5 16 | B4 16', 0.3)
    for b in range(0, 20, 4): s.hit('boom', b, 0, 0.5)
    return s, (lambda n: wind(n, 600, 4000, 0.04, 3))

# ------------------------------------------------------------ 탐험: 불타는 심층 (C 프리지안, 묵직하게)
def explore_lava():
    s = Song(100, 24)
    prog = ['Cm', 'Db', 'Cm', 'Bbm', 'Ab', 'Db', 'G', 'C5'] * 3
    s.hold('drone', 0, 24, 'C2', vel=0.7)
    s.bass('stac', 0, prog, octave=3, pat='xxbxx5.5xxbxx.o.', vel=0.55, length=1)
    s.bass('bass', 0, prog, octave=2, pat='x..x..x.x.......', vel=0.7)
    s.drums(0, 24, taiko=['X......x..x.....', 'X......x..x...x.'], tom='....x.......x...', snare='................')
    s.mel('brass', 8, 'C4 6 Eb4 2 G4 8 | Ab4 6 G4 2 F4 8 | Eb4 4 F4 4 G4 4 Bb4 4 | Ab4 8 F4 8 |'
                       'Eb4 4 Ab4 4 C5 8 | Db5 6 C5 2 Ab4 8 | B4 8 D5 4 G4 4 | C5 16', 0.85)
    s.mel('brass', 16, 'G4 8 C5 8 | Db5 8 Ab4 8 | G4 4 F4 4 Eb4 4 D4 4 | Db4 16 |'
                        'C4 4 Eb4 4 Ab4 8 | F4 8 Ab4 4 Db5 4 | D5 8 B4 8 | C5 8 G4 8', 0.85)
    s.block('choir', 16, prog[16:], octave=3, vel=0.4)
    s.block('trem', 12, prog[12:16], octave=4, vel=0.4)
    for b in (8, 16): s.hit('crash', b, 0, 0.6)
    return s, (lambda n: np.stack([lp(loop_noise(n, 30, 200), 120)] * 2) * 0.12)

# ------------------------------------------------------------ 탐험: 폭풍 탑 (B 단조, 달리는 박자)
def explore_storm():
    s = Song(112, 28)
    prog = ['Bm', 'G', 'D', 'A'] * 3 + ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'F#'] + ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'F#', 'F#']
    s.arp('pulse', 0, prog, octave=4, pat=(0, 2, 1, 3, 0, 2, 4, 3), rate=2, vel=0.55, hold=0.9)
    s.block('pad', 0, prog, octave=3, vel=0.4)
    s.bass('bass', 4, prog[4:], pat='x.x.x.x.x.x.x.o.', vel=0.6)
    s.drums(4, 24, kick='X.......x.x.....', snare='....x.......x...', hat='x.x.x.x.x.x.x.x.',
            tom=['................', '................', '................', '..........x.x.xx'])
    s.mel('strings', 12, 'F#5 4 B5 4 D6 4 C#6 4 | B5 8 G5 8 | A5 4 F#5 4 D5 4 F#5 4 | E5 12 C#5 4 |'
                          'D5 4 F#5 4 B5 6 A5 2 | G5 6 F#5 2 E5 8 | G5 4 B5 4 E6 4 D6 4 | C#6 8 A#5 8', 0.85)
    s.mel('brass', 20, 'B4 8 F#4 8 | G4 4 A4 4 B4 8 | A4 8 F#4 8 | E4 8 C#4 8 |'
                        'D5 6 C#5 2 B4 8 | B4 4 A4 4 G4 8 | F#4 8 A#4 8 | C#5 16', 0.8)
    s.mel('strings', 20, 'B5 8 F#5 8 | G5 4 A5 4 B5 8 | A5 8 F#5 8 | E5 8 C#5 8 |'
                          'D6 6 C#6 2 B5 8 | B5 4 A5 4 G5 8 | F#5 8 A#5 8 | C#6 16', 0.7)
    for b in (4, 12, 20): s.hit('crash', b, 0, 0.6)
    return s, (lambda n: thunder(n, [s_ * 16 + 4 for s_ in (2, 10, 18, 26)], s.step) + wind(n, 300, 1500, 0.03, 4))

# ------------------------------------------------------------ 탐험: 모래 유적 (D 히자즈)
def explore_desert():
    s = Song(96, 24)
    prog = ['D', 'D', 'Cm', 'D', 'Gm', 'Cm', 'D', 'D'] * 3
    s.hold('drone', 0, 24, 'D2', vel=0.6)
    s.hold('drone', 0, 24, 'A2', vel=0.4)
    s.bass('bass', 0, prog, pat='x.....x...x.....', vel=0.55)
    s.drums(0, 24, doum=['x.....x.......x.', 'x.....x...x.....'], tek='...x..o.x..x.o..', shaker='xoxoxoxoxoxoxoxo')
    s.mel('oud', 4, 'D5 2 Eb5 2 F#5 4 G5 4 A5 4 | Bb5 4 A5 4 G5 4 F#5 4 | G5 6 F#5 2 Eb5 8 | D5 16 |'
                     'G5 4 A5 4 Bb5 4 C6 4 | Bb5 4 A5 4 G5 8 | F#5 4 G5 2 F#5 2 Eb5 4 D5 4 | D5 8 r 8', 0.8)
    s.mel('oud', 12, 'A5 4 Bb5 4 C6 4 D6 4 | C6 4 Bb5 4 A5 8 | G5 4 Eb5 4 F#5 4 G5 4 | A5 16 |'
                      'D6 6 C6 2 Bb5 8 | A5 4 G5 4 F#5 8 | G5 4 F#5 4 Eb5 4 D5 4 | D5 16', 0.8)
    s.mel('flute', 12, 'A4 16 | A4 16 | G4 16 | A4 16 | D5 16 | C5 16 | Bb4 16 | A4 16', 0.3)
    s.arp('oud', 20, prog[20:], octave=4, pat=(0, 1, 2, 1), rate=4, vel=0.4)
    s.block('pad', 0, prog, octave=3, vel=0.25)
    return s, (lambda n: wind(n, 500, 3000, 0.03, 2))

# ------------------------------------------------------------ 탐험: 수정 동굴 (D 리디안, 몽환)
def explore_crystal():
    s = Song(84, 24)
    s.reverb_time = 3.4
    prog = ['Dmaj7', 'E', 'Bm7', 'A', 'Gmaj7', 'A', 'F#m', 'E'] * 3
    s.arp('celesta', 0, prog, octave=5, pat=(0, 2, 4, 3, 1, 4, 2, 5), rate=2, vel=0.38)
    s.arp('harp', 0, prog, octave=4, pat=(0, 1, 2, 3), rate=4, vel=0.35)
    s.block('glass', 0, prog, octave=4, vel=0.45)
    s.bass('sub', 0, prog, pat='x...............', vel=0.4, length=16)
    s.mel('bell', 8, 'A5 4 C#6 4 E6 8 | G#5 6 B5 2 E6 8 | F#5 4 A5 4 D6 4 C#6 4 | E5 16 |'
                      'D6 4 B5 4 F#5 8 | E6 4 C#6 4 A5 8 | C#6 6 B5 2 A5 8 | G#5 16', 0.6)
    s.mel('bell', 16, 'F#6 8 E6 8 | E6 8 B5 8 | D6 8 F#6 8 | E6 16 | B5 4 D6 4 F#6 8 | E6 8 C#6 8 | A5 8 C#6 8 | B5 16', 0.55)
    s.block('ooh', 16, prog[16:], octave=5, vel=0.25)
    s.drums(8, 16, shaker='..o...o...o...o.')
    return s, None

# ------------------------------------------------------------ 탐험: 어둠의 숲 (G 단조, 오싹하게)
def explore_dark():
    s = Song(70, 18)
    s.reverb_time = 3.8
    prog = ['Gm', 'Eb', 'Cm', 'D'] * 4 + ['Gm', 'D']
    s.block('ooh', 0, prog, octave=4, vel=0.45)
    s.hold('drone', 0, 18, 'G1', every=2, vel=0.6)
    s.block('pad', 0, prog, octave=3, vel=0.3)
    s.drums(0, 18, tom=['x..x............'])
    s.mel('celesta', 4, 'D5 4 G5 4 Bb5 4 A5 4 | G5 8 Eb5 8 | C5 4 Eb5 4 G5 4 F#5 4 | F#5 8 A5 8 |'
                         'Bb5 6 A5 2 G5 8 | Bb4 8 Eb5 8 | Eb5 4 D5 4 C5 4 Eb5 4 | D5 16 |'
                         'G5 4 D5 4 Bb4 4 D5 4 | Eb5 8 G5 8 | C5 8 Eb5 8 | F#4 8 r 8 | G4 16', 0.55)
    s.mel('epiano', 8, 'G3 16 | Eb3 16 | C3 16 | D3 16', 0.35)
    for b in (0, 8, 16): s.hit('boom', b, 0, 0.45)
    return s, (lambda n: wind(n, 200, 900, 0.05, 2))

# ------------------------------------------------------------ 전투 (A 단조, 152)
def battle():
    s = Song(152, 32)
    s.reverb_time = 1.8
    A = ['Am', 'F', 'C', 'G', 'Am', 'F', 'E', 'E']
    B = ['Dm', 'Am', 'F', 'E', 'Dm', 'Am', 'F', 'E']
    prog = A + A + B + A
    s.bass('bass', 0, prog, pat='xxoxxxoxxxoxxo5x', vel=0.6, length=1)
    s.arp('stac', 0, prog, octave=4, pat=(0, 1, 2, 1, 0, 1, 2, 3), rate=2, vel=0.55)
    s.block('pad', 0, prog, octave=3, vel=0.35)
    fill = '....x.......xxxx'
    s.drums(0, 32, kick='X.......x.x.....', snare=['....x.......x...'] * 7 + [fill], hat='x.x.x.x.x.x.x.x.',
            tom=['................'] * 7 + ['........x.x.x.x.'])
    for b in (0, 8, 16, 24): s.hit('crash', b, 0, 0.75)
    m1 = ('A4 4 C5 4 E5 6 D5 2 | C5 4 A4 4 F4 8 | G4 4 C5 4 E5 4 G5 4 | F5 6 E5 2 D5 8 |'
          'E5 4 A5 4 G5 4 E5 4 | F5 6 E5 2 C5 8 | B4 4 D5 4 E5 4 G#5 4 | B5 12 G#5 4')
    s.mel('brass', 8, m1, 0.85)
    s.mel('brass', 16, 'D5 6 F5 2 A5 8 | G5 4 E5 4 C5 8 | F5 4 E5 4 D5 4 C5 4 | B4 8 G#4 8 |'
                        'A5 6 G5 2 F5 4 A5 4 | E5 8 C5 4 E5 4 | F5 4 G5 4 A5 4 C6 4 | B5 16', 0.85)
    s.mel('strings', 16, 'D5 6 F5 2 A5 8 | G5 4 E5 4 C5 8 | F5 4 E5 4 D5 4 C5 4 | B4 8 G#4 8 |'
                          'A5 6 G5 2 F5 4 A5 4 | E5 8 C5 4 E5 4 | F5 4 G5 4 A5 4 C6 4 | B5 16', 0.6, tr=12)
    s.mel('brass', 24, m1, 0.9)
    s.mel('strings', 24, m1, 0.7, tr=12)
    s.block('choir', 24, A, octave=4, vel=0.4)
    return s, None

# ------------------------------------------------------------ 보스 (D 단조, 168, 반음 부딪힘)
def boss():
    s = Song(168, 40)
    s.reverb_time = 2.2
    I = ['Dm', 'Eb', 'Dm', 'C'] * 2
    A = ['Dm', 'Eb', 'Dm', 'C', 'Dm', 'Eb', 'Bb', 'A']
    B = ['Bb', 'A', 'Gm', 'A', 'Bb', 'C', 'Dm', 'A']
    prog = I + A + B + I + A
    # 16분음표 현악 오스티나토
    for k, c in enumerate(prog):
        root, _ = chord(c, 3)
        for st, off in enumerate([0, 12, 0, 1, 0, 12, 0, 3, 0, 12, 0, 1, 7, 6, 5, 3]):
            if 24 <= k < 32 and st % 2: continue  # 쉬어 가는 구간은 8분음표로
            s.add('stac', k * 16 + st, 1, root + off, 0.55 if st % 4 else 0.7)
    s.bass('bass', 0, prog, pat='x..x..x.x..x..x.', vel=0.7)
    s.block('choir', 0, prog, octave=4, vel=0.4, dur=6)
    big = 'X..x..x.X..x..x.'
    s.drums(0, 24, taiko=big, kick='X...x...X...x...', snare='....x.......x...', hat='x.x.x.x.x.x.x.x.')
    s.drums(24, 8, taiko='X.......X.......', timp=['................'] * 4 + ['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'] + ['xxxxxxxxxxxxxxxx'] * 2)
    s.drums(32, 8, taiko=big, kick='X...x...X...x...', snare='....x.......x...', hat='x.x.x.x.x.x.x.x.')
    for b in (8, 16, 32): s.hit('crash', b, 0, 0.85)
    mA = ('D5 8 A4 8 | Bb4 4 G4 4 Eb5 8 | D5 4 F5 4 A5 8 | G5 6 F5 2 E5 8 |'
          'D5 4 E5 4 F5 4 A5 4 | Bb5 8 G5 8 | F5 4 D5 4 Bb4 8 | A4 8 C#5 8')
    s.mel('brass', 8, mA, 0.9)
    s.mel('brass', 16, 'F5 6 G5 2 Bb5 8 | A5 8 E5 8 | G5 4 F5 4 D5 8 | E5 8 C#5 8 |'
                        'D5 4 F5 4 Bb5 8 | C6 6 Bb5 2 G5 8 | A5 4 F5 4 D5 8 | C#5 16', 0.9)
    s.mel('strings', 16, 'F5 6 G5 2 Bb5 8 | A5 8 E5 8 | G5 4 F5 4 D5 8 | E5 8 C#5 8 |'
                          'D5 4 F5 4 Bb5 8 | C6 6 Bb5 2 G5 8 | A5 4 F5 4 D5 8 | C#5 16', 0.6, tr=12)
    s.block('trem', 24, I, octave=5, vel=0.5)
    s.mel('brass', 32, mA, 0.95)
    s.mel('choir', 32, mA, 0.5)
    return s, None

# ------------------------------------------------------------ 마지막 왕 (E 단조, 오르간 + 합창)
def final():
    s = Song(140, 40)
    s.reverb_time = 3.2
    I = ['Em', 'C', 'D', 'B'] * 2
    A = ['Em', 'C', 'D', 'B', 'Em', 'C', 'Am', 'B']
    B = ['Am', 'Em', 'C', 'D', 'Am', 'Em', 'B', 'B']
    Q = ['Em', 'C', 'G', 'D', 'Em', 'C', 'B', 'B']
    prog = I + A + B + Q + A
    s.block('organ', 0, prog, octave=3, vel=0.6, extra=(-12,))
    s.block('choir', 0, I, octave=4, vel=0.5)
    s.hit('timp', 0, 0, 0.8, 40); s.hit('timp', 4, 0, 0.8, 40)
    s.bass('bass', 8, prog[8:24] + prog[32:], pat='x.xxx.xxx.xxx.ox', vel=0.65, length=1)
    s.arp('stac', 8, prog[8:24], octave=4, pat=(0, 1, 2, 3, 2, 1), rate=2, vel=0.5)
    s.arp('stac', 32, prog[32:], octave=4, pat=(0, 1, 2, 3, 2, 1), rate=2, vel=0.55)
    march = 'X.x.....X.x...x.'
    s.drums(8, 16, taiko=march, kick='X.......X.......', snare='....x.......x...', hat='x.x.x.x.x.x.x.x.')
    s.drums(24, 8, taiko='X...............', timp=['x.......x.......'] * 6 + ['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'])
    s.drums(32, 8, taiko=march, kick='X.......X.......', snare='....x.......x...', hat='x.x.x.x.x.x.x.x.')
    for b in (8, 16, 32): s.hit('crash', b, 0, 0.85)
    mA = ('E5 6 F#5 2 G5 8 | E5 4 C5 4 G5 8 | F#5 4 A5 4 D6 8 | D#6 8 B5 8 |'
          'E6 6 D6 2 B5 8 | C6 4 B5 4 G5 8 | A5 4 C6 4 E6 4 C6 4 | B5 16')
    s.mel('brass', 8, mA, 0.85, tr=-12)
    s.mel('strings', 8, mA, 0.75)
    s.mel('brass', 16, 'A5 4 B5 4 C6 8 | B5 4 G5 4 E5 8 | G5 4 A5 4 C6 4 E6 4 | D6 8 F#5 8 |'
                        'A5 6 B5 2 C6 4 E6 4 | B5 8 G5 8 | F#5 4 A5 4 B5 4 D#6 4 | B5 16', 0.85, tr=-12)
    s.mel('strings', 16, 'A5 4 B5 4 C6 8 | B5 4 G5 4 E5 8 | G5 4 A5 4 C6 4 E6 4 | D6 8 F#5 8 |'
                          'A5 6 B5 2 C6 4 E6 4 | B5 8 G5 8 | F#5 4 A5 4 B5 4 D#6 4 | B5 16', 0.75)
    s.mel('choir', 24, 'E5 16 | G5 16 | B5 8 A5 8 | F#5 16 | G5 16 | E5 8 G5 8 | F#5 16 | D#5 16', 0.7)
    s.mel('brass', 32, mA, 0.95, tr=-12)
    s.mel('strings', 32, mA, 0.8)
    s.mel('choir', 32, mA, 0.45)
    return s, None

# ------------------------------------------------------------ 짧은 곡: 승리 / 패배
def victory():
    s = Song(116, 3, loop=False, tail=3)
    s.mel('brass', 0, 'G4 2 C5 2 E5 2 G5 6 E5 2 G5 2 | C6 16', 0.9)
    s.mel('strings', 0, 'G5 2 C6 2 E6 2 G6 6 E6 2 G6 2 | C7 16', 0.5, tr=-12)
    s.block('strings', 0, ['C'], octave=4, vel=0.5)
    s.block('strings', 1, ['C'], octave=4, vel=0.6, dur=28)
    s.block('choir', 1, ['C'], octave=4, vel=0.5, dur=28)
    s.arp('celesta', 1, ['C'], octave=5, pat=(0, 1, 2, 3, 4, 5), rate=1, vel=0.4, span=12)
    s.bass('bass', 0, ['C', 'C'], pat='x...x...x.x.x...', vel=0.6)
    s.hit('timp', 0, 0, 0.7, 36); s.hit('crash', 1, 0, 0.8); s.hit('taiko', 1, 0, 0.9)
    s.drums(0, 1, snare='....x...x.x.xxxx')
    return s, None

def defeat():
    s = Song(66, 3, loop=False, tail=4)
    s.mel('strings', 0, 'E5 4 D5 4 C5 4 B4 4 | A4 24', 0.7)
    s.block('pad', 0, ['Am', 'F'], octave=3, vel=0.5, per=1)
    s.block('ooh', 1, ['Am'], octave=3, vel=0.45, dur=28)
    s.bass('sub', 0, ['A', 'F', 'A'], pat='x...............', vel=0.5, length=16)
    s.hit('timp', 1, 0, 0.5, 33); s.hit('boom', 1, 0, 0.5)
    s.mel('celesta', 1, 'A5 4 E5 4 C5 4 A4 4', 0.35)
    return s, None

SONGS = {
    'title': title, 'camp': camp,
    'explore_forest': explore_forest, 'explore_ice': explore_ice, 'explore_lava': explore_lava, 'explore_storm': explore_storm,
    'explore_desert': explore_desert, 'explore_crystal': explore_crystal, 'explore_dark': explore_dark,
    'battle': battle, 'boss': boss, 'final': final, 'victory': victory, 'defeat': defeat,
}
