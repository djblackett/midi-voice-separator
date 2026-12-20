"""Figure for Experiment H: AUC vs level of the upper note, per interval and delay."""
import json, os, sys
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trlib as T
D = os.path.join(T.ROOT, "results", "harmonic")
rows = json.load(open(os.path.join(D, "auc_table.json")))
dets = [("bp", "Basic Pitch"), ("nmf_gen", "NMF generic"), ("nmf_adapt", "NMF adapted"), ("nmf_orac", "NMF oracle"), ("onset", "onset flux"), ("combo", "adapted+onset")]
fig, axes = plt.subplots(3, 3, figsize=(12, 10), sharey=True)
for i, d in enumerate([12, 19, 24]):
    for j, delay in enumerate([0, 30, 200]):
        ax = axes[i, j]
        sub = sorted([r for r in rows if r["interval"] == d and r["delay_ms"] == delay], key=lambda r: r["level_db"])
        for key, name in dets:
            ax.plot([r["level_db"] for r in sub], [r["auc_" + key] for r in sub], marker="o", label=name)
        ax.set_title(f"+{d} semitones, upper note {delay} ms later")
        ax.set_ylim(0.4, 1.02); ax.axhline(0.5, color="grey", lw=0.5)
        if i == 2: ax.set_xlabel("upper note level relative to base (dB)")
        if j == 0: ax.set_ylabel("AUC (upper note present?)")
axes[0, 0].legend(fontsize=8)
plt.tight_layout(); plt.savefig(os.path.join(D, "auc_harmonic.png"), dpi=110)
with open(os.path.join(D, "auc_table.csv"), "w") as f:
    keys = list(rows[0].keys()); f.write(",".join(keys) + "\n")
    for r in rows: f.write(",".join(str(r[k]) for k in keys) + "\n")
print("ok")
