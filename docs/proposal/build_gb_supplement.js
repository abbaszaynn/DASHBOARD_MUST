// Supplementary slides for the Sentinel GB proposal: the problem (with sourced
// figures), the solution, and a real case from the live system.
// Run: node build_gb_supplement.js   (reads case.json, writes Sentinel_GB_Problem_Solution.pptx)
const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");
const { applyTheme } = require(process.env.PPTX_SKILL + "/scripts/apply_theme.js");

const CASE = JSON.parse(fs.readFileSync(path.join(__dirname, "case.json"), "utf8"));

// Same palette as Sentinel_GB_Deck.pptx so these slides can be merged into it.
const HEX = {
  ink: "14181D", ink2: "4A525C", ink3: "6B7480",
  navy: "24384F", navySoft: "E3E9EF",
  brass: "8C6A2B", brassSoft: "F1E8D7",
  crit: "9B3226", critSoft: "F6E3E0",
  caut: "A8762A", ok: "3A6551", okSoft: "E2ECE6",
  ground: "F5F5F2", white: "FFFFFF", rule: "D8D8D0",
};

const THEME = {
  name: "Sentinel GB",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: HEX.ink, lt1: HEX.white, dk2: HEX.navy, lt2: HEX.ground,
    accent1: HEX.navy, accent2: HEX.brass, accent3: HEX.crit,
    accent4: HEX.caut, accent5: HEX.ok, accent6: HEX.ink3,
    hlink: HEX.navy, folHlink: HEX.brass,
  },
};

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.author = "Zircon Logics";
pres.title = "Online hate in Gilgit-Baltistan: problem and solution";
const C = pres.SchemeColor;
// Theme slots used below: text1=ink, text2=navy, background1=white, background2=ground,
// accent1=navy, accent2=brass, accent3=critical, accent4=caution, accent5=ok, accent6=grey.

const W = 13.333;
const MX = 0.6;
const CW = W - 2 * MX;
const FOOT = "Sentinel GB  ·  Supplementary slides  ·  Restricted — for official use";

// ---------- layouts ----------
pres.defineSlideMaster({
  title: "Title dark",
  background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: MX, y: 2.2, w: 11.4, h: 1.7,
      fontFace: THEME.headFontFace, fontSize: 44, bold: true, color: C.background1, valign: "bottom", align: "left", margin: 0 },
      text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: MX, y: 4.1, w: 10.5, h: 1.2,
      fontFace: THEME.bodyFontFace, fontSize: 20, color: "DCE3EA", valign: "top", margin: 0 }, text: "" } },
    { text: { text: FOOT, options: { x: MX, y: 6.8, w: 9, h: 0.3, fontSize: 10, color: "A9B6C4", margin: 0 } } },
  ],
});

pres.defineSlideMaster({
  title: "Content",
  background: { color: C.background2 },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { placeholder: { options: { name: "eyebrow", type: "body", x: MX, y: 0.42, w: CW, h: 0.32,
      fontFace: THEME.bodyFontFace, fontSize: 12, bold: true, color: C.accent2, charSpacing: 2, margin: 0 }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: MX, y: 0.74, w: CW, h: 0.8,
      fontFace: THEME.headFontFace, fontSize: 32, bold: true, color: C.text1, valign: "top", align: "left", margin: 0 }, text: "" } },
    { text: { text: FOOT, options: { x: MX, y: 7.02, w: 9, h: 0.28, fontSize: 10, color: HEX.ink3, margin: 0 } } },
  ],
  slideNumber: { x: W - MX - 0.8, y: 7.02, w: 0.8, h: 0.28, fontSize: 10, color: HEX.ink3, align: "right" },
});

function contentSlide(section, eyebrow, title) {
  const s = pres.addSlide({ masterName: "Content", sectionTitle: section });
  s.addText(eyebrow.toUpperCase(), { placeholder: "eyebrow" });
  s.addText(title, { placeholder: "title" });
  return s;
}

function source(s, text, y = 6.62) {
  s.addText(text, { x: MX, y, w: CW, h: 0.34, fontSize: 10, color: HEX.ink3, italic: true,
    margin: 0, valign: "top", isTextBox: true, objectName: "Source note" });
}

