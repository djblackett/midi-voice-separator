"""Render the figures for the visualization research package. Run: python3 -I render.py OUTDIR"""
import sys, os, json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, FancyArrowPatch, Polygon
from example import ground_truth, imported, corrected, BARS
import diagnostics as D
import audio as A

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
FIG = os.path.join(OUT, 'figures'); CON = os.path.join(OUT, 'concepts'); RES = os.path.join(OUT, 'results')
for d in (FIG, CON, RES): os.makedirs(d, exist_ok=True)

BG, GRID, BAR, TXT, MUTED = '#0b1120', '#1b2740', '#33415c', '#e2e8f0', '#94a3b8'
UNASSIGNED = '#8b9bb4'
OWN = {'bass': '#E69F00', 'acc': '#56B4E9', 'mel': '#009E73', 'ghost': UNASSIGNED}
MARK = '#f8fafc'      # neutral highlight (outline / glyph), never a hue that means ownership
WARN = '#fca5a5'
plt.rcParams.update({'font.size': 9, 'text.color': TXT, 'axes.labelcolor': TXT, 'xtick.color': MUTED,
                     'ytick.color': MUTED, 'axes.edgecolor': BAR, 'figure.facecolor': BG, 'axes.facecolor': BG,
                     'savefig.facecolor': BG, 'font.family': 'DejaVu Sans'})

GT = ground_truth(); IMP = imported(GT); COR = corrected(IMP, GT)
COR_EFF = [x for x in COR if x['change'] != 'removed']
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def pname(p): return f"{NAMES[p % 12]}{p // 12 - 1}"

