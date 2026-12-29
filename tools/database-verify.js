"use strict";

// Run with --demo to also write two standalone examples in dist/.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const root = path.resolve(__dirname, "..");
const host = new JSDOM("");
const routes = new Map();
const calls = [];
const files = new Map();
let activeEditor;

function fetchPost(url, request, done) {
  calls.push({ url, request });
  if (url === "/api/file/putFile") {
    const file = request.get("file");
    if (file) files.set(request.get("path"), file);
    return done({ code: 0 });
  }
  if (url === "/api/file/removeFile") return done({ code: 0 });
  assert(routes.has(url), url);
  done({ code: 0, data: routes.get(url)(request) });
}

const context = {
  exports: {}, console, setTimeout, clearTimeout, TextEncoder, TextDecoder, FormData, Blob, Headers,
  window: host.window, document: host.window.document, DOMParser: host.window.DOMParser, btoa,
  require(name) {
    if (name !== "siyuan") throw new Error(name);
    return { Plugin: class { async saveData() {} }, fetchPost, showMessage() {}, Constants: {},
      getActiveEditor: () => activeEditor };
  }
};
vm.runInNewContext(fs.readFileSync(path.join(root, "index.js"), "utf8") +
  "\nthis.api = {tableWidth, databaseTable, readDatabase, assetName, databaseText};", context);
const plugin = new context.exports.default();
Object.assign(plugin.settings, {
  math: "off", highlight: "off", domain: "https://example.org", autoCopyLink: false,
  notify: false, confirmOverwrite: false
});
plugin.sharedAssets = {};
const doc = { id: "20261222111505-design1", name: "Design studio" };
const records = [
  ["Library wayfinding", "In review", "Maya Chen", "Research,Print", 8, "Jan 12", false],
  ["Coastal trail map", "In progress", "Noah Silva", "Illustration,Print", 12, "Jan 15", false],
  ["Exhibition catalogue", "Ready", "Inés Torres", "Editorial,Print", 24, "Jan 17", true],
  ["Museum audio guide", "In progress", "Leo Martin", "Digital,Research", 16, "Jan 20", false],
  ["Botanical archive", "Ready", "Maya Chen", "Digital", 2, "Jan 22", true],
  ["City atlas", "In review", "Inés Torres", "Editorial,Illustration", 10, "Jan 23", false],
  ["Studio open day", "Planned", "Noah Silva", "Print", 6, "Jan 27", false],
  ["Field notes", "Planned", "Leo Martin", "Editorial", 0, "Jan 28", false]
];
const columns = [
  ["Project", "block"], ["Status", "select"], ["Owner", "text"], ["Topics", "mSelect"],
  ["Hours", "number"], ["Due date", "date"], ["Approved", "checkbox"], ["Private field", "text"]
].map(([name, type], i) => ({ id: "key" + i, name, type, hidden: i === 7 }));
const tags = (text, colors) => text.split(",").map(content => ({ content, color: colors[content] }));
function makeRow([title, status, owner, topics, hours, due, checked], i) {
  const values = [
    { block: { content: title } },
    { mSelect: tags(status, { "In progress": 1, "In review": 2, Ready: 3, Planned: 0 }) },
    { text: { content: owner } },
    { mSelect: tags(topics, { Research: 6, Print: 4, Editorial: 2, Illustration: 5, Digital: 1 }) },
    { number: { isNotEmpty: true, formattedContent: String(hours), content: hours } },
    { date: { isNotEmpty: true, content: Date.parse(due + " 2027 12:00"), formattedContent: due + ", 2027" } },
    { checkbox: { checked } }, { text: { content: "HIDDEN_SECRET" } }
  ];
  return { id: "row" + i, cells: values.map((value, j) => ({ value: { ...value, type: columns[j].type, keyID: columns[j].id } })) };
}
const rows = records.map(makeRow);
const db = { name: "Projects", viewID: "selected", viewType: "table", view: { columns, rows, rowCount: rows.length } };
const source = '<div data-type="NodeAttributeView" data-node-id="original" data-av-id="db" custom-sy-av-view="selected"></div>';
const flattened = '<div data-type="NodeTable" data-node-id="temporary"><div><table><caption>Projects</caption>' +
  '<thead><tr><th>Project</th></tr></thead><tbody><tr><td>RAW_SECRET</td></tr></tbody></table></div></div>';
const normal = '<div data-type="NodeTable" data-node-id="ordinary"><table><tbody><tr><td>Regular table</td></tr></tbody></table></div>';
const renderAPI = "/api/av/renderAttributeView";
const domAPI = "/api/block/getBlockDOM";
const exportAPI = "/api/export/exportHTML";
const infoAPI = "/api/block/getDocInfo";
routes.set(infoAPI, () => ({ name: doc.name }));
routes.set(exportAPI, () => ({ content: flattened }));
routes.set(domAPI, () => ({ dom: source }));
routes.set(renderAPI, request => {
  assert.equal(request.id, "db");
  assert.equal(request.viewID, "selected");
  assert.equal(request.blockID, "original");
  assert.equal(request.createIfNotExist, false);
  return db;
});

