"""Feasible recombination diagnostics for collapsed, uncapped, unpinned scores."""
from collections import Counter, defaultdict

from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import min_weight_full_bipartite_matching

from .a2_membership import membership
from .run import links_from_labels, PPQ


def edges(labels, mask=()):
    return links_from_labels(range(len(labels)), labels, mask)


def partition(obs, links):
    pred = {j: i for i, j in links}
    if len(pred) != len(links) or len({i for i, j in links}) != len(links):
        raise ValueError("fork or collision")
    labels = list(range(len(obs)))
    for j, i in sorted(pred.items()):
        if not 0 <= i < j < len(obs) or obs[i][1] > obs[j][0]:
            raise ValueError("invalid continuation")
        labels[j] = labels[i]
    return labels


def metrics(obs, labels, truth, mask):
    full = edges(labels)
    partition(obs, full)
    predicted = edges(labels, mask)
    ref = edges(truth, mask)
    hits = len(predicted & ref)
    count = len(set(labels))
    # A reciprocal exchange requires two chains to trade reference parts at
    # the same attack. Staggered switches are included in the broader count.
    switches = Counter((obs[j][0], truth[i], truth[j]) for i, j in predicted
                       if truth[i] != truth[j])
    exchanges = sum(min(n, switches[t, b, a]) for (t, a, b), n in switches.items() if a < b)
    fragments = sum(labels[i] != labels[j] for i, j in ref)
    return dict(precision=hits / len(predicted) if predicted else None,
                recall=hits / len(ref) if ref else None,
                f1=2 * hits / (len(predicted) + len(ref)) if predicted or ref else None,
                membership=float(membership(labels, truth, mask)) if len(mask) < len(obs) else None,
                fragments=fragments, switches=sum(switches.values()), exchanges=exchanges,
                chains=count, signed=count - len(set(truth)), absolute=abs(count - len(set(truth))))


def matching(obs, union, reward):
    """Maximize link count first, then an integer reward. All rows can end."""
    n = len(obs)
    links = sorted(union)
    values = [reward(i, j) for i, j in links]
    bound = max(map(abs, values), default=0)
    # One extra link dominates the entire secondary objective. Positive
    # offsets avoid scipy's special handling of explicit zero entries.
    ends = 2 * n * bound + 2
    rows = [i for i, j in links] + list(range(n))
    cols = [j for i, j in links] + list(range(n, 2 * n))
    costs = [bound + 1 - x for x in values] + [bound + 1 + ends] * n
    matrix = csr_matrix((costs, (rows, cols)), shape=(n, 2 * n))
    _, assigned = min_weight_full_bipartite_matching(matrix)
    return {(i, int(j)) for i, j in enumerate(assigned) if j < n}


def segments(obs, left, right, width):
    """Group alternating components into indivisible temporal switches.

    Edges sharing an outgoing OR incoming slot must move together. Slots
    on opposite sides of a note are independent. Keep only equal-size
    switches to preserve the first cover's chain count.
    """
    slots = defaultdict(list)
    for i, j in sorted(left ^ right):
        slots[0, i].append((i, j))
        slots[1, j].append((i, j))
    pending = left ^ right
    groups = defaultdict(set)
    for seed in sorted(pending):
        if seed not in pending:
            continue
        stack = [seed]
        component = set()
        while stack:
            i, j = stack.pop()
            if (i, j) in pending:
                pending.remove((i, j))
                component.add((i, j))
                stack.extend(slots[0, i])
                stack.extend(slots[1, j])
        if len(component & left) == len(component & right):
            start = min(obs[j][0] for i, j in component)
            groups[start // (width * PPQ)].update(component)
    return list(groups.values())


def recombine(obs, left, groups, reward):
    links = set(left)
    for group in groups:
        if sum(reward(i, j) * (-1 if (i, j) in left else 1) for i, j in group) > 0:
            links ^= group
    return partition(obs, links)


def investigate(obs, systems, truth, mask, global_name, contig_name):
    ref = edges(truth, mask)
    covers = {k: edges(v) for k, v in systems.items()}
    stats = {k: metrics(obs, v, truth, mask) for k, v in systems.items()}
    base = [k for k in systems if k != "cover"]
    if len(base) != 12:
        raise ValueError("missing controls")

    def continuity(i, j):
        return -PPQ * abs(obs[i][2] - obs[j][2]) - 2 * (obs[j][0] - obs[i][1])

    def hindsight(i, j):
        return int((i, j) in ref)

    pool = {}
    for size, names in [(12, base), (13, list(systems))]:
        union = set.union(*(covers[k] for k in names))
        for measure in ("membership", "f1"):
            best = max(names, key=lambda k: stats[k][measure])
            stats[f"whole{size}-{measure}"] = stats[best]
        pool[f"unique{size}"] = len({frozenset(covers[k]) for k in names})
        pool[f"recall{size}"] = len(ref & union) / len(ref)
        for kind, reward in [("plain", continuity), ("oracle", hindsight)]:
            labels = partition(obs, matching(obs, union, reward))
            stats[f"links{size}-{kind}"] = metrics(obs, labels, truth, mask)

    left, right = covers[global_name], covers[contig_name]
    pool["disagreement"] = len(left ^ right) / len(left | right)
    pool["pairRecall"] = len(ref & (left | right)) / len(ref)
    for width in (2, 8, 16):
        groups = segments(obs, left, right, width)
        pool[f"switches{width}"] = len(groups)
        for kind, reward in [("plain", continuity), ("oracle", hindsight)]:
            labels = recombine(obs, left, groups, reward)
            stats[f"segment{width}-{kind}"] = metrics(obs, labels, truth, mask)
    return stats, pool
