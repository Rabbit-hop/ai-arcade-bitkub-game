// web/api/_lib/puzzle-gen.ts
// VENDORED COPY of shared/puzzle-gen.ts (identical code). Vercel builds from Root Directory = web,
// so web/api cannot import ../../../shared at runtime (FUNCTION_INVOCATION_FAILED on puzzle/new).
// If you change the generator, change BOTH files (the web mock still uses shared/puzzle-gen.ts).

// shared/puzzle-gen.ts
// Pure puzzle generator used by BOTH the real API (crypto.randomInt) and the web mock (Math.random).
// No imports on purpose, so it runs in Node and in the browser bundle.

export type GenKind = "math" | "sequence" | "count" | "memory";
/** returns an integer in 0..n-1 */
export type Rnd = (n: number) => number;

export interface Generated {
  kind: GenKind;
  question: string; // Thai
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  /** memory puzzles: show these for showMs, then hide them and show the question */
  reveal?: { items: string[]; showMs: number };
}

const int = (r: Rnd, lo: number, hi: number) => lo + r(hi - lo + 1);

function shuffle<T>(r: Rnd, a: readonly T[]): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = r(i + 1);
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

function numChoices(r: Rnd, answer: number, spread: number) {
  const set = new Set<number>([answer]);
  let guard = 0;
  while (set.size < 4 && guard++ < 200) {
    const v = answer + int(r, 1, spread) * (r(2) ? 1 : -1);
    if (v >= 0) set.add(v);
  }
  for (let k = 1; set.size < 4; k++) set.add(answer + k * (spread + 1)); // always terminates
  const opts = shuffle(r, [...set]);
  return {
    options: opts.map(String) as [string, string, string, string],
    answerIndex: opts.indexOf(answer) as 0 | 1 | 2 | 3,
  };
}

function textChoices(r: Rnd, answer: string, pool: readonly string[]) {
  const opts = shuffle(r, [answer, ...shuffle(r, pool.filter((p) => p !== answer)).slice(0, 3)]);
  return {
    options: opts as [string, string, string, string],
    answerIndex: opts.indexOf(answer) as 0 | 1 | 2 | 3,
  };
}

export function genMath(r: Rnd): Generated {
  let question: string;
  let answer: number;
  switch (r(5)) {
    case 0: {
      const a = int(r, 11, 89), b = int(r, 11, 89);
      question = `${a} + ${b} = ?`; answer = a + b; break;
    }
    case 1: {
      const a = int(r, 30, 99), b = int(r, 11, a - 5);
      question = `${a} − ${b} = ?`; answer = a - b; break;
    }
    case 2: {
      const a = int(r, 2, 12), b = int(r, 2, 12);
      question = `${a} × ${b} = ?`; answer = a * b; break;
    }
    case 3: {
      const a = int(r, 5, 60), b = int(r, 5, 60);
      question = `□ + ${b} = ${a + b}`; answer = a; break;
    }
    default: {
      const a = int(r, 1, 20), b = int(r, 2, 9), c = int(r, 2, 9);
      question = `${a} + ${b} × ${c} = ?`; answer = a + b * c;
    }
  }
  return { kind: "math", question, ...numChoices(r, answer, Math.max(3, Math.ceil(answer / 8))) };
}

export function genSequence(r: Rnd): Generated {
  let terms: number[];
  let answer: number;
  switch (r(4)) {
    case 0: {
      const s = int(r, 1, 20), d = int(r, 2, 9);
      terms = [s, s + d, s + 2 * d, s + 3 * d]; answer = s + 4 * d; break;
    }
    case 1: {
      const s = int(r, 1, 4), m = int(r, 2, 3);
      terms = [s, s * m, s * m ** 2, s * m ** 3]; answer = s * m ** 4; break;
    }
    case 2: {
      const k = int(r, 1, 6);
      terms = [k, k + 1, k + 2, k + 3].map((n) => n * n); answer = (k + 4) ** 2; break;
    }
    default: {
      const s = int(r, 1, 15), a = int(r, 2, 5), b = int(r, 6, 9);
      terms = [s, s + a, s + a + b, s + 2 * a + b]; answer = s + 2 * a + 2 * b;
    }
  }
  return {
    kind: "sequence",
    question: `${terms.join(", ")}, ?`,
    ...numChoices(r, answer, Math.max(3, Math.ceil(answer / 10))),
  };
}

const SEA = ["🐟", "🐠", "🐡", "🦀", "🐙", "🐚"];

export function genCount(r: Rnd): Generated {
  const target = SEA[r(SEA.length)];
  const others = SEA.filter((e) => e !== target);
  const c = int(r, 2, 6);
  const total = int(r, 8, 14);
  const row = shuffle(r, [
    ...Array<string>(c).fill(target),
    ...Array.from({ length: total - c }, () => others[r(others.length)]),
  ]);
  return {
    kind: "count",
    question: `${row.join(" ")}\nมี ${target} กี่ตัว?`,
    ...numChoices(r, c, 2),
  };
}

const MEMORY_POOL = ["🐟", "🐠", "🐡", "🦀", "🐙", "🐚", "⭐", "🪝"];

export function genMemory(r: Rnd): Generated {
  const items = shuffle(r, MEMORY_POOL).slice(0, 4);
  const pos = r(4);
  return {
    kind: "memory",
    question: `ลำดับที่ ${pos + 1} คืออะไร?`,
    ...textChoices(r, items[pos], MEMORY_POOL),
    reveal: { items, showMs: 3000 },
  };
}

/** weighted pick among generated kinds */
export function genRandom(r: Rnd): Generated {
  const n = r(100);
  if (n < 35) return genMath(r);
  if (n < 62) return genSequence(r);
  if (n < 82) return genCount(r);
  return genMemory(r);
}