async function publish(mode = "auto", width = "100%") {
  plugin.settings.databaseMode = mode;
  plugin.settings.tableWidth = width;
  return plugin.publishOne({ ...doc }, 0);
}
function open(html) {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://example.org/demo/" });
  const w = dom.window;
  const d = w.document;
  for (const script of d.scripts) w.eval(script.textContent);
  d.dispatchEvent(new w.Event("DOMContentLoaded"));
  return d;
}
function change(input, value) {
  assert(input);
  input.value = value;
  input.dispatchEvent(new input.ownerDocument.defaultView.Event(input.tagName === "SELECT" ? "change" : "input"));
}
function button(el, text) {
  const btn = Array.from(el.querySelectorAll("button")).find(b => b.textContent === text);
  assert(btn, text);
  btn.click();
}
async function verifyTitles() {
  const name = "Juegos de mesa";
  const element = host.window.document.createElement("div");
  element.innerHTML = '<div class="protyle-title__input">Juegos de mesa</div>' +
    '<div hidden><span>Desktop</span><span>Tablet</span><span>Mobile</span>Font familyFont Size</div>';
  const id = "20261222111505-games01";
  activeEditor = { protyle: { block: { rootID: id }, title: { element } } };
  const current = plugin.currentDoc();
  const content = "<h1>" + name + "</h1><p>Catálogo</p>";
  routes.set(exportAPI, () => ({ name, content }));
  routes.set(infoAPI, () => ({ name }));
  const file = await plugin.standaloneFile(current, "auto", "100%");
  const d = new JSDOM(file.html).window.document;
  assert.equal(d.querySelector("h1").textContent, name);
  assert.equal(d.querySelectorAll("h1").length, 1);
  assert.equal(d.title, name + " · Light Share Views");
  assert.equal(d.querySelector('meta[property="og:title"]').content, name);
  assert.equal(file.slug, "views-juegos-de-mesa-games01");
  d.defaultView.close();

  // Regenerate a page saved by an older version without breaking its shared URL.
  const slug = "views-juegos-de-mesadesktoptabletmobile-games01";
  plugin.state.slugs[id] = slug;
  plugin.state.pages[slug] = { docId: id, docName: element.textContent };
  const result = await plugin.publishOne({ id, name: element.textContent }, 0, { quiet: true });
  assert.equal(result.slug, slug);
  assert.equal(result.title, name);
  assert.equal(plugin.state.pages[slug].docName, name);

  // Export filenames may lose punctuation that belongs in the actual document title.
  const punctuated = "Desktop: Font Size & Tablet?";
  routes.set(infoAPI, () => ({ name: punctuated }));
  routes.set(exportAPI, () => ({ name: "Desktop Font Size & Tablet", content: "<p>Example</p>" }));
  assert.equal((await plugin.prepareDocument(current, true)).title, punctuated);
  routes.set(infoAPI, () => { throw new Error("Metadata unavailable"); });
  assert.equal((await plugin.prepareDocument(current, true)).title, "Desktop Font Size & Tablet");
}

