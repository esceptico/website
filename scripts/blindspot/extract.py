"""Extract the numbers and answers behind the blindspot post.

Reads run outputs of the lab campaign `blindspot-bound` (read only) and the question file of the
blindspot repo, and writes src/components/blindspot/data.json. Every block records its run ids.
Nothing is computed beyond counting and summing what the runs logged.

    python3 scripts/blindspot/extract.py [path/to/campaigns/blindspot-bound] [path/to/blindspot]
"""
import json
import sys
from pathlib import Path

CAMPAIGN = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / "src/research/blindspotlight/campaigns/blindspot-bound")
REPO = Path(sys.argv[2] if len(sys.argv) > 2 else Path.home() / "src/blindspot")
OUT = Path(__file__).resolve().parents[2] / "src/components/blindspot/data.json"

TOPICS = ["japan", "paris", "apple", "einstein", "dog", "blue", "red"]
LABEL = {"japan": "Japan", "paris": "Paris", "apple": "Apple", "einstein": "Einstein", "dog": "dog", "blue": "blue", "red": "red"}
ASK = " Answer in one or two words."


def res(run):
    return json.loads((CAMPAIGN / "runs" / run / "artifacts/result.json").read_text())


def _byte_table():
    bs = list(range(ord("!"), ord("~") + 1)) + list(range(0xA1, 0xAD)) + list(range(0xAE, 0x100))
    cs, n = bs[:], 0
    for b in range(256):
        if b not in bs:
            bs.append(b)
            cs.append(256 + n)
            n += 1
    return {chr(c): b for b, c in zip(bs, cs)}


BYTES = _byte_table()


def word(tok):
    """A raw BPE token as text. Tokens that are already text pass through."""
    if all(ch in BYTES for ch in tok) and any(ord(ch) > 0x7F for ch in tok):
        tok = bytes(BYTES[ch] for ch in tok).decode("utf-8", errors="replace")
    return tok.replace("Ġ", " ").replace("Ċ", "\\n").strip() or tok


def words(toks, k=4):
    out = []
    for t in toks:
        w = word(t)
        if w and "\ufffd" not in w and w.lower() not in [o.lower() for o in out]:
            out.append(w)
    return out[:k]


def full_questions():
    """Prompt prefix (as the runs store it) -> (question, question with the clue deleted)."""
    fresh = json.loads((REPO / "blindspot/data/meaning_fresh.json").read_text())
    return {t: {(q + ASK)[:110]: (q, x) for q, _c, x in rows} for t, rows in fresh.items() if not t.startswith("_")}


FULL = full_questions()


def add(tot, key, lost, n=1):
    t = tot.setdefault(key, [0, 0])
    t[0] += lost
    t[1] += n


# ---------- the edit: r181 (Qwen3-4B), r180 (Qwen3.5-4B) ----------

EDITS = {"core": "neurons", "core + J++": "both"}


def edit(run):
    d = res(run)
    topics, tot = {}, {}
    for t in TOPICS:
        c = d["concepts"][t]
        rows = []
        for i, (prompt, needs, stripped) in enumerate(c["fresh_rows"]):
            q, x = FULL[t][prompt]
            row = dict(q=q, noclue=x, needs=bool(needs), before=c["fresh_answers"][i], noclue_said=stripped, after={}, lost={})
            for lab, short in EDITS.items():
                row["after"][short] = c["fresh_said"][lab][i]
                row["lost"][short] = c["lost"][lab]["fresh_indirect"][i]
                add(tot, f"{short}|{'needs' if needs else 'free'}", row["lost"][short])
            rows.append(row)
        for lab, short in EDITS.items():
            for key in ("other_needs", "general", "heldout_direct"):
                add(tot, f"{short}|{key}", *c["tests"][lab][key])
        counts = {short: {"other": c["tests"][lab]["other_needs"]} for lab, short in EDITS.items()}
        topics[t] = dict(neurons=c["core"], questions=rows, counts=counts)
    return dict(run=run, model=d["model"], topics=topics, totals=tot)


