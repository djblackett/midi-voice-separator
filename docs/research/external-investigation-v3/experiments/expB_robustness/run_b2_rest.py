import json
import sys
from multiprocessing import Pool
from pathlib import Path

import run_b
import run_b2


def main(pieces_path, lab, outdir, workers="3"):
    outdir = Path(outdir)
    with open(pieces_path) as source:
        pieces = run_b.select([json.loads(line) for line in source])
    with (outdir / "rows.jsonl").open() as source:
        done = {(row["kind"], row["level"]) for row in map(json.loads, source)}
    todo = [condition for condition in run_b2.conditions() if (condition[0], condition[1]) not in done]
    print("todo", [(condition[0], condition[1]) for condition in todo], flush=True)
    with Pool(int(workers)) as pool, (outdir / "rows_rest.jsonl").open("w") as output:
        for rows in pool.imap_unordered(run_b2.run_condition, [(condition, pieces, lab) for condition in todo]):
            for row in rows:
                output.write(json.dumps(row) + "\n")
            output.flush()
            print("done", rows[0]["kind"], rows[0]["level"], flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
