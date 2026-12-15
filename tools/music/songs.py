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

def ost(s, inst, bar, chords, offs, octave=3, vel=0.55, half=False):
    """16분음표 오스티나토: 마디마다 근음 기준 offs"""
    for k, c in enumerate(chords):
        root, _ = chord(c, octave)
        for st, off in enumerate(offs):
            if off is None or (half and st % 2): continue
            s.add(inst, (bar + k) * 16 + st, 1, root + off, vel if st % 4 else vel * 1.25)

# ------------------------------------------------------------ 챕터 (슬픔): 층 시작 이야기 장면
def lament():
    s = Song(66, 16)
    s.reverb_time = 3.4
    prog = ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E', 'F', 'G', 'Em', 'Am', 'Dm', 'Am', 'E', 'E']
    s.arp('piano', 0, prog, octave=3, pat=(0, 2, 3, 4, 3, 2, 1, 2), rate=2, vel=0.42, hold=2.2)
    s.mel('piano', 0, 'E5 6 D5 2 C5 4 E5 4 | A5 8 G5 4 F5 4 | E5 6 D5 2 C5 4 D5 4 | B4 12 r 4 |'
                       'C5 6 B4 2 A4 4 C5 4 | F5 8 E5 4 D5 4 | D5 6 C5 2 B4 4 A4 4 | G#4 12 r 4', 0.62)
    s.block('strings', 4, prog[4:], octave=3, vel=0.32)
    s.mel('strings', 8, 'A5 8 C6 8 | B5 6 A5 2 G5 8 | G5 6 E5 2 B4 8 | C5 4 E5 4 A5 8 |'
                         'F5 6 E5 2 D5 4 F5 4 | E5 8 C5 4 A4 4 | B4 8 G#4 8 | G#4 16', 0.75)
    s.mel('piano', 8, 'A4 8 C5 8 | B4 6 A4 2 G4 8 | G4 6 E4 2 B3 8 | C4 4 E4 4 A4 8 |'
                       'F4 6 E4 2 D4 4 F4 4 | E4 8 C4 4 A3 4 | B3 8 G#3 8 | G#3 16', 0.35)
    s.block('ooh', 12, prog[12:], octave=4, vel=0.35)
    s.bass('sub', 0, prog, pat='x...............', vel=0.45, length=16)
    return s, None

# ------------------------------------------------------------ 치유 뒤 (씁쓸한 안도): 보스 치유 장면
def healed():
    s = Song(72, 16)
    s.reverb_time = 3.0
    prog = ['D', 'Bm', 'G', 'A', 'D', 'F#m', 'G', 'Gm', 'Em', 'A', 'F#m', 'Bm', 'G', 'Gm', 'D', 'D']
    s.arp('celesta', 0, prog, octave=5, pat=(0, 2, 1, 2, 3, 2, 1, 2), rate=2, vel=0.33)
    s.mel('bell', 0, 'F#5 8 A5 8 | B5 8 F#5 8 | G5 4 B5 4 D6 8 | C#6 12 r 4', 0.5)
    s.block('strings', 4, prog[4:], octave=3, vel=0.3)
    s.mel('piano', 4, 'A5 6 F#5 2 D5 8 | C#5 8 F#5 8 | B4 4 D5 4 G5 8 | Bb4 4 D5 4 G5 8', 0.6)
    s.mel('strings', 8, 'G5 6 F#5 2 E5 8 | E5 4 G5 4 C#6 8 | C#6 6 B5 2 A5 8 | F#5 16 |'
                         'D5 4 G5 4 B5 8 | Bb5 8 G5 8 | A5 16 | r 16', 0.7)
    s.arp('harp', 8, prog[8:], octave=4, pat=(0, 1, 2, 3), rate=4, vel=0.35)
    s.bass('sub', 0, prog, pat='x...............', vel=0.4, length=16)
    return s, None

# ------------------------------------------------------------ 전투 2 (4층부터): 더 빠르고 몰아치게
def battle2():
    s = Song(164, 40)
    s.reverb_time = 1.8
    A = ['Em', 'C', 'D', 'B', 'Em', 'C', 'Am', 'B']
    Cs = ['Am', 'Em', 'C', 'B', 'Am', 'Em', 'C', 'B']
    D = ['Em', 'Em', 'C', 'C', 'D', 'D', 'B', 'B']
    prog = A + A + Cs + D + A
    O = [0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 3, 5, 7, 10]
    ost(s, 'stac', 0, prog[:24], O, 3, 0.5)
    ost(s, 'stac', 24, prog[24:32], O, 3, 0.4, half=True)
    ost(s, 'stac', 32, prog[32:], O, 3, 0.55)
    s.bass('bass', 0, prog, pat='x..x..x.x..x..o.', vel=0.7)
    s.block('pad', 0, prog, octave=3, vel=0.3)
    fill = 'x.x.x.x.xxxxxxxx'
    main = dict(kick='X..x..X.x.X..x..', snare=['....x.......x..x'] * 7 + ['....x...x.x.xxxx'], hat='xoxoxoxoxoxoxoxo',
                tom=['................'] * 7 + [fill])
    s.drums(0, 24, **main)
    s.drums(24, 8, taiko=['X.......X...x...'], timp=['................'] * 7 + ['xxxxxxxxxxxxxxxx'])
    s.drums(32, 8, **main)
    s.add('riser', 6 * 16, 32, 0, 0.8); s.add('riser', 30 * 16, 32, 0, 0.9)
    for b in (8, 24, 32): s.hit('impact', b, 0, 0.8)
    for b in (8, 16, 32, 36): s.hit('crash', b, 0, 0.8)
    mB = ('B4 4 E5 4 G5 6 F#5 2 | E5 4 C5 4 G4 8 | A4 4 D5 4 F#5 4 A5 4 | G5 6 F#5 2 D#5 8 |'
          'E5 4 G5 4 B5 6 A5 2 | G5 6 E5 2 C5 8 | A4 4 C5 4 E5 4 A5 4 | F#5 8 D#5 8')
    s.mel('brass', 8, mB, 0.9)
    s.mel('brass', 16, 'A4 2 A4 2 C5 4 E5 8 | G5 2 G5 2 F#5 4 E5 8 | E5 4 G5 4 C6 4 B5 4 | A5 8 F#5 8 |'
                        'C6 2 C6 2 B5 4 A5 8 | B5 2 B5 2 G5 4 E5 8 | G5 4 A5 4 B5 4 C6 4 | D#6 16', 0.9)
    s.mel('strings', 16, 'r 8 E5 2 E5 2 G5 4 | r 8 B4 2 B4 2 D5 4 | r 16 | r 8 B4 4 D#5 4 |'
                          'r 8 A5 2 A5 2 C6 4 | r 8 E5 2 E5 2 G5 4 | r 16 | r 8 B5 4 F#5 4', 0.65)
    s.block('choir', 16, Cs, octave=4, vel=0.4, dur=3)
    s.block('choir', 24, D, octave=3, vel=0.5)
    s.block('trem', 24, D, octave=4, vel=0.5)
    s.mel('brass', 32, mB, 0.95)
    s.mel('strings', 32, mB, 0.7, tr=12)
    s.block('choir', 32, A, octave=4, vel=0.4)
    return s, None