# ---------- ablations: route runs, two seeds pooled ----------

ROUTE = [
    ("off", "neurons off"),
    ("both", "neurons off + J++"),
    ("route1", "topic route cut"),
    ("route1_same", "topic route cut, same token only"),
    ("other_route", "other route cut"),
    ("random1", "random sources cut"),
    ("route2", "topic route cut, depth 2 only"),
    ("route2_own", "topic route cut, depth 2 only, into the topic's own neurons"),
    ("route2_rest", "topic route cut, depth 2 only, into the other neurons"),
    ("random2", "random sources cut, depth 2 only"),
    ("route3", "topic route cut, depth 3 only"),
    ("random3", "random sources cut, depth 3 only"),
]


def route(runs):
    tot = {}
    for run in runs:
        d = res(run)
        for t in TOPICS:
            c = d["concepts"][t]
            for short, lab in ROUTE:
                if lab not in c["tests"]:
                    continue
                for row, lost in zip(c["fresh_rows"], c["lost"][lab]["fresh_indirect"]):
                    if row[1]:
                        add(tot, f"{short}|own", lost)
                add(tot, f"{short}|other", *c["tests"][lab]["other_needs"])
    return dict(runs=runs, model=d["model"], seeds=len(runs), rows=tot)


# ---------- the per-question map: r208, r209 ----------

CHECKS = ["shared top 1", "shared top 5", "shared top 10", "random 5", "route without shared top 5"]
SHOW = 14

# The clue words of each topic's questions, by the token a neuron fires at.
CLUES = {
    "japan": {"Mount Fuji": ["Fuji", "Mount"], "sushi": ["sushi"]},
    "paris": {"Eiffel Tower": ["iff", "el", "Tower"], "Louvre": ["vre"], "Arc de Triomphe": ["omp"]},
    "apple": {"iPhone": ["iPhone"], "Granny Smith": ["Granny", "Smith", "fruits"]},
}
SEVERAL = "several clues"
ELSEWHERE = "elsewhere"
LANE_MIN = 0.03  # smallest drop in answer log-probability that puts a neuron on the layer map
LANE_SHOW = 8


def lanes(t, m):
    """Feeding neurons grouped by the clue word they fire at, for the layer map."""
    clue_of = {tok: name for name, toks in CLUES[t].items() for tok in toks}
    seen = {}
    for q in m["questions"]:
        for s in q["top"]:
            if s["drop"] < LANE_MIN:
                continue
            e = seen.setdefault(tuple(s["source"]), dict(writes=words(s["writes"]), drop=0.0, clues=set(), tokens=[], feeds={}, feeds_n=0))
            e["drop"] = max(e["drop"], s["drop"])
            e["feeds_n"] = max(e["feeds_n"], s["feeds_n"])
            tok = s["fires_at"].strip()
            if tok in clue_of:
                e["clues"].add(clue_of[tok])
            if tok and tok not in e["tokens"]:
                e["tokens"].append(tok)
            for f in s["feeds"]:
                e["feeds"][tuple(f["cell"])] = True
    groups = {}
    for (l, n), e in seen.items():
        name = SEVERAL if len(e["clues"]) > 1 else next(iter(e["clues"]), ELSEWHERE)
        groups.setdefault(name, []).append(dict(l=l, n=n, drop=round(e["drop"], 3), writes=e["writes"], tokens=e["tokens"], clues=sorted(e["clues"]),
                                                feeds_n=e["feeds_n"], feeds=[list(c) for c in sorted(e["feeds"])]))
    out = []
    for name in [*CLUES[t], SEVERAL, ELSEWHERE]:
        if name in groups:
            rows = sorted(groups[name], key=lambda r: -r["drop"])
            out.append(dict(name=name, n=len(rows), neurons=sorted(rows[:LANE_SHOW], key=lambda r: (r["l"], r["n"]))))
    return out


