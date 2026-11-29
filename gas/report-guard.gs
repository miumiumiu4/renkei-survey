/**
 * 集計レポート（dashboard.html）の「合言葉の確認」と「合言葉なしのときに名前などを外す」部品。
 *
 * これは本番の GAS（Google Apps Script）に貼るための案です。まだ本番には入っていません。
 * 貼り方は gas/README.md を見てください。
 *
 * 決まり：
 *  - 合言葉はコードに書かず、スクリプトプロパティ REPORT_KEY に置く。
 *  - 合言葉なし → 名前・会社・メール・自由記述（声）を外し、選択式の答えと件数だけを返す。
 *  - 合言葉が合ったとき → 今までどおり全部返す。
 *  - 合言葉がまちがい → "key"。まちがいが続いたら1時間 "locked"。
 */

var REPORT_FAIL_LIMIT = 10;      // まちがいがこの回数続いたら閉じる
var REPORT_LOCK_SECONDS = 3600;  // 閉じる時間（1時間）

/** 合言葉を確かめる。戻り値 { full: true/false }。まちがいは Error("key") / Error("locked")。 */
function reportAccess_(key) {
  key = String(key == null ? "" : key).trim();
  if (!key) return { full: false };
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get("report-fails") || 0);
  if (fails >= REPORT_FAIL_LIMIT) throw new Error("locked");
  var want = PropertiesService.getScriptProperties().getProperty("REPORT_KEY");
  if (!want || !reportSafeEqual_(key, String(want).trim())) {
    cache.put("report-fails", String(fails + 1), REPORT_LOCK_SECONDS);
    throw new Error("key");
  }
  return { full: true };
}

/** 文字を1文字ずつ全部比べる（早く終わる比べ方で合言葉を推し量られないように）。 */
function reportSafeEqual_(a, b) {
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/**
 * 合言葉なしの人に返す形に作り直す。
 * 入力 rep は今のレポートと同じ形 { ok, surveys, rows:[{ survey, learner, name, company, email, a:{...} }, ...] }。
 * 残すもの（決めた項目だけを書き写す。新しい項目が増えても勝手には出ない）：
 *  - surveys（質問の設定。個人の情報はない）
 *  - rows の survey と、選択式・点数の答え
 *  - learner は「p1, p2 …」の通し番号に置きかえ（同じ人は同じ番号。受講者の人数を数えるため）
 * 外すもの：name / company / email / その他の項目 / 自由記述（type が "text" の答え）
 */
function redactReport_(rep) {
  var surveys = (rep && rep.surveys) || {};
  var ids = {}, n = 0;
  var rows = ((rep && rep.rows) || []).map(function (r) {
    var sv = surveys[r.survey];
    var keep = {};
    if (sv && sv.questions) {
      sv.questions.forEach(function (q) {
        if (q.type === "text") return;
        if (r.a && Object.prototype.hasOwnProperty.call(r.a, q.id)) keep[q.id] = r.a[q.id];
      });
    }
    var k = String(r.learner == null ? "" : r.learner);
    if (!Object.prototype.hasOwnProperty.call(ids, k)) ids[k] = "p" + (++n);
    return { survey: r.survey, learner: ids[k], a: keep };
  });
  return { ok: true, full: false, surveys: surveys, rows: rows };
}

/**
 * doPost の kind === "report" のところで使う形（例）。
 * buildReport_ は「今のコードで全部の行を集めている関数」に置きかえる。
 */
function reportResponse_(body, buildReport_) {
  var acc = reportAccess_(body && body.key);
  var rep = buildReport_();
  if (acc.full) {
    var out = {};
    for (var k in rep) out[k] = rep[k];
    out.ok = true; out.full = true;
    return out;
  }
  return redactReport_(rep);
}