# ------------------------------------------------------------ 노을 교장전: 오르간 + 배신 (슬픈 주제가 일그러져 돌아온다)
def boss_principal():
    s = Song(144, 40)
    s.reverb_time = 3.0
    I = ['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Ab', 'Db', 'G']
    T2 = ['Fm', 'Cm', 'Ab', 'G', 'Fm', 'Cm', 'Db', 'G']
    Q = ['Cm', 'Ab', 'Eb', 'Bb', 'Cm', 'Ab', 'Fm', 'G']
    prog = I + I + T2 + Q + I
    s.block('organ', 0, prog[:8], octave=3, vel=0.7, extra=(-12,))
    s.block('organ', 32, prog[32:], octave=3, vel=0.6, extra=(-12,))
    s.block('choir', 0, I, octave=4, vel=0.5)
    for b in (0, 2, 4, 6): s.hit('impact', b, 0, 0.6)
    s.hit('timp', 7, 0, 0.6, 43); s.hit('timp', 7, 8, 0.7, 43); s.hit('timp', 7, 12, 0.8, 43)
    O = [0, 12, 0, 7, 0, 12, 0, 8, 0, 12, 0, 7, 3, 2, 0, -1]
    ost(s, 'stac', 8, prog[8:24], O, 3, 0.5)
    ost(s, 'stac', 32, prog[32:], O, 3, 0.55)
    s.bass('bass', 8, prog[8:24] + Q + prog[32:], pat='x.....x.x.....x.', vel=0.7)
    drums = dict(kick='X.....x.X.......', snare='....x.......x...', hat='x.x.x.x.x.x.x.x.', taiko='X.......X..x....')
    s.drums(8, 16, **drums)
    s.drums(32, 8, **drums)
    s.add('riser', 22 * 16, 32, 0, 0.7); s.add('riser', 30 * 16, 32, 0, 0.9)
    for b in (8, 16, 32): s.hit('crash', b, 0, 0.8)
    th = ('G4 6 F4 2 Eb4 4 G4 4 | C5 8 Bb4 4 Ab4 4 | G4 6 F4 2 Eb4 4 F4 4 | D4 12 r 4 |'
          'G4 6 F4 2 Eb4 4 G4 4 | Ab4 8 G4 4 F4 4 | Db5 6 C5 2 Bb4 4 Ab4 4 | B4 12 r 4')
    s.mel('brass', 8, th, 0.9)
    s.mel('strings', 8, th, 0.6, tr=12)
    s.mel('brass', 16, 'C5 4 Ab4 4 F4 8 | G4 4 Eb4 4 C4 8 | Eb5 4 C5 4 Ab4 8 | B4 8 D5 8 |'
                        'F5 4 Ab5 4 C6 8 | G5 4 Eb5 4 C5 8 | Db5 6 C5 2 Bb4 4 Ab4 4 | G4 16', 0.9)
    s.block('choir', 16, T2, octave=4, vel=0.45)
    # 기억: 슬픈 챕터 선율이 피아노로 (교장이 아이들을 배웅하던 날)
    s.block('trem', 24, Q, octave=4, vel=0.35)
    s.mel('piano', 24, 'G5 6 F5 2 Eb5 4 G5 4 | C6 8 Bb5 4 Ab5 4 | G5 6 F5 2 Eb5 4 F5 4 | D5 16 |'
                        'Eb5 6 D5 2 C5 4 Eb5 4 | Ab5 8 G5 4 F5 4 | F5 6 Eb5 2 D5 4 C5 4 | B4 16', 0.7)
    s.drums(24, 8, taiko=['x..x............'])
    s.mel('brass', 32, th, 0.95)
    s.mel('choir', 32, th, 0.5, tr=12)
    return s, None

# ------------------------------------------------------------ 공허의 악마 녹타르 (최종전)
def final():
    s = Song(172, 48)
    s.reverb_time = 3.2
    I = ['Bbm', 'Bbm', 'Gb', 'E', 'Bbm', 'Bbm', 'Gb', 'F']
    C2 = ['Gb', 'F', 'Bbm', 'Bbm', 'Gb', 'E', 'F', 'F']
    BR = ['Bbm', 'Bm', 'Cm', 'C#m', 'Dm', 'Ebm', 'E', 'F']
    prog = I + I + C2 + BR + I + I
    s.hold('organ', 0, 48, 'Bb1', every=4, vel=0.6)
    s.block('choir', 0, I, octave=3, vel=0.6)
    s.block('choir', 0, I, octave=4, vel=0.35, extra=(6,))
    for b in (0, 2, 4, 6): s.hit('impact', b, 0, 0.8)
    s.add('riser', 6 * 16, 32, 0, 0.9)
    O = [0, 0, 6, 0, 0, 7, 0, 1, 0, 0, 6, 0, 12, 11, 7, 6]
    ost(s, 'stac', 8, prog[8:24], O, 3, 0.55)
    ost(s, 'stac', 24, prog[24:32], O, 3, 0.45, half=True)
    ost(s, 'stac', 32, prog[32:], O, 3, 0.6)
    s.bass('bass', 8, prog[8:], pat='x.xx.xx.x.xx.x6x'.replace('6', 'b'), vel=0.7, length=1)
    big = dict(kick='X.x...x.X.x...x.', snare='....x.......x...', hat='xoxoxoxoxoxoxoxo', taiko='X..x..x.X..x..x.')
    s.drums(8, 16, **big)
    s.drums(24, 8, timp=['x.......x.......'] * 4 + ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx'],
            taiko='X...............')
    s.drums(32, 16, **big)
    s.add('riser', 30 * 16, 32, 0, 1.0)
    for b in (8, 16, 32, 40): s.hit('crash', b, 0, 0.85)
    for b in (16, 24, 32): s.hit('impact', b, 0, 0.9)
    mot = ('Bb3 4 Bb3 2 Bb3 2 E4 8 | F4 4 E4 4 Db4 8 | Gb4 4 F4 2 Eb4 2 Db4 8 | E4 8 G#4 8 |'
           'Bb4 4 Bb4 2 Bb4 2 E5 8 | F5 4 E5 4 Db5 8 | Gb5 4 F5 4 Eb5 4 Db5 4 | C5 8 A4 8')
    s.mel('brass', 8, mot, 0.95)
    s.mel('choir', 16, 'Db5 8 C5 8 | C5 8 A4 8 | Bb4 4 Db5 4 F5 8 | E5 16 | Eb5 8 Db5 8 | B4 8 G#4 8 | A4 4 C5 4 Eb5 4 F5 4 | F5 16', 0.75)
    s.mel('brass', 16, 'Gb3 16 | F3 16 | Bb3 16 | Bb3 16 | Gb3 16 | E3 16 | F3 16 | F3 16', 0.6)
    s.block('trem', 24, BR, octave=4, vel=0.5)
    s.block('choir', 24, BR, octave=3, vel=0.45)
    s.mel('brass', 32, mot, 1.0, tr=12)
    s.mel('strings', 32, mot, 0.7, tr=24)
    s.block('choir', 32, I, octave=4, vel=0.45)
    s.mel('brass', 40, mot, 0.9)
    return s, None