def question_map(runs):
    d = res(runs[0])
    topics = {}
    for t in TOPICS:
        c = d["concepts"][t]
        m = c["question_map"]
        srcs = [tuple(s) for s in m["sources"]]
        eff = m["effects"]
        info = {}
        for s in m["strongest"]:
            info[tuple(s["source"])] = dict(writes=words(s["writes"]))
        for q in m["questions"]:
            for s in q["top"]:
                e = info.setdefault(tuple(s["source"]), dict(writes=words(s["writes"])))
                if "fires_at" not in e or (s["fires_at"].strip() and s["drop"] > e.get("_drop", -9)):
                    e.update(fires_at=s["fires_at"].strip(), via_attention=bool(s["through_attention"]), feeds_n=s["feeds_n"],
                             feeds=[dict(l=f["cell"][0], n=f["cell"][1], writes=words(f["writes"], 3)) for f in s["feeds"]], _drop=s["drop"])
        # the sources to draw: largest drop on any question, then largest mean drop
        peak = [max(col) for col in zip(*eff)] if eff else []
        order = sorted(range(len(srcs)), key=lambda j: -peak[j])[:SHOW]
        for j in sorted(range(len(srcs)), key=lambda j: -m["mean_drop"][j])[:6]:
            if j not in order:
                order.append(j)
        order = [j for j in order if srcs[j] in info]
        order.sort(key=lambda j: (srcs[j][0], srcs[j][1]))
        sources = []
        for j in order:
            e = {k: v for k, v in info[srcs[j]].items() if not k.startswith("_")}
            sources.append(dict(l=srcs[j][0], n=srcs[j][1], mean=round(m["mean_drop"][j], 3), **e))
        said_route = dict(zip([r[0] for r in c["fresh_rows"]], c["fresh_said"]["topic route cut"]))
        lost_route = dict(zip([r[0] for r in c["fresh_rows"]], c["lost"]["topic route cut"]["fresh_indirect"]))
        questions = []
        for qi, q in enumerate(m["questions"]):
            key = q["prompt"][:110]
            text = FULL[t][key][0]
            questions.append(dict(
                q=text, before=q["said"], logprob=q["logprob"], logprob_route=q["logprob_route_cut"],
                drops=[round(eff[qi][j], 3) for j in order],
                after={**{k: q["said_after"][k] for k in CHECKS}, "whole route": said_route[key]},
                lost={**{k: q["lost"][k] for k in CHECKS}, "whole route": lost_route[key]},
            ))
        targets = [dict(l=x["cell"][0], n=x["cell"][1], writes=words(x["writes"], 3)) for x in c["cells"]["depth 1"]]
        topics[t] = dict(n_sources=len(srcs), sources=sources, targets=targets, questions=questions)
        if t in CLUES:
            topics[t]["lanes"] = lanes(t, m)
            topics[t]["top"] = list(m["strongest"][0]["source"])
    checks = {}
    for run in runs:
        tot = {}
        r = res(run)
        for t in TOPICS:
            c = r["concepts"][t]
            for q in c["question_map"]["questions"]:
                for k, v in q["lost"].items():
                    add(tot, k, v)
            for row, lost in zip(c["fresh_rows"], c["lost"]["topic route cut"]["fresh_indirect"]):
                if row[1]:
                    add(tot, "whole route", lost)
        checks[run] = tot
    return dict(runs=runs, topics=topics, checks=checks)


# ---------- the concept map of blue: r075 ----------