// ======================= SECTION: THE PROBLEM =======================
pres.addSection({ title: "The problem" });

// ---- 1. Title ----
{
  const s = pres.addSlide({ masterName: "Title dark", sectionTitle: "The problem" });
  s.addText("Online hate in Gilgit-Baltistan", { placeholder: "title" });
  s.addText("The problem, the evidence, and how Sentinel answers it", { placeholder: "body" });
  s.addText("Supplement to the Year 1 proposal  ·  Home & Prison Department, Government of Gilgit-Baltistan  ·  Zircon Logics  ·  October 2026",
    { x: MX, y: 5.35, w: 11.5, h: 0.4, fontSize: 14, color: "A9B6C4", margin: 0, isTextBox: true });
  s.addNotes("Supplementary slides. Every statistic is cited on the final slide. The case study comes from the live system; commenter names are withheld.");
}

// ---- 2. Timeline ----
{
  const s = contentSlide("The problem", "01 — The problem", "A sectarian fault line that now runs through social media");
  const events = [
    { year: "2012", head: "Travellers killed", body: "Three attacks on buses carrying GB passengers, at Kohistan, Chilas and Babusar. At least 46 people killed.", tone: C.accent1 },
    { year: "2019", head: "4G reaches GB", body: "High-speed mobile internet launches in Gilgit-Baltistan. Social media is now in every pocket.", tone: C.accent1 },
    { year: "Mar 2021", head: "Hate goes live", body: "After the Naltar attack, hundreds of hateful posts and live videos spread on Facebook. Police and FIA ordered to trace accounts.", tone: C.accent1 },
    { year: "May 2021", head: "18 named accounts", body: "Police list 18 “digital hatemongers”. Two police officials arrested for spreading hate online.", tone: C.accent1 },
    { year: "Sep 2023", head: "Internet shut off", body: "Sectarian strife: mobile internet cut in 10 districts for 16 days “to stop the hatred on social media”.", tone: C.accent3 },
  ];
  const gap = 0.25, colW = (CW - gap * 4) / 5, lineY = 3.05;
  s.addShape(pres.shapes.LINE, { x: MX + colW / 2, y: lineY, w: CW - colW, h: 0,
    line: { color: HEX.rule, width: 2 }, objectName: "Timeline axis" });
  events.forEach((e, i) => {
    const x = MX + i * (colW + gap);
    s.addText(e.year, { x, y: 2.15, w: colW, h: 0.5, fontFace: THEME.headFontFace, fontSize: 24, bold: true,
      color: e.tone, align: "center", margin: 0, isTextBox: true, objectName: `Year ${i + 1}` });
    s.addShape(pres.shapes.OVAL, { x: x + colW / 2 - 0.16, y: lineY - 0.16, w: 0.32, h: 0.32,
      fill: { color: e.tone }, line: { color: HEX.white, width: 2 }, objectName: `Marker ${i + 1}` });
    s.addShape(pres.shapes.RECTANGLE, { x, y: 3.5, w: colW, h: 2.65, fill: { color: C.background1 },
      line: { color: HEX.rule, width: 0.75 }, objectName: `Event card ${i + 1}` });
    s.addText([
      { text: e.head, options: { bold: true, fontSize: 17, color: e.tone, breakLine: true } },
      { text: e.body, options: { fontSize: 15, color: C.text1 } },
    ], { x: x + 0.18, y: 3.68, w: colW - 0.36, h: 2.35, valign: "top", margin: 0,
      paraSpaceAfter: 6, isTextBox: true, objectName: `Event text ${i + 1}` });
  });
  source(s, "Sources: Dawn/AFP and Express Tribune (2012); Profit (2019); Pamir Times, 26 Mar and 22 May 2021; Aaj News, 18 Sep 2023. Full list on the final slide.");
  s.addNotes("2012 tolls are the conservative wire figures: Kohistan 18, Chilas 9 (IDSA estimates 15-20), Babusar 19 (Al Jazeera cites 22). The point: violence predates social media; since 4G arrived, the same fault line is inflamed online, and in 2023 the state's only lever was a 16-day shutdown.");
}