# ------------------------------------------------------------ 짧은 곡: 승리 / 패배
def victory():
    """이겼지만 다 돌아오지는 않았다: 단조에서 시작해 장조로 조용히 닿는다"""
    s = Song(104, 4, loop=False, tail=2.5)
    s.block('strings', 0, ['Am', 'F', 'C', 'C'], octave=3, vel=0.5)
    s.mel('brass', 0, 'E4 4 A4 4 C5 8 | C5 4 F5 4 A5 8 | G5 16 | G5 16', 0.75)
    s.mel('strings', 0, 'E5 4 A5 4 C6 8 | C6 4 F6 4 A6 8 | G6 16 | E6 16', 0.4, tr=-12)
    s.arp('piano', 0, ['Am', 'F', 'C'], octave=4, pat=(0, 1, 2, 3, 4, 3, 2, 1), rate=2, vel=0.35)
    s.block('choir', 2, ['C'], octave=4, vel=0.45, dur=28)
    s.bass('sub', 0, ['A', 'F', 'C', 'C'], pat='x...............', vel=0.45, length=16)
    s.hit('timp', 0, 0, 0.5, 45); s.hit('timp', 2, 0, 0.6, 36)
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
    'battle': battle, 'battle2': battle2, 'boss': boss, 'boss_principal': boss_principal, 'final': final,
    'lament': lament, 'healed': healed, 'victory': victory, 'defeat': defeat,
}


# ============================================================ 챕터 음악 (음악 요청서)
import re as _re

def remap(text, m):
    """음표 글의 음 이름을 바꾼다 (예: {'F#': 'F'} → 도리안을 프리지안처럼 어둡게)"""
    return _re.sub(r'([A-G][#b]?)(-?\d)', lambda g: m.get(g.group(1), g.group(1)) + g.group(2), text)

# 탐험곡 선율 (지역 보스 변주의 재료)
MEL = {
    'forest': ('E5 4 A5 4 B5 4 C6 4 | D6 6 C6 2 A5 8 | B5 4 A5 4 E5 4 G5 4 | D5 8 r 4 B4 4 |'
               'C5 4 F5 4 A5 6 G5 2 | G5 4 F#5 4 D5 8 | E5 4 A5 4 C6 4 B5 4 | A5 16',
               'A5 6 G5 2 E5 8 | F#5 6 E5 2 D5 8 | C5 4 D5 4 E5 4 G5 4 | B4 8 D5 8 |'
               'A5 6 G5 2 F5 4 E5 4 | D5 6 E5 2 G5 8 | E5 8 C5 4 B4 4 | A4 16'),
    'ice': ('B5 8 F#5 8 | G5 8 E5 8 | C6 8 B5 4 A5 4 | F#5 16 | E6 6 D6 2 B5 8 | G5 8 B5 8 | A5 8 E5 8 | D#5 16',
            'G5 4 B5 4 E6 8 | E6 4 D6 4 B5 8 | C6 4 B5 4 A5 4 E5 4 | F#5 8 D#5 8 | B5 16 | G5 16 | A5 16 | F#5 8 r 8'),
    'lava': ('C5 6 Eb5 2 G5 8 | Ab5 6 G5 2 F5 8 | Eb5 4 F5 4 G5 4 Bb5 4 | Ab5 8 F5 8 |'
             'Eb5 4 Ab5 4 C6 8 | Db6 6 C6 2 Ab5 8 | B5 8 D6 4 G5 4 | C6 16',
             'G5 8 C6 8 | Db6 8 Ab5 8 | G5 4 F5 4 Eb5 4 D5 4 | Db5 16 |'
             'C5 4 Eb5 4 Ab5 8 | F5 8 Ab5 4 Db6 4 | D6 8 B5 8 | C6 8 G5 8'),
    'storm': ('F#5 4 B5 4 D6 4 C#6 4 | B5 8 G5 8 | A5 4 F#5 4 D5 4 F#5 4 | E5 12 C#5 4 |'
              'D5 4 F#5 4 B5 6 A5 2 | G5 6 F#5 2 E5 8 | G5 4 B5 4 E6 4 D6 4 | C#6 8 A#5 8',
              'B5 8 F#5 8 | G5 4 A5 4 B5 8 | A5 8 F#5 8 | E5 8 C#5 8 | D6 6 C#6 2 B5 8 | B5 4 A5 4 G5 8 | F#5 8 A#5 8 | C#6 16'),
    'desert': ('D5 2 Eb5 2 F#5 4 G5 4 A5 4 | Bb5 4 A5 4 G5 4 F#5 4 | G5 6 F#5 2 Eb5 8 | D5 16 |'
               'G5 4 A5 4 Bb5 4 C6 4 | Bb5 4 A5 4 G5 8 | F#5 4 G5 2 F#5 2 Eb5 4 D5 4 | D5 8 r 8',
               'A5 4 Bb5 4 C6 4 D6 4 | C6 4 Bb5 4 A5 8 | G5 4 Eb5 4 F#5 4 G5 4 | A5 16 |'
               'D6 6 C6 2 Bb5 8 | A5 4 G5 4 F#5 8 | G5 4 F#5 4 Eb5 4 D5 4 | D5 16'),
    'crystal': ('A5 4 C#6 4 E6 8 | G#5 6 B5 2 E6 8 | F#5 4 A5 4 D6 4 C#6 4 | E5 16 |'
                'D6 4 B5 4 F#5 8 | E6 4 C#6 4 A5 8 | C#6 6 B5 2 A5 8 | G#5 16',
                'F#6 8 E6 8 | E6 8 B5 8 | D6 8 F#6 8 | E6 16 | B5 4 D6 4 F#6 8 | E6 8 C#6 8 | A5 8 C#6 8 | B5 16'),
    'dark': ('D5 4 G5 4 Bb5 4 A5 4 | G5 8 Eb5 8 | C5 4 Eb5 4 G5 4 F#5 4 | F#5 8 A5 8 |'
             'Bb5 6 A5 2 G5 8 | Bb4 8 Eb5 8 | Eb5 4 D5 4 C5 4 Eb5 4 | D5 16',
             'G5 4 D5 4 Bb4 4 D5 4 | Eb5 8 G5 8 | C5 8 Eb5 8 | F#4 8 r 8 | G5 4 Bb5 4 D6 8 | C6 8 A5 8 | Bb5 4 A5 4 G5 4 F#5 4 | G5 16'),
}
# 학교 종 (프롤로그·학교·엔딩이 같이 쓰는 주제)
BELL = 'G5 4 E5 4 F5 4 D5 4 | E5 8 C5 8 | A5 4 G5 4 E5 4 F5 4 | D5 12 r 4'

