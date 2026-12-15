// 集計レポートの GAS（連携講座アンケートの受け口）に足す部品。合言葉や本番のコード全部は、公開のこの場所には置かない。
// 入れ方は gas/README.md。

/**
 * 合言葉なしの人に返す形。個人が分かる物を外し、決めた項目だけを書き写す
 * （あとで項目が増えても、ここに足さない限り外には出ない）。
 * 残す：質問の設定、どの回か、選択式・点数の答え、受講者の通し番号（p1, p2 …。人数を数えるため）
 * 外す：名前・会社・メール・日時・受講者一覧・自由記述（type が "text" の答え）
 */
function redactReport_(rep) {
  const ids = {}; let n = 0;
  const rows = rep.rows.map(function (r) {
    const sv = rep.surveys[r.survey], a = {};
    if (sv) sv.questions.forEach(function (q) { if (q.type !== "text" && r.a && r.a[q.id] != null) a[q.id] = r.a[q.id]; });
    const k = "k:" + r.learner;
    if (!ids[k]) ids[k] = "p" + (++n);
    return { survey: r.survey, learner: ids[k], a: a };
  });
  return { ok: true, full: false, surveys: rep.surveys, rows: rows };
}