// ---- 3. Growth charts ----
{
  const s = contentSlide("The problem", "01 — The problem", "Pakistan went online, and abuse complaints nearly tripled");
  const chartW = (CW - 0.5) / 2;
  const axis = { catAxisLabelColor: HEX.ink2, valAxisLabelColor: HEX.ink2, catAxisLabelFontSize: 12,
    valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
    dataLabelFontFace: "+mn-lt", titleFontFace: "+mj-lt", titleFontSize: 15, titleColor: HEX.ink,
    dataLabelFontSize: 11, dataLabelColor: HEX.ink, showValue: true, dataLabelPosition: "outEnd",
    valGridLine: { color: "E3E3DC", size: 0.5 }, catGridLine: { style: "none" }, showLegend: false,
    barGapWidthPct: 45, catAxisLineShow: false, valAxisLineShow: false };

  s.addChart(pres.charts.BAR, [{
    name: "3G/4G subscribers (millions)",
    labels: ["Jun 2017", "Sep 2018", "Oct 2019", "Dec 2020", "Aug 2021", "Feb 2023", "Jan 2024"],
    values: [42.1, 59.5, 73.3, 90.5, 103.1, 124.2, 128.8],
  }], { ...axis, x: MX, y: 1.75, w: chartW, h: 3.9, barDir: "col", chartColors: [HEX.navy],
    showTitle: true, title: "3G/4G subscribers, Pakistan (millions)",
    dataLabelFormatCode: "0.0", valAxisHidden: true, objectName: "Subscribers chart" });

  s.addChart(pres.charts.BAR, [{
    name: "Cybercrime complaints to FIA",
    labels: ["2018*", "2019", "2021", "2022", "2023"],
    values: [48372, 56696, 115868, 136024, 134710],
  }], { ...axis, x: MX + chartW + 0.5, y: 1.75, w: chartW, h: 3.9, barDir: "col", chartColors: [HEX.crit],
    showTitle: true, title: "Cybercrime complaints to FIA, per year",
    dataLabelFormatCode: "#,##0", valAxisHidden: true, objectName: "Complaints chart" });

  const callout = (x, big, small, color) => {
    s.addText([
      { text: big, options: { fontFace: THEME.headFontFace, fontSize: 26, bold: true, color, breakLine: true } },
      { text: small, options: { fontSize: 14, color: C.text1 } },
    ], { x, y: 5.7, w: chartW, h: 0.8, margin: 0, valign: "top", isTextBox: true, objectName: "Callout" });
  };
  callout(MX, "×3.1 in six and a half years", "128.8 million mobile internet subscribers by January 2024.", C.accent1);
  callout(MX + chartW + 0.5, "×2.8 in five years", "Fewer than 1 in 2,000 complaints ended in a conviction (2021–23).", C.accent3);

  source(s, "National figures: no agency publishes a Gilgit-Baltistan series. Complaints cover all cybercrime, not only hate speech. *2018 = reported monthly average (4,031) × 12. 2020 not published. FIA's DG gave 102,356 for 2021; a later FIA document gives 115,868. Sources: PTA via ProPakistani; Dawn, 3 Jan 2022; ProPakistani, 21 Feb 2020 and 27 Sep 2024.", 6.48);
  s.addNotes("Conviction ratio: 178 convictions against 386,602 complaints, 2021-2023 (FIA Cyber Crime Wing document reported by ProPakistani, 27 Sep 2024). Subscriber growth: 42.08M (Jun 2017) to 128.79M (Jan 2024), PTA figures.");
}