def boss_variant(bpm, A, B, Br, melA, melB, melBr, color=None, lead='brass', bridge_inst='piano',
                 offs=(0, 12, 0, 7, 0, 12, 0, 3, 0, 12, 0, 7, 10, 7, 3, 0), kick='X..x..X.x.X..x..', taiko='X.......X..x....',
                 reverb=2.4, choir='choir', tr_lead=-12):
    """지역 보스 공통 틀 (40마디)
    0~3 도입 · 4~11 어두운 선율 · 12~19 둘째 선율 · 20~27 원래 선율(슬픈 기억) · 28~35 다시 몰아침 · 36~39 끝 → 처음으로"""
    s = Song(bpm, 40)
    s.reverb_time = reverb
    prog = A[:4] + A + B + Br + A + A[4:]
    ost(s, 'stac', 0, prog[:20], list(offs), 3, 0.5)
    ost(s, 'stac', 28, prog[28:], list(offs), 3, 0.55)
    s.bass('bass', 4, prog[4:20] + prog[28:], pat='x..x..x.x..x..o.', vel=0.7)
    s.bass('sub', 20, prog[20:28], pat='x...............', vel=0.45, length=16)
    s.block(choir, 0, prog[:4], octave=4, vel=0.45)
    s.block('pad', 4, prog[4:20], octave=3, vel=0.3)
    s.block('pad', 28, prog[28:], octave=3, vel=0.3)
    main = dict(kick=kick, snare=['....x.......x...'] * 7 + ['....x...x.x.xxxx'], hat='x.x.x.x.x.x.x.x.', taiko=taiko,
                tom=['................'] * 7 + ['x.x.x.x.xxxxxxxx'])
    s.drums(4, 16, **main)
    s.drums(28, 12, **main)
    s.drums(0, 4, taiko='X.......X.......')
    s.drums(20, 8, taiko=['x..x............'])
    s.hit('impact', 0, 0, 0.7); s.hit('impact', 28, 0, 0.85)
    s.add('riser', 2 * 16, 32, 0, 0.7); s.add('riser', 26 * 16, 32, 0, 0.85)
    for b in (4, 12, 28): s.hit('crash', b, 0, 0.8)
    s.mel(lead, 4, melA, 0.9, tr=tr_lead)
    s.mel('strings', 4, melA, 0.55)
    s.mel(lead, 12, melB, 0.9, tr=tr_lead)
    s.mel('strings', 12, melB, 0.6)
    s.block(choir, 12, B, octave=4, vel=0.4)
    # 원래는 착한 이웃이었다: 탐험곡 선율이 그대로, 조용히
    s.block('trem', 20, Br, octave=4, vel=0.35)
    s.mel(bridge_inst, 20, melBr, 0.7)
    s.mel(lead, 28, melA, 0.95, tr=tr_lead)
    s.mel('strings', 28, melA, 0.7)
    s.block(choir, 28, A, octave=4, vel=0.45)
    if color: color(s, prog)
    return s

PHRYG_A = {'F#': 'F', 'B': 'Bb'}

def boss_thorn():
    A = ['Am', 'Dm', 'Am', 'Gm', 'F', 'Gm', 'Am', 'Am']
    B = ['Am', 'Dm', 'Am', 'Gm', 'F', 'Gm', 'Bb', 'A']
    Br = ['Am', 'D', 'Am', 'G', 'F', 'G', 'Am', 'Am']
    def color(s, prog):  # 가시덩굴: 하프가 날카롭게 긁는다
        s.arp('harp', 4, prog[4:20], octave=4, pat=(0, 1, 2, 1), rate=2, vel=0.4)
        s.arp('harp', 20, prog[20:28], octave=4, pat=(0, 1, 2, 3, 4, 3, 2, 1), rate=2, vel=0.45)
        s.arp('harp', 28, prog[28:], octave=4, pat=(0, 1, 2, 1), rate=2, vel=0.45)
    return boss_variant(150, A, B, Br, remap(MEL['forest'][0], PHRYG_A), remap(MEL['forest'][1], PHRYG_A), MEL['forest'][0],
                        color, bridge_inst='flute'), None

