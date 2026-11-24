// Difficulty file -> { sp: Map(code -> { value, reason }), topics: Map('10.0' -> fixed weeks) }
import { stripBom, cells } from '../util.js';

function parseDifficulty(md) {
  md = stripBom(md);
  const sp = new Map(), topics = new Map();
  for (const line of md.split(/\r?\n/)) {
    let m;
    if ((m = line.match(/^\| *(\d+\.\d+\.\d+) *\| *([1-3]) *\|/)))
      sp.set(m[1], { value: Number(m[2]), reason: cells(line)[2] || '' });
    else if ((m = line.match(/^\| *(\d+\.0) *\| *(\d+(?:\.\d+)?) *\|/))) {
      if (!Number(m[2])) throw new Error(`difficulty file: topic ${m[1]} needs more than 0 fixed weeks`);
      topics.set(m[1], Number(m[2]));
    }
  }
  return { sp, topics };
}

export { parseDifficulty };