// ---- 4. The off switch ----
{
  const s = contentSlide("The problem", "01 — The problem", "Today, the only tool in Gilgit-Baltistan is the off switch");
  // Left: the 2023 shutdown, as a dark panel.
  const lw = 5.6;
  s.addShape(pres.shapes.RECTANGLE, { x: MX, y: 1.8, w: lw, h: 4.6, fill: { color: C.text2 },
    line: { type: "none" }, objectName: "Shutdown panel" });
  s.addText("16 days", { x: MX + 0.4, y: 2.05, w: lw - 0.8, h: 1.3, fontFace: THEME.headFontFace,
    fontSize: 72, bold: true, color: C.background1, margin: 0, isTextBox: true, objectName: "Shutdown figure" });
  s.addText("Mobile internet cut across 10 districts in September 2023, in a region of 1.71 million people.",
    { x: MX + 0.4, y: 3.4, w: lw - 0.8, h: 1.0, fontSize: 18, color: "DCE3EA", margin: 0, valign: "top",
      isTextBox: true, objectName: "Shutdown detail" });
  s.addText([
    { text: "“4G services would again be shut down if social media was misused.”", options: { italic: true, fontSize: 16, color: C.background1, breakLine: true } },
    { text: "GB Home Minister, September 2023", options: { fontSize: 12, color: "A9B6C4" } },
  ], { x: MX + 0.4, y: 4.75, w: lw - 0.8, h: 1.3, margin: 0, valign: "top", paraSpaceAfter: 6,
    isTextBox: true, objectName: "Minister quote" });

  // Right: three stat rows.
  const rx = MX + lw + 0.5, rw = CW - lw - 0.5;
  const rows = [
    { big: "76,526", color: C.accent3, text: "web links referred to the PTA as sectarian or hate speech, nationally, up to July 2026." },
    { big: "178", color: C.accent3, text: "convictions from 386,602 cybercrime complaints in 2021–23. Fewer than 1 in 2,000." },
    { big: "0", color: C.accent2, text: "published, district-level counts of online hate for Gilgit-Baltistan that we could find. The problem is not measured." },
  ];
  rows.forEach((r, i) => {
    const y = 1.8 + i * 1.6;
    s.addShape(pres.shapes.RECTANGLE, { x: rx, y, w: rw, h: 1.4, fill: { color: C.background1 },
      line: { color: HEX.rule, width: 0.75 }, objectName: `Stat card ${i + 1}` });
    s.addText(r.big, { x: rx + 0.3, y: y + 0.15, w: 2.2, h: 1.1, fontFace: THEME.headFontFace, fontSize: 40,
      bold: true, color: r.color, valign: "middle", margin: 0, isTextBox: true, objectName: `Stat ${i + 1}` });
    s.addText(r.text, { x: rx + 2.6, y: y + 0.15, w: rw - 2.9, h: 1.1, fontSize: 15, color: C.text1,
      valign: "middle", margin: 0, isTextBox: true, objectName: `Stat label ${i + 1}` });
  });
  source(s, "Sources: Aaj News, 18 Sep 2023; Pakistan Bureau of Statistics, Census 2023; PTA via ProPakistani, 10 Aug 2026; FIA via ProPakistani, 27 Sep 2024.");
  s.addNotes("A shutdown stops everyone — students, traders, hospitals — and records nothing about who spread what. It is the only tool because there is no way to see the problem post by post.");
}

// ======================= SECTION: THE SOLUTION =======================
pres.addSection({ title: "The solution" });