def roll_axes(ax, t0=0, t1=32, p0=28, p1=84, labels=True, title=None):
    ax.set_xlim(t0, t1); ax.set_ylim(p0, p1)
    for p in range(p0, p1):
        if p % 12 in (1, 3, 6, 8, 10): ax.axhspan(p - 0.5, p + 0.5, color='#0f172a', lw=0, zorder=0)
    for b in range(int(t0), int(t1) + 1):
        ax.axvline(b, color=BAR if b % 4 == 0 else GRID, lw=1.0 if b % 4 == 0 else 0.5, zorder=0.5)
    ax.set_xticks([4 * b + 0 for b in range(int(t0 // 4), int(t1 // 4) + 1)])
    ax.set_xticklabels([f'bar {b + 1}' for b in range(int(t0 // 4), int(t1 // 4) + 1)], fontsize=7)
    cs = [p for p in range(p0, p1) if p % 12 == 0]
    ax.set_yticks(cs); ax.set_yticklabels([pname(p) for p in cs] if labels else [], fontsize=7)
    for s in ax.spines.values(): s.set_color(BAR)
    if title: ax.set_title(title, loc='left', fontsize=10, color=TXT)

def draw_notes(ax, notes, color_fn=None, alpha=0.95, h=0.8, z=2, ec=None, lw=0.0, label=False, hatch=None):
    for x in notes:
        c = color_fn(x) if color_fn else UNASSIGNED
        if c is None: continue
        ax.add_patch(Rectangle((x['start'], x['pitch'] - h / 2), x['dur'], h, fc=c, ec=ec or c, lw=lw,
                               alpha=alpha, zorder=z, hatch=hatch))
        if label: ax.text(x['start'] + 0.05, x['pitch'], pname(x['pitch']), fontsize=5.5, va='center',
                          color='#0b1120', zorder=z + 1, clip_on=True)

def callout(ax, x, y, k, dx=0.0, dy=0.0):
    ax.annotate(str(k), (x, y), (x + dx, y + dy), fontsize=8, color='#0b1120', ha='center', va='center',
                bbox=dict(boxstyle='circle,pad=0.2', fc='#fde68a', ec='none'),
                arrowprops=dict(arrowstyle='-', color='#fde68a', lw=0.8) if (dx or dy) else None, zorder=20)

def save(fig, name, folder=FIG, svg=False):
    fig.savefig(os.path.join(folder, name + '.png'), dpi=150, bbox_inches='tight')
    if svg: fig.savefig(os.path.join(folder, name + '.svg'), bbox_inches='tight')
    plt.close(fig)

TS = D.frames()

# ---------- F01 plain roll ----------
fig, ax = plt.subplots(figsize=(11, 4.2))
roll_axes(ax, title='F01. The imported transcription in a conventional piano roll (all notes unassigned)')
draw_notes(ax, IMP)
ax.text(32.2, 33, 'Something in the low register\nsounds muddy, and a few\nchords sound wrong.\nNothing here says where.',
        fontsize=8, color=MUTED, va='bottom')
save(fig, 'F01_plain_roll')

# ---------- F02 register density ----------
fig, (a0, a1) = plt.subplots(2, 1, figsize=(11, 5.4), gridspec_kw=dict(height_ratios=[1, 2.6]), sharex=True)
M = D.density(IMP, TS); Mg = D.density(COR_EFF, TS)
im = a0.imshow(M, aspect='auto', origin='lower', extent=[0, 32, -0.5, len(D.BANDS) - 0.5], cmap='magma',
               vmin=0, vmax=max(4, M.max()), interpolation='nearest')
a0.set_yticks(range(len(D.BANDS))); a0.set_yticklabels([b[2] for b in D.BANDS], fontsize=7)
a0.set_title('F02. Sounding-note count per register band (one row per octave), above the roll', loc='left', fontsize=10)
cb = fig.colorbar(im, ax=a0, pad=0.01, fraction=0.03); cb.set_label('notes sounding', fontsize=7)
roll_axes(a1)
draw_notes(a1, IMP)
callout(a0, 22, 1, 1); callout(a0, 1, 1, 2); callout(a0, 10, 0.2, 3)
save(fig, 'F02_register_density')

# ---------- F03 low spacing ----------
fig, (a0, a1) = plt.subplots(2, 1, figsize=(11, 5.8), gridspec_kw=dict(height_ratios=[1, 2.6]), sharex=True)
low, allr = D.roughness_curve(IMP, TS); lowc, _ = D.roughness_curve(COR_EFF, TS)
a0.fill_between(TS, low, color='#f59e0b', alpha=0.55, lw=0, label='imported: roughness below C4')
a0.plot(TS, lowc, color=MARK, lw=1.0, label='after correction (for comparison)')
a0.set_ylabel('model\nroughness', fontsize=7); a0.legend(fontsize=7, loc='upper right', frameon=False)
a0.set_title('F03. Low-register spacing: pairs closer than one critical band, and a roughness model of the low notes', loc='left', fontsize=10)
roll_axes(a1, p0=26, p1=66)
draw_notes(a1, IMP, alpha=0.75)
a1.axhspan(26, 59.5, color='#f59e0b', alpha=0.04, zorder=0.6)
for lo, hi, t, ov in D.close_low_pairs(IMP):
    x = t + ov / 2
    a1.plot([x, x], [lo['pitch'], hi['pitch']], color='#f59e0b', lw=2.2, zorder=5, solid_capstyle='butt')
    a1.plot([x - 0.12, x + 0.12], [lo['pitch']] * 2, color='#f59e0b', lw=1.2, zorder=5)
    a1.plot([x - 0.12, x + 0.12], [hi['pitch']] * 2, color='#f59e0b', lw=1.2, zorder=5)
a1.text(0.2, 61.5, 'Amber brackets join simultaneous notes below C4 whose fundamentals are less than one ERB apart.',
        fontsize=7, color=MUTED)
callout(a1, 22.5, 44, 1, 1.5, 9); callout(a1, 10.4, 33, 2, 0, -5)
save(fig, 'F03_low_spacing')

# ---------- F04 overlap / polyphony ----------
fig, (a0, a1) = plt.subplots(2, 1, figsize=(11, 5.6), gridspec_kw=dict(height_ratios=[1, 2.6]), sharex=True)
cnt_low = M[0] + M[1]; cnt_low_c = Mg[0] + Mg[1]
a0.step(TS, cnt_low, where='post', color='#f59e0b', lw=1.4, label='imported')
a0.step(TS, cnt_low_c, where='post', color=MARK, lw=0.9, ls='--', label='after correction')
a0.set_ylabel('notes below C3', fontsize=7); a0.legend(fontsize=7, frameon=False, loc='upper right')
a0.set_title('F04. Simultaneity below C3, with held-over and duplicate notes marked on the roll', loc='left', fontsize=10)
roll_axes(a1, p0=26, p1=66)
draw_notes(a1, IMP, alpha=0.75)
dup, held = D.overlaps(IMP)
for a, b, t, ov in held:
    a1.add_patch(Rectangle((t, a['pitch'] - 0.4), ov, 0.8, fc='none', ec=MARK, lw=0, hatch='////', zorder=6))
for a, b, t, ov in dup:
    a1.add_patch(Rectangle((t, a['pitch'] - 0.55), ov, 1.1, fc='none', ec='#f43f5e', lw=1.6, zorder=7))
    a1.text(t + ov + 0.1, a['pitch'] + 0.9, 'same pitch twice', fontsize=6.5, color='#fda4af')
a1.text(0.2, 61.5, 'Hatching: the part of a low note that keeps sounding after a later low note starts. Red box: one pitch sounding twice.',
        fontsize=7, color=MUTED)
callout(a1, 6.5, 41, 1, 0, 6); callout(a1, 11, 37.5, 2, 1.5, 6)
save(fig, 'F04_overlap_polyphony')

# ---------- F05 chord membership ----------
fig = plt.figure(figsize=(11, 6.0)); gs = fig.add_gridspec(2, 1, height_ratios=[1.25, 2.6], hspace=0.08)
a0 = fig.add_subplot(gs[0]); a1 = fig.add_subplot(gs[1], sharex=a0)
order = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]   # circle of fifths, bottom to top
for b in range(BARS):
    prof = D.pc_profile(IMP, 4 * b, 4 * b + 4)
    for r, pc in enumerate(order):
        a0.add_patch(Rectangle((4 * b + 0.15, r), 3.7, 0.9, fc='#e2e8f0', alpha=float(min(1, prof[pc] * 3.2)), lw=0))
a0.set_ylim(0, 12); a0.set_yticks(np.arange(12) + 0.45); a0.set_yticklabels([NAMES[p] for p in order], fontsize=6)
a0.set_title('F05. Pitch-class content per bar (rows in circle-of-fifths order), and notes whose pitch class is rare in the bar and clashes by a semitone',
             loc='left', fontsize=9.5, pad=16)
for b, c in enumerate(['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G7']):
    a0.text(4 * b + 0.2, 12.2, c + '  (asserted)', fontsize=6.5, color=MUTED)
plt.setp(a0.get_xticklabels(), visible=False)
roll_axes(a1, p0=26, p1=84)
draw_notes(a1, IMP, alpha=0.8)
for x, b, w, cl in D.rare_pc(IMP):
    a1.add_patch(Polygon([[x['start'], x['pitch'] + 0.45], [x['start'] + 0.35, x['pitch'] + 0.45],
                          [x['start'], x['pitch'] + 1.4]], fc=MARK, ec='none', zorder=8))
    for c in cl:
        a1.plot([x['start'] + 0.1, x['start'] + 0.1], [x['pitch'], c['pitch']], color=MARK, lw=0.6, ls=':', zorder=7)
callout(a1, 24.6, 56, 1, -1.5, 8); callout(a1, 13.0, 74.5, 2, 1.5, 4); callout(a1, 13.1, 60, 3, 2.2, -6)
save(fig, 'F05_chord_membership')

# ---------- F06 partial relations ----------
fig, ax = plt.subplots(figsize=(11, 4.6))
roll_axes(ax, p0=26, p1=66, title='F06. Notes that start with a louder note an octave, twelfth or two octaves below (possible overtone notes)')
draw_notes(ax, IMP, alpha=0.75)
lab = {12: 'oct', 19: '12th', 24: '2 oct', 28: '17th'}
for a, b, iv in D.partial_relations(IMP):
    ax.annotate('', (b['start'] + 0.15, b['pitch'] - 0.4), (a['start'] + 0.15, a['pitch'] + 0.4),
                arrowprops=dict(arrowstyle='->', color=MARK, lw=1.0, connectionstyle='arc3,rad=-0.25'), zorder=9)
    ax.text(b['start'] + 0.3, b['pitch'] + 0.9, f"{lab[iv]}, vel {b['vel']} vs {a['vel']}", fontsize=6.3, color=TXT)
ax.text(28.2, 60.5, 'bar 8: G2 over G1 is\nwritten in the score.\nIt looks the same.', fontsize=7, color=WARN)
callout(ax, 0.4, 48, 1, 1.4, 5); callout(ax, 28.3, 43, 2, 0, 9)
save(fig, 'F06_partial_relations')

# ---------- F07 voice leading ----------
fig, ax = plt.subplots(figsize=(11, 4.8))
roll_axes(ax, p0=26, p1=84, title='F07. Voice-leading connectors for parts the musician has already assigned (bass and melody)')
assigned = {x['id']: x['part'] for x in IMP if x['part'] in ('bass', 'mel') and not x['err'].startswith('ghost')}
draw_notes(ax, IMP, color_fn=lambda x: OWN.get(assigned.get(x['id'])) or None, alpha=0.95)
draw_notes(ax, [x for x in IMP if x['id'] not in assigned], color_fn=lambda x: UNASSIGNED, alpha=0.30, h=0.4)
for part in ('bass', 'mel'):
    seq = sorted([x for x in IMP if assigned.get(x['id']) == part], key=lambda z: z['start'])
    for a, b in zip(seq, seq[1:]):
        xa, xb = a['start'] + a['dur'], b['start']
        col = OWN[part]; ls = '-'
        if xa > xb + 0.2:   # previous note still sounding >100 ms: overlap inside one part
            ax.plot([xb, xa], [a['pitch'] + 0.6, a['pitch'] + 0.6], color='#f43f5e', lw=2, zorder=9)
            ls = ':'
        if abs(b['pitch'] - a['pitch']) > 7: col = MARK
        ax.plot([min(xa, xb), xb], [a['pitch'], b['pitch']], color=col, lw=1.0, ls=ls, zorder=8)
ax.text(0.2, 80.5, 'Lines join successive notes of each assigned part. Red bar: a part overlaps itself. White line: leap larger than a fifth.',
        fontsize=7, color=MUTED)
callout(ax, 6.0, 34.5, 1, 0, 6); callout(ax, 10.9, 37.5, 2, 2, 7)
save(fig, 'F07_voice_leading')

# ---------- F08 audio alignment ----------
y = A.synth(GT); S, P, T = A.logspec(y, nfft=4096)
S = np.clip(S - S.max(), -70, 0)
fig, (a0, a1) = plt.subplots(2, 1, figsize=(11, 6.6), gridspec_kw=dict(height_ratios=[3, 1]), sharex=True)
a0.imshow(S, aspect='auto', origin='lower', extent=[T[0], T[-1], P[0] - 1 / 6, P[-1] + 1 / 6], cmap='Greys_r',
          vmin=-60, vmax=0, interpolation='nearest')
a0.set_xlim(0, 32); a0.set_ylim(26, 84)
for b in range(0, 33, 4): a0.axvline(b, color=BAR, lw=0.8)
cs = [p for p in range(26, 84) if p % 12 == 0]; a0.set_yticks(cs); a0.set_yticklabels([pname(p) for p in cs], fontsize=7)
a0.set_title('F08. Log-frequency spectrogram of the recording (synthesised from the true score) with the imported notes as outlines',
             loc='left', fontsize=9.5)
sup = []
for x in IMP:
    own, octv = A.support(x, S, P, T); sup.append((x, own, octv))
    weak = own < -20
    a0.add_patch(Rectangle((x['start'], x['pitch'] - 0.45), x['dur'], 0.9, fc='none',
                           ec='#38bdf8' if not weak else '#f43f5e', lw=0.9 if not weak else 1.6, zorder=5))
# energy with no note: semitone bands above -25 dB that no imported note's harmonics explain, lasting >= 0.5 beat
semis = np.arange(28, 100)
E = np.stack([S[np.abs(P - p) <= 0.34].max(axis=0) for p in semis])
cover = np.zeros_like(E, dtype=bool)
for x in IMP:
    m = (T >= x['start'] - 0.25) & (T <= x['start'] + x['dur'] + 0.3)
    for k in range(1, 5):
        pk = x['pitch'] + 12 * np.log2(k); r = np.abs(semis - pk) <= 1.0
        cover[np.ix_(r, m)] = True
hot = (E > -25) & ~cover
dt = T[1] - T[0]
for i, p in enumerate(semis):
    if p < 43: continue
    row = np.concatenate([[False], hot[i], [False]]).astype(int); d = np.diff(row)
    for s0, e0 in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]):
        if (e0 - s0) * dt >= 0.5:
            a0.add_patch(Rectangle((T[s0], p - 0.5), (e0 - s0) * dt, 1.0, fc='#fde047', alpha=0.35, ec='#fde047', lw=1.2, zorder=6))
a1.set_ylim(-70, 5)
for x, own, octv in sup:
    a1.plot([x['start'], x['start'] + min(x['dur'], 1)], [own, own], color='#f43f5e' if own < -20 else '#38bdf8', lw=1.5)
a1.axhline(-20, color=MUTED, lw=0.6, ls='--'); a1.text(32.1, -20, 'threshold', fontsize=6, color=MUTED, va='center'); a1.set_ylabel('energy at the\nnote\'s own pitch (dB)', fontsize=7)
a1.set_xticks([4 * b for b in range(8)]); a1.set_xticklabels([f'bar {b + 1}' for b in range(8)], fontsize=7)
a0.text(0.3, 81.3, 'Outline red: little energy at the note\'s own pitch.  Yellow: lasting energy (above G2) that no imported note\'s first four harmonics explain.', fontsize=7, color=TXT, bbox=dict(fc=BG, ec='none', alpha=0.8))
callout(a0, 22.5, 42, 1, -2, -8); callout(a0, 24.6, 54.5, 2, 1.2, 9); callout(a0, 21.4, 76, 3, -1.5, 4); callout(a0, 0.6, 48, 4, 1.5, -10)
save(fig, 'F08_audio_alignment')

# ---------- F09 motif correspondence ----------
fig = plt.figure(figsize=(11, 5.2)); gs = fig.add_gridspec(2, 3, height_ratios=[0.9, 2.2], width_ratios=[1, 1, 0.9], hspace=0.35)
ov = fig.add_subplot(gs[0, :])
ov.set_xlim(0, 32); ov.set_ylim(0, 1.2); ov.set_yticks([])
ov.set_xticks([4 * b for b in range(8)]); ov.set_xticklabels([f'bar {b + 1}' for b in range(8)], fontsize=7)
for b in range(0, 33, 4): ov.axvline(b, color=BAR, lw=0.7)
from matplotlib.patches import Arc
ov.add_patch(Arc((10, 0.1), 16, 1.6, theta1=0, theta2=180, color='#e2e8f0', lw=6, alpha=0.25))
ov.add_patch(Rectangle((0, 0.05), 8, 0.12, fc='#e2e8f0', alpha=0.6)); ov.add_patch(Rectangle((16, 0.05), 8, 0.12, fc='#e2e8f0', alpha=0.6))
ov.add_patch(Rectangle((8, 0.05), 8, 0.12, fc='none', ec='#e2e8f0', ls='--'))
ov.text(9.0, 0.35, 'bars 3-4 ≈ bars 7-8, also possible', fontsize=7, color=MUTED)
ov.set_title('F09. Correspondence: an overview arc, then the two occurrences juxtaposed on a shared, aligned grid', loc='left', fontsize=10)
mel = lambda ns, t0: [dict(x, start=x['start'] - t0) for x in ns if x['pitch'] >= 70 and t0 - 0.2 <= x['start'] < t0 + 8 - 0.2]
A1, A2 = mel(IMP, 0), mel(IMP, 16)
for k, (ns, nm) in enumerate([(A1, 'bars 1-2 (seed)'), (A2, 'bars 5-6')]):
    ax = fig.add_subplot(gs[1, k]); roll_axes(ax, 0, 8, 69, 79); ax.set_xticks([0, 4]); ax.set_xticklabels(['', ''])
    ax.set_title(nm, fontsize=8, loc='left')
    draw_notes(ax, ns, color_fn=lambda x: OWN['mel'], label=True)
    for i, x in enumerate(sorted(ns, key=lambda z: z['start'])):
        ax.text(x['start'] + 0.05, x['pitch'] + 0.75, str(i + 1), fontsize=6, color=TXT)
    if k == 1:
        ax.add_patch(Rectangle((1.0, 76 - 0.45), 0.95, 0.9, fc='none', ec=MARK, ls=':', lw=1.2))
        ax.text(1.0, 77.2, 'seed note 2 has no\ncounterpart here', fontsize=6.5, color=TXT)
axd = fig.add_subplot(gs[1, 2]); axd.axis('off')
axd.text(0, 0.95, 'Differences, stated as differences', fontsize=9, color=TXT, va='top')
axd.text(0, 0.80, '• Seed note 2 (E5, beat 2) is absent.\n• Onsets differ by up to 30 ms (jitter).\n\nWhat the stack does not say:\n'
         'whether bars 5-6 are wrong.\nIn V4, a difference between two\nstrong matches was an error\nonly 25-39% of the time.\n\nNext step: hear both; check the\nrecording at bar 6, beat 2.',
         fontsize=7.5, color=MUTED, va='top', linespacing=1.4)
save(fig, 'F09_motif_correspondence')

# ---------- F10 diff ----------
fig = plt.figure(figsize=(11, 5.0)); gs = fig.add_gridspec(1, 2, width_ratios=[3, 1], wspace=0.05)
ax = fig.add_subplot(gs[0]); roll_axes(ax, 16, 32, 26, 84, title='F10. Original and corrected superimposed (bars 5-8): what changed is drawn, what did not stays quiet')
draw_notes(ax, [x for x in COR if x['change'] == ''], alpha=0.35)
for x in COR:
    ch = x['change']
    if not ch: continue
    o = next((z for z in IMP if z['id'] == x['id']), None)
    if ch == 'removed':
        ax.add_patch(Rectangle((o['start'], o['pitch'] - 0.4), o['dur'], 0.8, fc='none', ec=MARK, ls=':', lw=1.0, zorder=5))
        ax.plot([o['start'], o['start'] + o['dur']], [o['pitch'], o['pitch']], color=MARK, lw=0.8, zorder=6)
    elif ch.startswith('moved'):
        ax.add_patch(Rectangle((o['start'], o['pitch'] - 0.4), o['dur'], 0.8, fc='none', ec=MARK, ls=':', lw=0.8, zorder=5))
        draw_notes(ax, [x], alpha=0.95, ec=MARK, lw=0.8, z=6)
        ax.plot([o['start'] + 0.2, x['start'] + 0.2], [o['pitch'], x['pitch']], color=MARK, lw=0.5, zorder=4)
    elif ch == 'added':
        draw_notes(ax, [x], alpha=0.95, ec=MARK, lw=1.4, z=6)
        ax.text(x['start'] + 0.1, x['pitch'] + 1.0, '+ added', fontsize=6.5, color=TXT)
    elif ch in ('shortened', 'merged'):
        draw_notes(ax, [x], alpha=0.95, z=6)
        ax.add_patch(Rectangle((x['start'] + x['dur'], o['pitch'] - 0.4), o['dur'] - x['dur'], 0.8, fc='none', ec=MARK, ls=':', lw=0.8, zorder=5))
axl = fig.add_subplot(gs[1]); axl.axis('off')
chg = [x for x in COR if x['change'] and x['start'] >= 15.8]
from collections import Counter
cnt = Counter(x['change'] for x in chg)
txt = 'Change list (bars 5-8)\n\n' + '\n'.join(f'{v} × {k}' for k, v in cnt.items())
txt += '\n\nKeys: C holds the original,\nTab steps through changes,\neach one auditionable A/B.\n\nOnly changed notes are\nemphasised; unchanged notes\nare drawn at low contrast.'
axl.text(0.02, 0.95, txt, va='top', fontsize=8, color=TXT, linespacing=1.4)
save(fig, 'F10_diff')

# ---------- F11 metric ----------
fig, (a0, a1) = plt.subplots(2, 1, figsize=(11, 4.8), gridspec_kw=dict(height_ratios=[1, 2.2]), sharex=True)
dev = D.onset_dev(IMP)
for x, d in dev:
    c = '#f43f5e' if abs(d) > 0.1 else MUTED
    a0.plot([x['start'], x['start']], [0, d * 500], color=c, lw=1.2 if abs(d) > 0.1 else 0.6)
a0.axhline(0, color=BAR, lw=0.6); a0.set_ylabel('offset from\n16th grid (ms)', fontsize=7)
a0.set_title('F11. Each onset\'s distance from the nearest sixteenth (stems), above beat-weighted grid lines', loc='left', fontsize=10)
roll_axes(a1, p0=26, p1=84); draw_notes(a1, IMP, alpha=0.8)
for t in np.arange(0, 32, 0.25):
    w = 1.0 if t % 4 == 0 else 0.6 if t % 2 == 0 else 0.35 if t % 1 == 0 else 0.15
    a1.axvline(t, color='#64748b', lw=w * 1.2, alpha=w * 0.7, zorder=0.4)
callout(a0, 10.2, 90, 1, 1.5, 0)
save(fig, 'F11_metric')

# ---------- F12 semantic zoom ----------
fig, axs = plt.subplots(1, 3, figsize=(11, 3.6), gridspec_kw=dict(width_ratios=[2.2, 1.4, 1]))
a = axs[0]; a.set_title('Far: density bands per register', fontsize=8.5, loc='left')
a.imshow(D.density(IMP, TS), aspect='auto', origin='lower', extent=[0, 32, 0, 5], cmap='magma', interpolation='nearest')
a.set_yticks(np.arange(5) + 0.5); a.set_yticklabels([b[2] for b in D.BANDS], fontsize=6); a.set_xticks([])
b = axs[1]; roll_axes(b, 16, 28, 26, 84); b.set_title('Middle: notes (owner hue once assigned)', fontsize=8.5, loc='left'); draw_notes(b, IMP)
c = axs[2]; roll_axes(c, 20, 24, 36, 62); c.set_title('Near: names, relations', fontsize=8.5, loc='left'); draw_notes(c, IMP, label=True)
for lo, hi, t, ov in D.close_low_pairs(IMP):
    if 20 <= t < 24: c.plot([t + ov / 2] * 2, [lo['pitch'], hi['pitch']], color='#f59e0b', lw=2, zorder=6)
fig.suptitle('F12. Semantic zoom: the representation changes with scale, not only its size', x=0.01, ha='left', fontsize=10)
save(fig, 'F12_semantic_zoom')

# ---------- F13 uncertainty ----------
fig, (a0, a1) = plt.subplots(1, 2, figsize=(11, 3.8))
for a, mode in ((a0, 'pct'), (a1, 'band')):
    roll_axes(a, 0, 4, 30, 60); draw_notes(a, IMP, alpha=0.8)
    if mode == 'pct':
        a.set_title('Avoid: per-note percentages', fontsize=9, loc='left')
        for x in IMP:
            if x['start'] < 4: a.text(x['start'] + 0.05, x['pitch'] + 0.6, f"{np.random.default_rng(x['id']).integers(51, 99)}%", fontsize=6, color=TXT)
    else:
        a.set_title('Prefer: a region with readings you can hear', fontsize=9, loc='left')
        a.add_patch(Rectangle((-0.1, 45.5), 1.5, 11, fc='#e2e8f0', alpha=0.08, ec='#e2e8f0', ls='--'))
        a.text(0.05, 57.2, '2 readings · A: C3 and G3 are overtones of C2 · B: played notes  [hear A / B]', fontsize=6.5, color=TXT)
        a.text(0.05, 31.0, 'audio: simultaneous octave, cannot tell (see transcription research §5)', fontsize=6.3, color=MUTED)
fig.suptitle('F13. Showing doubt: coarse, regional and tied to an action', x=0.01, ha='left', fontsize=10)
save(fig, 'F13_uncertainty')

# ---------- F14 clutter ----------
fig, (a0, a1) = plt.subplots(1, 2, figsize=(11, 4.2))
for a, every in ((a0, True), (a1, False)):
    roll_axes(a, 16, 28, 26, 84); draw_notes(a, IMP, alpha=0.8)
    if every:
        a.set_title('Every overlay at once', fontsize=9, loc='left')
        for lo, hi, t, ov in D.close_low_pairs(IMP):
            if 16 <= t < 28: a.plot([t + ov / 2] * 2, [lo['pitch'], hi['pitch']], color='#f59e0b', lw=2)
        for a_, b_, iv in D.partial_relations(IMP):
            if 16 <= a_['start'] < 28: a.annotate('', (b_['start'], b_['pitch']), (a_['start'], a_['pitch']), arrowprops=dict(arrowstyle='->', color=MARK))
        for x, d in D.onset_dev(IMP):
            if 16 <= x['start'] < 28: a.text(x['start'], x['pitch'] - 1.2, f'{d * 500:+.0f}', fontsize=5, color=MUTED)
        for x, b, w, cl in D.rare_pc(IMP):
            if 16 <= x['start'] < 28: a.plot(x['start'], x['pitch'] + 1, marker='v', color=MARK)
        for x in IMP:
            if 16 <= x['start'] < 28: a.text(x['start'], x['pitch'] + 0.5, pname(x['pitch']), fontsize=4.5, color=TXT)
        a.add_patch(Rectangle((16, 26), 12, 34, fc='#f59e0b', alpha=0.06))
    else:
        a.set_title('One lens, scoped to the region under question', fontsize=9, loc='left')
        a.add_patch(Rectangle((20, 26), 4, 33.5, fc='#f59e0b', alpha=0.06, ec='#f59e0b', lw=0.6, ls='--'))
        for lo, hi, t, ov in D.close_low_pairs(IMP):
            if 20 <= t < 24: a.plot([t + ov / 2] * 2, [lo['pitch'], hi['pitch']], color='#f59e0b', lw=2)
        a.text(20.1, 61, 'Mud lens · bar 6', fontsize=7, color='#fcd34d')
fig.suptitle('F14. Clutter: the same facts, all at once versus one at a time where asked', x=0.01, ha='left', fontsize=10)
save(fig, 'F14_clutter')

# ---------- F15 pitch-class colour ----------
fig, (a0, a1) = plt.subplots(1, 2, figsize=(11, 3.8))
cmap = plt.get_cmap('hsv')
fifths_pos = {pc: (pc * 7) % 12 for pc in range(12)}
for a, mode in ((a0, 'owner'), (a1, 'pc')):
    roll_axes(a, 16, 28, 26, 84)
    if mode == 'owner':
        a.set_title('Owner hue (bass, accompaniment, melody assigned)', fontsize=9, loc='left')
        draw_notes(a, IMP, color_fn=lambda x: OWN.get(x['part'], UNASSIGNED))
    else:
        a.set_title('Pitch-class hue (circle of fifths), held as a lens', fontsize=9, loc='left')
        draw_notes(a, IMP, color_fn=lambda x: cmap(fifths_pos[x['pitch'] % 12] / 12.0))
fig.suptitle('F15. Two meanings competing for one channel: hue cannot show ownership and pitch class at the same time', x=0.01, ha='left', fontsize=10)
save(fig, 'F15_pitchclass_vs_owner')

# ---------- results: what each diagnostic located ----------
errs = [x for x in IMP if x['err']]
def flagged_ids():
    f = {}
    for lo, hi, t, ov in D.close_low_pairs(IMP):
        for z in (lo, hi): f.setdefault(z['id'], set()).add('low spacing')
    dup, held = D.overlaps(IMP)
    for a, b, t, ov in dup:
        for z in (a, b): f.setdefault(z['id'], set()).add('duplicate')
    for a, b, t, ov in held: f.setdefault(a['id'], set()).add('held-over')
    for a, b, iv in D.partial_relations(IMP): f.setdefault(b['id'], set()).add('partial relation')
    for x, b, w, cl in D.rare_pc(IMP): f.setdefault(x['id'], set()).add('rare clashing pitch class')
    for x, own, octv in sup:
        if own < -20: f.setdefault(x['id'], set()).add('weak audio support')
    for x, d in D.onset_dev(IMP):
        if abs(d) > 0.1: f.setdefault(x['id'], set()).add('off-grid onset')
    return f
F = flagged_ids()
rows = []
for x in sorted(IMP, key=lambda z: z['start']):
    if x['err'] or x['id'] in F or x['tag']:
        rows.append(dict(id=x['id'], bar=int((x['start'] + 0.15) // 4) + 1, pitch=pname(x['pitch']),
                         truth=x['err'] or (x['tag'] or 'correct'), flags=sorted(F.get(x['id'], []))))
json.dump(rows, open(os.path.join(RES, 'diagnostic_check.json'), 'w'), indent=1)
with open(os.path.join(RES, 'diagnostic_check.md'), 'w') as fh:
    fh.write('# What each computed fact pointed at, in the synthetic example\n\n')
    fh.write('Illustration only: one invented 8-bar example with errors placed by hand. Not an evaluation.\n\n')
    fh.write('| Note | Bar | Pitch | What it really is | Facts that pointed at it |\n|---|---|---|---|---|\n')
    for r in rows:
        fh.write(f"| {r['id']} | {r['bar']} | {r['pitch']} | {r['truth']} | {', '.join(r['flags']) or '(none)'} |\n")
    missed = [r for r in rows if r['truth'] not in ('correct', 'written doubling', 'chromatic neighbour') and not r['flags']]
    fp = [r for r in rows if r['truth'] in ('correct', 'written doubling', 'chromatic neighbour') and r['flags']]
    fh.write(f"\nPlaced errors: {sum(1 for r in rows if r['truth'] not in ('correct','written doubling','chromatic neighbour'))} notes "
             f"(plus one missing melody note, which only the audio residual shows). Errors with no fact pointing at them: {len(missed)}. "
             f"Correct notes that some fact pointed at: {len(fp)}.\n")
print('done', len(rows), 'rows')

# =====================================================================
# Interface concepts (annotated mock-ups built from the same example)
# =====================================================================
def panel(fig, rect, title=None):
    ax = fig.add_axes(rect); ax.set_facecolor('#0f172a')
    for s in ax.spines.values(): s.set_color(BAR)
    ax.set_xticks([]); ax.set_yticks([])
    if title: ax.text(0.01, 0.97, title, transform=ax.transAxes, fontsize=7.5, color=MUTED, va='top')
    return ax

def lanes(ax, t0, t1):
    """Diagnosis lanes: each a separate row of region marks, aligned to bars."""
    ax.set_xlim(t0, t1); ax.set_ylim(0, 6)
    names = ['low-register density', 'close low spacing', 'held-over / duplicate', 'rare clashing pitch class', 'audio disagreement', 'reviewed']
    for i, nm in enumerate(names):
        y = 5 - i
        ax.axhline(y, color=GRID, lw=0.5)
        ax.text(t0 - 0.2, y + 0.5, nm, ha='right', va='center', fontsize=6.5, color=MUTED)
    lowd = (M[0] + M[1]); thr = np.percentile(lowd, 75)
    for j, t in enumerate(TS):
        if lowd[j] > thr: ax.add_patch(Rectangle((t, 5.15), TS[1] - TS[0], 0.7, fc='#f59e0b', alpha=min(1, lowd[j] / 4), lw=0))
    for lo, hi, t, ov in D.close_low_pairs(IMP): ax.add_patch(Rectangle((t, 4.15), ov, 0.7, fc='#f59e0b', alpha=0.7, lw=0))
    dup, held = D.overlaps(IMP)
    for a, b, t, ov in held + dup: ax.add_patch(Rectangle((t, 3.15), ov, 0.7, fc=MARK, alpha=0.6, lw=0))
    for x, b, w, cl in D.rare_pc(IMP): ax.add_patch(Rectangle((x['start'], 2.15), max(0.25, x['dur']), 0.7, fc=MARK, alpha=0.8, lw=0))
    for x, own, octv in sup:
        if own < -20: ax.add_patch(Rectangle((x['start'], 1.15), x['dur'], 0.7, fc='#f43f5e', alpha=0.8, lw=0))
    ax.add_patch(Rectangle((0, 0.15), 8, 0.7, fc='#64748b', alpha=0.8, lw=0)); ax.text(8.2, 0.5, 'bars 1-2 reviewed', fontsize=6, va='center', color=MUTED)
    for b in range(int(t0), int(t1) + 1, 4): ax.axvline(b, color=BAR, lw=0.8)
    ax.set_xticks([4 * b for b in range(8)]); ax.set_xticklabels([f'bar {b + 1}' for b in range(8)], fontsize=6.5)

# ---- Concept A: diagnose overview ----
fig = plt.figure(figsize=(13, 7.6))
fig.text(0.01, 0.975, 'Concept A. "Where is it?" A diagnosis overview: computed facts as aligned lanes, the roll beneath, an inspector that states facts',
         fontsize=11, color=TXT)
ov = panel(fig, [0.17, 0.70, 0.62, 0.24]); lanes(ov, 0, 32)
ov.add_patch(Rectangle((20, 0), 4, 6, fc='none', ec='#fde68a', lw=1.5))
rl = panel(fig, [0.17, 0.12, 0.62, 0.52]); roll_axes(rl, 16, 28, 26, 84); draw_notes(rl, IMP)
rl.add_patch(Rectangle((20, 26), 4, 58, fc='#fde68a', alpha=0.05, ec='#fde68a', ls='--', lw=0.8))
ins = panel(fig, [0.80, 0.12, 0.19, 0.82], 'INSPECTOR · bar 6 (focused region)')
ins.text(0.04, 0.90, 'Facts here\n\n• 9 notes start below C3; piece\n  median per bar is 3.\n• 6 simultaneous pairs below C4\n  closer than one critical band.\n• Same pitch twice: E2 (beat 3).\n• 5 notes have little energy at\n  their own pitch in the recording;\n  energy sits an octave higher.\n\nNot shown as fact\n\n• Which part is at fault.\n• Whether the voicing was written.\n\nActions\n[hold A] hear bar 6\n[hold Q] hear bar 6 without notes\n          below C3\n[L] open the mud lens here\n[G] compare with recording\n[M] mark region reviewed',
         transform=ins.transAxes, fontsize=7.2, color=TXT, va='top', linespacing=1.35)
lb = panel(fig, [0.17, 0.03, 0.62, 0.06]); lb.text(0.01, 0.5, 'LISTEN  ▸ region bar 6   mix: imported ◂━━━●━━▸ recording   loop on   speed 75%', transform=lb.transAxes, fontsize=7.5, va='center', color=TXT)
for k, (x, y_) in enumerate([(0.03, 0.82), (0.47, 0.955), (0.03, 0.40), (0.795, 0.955), (0.03, 0.06)], 1):
    fig.text(x, y_, str(k), fontsize=9, color='#0b1120', bbox=dict(boxstyle='circle,pad=0.2', fc='#fde68a', ec='none'))
save(fig, 'A_diagnose_overview', CON, svg=True)

# ---- Concept B: mud lens ----
fig = plt.figure(figsize=(13, 7.0))
fig.text(0.01, 0.975, 'Concept B. The mud lens: held (or toggled) over a region; register bands, critical-band brackets, held-over hatching, and a register-split audition',
         fontsize=11, color=TXT)
rl = panel(fig, [0.05, 0.25, 0.70, 0.68]); roll_axes(rl, 16, 28, 26, 66); draw_notes(rl, IMP, alpha=0.85)
for lo_, hi_, a_ in ((26, 36, 0.10), (36, 48, 0.07), (48, 60, 0.04)):
    rl.axhspan(lo_, hi_, color='#f59e0b', alpha=a_, zorder=0.7)
for lo, hi, t, ov_ in D.close_low_pairs(IMP):
    if 16 <= t < 28:
        x = t + ov_ / 2; rl.plot([x, x], [lo['pitch'], hi['pitch']], color='#f59e0b', lw=2.4, zorder=6)
dup, held = D.overlaps(IMP)
for a, b, t, ov_ in held:
    if 16 <= t < 28: rl.add_patch(Rectangle((t, a['pitch'] - 0.4), ov_, 0.8, fc='none', ec=MARK, lw=0, hatch='////', zorder=6))
rl.axhline(48, color='#fcd34d', lw=1.2, ls='--', zorder=7); rl.text(16.1, 48.6, 'split point (drag) · C3', fontsize=7, color='#fcd34d')
side = panel(fig, [0.765, 0.25, 0.22, 0.68], 'LENS · counts in view')
side.text(0.05, 0.88, 'Below C3:  notes sounding at once\n  median 1 · max 3 (bar 6)\n\nPairs closer than a critical band:\n  bar 6: 4   bar 5: 2   bar 7: 1\n\nHeld over a later low note:\n  bar 6: 2 (1.0 beat total)\n\nRegister split audition\n  [hold 1]  below split only\n  [hold 2]  above split only\n  [hold 3]  all, below split -12 dB\n\nThe lens draws spacing and counts.\nIt does not say which note to fix.',
          transform=side.transAxes, fontsize=7.3, color=TXT, va='top', linespacing=1.4)
st = panel(fig, [0.05, 0.05, 0.70, 0.14], 'notes below C3 at once (imported vs after correction)')
st.set_xlim(16, 28); st.step(TS, M[0] + M[1], where='post', color='#f59e0b'); st.step(TS, Mg[0] + Mg[1], where='post', color=MARK, ls='--', lw=0.8)
st.set_ylim(-0.2, 4)
save(fig, 'B_mud_lens', CON, svg=True)

# ---- Concept C: chord membership inspector ----
fig = plt.figure(figsize=(13, 6.8))
fig.text(0.01, 0.975, 'Concept C. "Which note makes this chord sound wrong?" Chord-span inspector with pitch-class clock and leave-one-out audition',
         fontsize=11, color=TXT)
rl = panel(fig, [0.05, 0.08, 0.55, 0.84]); roll_axes(rl, 24, 28, 26, 84); draw_notes(rl, IMP, label=True)
rl.add_patch(Rectangle((24.35, 26), 0.5, 58, fc='#e2e8f0', alpha=0.06, ec='#e2e8f0', lw=0.8, ls='--'))
rl.text(24.37, 82, 'span: notes sounding at\nbar 7, beat 1½', fontsize=6.5, color=MUTED, va='top')
clk = fig.add_axes([0.62, 0.45, 0.17, 0.45], projection='polar'); clk.set_facecolor('#0f172a')
span = [x for x in IMP if x['start'] <= 24.55 < x['start'] + x['dur']]
for pc in range(12):
    ang = 2 * np.pi * ((pc * 7) % 12) / 12
    present = [x for x in span if x['pitch'] % 12 == pc]
    clk.bar(ang, 1.0 if present else 0.12, width=0.45, color=MARK if pc == 6 else ('#94a3b8' if present else '#1e293b'), alpha=0.9)
    clk.text(ang, 1.25, NAMES[pc], ha='center', va='center', fontsize=7, color=TXT)
clk.set_yticks([]); clk.set_xticks([]); clk.set_ylim(0, 1.4); clk.spines['polar'].set_color(BAR)
fig.text(0.62, 0.42, 'Pitch classes in the span, circle of fifths.\nD, F#, F: F# and F sit a semitone apart.', fontsize=7.5, color=TXT, va='top')
ins = panel(fig, [0.80, 0.08, 0.19, 0.84], 'SPAN · bar 7, beat 1½')
ins.text(0.04, 0.90, 'Notes in span, low to high\n\n D2  bass (assigned)\n F#3 unassigned  ◂ rare in bar,\n      semitone from F5\n F5  melody (assigned)\n\nAsserted chord: Dm (you set it)\nF# is outside the asserted chord.\n\nHear\n[hold A] span\n[Alt+click note] span without it\n[↑/↓] try the note a step up/down\n\nRecording at F#3: weak\nRecording at F3: strong',
         transform=ins.transAxes, fontsize=7.2, color=TXT, va='top', linespacing=1.35)
save(fig, 'C_chord_span_inspector', CON, svg=True)

# ---- Concept D: audio check ----
fig = plt.figure(figsize=(13, 7.2))
fig.text(0.01, 0.975, 'Concept D. "Is this note in the recording?" Spectrogram under the roll, the note\'s partial comb, and a relation panel for overtone candidates',
         fontsize=11, color=TXT)
sp = panel(fig, [0.05, 0.08, 0.66, 0.84])
sp.imshow(S, aspect='auto', origin='lower', extent=[T[0], T[-1], P[0] - 1 / 6, P[-1] + 1 / 6], cmap='Greys_r', vmin=-60, vmax=0, interpolation='nearest')
sp.set_xlim(-0.7, 6); sp.set_ylim(26, 84)
cs_ = [p for p in range(26, 84) if p % 12 == 0]; sp.set_yticks(cs_); sp.set_yticklabels([pname(p) for p in cs_], fontsize=7)
for x in IMP:
    if x['start'] < 6: sp.add_patch(Rectangle((x['start'], x['pitch'] - 0.45), x['dur'], 0.9, fc='none', ec='#38bdf8', lw=0.8))
sel = next(x for x in IMP if x['err'] == 'ghost (2nd partial of C2)' and x['start'] < 1)
base = next(x for x in IMP if x['pitch'] == 36 and x['start'] < 0.2)
sp.add_patch(Rectangle((sel['start'], sel['pitch'] - 0.55), sel['dur'], 1.1, fc='none', ec=MARK, lw=2))
for k in range(1, 9):
    pk = base['pitch'] + 12 * np.log2(k)
    sp.plot([base['start'] - 0.25, base['start'] - 0.05], [pk, pk], color='#fde047', lw=2)
    sp.text(base['start'] - 0.3, pk, str(k), fontsize=6.5, color='#fde047', ha='right', va='center')
sp.text(0.02, 0.02, 'Comb: partials 1-8 of the C2 below (yellow). The selected C3 sits on partial 2.', transform=sp.transAxes, fontsize=7, color=TXT)
ins = panel(fig, [0.73, 0.08, 0.26, 0.84], 'SELECTED · C3, bar 1 beat 1, vel 32')
ins.text(0.04, 0.90, 'Relations\n• Starts with C2 (vel 90), an octave\n  below: C3 is C2\'s 2nd partial.\n• Starts with G3 (vel 26): C2\'s 3rd partial.\n\nRecording\n• Energy at C3: present (-6 dB),\n  but C2 puts energy there too.\n• No separate attack at C3.\n\nReading: can\'t tell from the audio.\n(A simultaneous quiet octave is the\nhard case: AUC ≤ 0.72 in the\ntranscription research.)\n\n[hold A] hear C2 with C3\n[hold Q] hear C2 without C3\n[G] recording at this spot, slowed\n[Del] remove  ·  [K] keep and lock',
         transform=ins.transAxes, fontsize=7.2, color=TXT, va='top', linespacing=1.35)
save(fig, 'D_audio_check', CON, svg=True)

# ---- Concept E: correspondence stack ----
fig = plt.figure(figsize=(13, 6.4))
fig.text(0.01, 0.975, 'Concept E. "Is this passage the same as the earlier one?" Occurrences stacked on one aligned grid; differences listed, not judged',
         fontsize=11, color=TXT)
occ = [(0, 'bars 1-2 (seed, confirmed)'), (16, 'bars 5-6')]
for i, (t0, nm) in enumerate(occ):
    ax = panel(fig, [0.05, 0.53 - i * 0.44, 0.60, 0.38], nm); roll_axes(ax, 0, 8, 26, 80)
    ns = [dict(x, start=x['start'] - t0) for x in IMP if t0 - 0.2 <= x['start'] < t0 + 7.8]
    draw_notes(ax, ns, color_fn=lambda x: OWN['mel'] if x['pitch'] >= 70 else UNASSIGNED, alpha=0.85)
    ax.set_xticks([0, 4, 8]); ax.set_xticklabels(['first bar', 'second bar', ''], fontsize=6.5)
    if i == 1:
        ax.add_patch(Rectangle((1.0, 76 - 0.5), 0.95, 1.0, fc='none', ec=MARK, ls=':', lw=1.3))
        ax.add_patch(Rectangle((4, 26), 4, 22, fc='#f59e0b', alpha=0.08, ec='#f59e0b', ls='--', lw=0.8))
        ax.text(4.1, 46, 'accompaniment an octave lower than in bars 1-2', fontsize=6.8, color='#fcd34d')
ins = panel(fig, [0.67, 0.09, 0.32, 0.82], 'DIFFERENCES · bars 5-6 against the seed')
ins.text(0.04, 0.90, '1  Melody: seed note 2 (E5, beat 2)\n   has no counterpart.\n   Recording: lasting E5 energy there.\n\n2  Accompaniment bar 6: same shape,\n   12 semitones lower than bar 2.\n   Recording: energy an octave higher.\n\n3  Onsets: within 30 ms throughout.\n\nEach difference: [Space] hear seed\nthen this occurrence · [X] make this\nlike the seed · [R] keep as written\n(remembered, not offered again)\n\nA difference is not an error.\nRepeats are good at saying where\nto look, poor at saying what is wrong.',
         transform=ins.transAxes, fontsize=7.3, color=TXT, va='top', linespacing=1.35)
save(fig, 'E_correspondence_stack', CON, svg=True)

# ---- Concept F: before/after review ----
fig = plt.figure(figsize=(13, 6.8))
fig.text(0.01, 0.975, 'Concept F. "What did I change, and does it sound better?" Change overlay, change list, and hold-to-compare',
         fontsize=11, color=TXT)
ax = panel(fig, [0.05, 0.25, 0.64, 0.68]); roll_axes(ax, 16, 32, 26, 84)
draw_notes(ax, [x for x in COR if x['change'] == ''], alpha=0.3)
for x in COR:
    ch = x['change']; o = next((z for z in IMP if z['id'] == x['id']), None)
    if not ch or x['start'] < 15.8: continue
    if ch == 'removed':
        ax.add_patch(Rectangle((o['start'], o['pitch'] - 0.4), o['dur'], 0.8, fc='none', ec=MARK, ls=':', lw=1.0))
    elif ch.startswith('moved') or ch == 'added':
        if o: ax.add_patch(Rectangle((o['start'], o['pitch'] - 0.4), o['dur'], 0.8, fc='none', ec=MARK, ls=':', lw=0.8))
        draw_notes(ax, [x], alpha=0.95, ec=MARK, lw=0.9, z=6)
rows = panel(fig, [0.71, 0.25, 0.28, 0.68], 'CHANGES · bars 5-8 (newest first)')
rows.text(0.04, 0.90, '▸ bar 6  +E5 added (melody)        by you\n  bar 7  F#3 → F3 ×2                  by you\n  bar 6  accomp. 8 notes +12          by you\n  bar 5  C3 removed (overtone)        by you\n\nEach row: [Enter] jump · [C] hold original\n[Backspace] revert this change only\n\nProposals (not yet applied) would\nappear hollow in their own section,\nnever mixed with these.',
          transform=rows.transAxes, fontsize=7.3, color=TXT, va='top', linespacing=1.4)
st = panel(fig, [0.05, 0.05, 0.64, 0.14], 'notes below C3 at once: original (amber) vs current (white)')
st.set_xlim(16, 32); st.step(TS, M[0] + M[1], where='post', color='#f59e0b'); st.step(TS, Mg[0] + Mg[1], where='post', color=MARK, lw=0.9)
st.set_ylim(-0.2, 4)
save(fig, 'F_before_after', CON, svg=True)
print('concepts done')