def boss_frost():
    A = ['Em', 'F', 'Am', 'B', 'Em', 'C', 'Am', 'B']
    B = ['Em', 'F', 'Am', 'B', 'Em', 'F', 'C', 'B']
    Br = ['Em', 'Cmaj7', 'Am', 'B'] * 2
    m = {'F#': 'F'}
    def color(s, prog):  # 얼음: 첼레스타와 바람
        s.arp('celesta', 4, prog[4:20], octave=5, pat=(0, 2, 4, 2), rate=2, vel=0.35)
        s.block('glass', 20, prog[20:28], octave=4, vel=0.45)
        s.arp('celesta', 28, prog[28:], octave=5, pat=(0, 2, 4, 2), rate=2, vel=0.4)
    s = boss_variant(144, A, B, Br, remap(MEL['ice'][0], m), remap(MEL['ice'][1], m), MEL['ice'][0], color, bridge_inst='bell', reverb=3.0)
    return s, (lambda n: wind(n, 600, 4000, 0.03, 4))

def boss_magma():
    A = ['Cm', 'Db', 'Cm', 'Bbm', 'Ab', 'Db', 'Gb', 'C5']
    B = ['Cm', 'Db', 'Cm', 'Bbm', 'Ab', 'Db', 'G', 'C5']
    Br = ['Cm', 'Ab', 'Eb', 'Bb', 'Cm', 'Ab', 'Fm', 'G']
    m = {'G': 'Gb'}  # 다섯째 음을 반음 내려 더 비틀린 소리
    def color(s, prog):  # 대장간: 모루 소리
        for b in list(range(4, 20)) + list(range(28, 40)):
            s.add('anvil', b * 16 + 4, 1, 0, 0.7); s.add('anvil', b * 16 + 12, 1, 0, 0.5)
        s.hold('drone', 0, 40, 'C2', vel=0.5)
    return boss_variant(156, A, B, Br, remap(MEL['lava'][0], m), remap(MEL['lava'][1], m), MEL['lava'][0], color,
                        taiko='X..x..x.X..x..x.'), None

def boss_twins():
    """쌍둥이: 불(금관)과 얼음(첼레스타)이 서로 쫓는 돌림노래. 가운데에서만 둘이 화음으로 만난다"""
    A = ['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'Gm', 'A']
    B = ['Gm', 'Dm', 'Bb', 'A', 'Gm', 'Dm', 'Eb', 'A']
    Br = ['Dm', 'Bb', 'F', 'C', 'Gm', 'Bb', 'A', 'A']
    fireM = 'D5 4 F5 4 A5 4 G5 4 | F5 8 E5 8 | E5 4 G5 4 C6 4 Bb5 4 | A5 8 C#5 8 | D5 4 F5 4 A5 4 D6 4 | D6 8 Bb5 8 | Bb5 4 A5 4 G5 4 F5 4 | E5 16'
    iceM = 'A5 4 F5 4 D5 4 E5 4 | F5 8 G5 8 | G5 4 E5 4 C5 4 D5 4 | E5 8 A5 8 | A5 4 F5 4 D5 4 A4 4 | Bb4 8 D5 8 | D5 4 E5 4 F5 4 G5 4 | A5 16'
    def color(s, prog):
        s.mel('celesta', 4, 'r 4 ' + iceM.replace('A5 16', 'A5 12'), 0.6)  # 한 박 늦게 쫓아온다
        s.mel('celesta', 28, 'r 4 ' + iceM.replace('A5 16', 'A5 12'), 0.65)
        s.mel('glass', 20, iceM, 0.5)
    return boss_variant(152, A, B, Br, fireM, iceM.replace('A5 16', 'A5 8 C#5 8'), fireM, color, bridge_inst='piano'), None

def boss_storm():
    A = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'F#']
    B = ['Bm', 'C', 'D', 'A', 'Bm', 'C', 'F#', 'F#']
    Br = ['Bm', 'G', 'D', 'A'] * 2
    m = {'C#': 'C'}
    def color(s, prog):
        s.arp('pulse', 4, prog[4:20], octave=4, pat=(0, 2, 1, 3), rate=1, vel=0.45, hold=0.9)
        s.arp('pulse', 28, prog[28:], octave=4, pat=(0, 2, 1, 3), rate=1, vel=0.5, hold=0.9)
    s = boss_variant(164, A, B, Br, remap(MEL['storm'][0], m), remap(MEL['storm'][1], m), MEL['storm'][0], color, bridge_inst='strings')
    return s, (lambda n: thunder(n, [b * 16 for b in (2, 12, 22, 30)], s.step, 0.3))

def boss_sand():
    A = ['D', 'Eb', 'D', 'Cm', 'Gm', 'Eb', 'D', 'D']
    B = ['Gm', 'Cm', 'D', 'D', 'Gm', 'Eb', 'D', 'D']
    Br = ['D', 'D', 'Cm', 'D', 'Gm', 'Cm', 'D', 'D']
    def color(s, prog):
        s.drums(4, 16, doum='x.....x...x.....', tek='...x..o.x..x.o..')
        s.drums(28, 12, doum='x.....x...x.....', tek='...x..o.x..x.o..')
        s.hold('drone', 0, 40, 'D2', vel=0.5)
    s = boss_variant(148, A, B, Br, MEL['desert'][0], MEL['desert'][1], MEL['desert'][0], color, lead='oud', bridge_inst='flute', tr_lead=-12)
    s.mel('brass', 4, MEL['desert'][0], 0.6, tr=-12)
    s.mel('brass', 28, MEL['desert'][0], 0.7, tr=-12)
    return s, (lambda n: wind(n, 500, 3000, 0.03, 3))

def boss_crystal():
    A = ['Dm', 'Em', 'Bdim', 'Am', 'Bb', 'Am', 'F#m', 'E']
    B = ['Dm', 'Em', 'Bdim', 'Am', 'Bb', 'C', 'Dm', 'E']
    Br = ['Dmaj7', 'E', 'Bm7', 'A', 'Gmaj7', 'A', 'F#m', 'E']
    m = {'F#': 'F', 'C#': 'C'}
    a, b = remap(MEL['crystal'][0], m), remap(MEL['crystal'][1], m)
    def color(s, prog):  # 거울: 선율이 한 박 늦게 높은 종으로 비친다
        s.mel('bell', 4, 'r 4 ' + a.replace('G#5 16', 'G#5 12'), 0.4, tr=12)
        s.mel('bell', 28, 'r 4 ' + a.replace('G#5 16', 'G#5 12'), 0.45, tr=12)
        s.arp('celesta', 12, prog[12:20], octave=5, pat=(0, 2, 4, 3, 1, 4, 2, 5), rate=1, vel=0.3)
        s.block('glass', 20, prog[20:28], octave=4, vel=0.4)
    return boss_variant(140, A, B, Br, a, b, MEL['crystal'][0], color, bridge_inst='celesta', reverb=3.2), None