async function verify() {
  const { tableWidth, assetName, readDatabase, databaseText } = context.api;
  for (const value of ["100%", "85%", "1200px"]) assert.equal(tableWidth(value), value);
  for (const value of ["101%", "0px", "900px; color:red", "12em"]) assert.equal(tableWidth(value), "");
  assert.equal(assetName("assets/Mi%20portada%20%C3%B1.png"), "Mi portada ñ.png");
  assert.equal(assetName("assets/..%2Fprivate"), "");
  assert.equal(databaseText({ type: "rollup", rollup: { contents: [{type: "number", number: {content: 0}}] } }), "0");
  assert.equal(databaseText({ type: "text", text: { content: "private" }, hasRenderTemplate: true }), "");

  // An offline export may read the kernel, but must never publish or change a link.
  plugin.settings.storageMode = "vps";
  plugin.settings.remoteBase = "https://example.invalid";
  plugin.settings.remoteToken = "NOT_FOR_EXPORT";
  const download = await plugin.standaloneFile(doc, "cards", "90%");
  assert.equal(files.size, 0);
  assert(!calls.some(c => c.url.startsWith("/api/file/")));
  assert(!download.html.includes("NOT_FOR_EXPORT"));
  assert.match(download.html, /data-database-mode="cards"/);
  assert.match(download.html, /--table-width:90%/);
  assert.equal(Object.keys(plugin.state.pages).length, 0);
  plugin.settings.storageMode = "local";
  const result = await publish();
  const staticResult = await publish("static", "1120px");
  if (process.argv.includes("--demo")) {
    fs.mkdirSync(path.join(root, "dist"), { recursive: true });
    fs.writeFileSync(path.join(root, "dist", "interactive.html"), result.html);
    fs.writeFileSync(path.join(root, "dist", "static.html"), staticResult.html);
  }
  for (const html of [result.html, staticResult.html]) {
    assert(!/HIDDEN_SECRET|Private field|RAW_SECRET|\/api\/av\/|data-av-id|key[0-7]/.test(html));
    assert.match(html, /lang="en"/);
    assert.doesNotMatch(html, /\p{Script=Han}/u);
    assert.equal(new JSDOM(html).window.document.querySelectorAll("tbody tr").length, 8);
  }
  const stat = open(staticResult.html);
  assert.equal(stat.querySelector(".sy-db-tools"), null);
  assert.equal(stat.querySelector(".sy-db-columns"), null);
  assert(!staticResult.html.includes("function enableDatabaseViews"));
  assert.equal(stat.querySelector(".sy-layout").style.getPropertyValue("--table-width"), "1120px");
  stat.defaultView.close();

  const d = open(result.html);
  const el = d.querySelector(".sy-db");
  const count = () => el.querySelectorAll("tbody tr").length;
  const field = n => el.querySelectorAll('[aria-label="Filter field"]')[n];
  const op = n => el.querySelectorAll('[aria-label="Filter operator"]')[n];
  const value = n => el.querySelectorAll('[aria-label="Filter value"]')[n];
  const checks = Array.from(el.querySelectorAll(".sy-db-column-list input"));
  const headers = () => Array.from(el.querySelectorAll("th:not([hidden])"), th => th.textContent);
  const toggle = el.querySelector(".sy-db-columns > button");
  assert.equal(checks.length, 7);
  assert.deepEqual(headers(), columns.slice(0, 7).map(c => c.name));
  button(el, "Columns");
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  checks[2].click();
  assert(!headers().includes("Owner"));
  assert.equal(toggle.dataset.hiddenCount, "1");
  checks[2].dispatchEvent(new d.defaultView.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.equal(d.activeElement, toggle);
  button(el, "Hours");
  assert.deepEqual(Array.from(el.querySelectorAll("tbody tr"), r => r.cells[4].textContent), ["0","2","6","8","10","12","16","24"]);
  button(el, "Filter"); change(field(0), "3"); change(value(0), "Print");
  assert.equal(count(), 4);
  button(el, "Filter"); change(field(1), "4"); change(op(1), "gt"); change(value(1), "9");
  assert.equal(count(), 2);
  button(el, "Columns");
  checks[4].click();
  assert.equal(count(), 2);
  button(el, "Cards");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.equal(el.querySelectorAll(".sy-db-card").length, 2);
  assert.doesNotMatch(el.querySelector(".sy-db-results").textContent, /Owner|Hours/);
  button(el, "Board"); assert.equal(el.querySelectorAll(".sy-db-lane").length, 2);
  assert.doesNotMatch(el.querySelector(".sy-db-results").textContent, /Owner|Hours/);
  button(el, "List"); change(el.querySelector("input[type=search]"), "INÉS");
  assert.equal(el.querySelectorAll(".sy-db-card").length, 1);
  assert.doesNotMatch(el.querySelector(".sy-db-results").textContent, /Inés|Owner|Hours/);
  change(el.querySelector("input[type=search]"), "nothing");
  assert(!el.querySelector(".sy-db-empty").hidden);
  button(el, "Reset"); button(el, "Table"); assert.equal(count(), 8);
  assert.equal(el.querySelectorAll("tbody td[hidden]").length, 16);
  button(el, "Cards");
  button(el, "Columns");
  checks.slice(0, -1).forEach(check => { if (check.checked) check.click(); });
  assert(checks.at(-1).disabled);
  assert.equal(el.querySelector(".sy-db-name"), null);
  button(el, "Show all");
  assert(checks.every(check => check.checked && !check.disabled));
  assert.equal(el.querySelectorAll(".sy-db-name").length, 8);
  assert.equal(toggle.dataset.hiddenCount, undefined);
  button(el, "Table");
  assert.deepEqual(headers(), columns.slice(0, 7).map(c => c.name));
  assert.equal(el.querySelectorAll("tbody td[hidden]").length, 0);
  assert.equal(el.querySelector("tbody tr td").textContent, records[0][0]);
  button(el, "Filter"); change(field(0), "5"); change(op(0), "lt"); change(value(0), "2027-01-17");
  assert.equal(count(), 2);
  change(field(0), "6"); change(value(0), "Checked"); assert.equal(count(), 2);
  el.querySelector('[aria-label="Remove filter"]').click();
  assert.equal(count(), 8);
  d.defaultView.close();

  // Per-link changes reuse the existing snapshot, including after unlocking.
  const callsBefore = calls.filter(c => c.url === renderAPI).length;
  assert(await plugin.applyShareProtection(result, { password: "1357", databaseMode: "board", tableWidth: "85%" }));
  assert.equal(calls.filter(c => c.url === renderAPI).length, callsBefore);
  const html = await files.get(result.renderArgs.pageDir + "/index.html").text();
  const locked = open(html);
  assert.equal(locked.querySelector(".sy-db-tools"), null);
  assert.equal(locked.querySelector('meta[name=description]').content, "");
  locked.querySelector(".sy-gate__input").value = "1357";
  locked.querySelector(".sy-gate__submit").click();
  assert.equal(locked.querySelectorAll(".sy-db-lane").length, 4);
  assert.equal(locked.querySelector(".sy-layout").style.getPropertyValue("--table-width"), "85%");
  locked.defaultView.close();
  assert.match((await publish()).html, /data-database-mode="board"/);
  plugin.state = { pages: {}, slugs: {} };

  // Same page, one ordinary table and two database blocks, in different layouts.
  // Property order in the view can differ from cell order in the API response.
  const gallery = { ...db, viewType: "gallery", view: { fields: [columns[2], columns[7], columns[0], columns[1]], cards: [{ id: "card", values: rows[0].cells, coverURL: "https://example.org/book.jpg" }], cardCount: 1 } };
  const second = source.replace("original", "other");
  routes.set(domAPI, () => ({ dom: source + normal + second }));
  routes.set(exportAPI, () => ({ content: flattened + normal + second }));
  routes.set(renderAPI, req => req.blockID === "other" ? gallery : db);
  const multi = open((await publish()).html);
  assert.equal(multi.querySelectorAll(".sy-db").length, 2);
  assert.equal(multi.querySelectorAll(".sy-table-wrap").length, 3);
  assert.equal(multi.querySelector(".sy-db-image").src, "https://example.org/book.jpg");
  const [first, secondDB] = multi.querySelectorAll(".sy-db");
  assert.deepEqual(Array.from(secondDB.querySelectorAll("th"), th => th.textContent), ["Owner", "Project", "Status"]);
  assert.equal(secondDB.querySelector("td").textContent, "Maya Chen");
  assert.equal(secondDB.querySelector(".sy-db-name").textContent, "Library wayfinding");
  button(secondDB, "Columns");
  secondDB.querySelector(".sy-db-column-list input").click();
  assert.equal(secondDB.querySelector(".sy-db-image"), null);
  assert.equal(first.querySelector("th[hidden]"), null);
  assert.equal(multi.querySelector('[data-type="NodeTable"] td').hidden, false);
  change(multi.querySelector("input[type=search]"), "No match");
  assert.equal(multi.querySelectorAll(".sy-db-card").length, 1);
  multi.defaultView.close();
  routes.set(domAPI, () => ({ dom: source }));
  await assert.rejects(publish(), /Cannot safely match/);
  routes.set(exportAPI, () => ({ content: source }));
  routes.set(renderAPI, () => ({ ...db, view: { columns, rows: [], rowCount: 0 } }));
  assert.match((await publish()).html, /No records/);
  const malicious = makeRow(['</template><script>alert(1)</script>{{FOOTER_NOTE}}', ...records[0].slice(1)], 0);
  routes.set(renderAPI, () => ({ ...db, view: { columns, rows: [malicious], rowCount: 1 } }));
  const escaped = await publish();
  assert(escaped.html.includes("&lt;/template&gt;&lt;script&gt;alert(1)&lt;/script&gt;{{FOOTER_NOTE}}"));

  routes.set(renderAPI, req => ({ ...db, view: { columns, groups: [
    { id: "a", name: "A", rows: req.page === 1 ? [rows[0]] : [rows[1]], rowCount: 2 },
    { id: "b", name: "B", rows: req.page === 1 ? [rows[0]] : [], rowCount: 1 },
    { id: "hidden", name: "Hidden", groupHidden: 2, rows: [rows[2]], rowCount: 1 }
  ] } }));
  const grouped = await readDatabase({}, () => false);
  assert.equal(grouped.rows.length, 2);
  assert.deepEqual(Array.from(grouped.rows[0].groups), ["A", "B"]);
  routes.set(renderAPI, () => ({ ...db, view: { columns, rows: [rows[0]], rowCount: 2 } }));
  await assert.rejects(readDatabase({}, () => false), /Could not read/);
  await assert.rejects(readDatabase({}, () => true), /cancelled/);
  await verifyTitles();
  host.window.close();
  console.log("Document title, database export, privacy, pagination, views, columns, filters, sorting and access code tests passed.");
}
verify().catch(e => { console.error(e); process.exitCode = 1; });
