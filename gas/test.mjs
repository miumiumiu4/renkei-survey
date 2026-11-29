// gas/report-guard.gs の確かめ（node gas/test.mjs）。本番の GAS には触らない。
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const src = readFileSync(new URL("./report-guard.gs", import.meta.url), "utf8");

function sandbox(storedKey) {
  const store = new Map();
  const ctx = {
    CacheService: { getScriptCache: () => ({ get: k => store.get(k) ?? null, put: (k, v) => store.set(k, v) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k === "REPORT_KEY" ? storedKey : null) }) },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}

const surveys = {
  s1: { questions: [{ id: "os", type: "single" }, { id: "done", type: "multi" }, { id: "nps", type: "scale" }, { id: "free", type: "text" }] },
};
const rep = {
  ok: true,
  surveys,
  rows: [
    { survey: "s1", learner: "L-a", name: "TEST_NAME_A", company: "TEST_CO_A", email: "a@example.com", ts: "x", a: { os: "Mac", done: ["x"], nps: 9, free: "TEST_FREE_TEXT" } },
    { survey: "s1", learner: "L-b", name: "TEST_NAME_B", company: "", email: "", a: { os: "Windows", nps: 6 } },
    { survey: "s1", learner: "L-a", name: "TEST_NAME_A", a: { os: "Mac" } },
  ],
};
const build = () => JSON.parse(JSON.stringify(rep));

// 1) 合言葉なし：名前・会社・メール・自由記述が1つも出ない。数字は出る。
{
  const g = sandbox("1234");
  const out = g.reportResponse_({ kind: "report" }, build);
  const s = JSON.stringify(out);
  for (const bad of ["TEST_NAME", "TEST_CO", "example.com", "TEST_FREE_TEXT", "L-a", "L-b", "\"ts\""]) assert.ok(!s.includes(bad), "漏れ: " + bad);
  assert.equal(out.full, false);
  assert.equal(out.rows.length, 3);
  assert.equal(new Set(out.rows.map(r => r.learner)).size, 2);
  assert.equal(out.rows[0].learner, out.rows[2].learner);
  assert.equal(out.rows[0].a.nps, 9);
  assert.deepEqual(Object.keys(out.rows[0]).sort(), ["a", "learner", "survey"]);
}
// 2) 合言葉が合う：今までどおり全部。
{
  const g = sandbox("1234");
  const out = g.reportResponse_({ kind: "report", key: " 1234 " }, build);
  assert.equal(out.full, true);
  assert.equal(out.rows[0].name, "TEST_NAME_A");
  assert.equal(out.rows[0].a.free, "TEST_FREE_TEXT");
}
// 3) まちがい → key、続いたら locked（正しい合言葉でも開かない）。
{
  const g = sandbox("1234");
  for (let i = 0; i < 10; i++) assert.throws(() => g.reportAccess_("9999"), /key/);
  assert.throws(() => g.reportAccess_("1234"), /locked/);
  assert.deepEqual({ ...g.reportAccess_("") }, { full: false });
}
// 4) 合言葉がプロパティに無い：合言葉を入れても全部は返さない。
{
  const g = sandbox(null);
  assert.throws(() => g.reportAccess_("1234"), /key/);
  assert.equal(g.reportResponse_({}, build).full, false);
}
console.log("ok: report-guard 4 件");