def boss_shadow():
    A = ['Gm', 'Ab', 'Cm', 'D', 'Gm', 'Ab', 'Cm', 'D']
    B = ['Eb', 'Ab', 'Cm', 'D', 'Eb', 'Db', 'C', 'D']
    Br = ['Gm', 'Eb', 'Cm', 'D'] * 2
    m = {'A': 'Ab'}
    def color(s, prog):  # 어둠: 심장 소리 같은 북 + 오르골
        s.drums(4, 16, tom='x..x............')
        s.drums(28, 12, tom='x..x............')
        s.block('ooh', 4, prog[4:20], octave=3, vel=0.4)
    s = boss_variant(158, A, B, Br, remap(MEL['dark'][0], m), remap(MEL['dark'][1], m), MEL['dark'][0], color, bridge_inst='celesta',
                     choir='ooh', reverb=3.4)
    return s, (lambda n: wind(n, 200, 900, 0.04, 3))

# ------------------------------------------------------------ 프롤로그 (한 번): 종소리 → 쓸쓸함 → 작은 다짐 → 불길한 화음 하나
def prologue():
    s = Song(72, 14, loop=False, tail=4)
    s.reverb_time = 3.4
    s.mel('bell', 0, BELL, 0.6)
    s.mel('bell', 0, BELL, 0.25, tr=-12)
    s.hit('boom', 0, 0, 0.3)
    prog = ['C', 'Am', 'F', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'C', 'C', 'Fm', 'Fm']
    s.arp('piano', 4, prog[4:12], octave=3, pat=(0, 2, 3, 4, 3, 2, 1, 2), rate=2, vel=0.4, hold=2)
    s.mel('piano', 4, 'E5 6 D5 2 C5 8 | A4 8 C5 8 | G5 6 F5 2 E5 8 | D5 16', 0.55)
    s.block('strings', 6, prog[6:12], octave=3, vel=0.35)
    s.mel('strings', 8, 'A5 8 G5 8 | F5 4 E5 4 D5 8 | E5 4 G5 4 C6 8 | C6 16', 0.7)
    s.mel('flute', 8, 'r 16 | r 8 B4 4 D5 4 | C5 16 | G5 16', 0.45)
    # 아무도 모르게 한 번: 반음 비틀린 화음
    s.block('ooh', 12, ['Fm'], octave=3, vel=0.45, dur=28, extra=(6,))
    s.mel('cbell', 12, 'G5 8 Gb5 8 | C5 16', 0.45)
    s.hit('timp', 12, 0, 0.4, 41)
    s.bass('sub', 0, ['C', 'C', 'C', 'C'] + prog[4:], pat='x...............', vel=0.4, length=16)
    return s, None

# ------------------------------------------------------------ 학교 마을 (반복): 피난 온 주민들, 작은 불빛
def town():
    s = Song(84, 24)
    s.reverb_time = 1.8
    A = ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C']
    B = ['Dm', 'Am', 'Bb', 'F', 'Gm', 'C', 'F', 'F']
    prog = A + B + A
    s.arp('guitar', 0, prog, octave=3, pat=(0, 2, 3, 2, 4, 2, 3, 2), rate=2, vel=0.55, hold=2.2)
    s.bass('bass', 0, prog, pat='x.......5.......', vel=0.4, length=7)
    s.block('organ', 8, B, octave=3, vel=0.25)
    s.mel('flute', 4, 'A5 4 C6 4 F5 8 | E5 4 G5 4 C5 8 | D5 4 F5 4 A5 6 G5 2 | F5 16', 0.55)
    s.mel('flute', 8, 'D5 6 F5 2 A5 8 | C5 6 E5 2 A5 8 | Bb5 4 A5 4 G5 4 F5 4 | A5 16 |'
                       'G5 6 A5 2 Bb5 8 | G5 4 E5 4 C5 8 | F5 4 A5 4 C6 6 A5 2 | F5 16', 0.65)
    s.mel('celesta', 16, 'C6 8 A5 8 | G5 8 E5 8 | F5 8 D5 8 | E5 16 | C6 8 A5 8 | G5 8 C6 8 | Bb5 8 G5 8 | C6 16', 0.35)
    s.drums(4, 20, doum=['x.......x.......'], shaker='..o...o...o...o.')
    return s, (lambda n: crackle(n, 0.5) + wind(n, 300, 1500, 0.015, 2))

# ------------------------------------------------------------ 무너진 학교 (반복): 종소리 주제가 금 간 채로
def explore_school():
    s = Song(70, 18)
    s.rms_db = -24
    s.reverb_time = 3.6
    prog = ['Am', 'F', 'Dm', 'E'] * 4 + ['Am', 'E']
    s.mel('cbell', 0, remap(BELL, {'E': 'Eb', 'A': 'Ab'}), 0.55)
    s.mel('cbell', 8, remap(BELL, {'E': 'Eb', 'A': 'Ab', 'D': 'Db'}), 0.5)
    s.block('ooh', 0, prog, octave=3, vel=0.35)
    s.arp('piano', 4, prog[4:16], octave=3, pat=(0, None, 2, None, 3, None, 2, None), rate=2, vel=0.35, hold=3)
    s.mel('piano', 12, 'E5 8 C5 8 | A4 8 D5 8 | F5 6 E5 2 D5 8 | B4 16 | C5 16 | B4 16', 0.45)
    s.hold('drone', 0, 18, 'A1', every=2, vel=0.45)
    for b in (0, 6, 12): s.hit('boom', b, 8, 0.35)
    return s, (lambda n: wind(n, 300, 2200, 0.05, 3))

# ------------------------------------------------------------ 악마의 문 앞 (반복): 거의 소리 없음, 겹쳐 들리는 목소리
def explore_gate():
    s = Song(60, 16)
    s.rms_db = -28
    s.reverb_time = 4.5
    s.hold('sub', 0, 16, 'Bb1', every=4, vel=0.55)
    s.hold('drone', 0, 16, 'E2', every=4, vel=0.3)
    # 삼켜진 목소리들: 서로 다른 때에 들어오는 낮은 합창
    for bar, name, d in ((0, 'Db4', 40), (2, 'F4', 36), (5, 'E4', 44), (7, 'Bb3', 40), (9, 'Gb4', 36), (12, 'D4', 40), (13, 'A3', 36)):
        s.add('ooh', bar * 16 + 4, d, __import__('render').midi(name), 0.35)
    for b in (0, 4, 8, 12): s.hit('boom', b, 0, 0.4)
    s.mel('cbell', 6, 'E6 16', 0.25)
    s.mel('cbell', 14, 'Bb5 16', 0.25)
    return s, (lambda n: wind(n, 150, 600, 0.05, 2))

