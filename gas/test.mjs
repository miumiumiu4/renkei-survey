// gas/report-guard.gs の確かめ（node gas/test.mjs）。本番の GAS には触らない。
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL("./report-guard.gs", import.meta.url), "utf8"), ctx);

const surveys = { s1: { questions: [{ id: "os", type: "single" }, { id: "done", type: "multi" }, { id: "nps", type: "scale" }, { id: "free", type: "text" }] } };
const rep = {
  ok: true, surveys,
  rows: [
    { survey: "s1", learner: "L-a", name: "TEST_NAME_A", company: "TEST_CO_A", email: "a@example.com", ts: "x", a: { os: "Mac", done: ["x"], nps: 0, free: "TEST_FREE", extra: "TEST_EXTRA" } },
    { survey: "s1", learner: "L-b", name: "TEST_NAME_B", company: "", email: "", ts: "x", a: { os: "Windows", nps: 6 } },
    { survey: "s1", learner: "L-a", name: "TEST_NAME_A", ts: "x", a: { os: "Mac" } },
    { survey: "unknown", learner: "L-c", name: "TEST_NAME_C", ts: "x", a: { z: "TEST_FREE" } },
  ],
  learners: [{ key: "L-a", name: "TEST_NAME_A", company: "TEST_CO_A" }],
};
const out = ctx.redactReport_(rep), s = JSON.stringify(out);
for (const bad of ["TEST_", "example.com", "L-a", "L-b", "L-c", "\"ts\"", "learners"]) assert.ok(!s.includes(bad), "漏れ: " + bad);
assert.equal(out.full, false);
assert.equal(out.rows.length, 4);
assert.equal(new Set(out.rows.map(r => r.learner)).size, 3);      // 人数は数えられる
assert.equal(out.rows[0].learner, out.rows[2].learner);           // 同じ人は同じ番号
assert.equal(out.rows[0].a.nps, 0);                               // 0点も残る
assert.deepEqual(Object.keys(out.rows[0]).sort(), ["a", "learner", "survey"]);
console.log("ok: 合言葉なしの返事に個人の情報は出ない");