// ---- 5. Solution ----
{
  const s = contentSlide("The solution", "02 — The solution", "Sentinel replaces the off switch with case-by-case evidence");
  const steps = [
    ["Collect", "Public posts and comments from locked pages"],
    ["Classify", "Hate / offensive / neutral, in Urdu, Roman Urdu and English"],
    ["Sarcasm", "Second check when the model is unsure"],
    ["Campaigns", "Groups near-identical posts from many accounts"],
    ["Legal basis", "Maps the case to PPC / PECA provisions"],
    ["Officer", "Confirms or dismisses every case"],
  ];
  const gap = 0.22, bw = (CW - gap * 5) / 6, by = 1.8, bh = 1.55;
  steps.forEach(([h, d], i) => {
    const x = MX + i * (bw + gap);
    const last = i === steps.length - 1;
    s.addShape(pres.shapes.RECTANGLE, { x, y: by, w: bw, h: bh, fill: { color: last ? C.text2 : C.background1 },
      line: { color: last ? HEX.navy : HEX.rule, width: 0.75 }, objectName: `Step ${i + 1}` });
    s.addText([
      { text: String(i + 1).padStart(2, "0"), options: { fontSize: 12, bold: true, color: last ? "C8B48A" : C.accent2, breakLine: true } },
      { text: h, options: { fontFace: THEME.headFontFace, fontSize: 17, bold: true, color: last ? C.background1 : C.text1, breakLine: true } },
      { text: d, options: { fontSize: 12, color: last ? "DCE3EA" : C.text1 } },
    ], { x: x + 0.14, y: by + 0.12, w: bw - 0.28, h: bh - 0.2, valign: "top", margin: 0, paraSpaceAfter: 3,
      isTextBox: true, objectName: `Step text ${i + 1}` });
  });

  const head = (t, fill, color) => ({ text: t, options: { bold: true, fontSize: 15, color, fill: { color: fill } } });
  const cell = (t, opts = {}) => ({ text: t, options: { fontSize: 14, color: HEX.ink, ...opts } });
  const rows = [
    [head("", HEX.ground, HEX.ink), head("Blanket shutdown (2023)", HEX.critSoft, HEX.crit), head("Sentinel", HEX.navySoft, HEX.navy)],
    [cell("Who is affected", { bold: true }), cell("Everyone in 10 districts"), cell("The specific post and account")],
    [cell("What is learned", { bold: true }), cell("Nothing is recorded"), cell("Every case logged by district, page and time")],
    [cell("Evidence", { bold: true }), cell("None"), cell("Text, author, link, model score, legal provision")],
    [cell("Who decides", { bold: true }), cell("A blanket administrative order"), cell("An officer, case by case, on the record")],
  ];
  s.addTable(rows, { x: MX, y: 3.65, w: CW, colW: [2.6, 4.27, CW - 2.6 - 4.27],
    rowH: 0.52, border: { type: "solid", pt: 0.75, color: HEX.rule }, fill: { color: HEX.white },
    valign: "middle", margin: [0, 0.15, 0, 0.15], objectName: "Shutdown vs Sentinel" });
  s.addNotes("The system never acts on its own. A database constraint rejects any case record that tries to skip human review.");
}

// ======================= SECTION: A REAL CASE =======================
pres.addSection({ title: "A real case" });