# ------------------------------------------------------------ 방어전 (반복): 빠른 박자 + 시계 째깍
def defense():
    s = Song(172, 40)
    s.reverb_time = 1.6
    prog = ['Dm', 'Dm', 'Bb', 'C'] * 2 + ['Gm', 'Dm', 'Bb', 'A'] * 2 + ['Dm', 'Eb', 'Dm', 'Eb'] * 2 + ['Dm', 'Bb', 'Gm', 'A'] * 4
    s.drums(0, 40, tick='x.......x.......')
    ost(s, 'stac', 0, prog, [0, 0, 12, 0, 0, 7, 12, 0, 0, 0, 12, 0, 3, 5, 7, 10], 3, 0.5)
    s.bass('bass', 0, prog, pat='x.x..x.xx.x..x.o', vel=0.7, length=1)
    main = dict(kick='X...x...X...x...', snare=['....x.......x...'] * 3 + ['....x...x.xxxxxx'], hat='xxxxxxxxxxxxxxxx')
    s.drums(8, 16, **main)
    s.drums(24, 4, kick='X.......X.......', timp='x.x.x.x.x.x.x.x.')
    s.drums(28, 12, **main)
    s.add('riser', 6 * 16, 32, 0, 0.7); s.add('riser', 26 * 16, 32, 0, 0.9)
    for b in (8, 28): s.hit('crash', b, 0, 0.8)
    for b in (8, 16, 28, 36): s.hit('impact', b, 0, 0.6)
    stab = 'D5 2 r 2 D5 2 r 2 F5 2 r 6 | C5 2 r 2 C5 2 r 2 E5 2 r 6'
    for b in (8, 10, 12, 14, 28, 30, 32, 34): s.mel('brass', b, stab, 0.8, tr=-12)
    s.mel('strings', 16, 'D6 4 C6 4 Bb5 4 A5 4 | Bb5 4 A5 4 G5 4 F5 4 | G5 4 F5 4 E5 4 D5 4 | E5 8 C#5 8 |'
                         'D6 4 C6 4 Bb5 4 A5 4 | Bb5 4 A5 4 G5 4 F5 4 | G5 4 A5 4 Bb5 4 C#6 4 | D6 16', 0.7)
    s.block('choir', 28, prog[28:], octave=4, vel=0.4, dur=3)
    s.block('trem', 20, prog[20:28], octave=4, vel=0.4)
    return s, None

# ------------------------------------------------------------ 여섯 공명 (반복): 지역 선율들이 하나씩 겹쳐 올라간다
def resonance():
    s = Song(126, 40)
    s.reverb_time = 2.8
    P = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A']
    prog = P * 5
    theme = 'F#5 4 A5 4 D6 8 | E6 6 D6 2 C#6 8 | B5 4 D6 4 F#6 8 | E6 8 D6 4 B5 4 | A5 4 D6 4 F#6 8 | E6 6 D6 2 C#6 8 | B5 4 C#6 4 D6 4 E6 4 | D6 8 A5 8'
    s.block('strings', 0, prog, octave=3, vel=0.35)
    s.bass('bass', 0, prog, pat='x.......x...x...', vel=0.55)
    s.mel('piano', 0, theme, 0.6, tr=-12)
    # 숲 (하프) → 얼음 (첼레스타) → 대지·불 (금관) → 바람·번개 (펄스) → 사막 (우드) → 수정 (종) + 모두 (합창)
    s.arp('harp', 8, prog[8:], octave=4, pat=(0, 1, 2, 3, 4, 3, 2, 1), rate=2, vel=0.4)
    s.mel('flute', 8, 'D6 8 C#6 8 | B5 8 A5 8 | B5 8 D6 8 | C#6 16 | D6 8 E6 8 | F#6 8 E6 8 | D6 8 B5 8 | A5 16', 0.5)
    s.arp('celesta', 16, prog[16:], octave=5, pat=(0, 2, 4, 2), rate=2, vel=0.35)
    s.mel('brass', 16, theme, 0.85, tr=-12)
    s.arp('pulse', 24, prog[24:], octave=4, pat=(0, 2, 1, 3), rate=2, vel=0.4, hold=0.9)
    s.mel('oud', 24, 'A5 4 B5 4 C#6 4 D6 4 | C#6 4 B5 4 A5 8 | B5 4 A5 4 G5 4 F#5 4 | E5 16 | F#5 4 G5 4 A5 4 B5 4 | C#6 8 A5 8 | G5 4 B5 4 A5 4 G5 4 | F#5 16', 0.6)
    s.mel('strings', 24, theme, 0.6)
    s.mel('bell', 32, theme, 0.55)
    s.mel('brass', 32, theme, 0.95, tr=-12)
    s.mel('choir', 32, theme, 0.55, tr=-12)
    s.drums(8, 8, kick='X.......X.......', shaker='x.x.x.x.x.x.x.x.')
    s.drums(16, 16, kick='X.......X.x.....', snare='....x.......x...', hat='x.x.x.x.x.x.x.x.', taiko=['X...............'] * 7 + ['X.......x.x.x.x.'])
    s.drums(32, 8, kick='X...x...X...x...', snare='....x.......x...', hat='xoxoxoxoxoxoxoxo', taiko='X.......X.......')
    for b in (8, 16, 24, 32): s.hit('crash', b, 0, 0.75)
    s.add('riser', 30 * 16, 32, 0, 0.8)
    return s, None