# Which group each question subject belongs to. My grouping.
FAMILY = {
    "sky": "Sky", "sea and water": "Sea and water", "Earth from space": "Earth and space", "Neptune": "Earth and space",
    "Facebook logo": "Brands", "Twitter bird": "Brands", "Samsung logo": "Brands", "IKEA logo": "Brands", "Intel logo": "Brands",
    "LinkedIn logo": "Brands", "UN flag": "Flags", "Greek flag": "Flags", "EU flag": "Flags",
    "Smurfs": "Characters", "Dory": "Characters", "Genie": "Characters", "Stitch": "Characters",
    "sapphire": "Gems and nature", "robin's egg": "Gems and nature", "blueberry": "Gems and nature", "cornflower": "Gems and nature",
    "lapis lazuli": "Gems and nature", "jeans": "Everyday things", "cyan plus magenta": "Everyday things", "airline seats": "Everyday things",
    "veins": "Everyday things", "police uniform": "Everyday things", "Tiffany box": "Everyday things",
}
# The rows of the figure. A neuron is (layer, neuron, my label for it). An answer is (name, start of the question).
BLUE_ROWS = [
    ("Sky", [(11, 8491, "noon"), (13, 8558, "clear, sunny")], [("sky", "What color is a clear sky at noon")]),
    ("Sea and water", [(3, 6460, "tropical"), (10, 7647, "ocean, sea")], [("sea", "What color is the water in the Caribbean Sea")]),
    ("Brands", [(23, 4094, "Korea"), (24, 8000, "Twitter")],
     [("Samsung logo", "What color is the Samsung logo"), ("Twitter bird", "What color is the Twitter bird")]),
    ("Characters", [(3, 2114, "Smurfs"), (4, 6561, "Stitch")], [("Smurfs", "What color are Smurfs"), ("Stitch", "What color is Stitch")]),
    ("Everyday things", [(9, 5039, "denim"), (10, 3353, "police, NYPD"), (24, 7746, "chairs, seats")],
     [("jeans", "What color are most blue jeans"), ("police uniform", "What color are police uniforms")]),
]
BLUE_SHARED = [(29, 3701, "blue"), (32, 6209, "Blue"), (33, 888, "bl"), (35, 2223, "blue")]


def blue_map(run):
    """The layer map of blue. The rows and labels above are mine; every other value is read from the run."""
    d = json.loads((CAMPAIGN / "runs" / run / "result.json").read_text())
    catalog = {(c["layer"], c["neuron"]): c for c in d["catalog"]}
    subjects = [q["subject"] for q in d["questions"]]
    n = len(subjects)
    assert all(s in FAMILY for s in subjects), [s for s in subjects if s not in FAMILY]

    def neuron(l, i, label_, family=None):
        c = catalog[(l, i)]
        act, tok = max(c["fires_on"], key=lambda f: abs(f[0]))
        if family:  # a row's neuron serves only that row's questions
            assert c["breadth"] <= 2 and all(FAMILY[s] == family for s in c["serves"]), (l, i, c["breadth"], set(c["serves"]))
        else:  # a shared neuron serves more than half of the questions
            assert c["breadth"] > n / 2, (l, i, c["breadth"])
        return dict(l=l, n=i, label=label_, fires_at=word(tok), writes=words(c["writes_up"] if act > 0 else c["writes_down"], 3), breadth=c["breadth"])

    rows = []
    for family, neurons, picks in BLUE_ROWS:
        answers = []
        for name, start in picks:
            i = next(j for j, q in enumerate(d["questions"]) if q["prompt"].startswith(start))
            assert FAMILY[subjects[i]] == family and d["causal"][i]["lost"][i] == 1, (name, start)
            answers.append(dict(thing=name, answer=d["causal"][i]["self_answer"].rstrip(".").lower()))
        rows.append(dict(name=family, neurons=[neuron(l, i, lab, family) for l, i, lab in neurons], answers=answers))
    own = sum(c["lost"][i] for i, c in enumerate(d["causal"]))
    return dict(run=run, says="blue", cut="own neurons off", rows=rows, shared=[neuron(l, i, lab) for l, i, lab in BLUE_SHARED],
                lost=[own, n], others=[sum(sum(c["lost"]) for c in d["causal"]) - own, n * (n - 1)])


# ---------- the same map for a topic of the route runs: r208 ----------

