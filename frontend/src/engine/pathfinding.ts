export interface GridPoint {
  x: number;
  y: number;
}

/**
 * Bounded 4-directional A* pathfinder on tile collision grids.
 * Keeps NPC & companion navigation deterministic and frame-safe.
 */
export function findGridPath(
  start: GridPoint,
  goal: GridPoint,
  solidMask: boolean[][],
  maxIterations = 350
): GridPoint[] {
  const height = solidMask.length;
  const width = solidMask[0]?.length ?? 0;
  if (
    start.x < 0 ||
    start.y < 0 ||
    goal.x < 0 ||
    goal.y < 0 ||
    start.x >= width ||
    start.y >= height ||
    goal.x >= width ||
    goal.y >= height ||
    solidMask[goal.y][goal.x]
  ) {
    return [];
  }
  if (start.x === goal.x && start.y === goal.y) return [start];

  const key = (p: GridPoint) => `${p.x},${p.y}`;
  const h = (a: GridPoint, b: GridPoint) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  const open: GridPoint[] = [start];
  const cameFrom = new Map<string, GridPoint>();
  const gScore = new Map<string, number>([[key(start), 0]]);
  const fScore = new Map<string, number>([[key(start), h(start, goal)]]);
  const closed = new Set<string>();

  let steps = 0;
  while (open.length > 0 && steps < maxIterations) {
    steps++;
    open.sort((a, b) => (fScore.get(key(a)) ?? 9999) - (fScore.get(key(b)) ?? 9999));
    const current = open.shift()!;
    const cKey = key(current);

    if (current.x === goal.x && current.y === goal.y) {
      const path: GridPoint[] = [current];
      let curKey = cKey;
      while (cameFrom.has(curKey)) {
        const prev = cameFrom.get(curKey)!;
        path.unshift(prev);
        curKey = key(prev);
      }
      return path;
    }

    closed.add(cKey);
    const neighbors: GridPoint[] = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ];

    for (const nb of neighbors) {
      if (nb.x < 0 || nb.y < 0 || nb.x >= width || nb.y >= height) continue;
      if (solidMask[nb.y][nb.x]) continue;
      const nbKey = key(nb);
      if (closed.has(nbKey)) continue;

      const tentativeG = (gScore.get(cKey) ?? 9999) + 1;
      if (tentativeG < (gScore.get(nbKey) ?? 9999)) {
        cameFrom.set(nbKey, current);
        gScore.set(nbKey, tentativeG);
        fScore.set(nbKey, tentativeG + h(nb, goal));
        if (!open.some((p) => p.x === nb.x && p.y === nb.y)) {
          open.push(nb);
        }
      }
    }
  }

  return [];
}