# ------------------------------------------------------------ 검은 불 (한 번): 불안한 저음 → 두 음이 겹쳐 따뜻해진다
def blackfire():
    s = Song(66, 9, loop=False, tail=4)
    s.rms_db = -23
    s.reverb_time = 3.2
    s.hold('drone', 0, 6, 'C2', every=2, vel=0.6)
    s.hold('sub', 0, 6, 'C1', every=3, vel=0.5)
    s.block('trem', 0, ['Cm', 'Db', 'Cm', 'Db', 'Gb', 'G'], octave=3, vel=0.45)
    s.drums(0, 6, tom=['x..x............', 'x..x....x..x....', 'x..x..x..x..x...', 'x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx', '................'])
    s.mel('cbell', 2, 'Gb5 16 | G5 16', 0.35)
    s.add('riser', 3 * 16, 40, 0, 0.6)
    s.hit('impact', 5, 8, 0.5)
    # 손을 잡는다: 두 음이 차례로 들어와 장3도로 겹친다
    s.mel('piano', 6, 'C4 32 r 16', 0.55)
    s.mel('piano', 6, 'r 8 E4 24 r 16', 0.55)
    s.mel('strings', 6, 'G4 16 C5 16 E5 16', 0.45)
    s.block('strings', 6, ['C'], octave=3, vel=0.4, dur=40)
    s.block('ooh', 7, ['C'], octave=4, vel=0.3, dur=28)
    return s, None

# ------------------------------------------------------------ 하늘이 갈라진다 (한 번): 깨달음과 공포
def sky_cracks():
    s = Song(80, 7, loop=False, tail=4)
    s.rms_db = -22
    s.reverb_time = 3.6
    s.mel('piano', 0, 'E6 4 r 4 E6 4 r 4 | D#6 4 r 4 D#6 4 r 4 | D6 16', 0.5)
    s.block('glass', 0, ['Em'], octave=4, vel=0.3, dur=32)
    s.add('riser', 1 * 16, 48, 0, 0.8)
    s.hit('impact', 4, 0, 1.0)
    s.hit('crash', 4, 0, 0.7)
    s.block('choir', 4, ['Bbm'], octave=3, vel=0.6, dur=40, extra=(6, 13))
    s.block('brass', 4, ['E'], octave=2, vel=0.6, dur=24)
    s.hold('sub', 4, 3, 'E1', every=3, vel=0.6)
    s.drums(4, 2, timp=['x...x...x.x.xxxx', 'x...............'])
    return s, None

# ------------------------------------------------------------ 엔딩 (한 번, 약 110초)
def ending():
    s = Song(76, 34, loop=False, tail=6)
    s.reverb_time = 3.4
    # 1) 샘이 다시 맑아진다
    p1 = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G']
    s.arp('celesta', 0, p1, octave=5, pat=(0, 2, 1, 3, 2, 4, 3, 5), rate=2, vel=0.35)
    s.arp('harp', 0, p1, octave=4, pat=(0, 1, 2, 3), rate=4, vel=0.35)
    s.block('glass', 0, p1, octave=4, vel=0.35)
    s.mel('bell', 2, BELL.replace('D5 12 r 4', 'G5 16'), 0.45)
    # 2) 돌아오지 않는 것들
    p2 = ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E']
    s.arp('piano', 8, p2, octave=3, pat=(0, 2, 3, 4, 3, 2, 1, 2), rate=2, vel=0.38, hold=2.2)
    s.mel('piano', 8, 'E5 6 D5 2 C5 4 E5 4 | A5 8 G5 4 F5 4 | E5 6 D5 2 C5 4 D5 4 | B4 16 |'
                       'C5 6 B4 2 A4 4 C5 4 | F5 8 E5 4 D5 4 | D5 6 C5 2 B4 4 A4 4 | G#4 16', 0.55)
    s.block('strings', 12, p2[4:], octave=3, vel=0.3)
    # 3) 콩이와 산들 (따뜻하게 차오름)
    p3 = ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C']
    s.block('strings', 16, p3, octave=3, vel=0.4)
    s.mel('flute', 16, 'A5 4 C6 4 F6 8 | E6 4 D6 4 C6 8 | D6 4 C6 4 A5 8 | Bb5 16 | A5 4 C6 4 F6 8 | G6 6 F6 2 E6 8 | D6 4 F6 4 E6 4 D6 4 | C6 16', 0.65)
    s.arp('harp', 16, p3, octave=4, pat=(0, 1, 2, 3, 4, 3, 2, 1), rate=2, vel=0.35)
    s.bass('sub', 16, p3, pat='x...............', vel=0.4, length=16)
    # 4) "혼자 쥐지 말 것": 종소리 주제를 따뜻하게, 모두 함께
    p4 = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'C', 'C']
    s.block('strings', 24, p4, octave=3, vel=0.45)
    s.block('choir', 24, p4, octave=4, vel=0.35)
    s.mel('brass', 24, BELL, 0.6, tr=-12)
    s.mel('strings', 24, BELL, 0.6)
    s.mel('bell', 28, BELL.replace('D5 12 r 4', 'C5 16'), 0.5)
    s.mel('strings', 28, 'G5 4 E5 4 F5 4 D5 4 | E5 8 C5 8 | A5 4 G5 4 F5 4 D5 4 | C5 16 | C5 32', 0.65)
    s.arp('piano', 32, ['C'], octave=4, pat=(0, 1, 2, 3, 4, 5), rate=2, vel=0.35, span=12)
    s.bass('sub', 24, p4, pat='x...............', vel=0.45, length=16)
    s.hit('timp', 24, 0, 0.45, 36); s.hit('timp', 32, 0, 0.5, 36)
    return s, None

# ------------------------------------------------------------ 크레딧 뒤 (한 번): 깊은 우물, 또 하나의 눈
def postcredits():
    s = Song(60, 4, loop=False, tail=4)
    s.rms_db = -27
    s.reverb_time = 4.5
    s.hold('sub', 0, 4, 'A0', every=4, vel=0.6)
    s.hold('drone', 0, 4, 'Eb2', every=4, vel=0.35)
    s.hit('boom', 0, 0, 0.5)
    s.mel('cbell', 2, 'A5 8 Eb5 8', 0.3)
    s.hit('boom', 3, 8, 0.6)
    return s, None

SONGS.update({
    'prologue': prologue, 'town': town, 'explore_school': explore_school, 'explore_gate': explore_gate,
    'defense': defense, 'resonance': resonance, 'blackfire': blackfire, 'sky_cracks': sky_cracks,
    'ending': ending, 'postcredits': postcredits,
    'boss_thorn': boss_thorn, 'boss_frost': boss_frost, 'boss_magma': boss_magma, 'boss_twins': boss_twins,
    'boss_storm': boss_storm, 'boss_sand': boss_sand, 'boss_crystal': boss_crystal, 'boss_shadow': boss_shadow,
})
