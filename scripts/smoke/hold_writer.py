"""Hold the store open for writing and bump a counter every 2 seconds. Smoke test only."""
import sys
import time

import relate


def main(path: str, seconds: int = 180) -> None:
    conn = relate.connect(path)
    try:
        for i in range(1, seconds // 2 + 1):
            conn.execute("MERGE (h:SmokeBeat {id: 1}) SET h.n = $i", {"i": i})
            conn.commit()
            print(i, time.strftime("%H:%M:%S"), flush=True)
            time.sleep(2)
    finally:
        conn.close()


if __name__ == "__main__":
    main(sys.argv[1], *(int(a) for a in sys.argv[2:3]))