// ---- 6. The case ----
{
  const k = CASE.primary;
  const s = contentSlide("A real case", "03 — A real case from the live system", "From one Facebook thread to an officer’s desk");
  const lw = 7.3;
  // Post card
  s.addShape(pres.shapes.RECTANGLE, { x: MX, y: 1.75, w: lw, h: 4.75, fill: { color: C.background1 },
    line: { color: HEX.rule, width: 0.75 }, objectName: "Thread card" });
  s.addText([
    { text: "POST  ", options: { bold: true, fontSize: 11, color: C.accent1 } },
    { text: `${k.post.page}  ·  ${k.post.date}  ·  model: ${k.post.category} ${k.post.confidence}%`, options: { fontSize: 11, color: HEX.ink3 } },
  ], { x: MX + 0.25, y: 1.88, w: lw - 0.5, h: 0.3, margin: 0, isTextBox: true, objectName: "Post meta" });
  const script = (t) => (t.rtl ? { align: "right", rtlMode: true, lang: "ur-PK" } : {});
  s.addText(k.post.original, { x: MX + 0.25, y: 2.2, w: lw - 0.5, h: 0.75, fontFace: THEME.headFontFace,
    fontSize: 17, bold: true, color: C.text1, margin: 0, valign: "top", isTextBox: true, objectName: "Post headline",
    ...script(k.post) });
  s.addText(k.post.translation, { x: MX + 0.25, y: 2.95, w: lw - 0.5, h: 0.65, fontSize: 14,
    color: HEX.ink2, margin: 0, valign: "top", isTextBox: true, objectName: "Post summary" });

  // Comment card, indented under the post, tinted to read as flagged.
  const cx = MX + 0.45, cw = lw - 0.7;
  s.addShape(pres.shapes.RECTANGLE, { x: cx, y: 3.7, w: cw, h: 1.85, fill: { color: HEX.critSoft },
    line: { color: "D9A79F", width: 0.75 }, objectName: "Flagged comment card" });
  s.addText([
    { text: "FLAGGED COMMENT  ", options: { bold: true, fontSize: 11, color: C.accent3 } },
    { text: `${k.comment.author}  ·  ${k.comment.date}  ·  ${k.comment.language}`, options: { fontSize: 11, color: HEX.ink2 } },
  ], { x: cx + 0.2, y: 3.82, w: cw - 0.4, h: 0.3, margin: 0, isTextBox: true, objectName: "Comment meta" });
  s.addText(k.comment.original, { x: cx + 0.2, y: 4.2, w: cw - 0.4, h: 0.55, fontFace: THEME.headFontFace,
    fontSize: 22, bold: true, color: C.text1, margin: 0, valign: "top", isTextBox: true, objectName: "Comment original",
    ...script(k.comment) });
  s.addText([
    { text: "English: ", options: { bold: true, italic: false } },
    { text: k.comment.translation },
  ], { x: cx + 0.2, y: 4.85, w: cw - 0.4, h: 0.5, fontSize: 16, italic: true,
    color: HEX.ink2, margin: 0, valign: "top", isTextBox: true, objectName: "Comment translation" });

  // The rest of the thread: real comments the model correctly let through.
  s.addShape(pres.shapes.RECTANGLE, { x: cx, y: 5.7, w: cw, h: 0.65, fill: { color: HEX.okSoft },
    line: { color: "A9C7B6", width: 0.75 }, objectName: "Passed comments card" });
  s.addText([
    { text: `PASSED AS NEUTRAL (${k.passed.count})  `, options: { bold: true, fontSize: 11, color: C.accent5 } },
    { text: k.passed.examples.map((t) => `“${t}”`).join("   ·   "), options: { fontSize: 14, color: C.text1 } },
  ], { x: cx + 0.2, y: 5.7, w: cw - 0.4, h: 0.65, margin: 0, valign: "middle", isTextBox: true, objectName: "Passed comments" });

  // Case file panel
  const rx = MX + lw + 0.4, rw = CW - lw - 0.4;
  s.addShape(pres.shapes.RECTANGLE, { x: rx, y: 1.75, w: rw, h: 4.75, fill: { color: C.text2 },
    line: { type: "none" }, objectName: "Case file panel" });
  s.addText("CASE FILE", { x: rx + 0.3, y: 1.92, w: rw - 0.6, h: 0.3, fontSize: 12, bold: true,
    color: "C8B48A", charSpacing: 2, margin: 0, isTextBox: true, objectName: "Case file label" });
  s.addText(`${k.verdict.category.toUpperCase()}  ${k.verdict.confidence}%`, { x: rx + 0.3, y: 2.22, w: rw - 0.6, h: 0.7,
    fontFace: THEME.headFontFace, fontSize: 32, bold: true, color: "F2B8AE", margin: 0, isTextBox: true, objectName: "Verdict" });
  const facts = k.facts.map(([label, value], i) => [
    { text: label, options: { fontSize: 11, color: "A9B6C4", breakLine: true } },
    { text: value, options: { fontSize: 14, color: C.background1, breakLine: i < k.facts.length - 1 } },
  ]).flat();
  s.addText(facts, { x: rx + 0.3, y: 2.95, w: rw - 0.6, h: 3.45, margin: 0, valign: "top",
    paraSpaceAfter: 3, isTextBox: true, objectName: "Case facts" });

  source(s, k.footnote, 6.62);
  s.addNotes(k.notes);
}