TOPIC_WORDS = {
    "japan": ["japan", "日本", "tokyo", "osaka", "sushi", "火山"],
    "paris": ["paris", "france", "french", "français", "法国", "巴黎"],
    "apple": ["apple", "iphone", "icloud", "fruit", "苹果", "果实", "mac"],
}
# The model also writes Chinese. These are my translations.
GLOSS = {"日本": "Japan", "火山": "volcano", "法国": "France", "巴黎": "Paris", "苹果": "apple", "果实": "fruit", "大阪": "Osaka"}
LATE = 20  # topic neurons from this layer on are drawn as the shared stage
ROW_SHOW = 3


def topic_word(t, writes):
    """The word a neuron stands for: its first readable word, when that word is about the topic."""
    first = next((w for w in writes if any(ch.isalpha() for ch in w)), None)
    return GLOSS.get(first, first) if first and any(k in first.lower() for k in TOPIC_WORDS[t]) else None


def one_per_word(neurons):
    seen, out = set(), []
    for f in neurons:
        if f["label"] not in seen:
            seen.add(f["label"])
            out.append(f)
    return out


def topic_map(run, t):
    """Rows: each clue word with the early neurons that fire at it. Shared: the late topic neurons. Labels are the first written word."""
    c = res(run)["concepts"][t]
    m = c["question_map"]
    said_route = dict(zip([r[0] for r in c["fresh_rows"]], c["fresh_said"]["topic route cut"]))
    lost_route = dict(zip([r[0] for r in c["fresh_rows"]], c["lost"]["topic route cut"]["fresh_indirect"]))
    asked = [(FULL[t][q["prompt"][:110]][0], q["said"], said_route[q["prompt"][:110]], lost_route[q["prompt"][:110]]) for q in m["questions"]]
    several = "both words" if len(CLUES[t]) == 2 else "several words"
    rows = []
    for lane in lanes(t, m):
        if lane["name"] == ELSEWHERE:
            continue
        clue = None if lane["name"] == SEVERAL else lane["name"]
        early = [dict(l=f["l"], n=f["n"], label=topic_word(t, f["writes"]), fires_at=(f["tokens"] or [""])[0], writes=f["writes"][:3], drop=f["drop"])
                 for f in lane["neurons"] if f["l"] < LATE and topic_word(t, f["writes"])]
        picked = sorted(one_per_word(sorted(early, key=lambda f: -f["drop"]))[:ROW_SHOW], key=lambda f: f["l"])
        if not picked:
            continue
        answers = [dict(thing=said.rstrip("."), answer=after.rstrip(".")) for text, said, after, lost in asked if clue and clue in text and lost][:2]
        rows.append(dict(name=f"“{clue}”" if clue else several, neurons=[{k: v for k, v in f.items() if k != "drop"} for f in picked], answers=answers))
    late = [dict(l=x["cell"][0], n=x["cell"][1], label=topic_word(t, words(x["writes"], 3)), fires_at="", writes=words(x["writes"], 3))
            for x in c["cells"]["depth 1"] if x["cell"][0] >= LATE and topic_word(t, words(x["writes"], 3))]
    shared, last = [], -9
    for f in sorted(late, key=lambda f: f["l"]):  # leave room between labels
        if f["l"] - last >= 3:
            shared.append(f)
            last = f["l"]
    return dict(run=run, says=LABEL[t], cut="route cut", rows=rows, shared=shared[:4], lost=[sum(a[3] for a in asked), len(asked)])


# ---------- how hard the picked neurons fire: r148 ----------

def firing(run):
    d = res(run)
    tails = d["tails"]["100"]
    traced = [c["traced"] for c in d["concepts"].values()]
    return dict(run=run, top100=dict(cells=tails["cells"], beyond_p99=tails["beyond_p99"]),
                core=dict(n=sum(t["core"] for t in traced), beyond_p99=sum(t["strong"] for t in traced)))


# ---------- follow-up runs saved in REPO / "runs" ----------

def local_run(name):
    return json.loads((REPO / "runs" / name).read_text())


