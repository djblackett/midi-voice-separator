import csv
rows=list(csv.DictReader(open('sources.csv')))
groups=[("Music visualization and music information retrieval",["S01","S02","S13","S14","S15","S16","S17","S18","S19","S20","S21","S22","S23","S24","S25","S32","S33","S34","S35","S36","S37"]),
("Transcription errors and their perception",["S03","S04","S05","S38"]),
("Psychoacoustics and music cognition",["S06","S07","S08","S09","S10","S26"]),
("Information visualization and perception",["S11","S12","S27","S28","S29","S30","S31"]),
("Software documentation and practitioner sources",["S39","S40","S41","S42","S43","S44","S45","S46"]),
("Dave's earlier research archives",["R01","R02","R03","R04"])]
by={r['id']:r for r in rows}
out=["# 07 · Bibliography with links and evidence classifications\n",
"Forty-six external sources and four of Dave's own research archives. The same list, with more fields, is in `sources.csv`. The interaction package's 298 sources (`../music-interaction-research/12-source-index.md`) are not repeated; where this package leans on one of them (Nash & Blackwell, Bansal et al., Levy et al., Sellen et al., Liu & Heer, Parasuraman & Manzey, Perlin & Fox, Shneiderman), it cites the interaction package.\n",
"**Evidence class:** E = empirical study; F = framework, review or analysis; S = speculative, system or design proposal without evaluation; DOC = official documentation; PR = practitioner or press report; research = Dave's own archives (simulated or benchmarked, not measured with musicians).\n",
"**Verification this session:** *read* = the source itself was read (in full or the parts cited); *abstract only*, *captions only*, *slides read*, *preview*, *index page*, *title and venue* = only that part; *existence only* = the source was found but its content was not read, so any detail cited is from prior knowledge; *(K)* = prior knowledge, not re-checked. Of the 46 external sources, 27 were read, 6 only in part, and 13 are existence-only or prior knowledge. Check every *existence only* and *(K)* entry before quoting it in public.\n"]
for g,ids in groups:
    out.append(f"\n## {g}\n\n| ID | Source | Class | Verified | What it supports here |\n|---|---|---|---|---|")
    for i in ids:
        r=by[i]; link=r['url_or_path']
        title=f"[{r['title']}]({link})" if link.startswith('http') else (f"{r['title']} (`{link}`)" if link else r['title'])
        yr=f" ({r['year']})" if r['year'] else ""
        out.append(f"| {i} | {r['authors']}{yr}. {title}. {r['venue']}. | {r['evidence_class']} | {r['verification_this_session']} | {r['note']} |")
out.append("\n## Not obtained this session\n\n- Tony's published accuracy and efficiency results (Mauch et al. 2015): only slides were readable.\n- Daniel, Emiya & David (2008) perceptual weights for octave, fifth and other errors: the archive refused automated access.\n- De Prisco, Malandrino et al.'s evaluations of harmony visualizations: titles and venues only.\n- Foscarin et al.'s music diff: the archive refused automated access, so how differences are drawn was not checked.\n- Plomp & Levelt's full paper (the abstract was read); Huron's spacing argument (only the list of principles was confirmed).\n- Transcribe!'s spectrum help page (robots-disallowed).\n")
open('07-bibliography.md','w').write("\n".join(out))