// ---- 7. Why an officer decides ----
{
  const k = CASE.contrast;
  const s = contentSlide("A real case", "03 — A real case from the live system", "Why the officer decides, not the model");
  s.addText(k.intro, { x: MX, y: 1.7, w: CW, h: 0.6, fontSize: 16, color: C.text1, margin: 0, valign: "top",
    isTextBox: true, objectName: "Intro" });
  const colW = (CW - 0.4) / 2;
  k.cards.forEach((c, i) => {
    const x = MX + i * (colW + 0.4);
    const good = c.outcome === "confirm";
    const tint = good ? HEX.critSoft : HEX.okSoft;
    const edge = good ? "D9A79F" : "A9C7B6";
    const tone = good ? C.accent3 : C.accent5;
    s.addShape(pres.shapes.RECTANGLE, { x, y: 2.45, w: colW, h: 3.95, fill: { color: tint },
      line: { color: edge, width: 0.75 }, objectName: `Contrast card ${i + 1}` });
    s.addText([
      { text: `Model: ${c.model}`, options: { bold: true, fontSize: 13, color: HEX.ink2, breakLine: true } },
      { text: c.verdict, options: { fontFace: THEME.headFontFace, bold: true, fontSize: 22, color: tone } },
    ], { x: x + 0.25, y: 2.6, w: colW - 0.5, h: 0.85, margin: 0, valign: "top", isTextBox: true, objectName: `Outcome ${i + 1}` });
    s.addText(c.urdu, { x: x + 0.25, y: 3.45, w: colW - 0.5, h: 0.95, fontFace: "Calibri", fontSize: 15,
      color: C.text1, align: "right", rtlMode: true, lang: "ur-PK", margin: 0, valign: "top", isTextBox: true, objectName: `Urdu ${i + 1}` });
    s.addText(c.english, { x: x + 0.25, y: 4.5, w: colW - 0.5, h: 0.8, fontSize: 14, italic: true,
      color: HEX.ink2, margin: 0, valign: "top", isTextBox: true, objectName: `Translation ${i + 1}` });
    s.addText(c.reason, { x: x + 0.25, y: 5.35, w: colW - 0.5, h: 0.95, fontSize: 14, color: C.text1,
      margin: 0, valign: "top", isTextBox: true, objectName: `Reason ${i + 1}` });
  });
  source(s, k.footnote, 6.55);
  s.addNotes(k.notes);
}

// ---- 8. Sources ----
{
  const s = contentSlide("A real case", "Sources", "Every figure, and where it comes from");
  const src = [
    ["2012 attacks", "Dawn/AFP, 16 Aug 2012 (Kohistan 18, Chilas 9); Express Tribune, 17 Aug 2012 (Babusar 19); IDSA issue brief"],
    ["4G in GB, 2019", "Profit (Pakistan Today), “Telenor formally launched 4G in Gilgit-Baltistan”, Sep 2019"],
    ["Naltar, 2021", "Pamir Times, “GB govt plans crackdown on social media to curb hate speech”, 26 Mar 2021"],
    ["18 accounts, 2021", "Pamir Times, “Disturbing trend of some govt officials using social media to spread hate”, 22 May 2021"],
    ["2023 shutdown", "Aaj News, “Gilgit Baltistan reconnected to 4G after more than two weeks”, 18 Sep 2023"],
    ["Population", "Pakistan Bureau of Statistics, 7th Population and Housing Census 2023 (GB: 1,709,049)"],
    ["3G/4G subscribers", "PTA monthly figures, reported by ProPakistani and Business Recorder, 2017–2024"],
    ["FIA complaints", "Dawn, 3 Jan 2022; ProPakistani, 21 Feb 2020 and 27 Sep 2024 (FIA Cyber Crime Wing)"],
    ["PTA hate links", "ProPakistani, “PTA reveals website categories with highest URL block rates”, 10 Aug 2026"],
    ["Case study", "Sentinel live system, Facebook public pages via Apify, collected " + CASE.collected],
  ];
  const rows = src.map(([a, b]) => [
    { text: a, options: { bold: true, fontSize: 13, color: HEX.navy } },
    { text: b, options: { fontSize: 13, color: HEX.ink } },
  ]);
  s.addTable(rows, { x: MX, y: 1.7, w: CW, colW: [2.6, CW - 2.6], rowH: 0.45,
    border: { type: "solid", pt: 0.5, color: HEX.rule }, fill: { color: HEX.white }, valign: "middle",
    margin: [0, 0.12, 0, 0.12], objectName: "Sources table" });
}

(async () => {
  const out = path.join(__dirname, "Sentinel_GB_Problem_Solution.pptx");
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log("WROTE", out);
})();