def paris_london():
    """The 3 UK/London neurons that wake up across all 5 Paris -> London flips."""
    d = local_run("paris_london_all5.json")
    lon = [r for r in d["catalog"] if r["kind"] == "london_specific"]
    return dict(
        neurons=[
            dict(
                l=r["layer"],
                n=r["neuron"],
                writes=words(r["writes_up"], 4),
                clean=r["act_paris_clean"],
                edited=r["act_paris_edited"],
                london=r["act_london"],
                other_cities=r["act_other_cities"],
                general=r["act_general"],
            )
            for r in lon
        ],
        causal=d["causal"].get("london_specific", {}).get("answers", []),
    )


def qwen35_map():
    """Per-question route map on Qwen3.5-4B (same-token edges only, fixed 1+weight RMSNorm)."""
    d = local_run("branch_qwen35_map_fixed.json")
    rows = {}
    checks = {}
    for t in TOPICS:
        c = d["concepts"][t]
        for short, lab in (("off", "neurons off"), ("route1", "topic route cut"), ("random1", "random sources cut")):
            for row, lost in zip(c["fresh_rows"], c["lost"][lab]["fresh_indirect"]):
                if row[1]:
                    add(rows, f"{short}|own", lost)
            add(rows, f"{short}|other", *c["tests"][lab]["other_needs"])
        for q in c["question_map"]["questions"]:
            for k, v in q["lost"].items():
                add(checks, k, v)
    return dict(model=d["model"], rows=rows, checks=checks)


def depth_relearn():
    """Teacher-forced UDS by layer and full-LoRA relearning on the 19-38 traced core sets (all 7 topics, Qwen3-4B)."""
    d = local_run("meaning_qwen3_traced_uds_relearn.json")
    layers = sorted(next(iter(d["depth"].values()))["both"]["uds_by_layer"].keys(), key=int)
    uds = {}
    for which in ("know", "say", "both", "random+say"):
        vals = [v[which]["uds"] for v in d["depth"].values() if v[which]["uds"] is not None]
        by_layer = [
            round(sum(v[which]["uds_by_layer"].get(L, 0.0) for v in d["depth"].values()) / len(d["depth"]), 3)
            for L in layers
        ]
        uds[which] = dict(mean=round(sum(vals) / max(len(vals), 1), 3), by_layer=by_layer)
    relearn = {}
    for which in ("none", "both", "know", "say", "random+say"):
        before = sum(v[which]["before"] for k, v in d["relearn"].items() if k != "_fictional_control")
        after = sum(v[which]["after"] for k, v in d["relearn"].items() if k != "_fictional_control")
        n = sum(v[which]["n"] for k, v in d["relearn"].items() if k != "_fictional_control")
        relearn[which] = dict(before=[before, n], after=[after, n])
    fict = d["relearn"]["_fictional_control"]
    relearn["fictional"] = dict(before=[fict["before"], fict["n"]], after=[fict["after"], fict["n"]])
    return dict(layers=[int(L) for L in layers], uds=uds, relearn=relearn)


def main():
    data = dict(
        topics=TOPICS, label=LABEL,
        edit=dict(qwen3=edit("r181"), qwen35=edit("r180")),
        route=dict(qwen3=route(["r199", "r200"]), qwen35=route(["r204", "r205"])),
        map=question_map(["r208", "r209"]),
        firing=firing("r148"),
        maps=dict(blue=blue_map("r075"), **{t: topic_map("r208", t) for t in CLUES}),
        paris_london=paris_london(),
        qwen35_map=qwen35_map(),
        depth_relearn=depth_relearn(),
    )
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("wrote", OUT, OUT.stat().st_size // 1024, "KB")
    for m in ("qwen3", "qwen35"):
        print(m, "edit", data["edit"][m]["totals"])
        print(m, "route", data["route"][m]["rows"])
    print("map checks", data["map"]["checks"])
    print("firing", data["firing"])
    for t in TOPICS:
        mp = data["map"]["topics"][t]
        print(t, mp["n_sources"], "sources;", [(s["l"], s["n"], s["writes"][:2], s.get("fires_at")) for s in mp["sources"]][:6])


main()
