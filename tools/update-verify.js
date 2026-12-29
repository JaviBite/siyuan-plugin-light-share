"use strict";

// Run after python3 tools/pack.py. No network or local SiYuan instance required.
const assert = require("node:assert/strict");
const { createHash, webcrypto } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file));
const manifest = JSON.parse(read("plugin.json"));
const sums = read("dist/SHA256SUMS");
const release = {
  draft: false, prerelease: false, tag_name: "v" + manifest.version,
  assets: [{ name: "SHA256SUMS", digest: "sha256:" + createHash("sha256").update(sums).digest("hex") }]
};
const active = "/data/plugins/" + manifest.name;
const old = "1.7.1";
const previous = { ...manifest, version: old };
const original = JSON.stringify(previous);
const entry = read("index.js").toString().replace('const PLUGIN_VERSION = "' + manifest.version + '"',
  'const PLUGIN_VERSION = "' + old + '"');

function fixture(options = {}) {
  const local = new Map([[active + "/plugin.json", original], [active + "/index.js", "old code"]]);
  const requests = [], writes = [], timers = new Map();
  let moves = 0;
  async function fetch(url, init) {
    if (url === "/api/file/getFile") {
      const file = JSON.parse(init.body).path;
      assert(local.has(file), file);
      if (options.diskError && file.endsWith("/index.js")) return new Response("short write");
      return new Response(local.get(file));
    }
    requests.push(url);
    assert.equal(init.credentials, "omit");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers, undefined);
    if (url === "https://api.github.com/repos/JaviBite/siyuan-plugin-light-share/releases/latest") {
      if (options.unpublished) return new Response(null, { status: 404 });
      return Response.json({ ...release, ...options.release });
    }
    const prefix = "https://raw.githubusercontent.com/JaviBite/siyuan-plugin-light-share/refs/tags/" + release.tag_name + "/";
    assert(url.startsWith(prefix));
    const file = url.slice(prefix.length);
    return new Response(options.corrupt && file === "index.js" ? "bad download" : read(file));
  }
  async function dispatch(url, request) {
    if (url === "/api/file/readDir") return { code: 0, data: options.checkout ? [{ name: ".git", isDir: true }] : [] };
    writes.push(url);
    if (url === "/api/file/putFile") {
      assert(request.get("path").startsWith("/temp/" + manifest.name + "-"));
      local.set(request.get("path"), new Uint8Array(await request.get("file").arrayBuffer()));
    } else if (url === "/api/file/renameFile") {
      if (++moves === 2 && options.swapError) return { code: -1, msg: "rename failed" };
      for (const [file, contents] of Array.from(local)) {
        if (!file.startsWith(request.path + "/")) continue;
        local.delete(file);
        local.set(request.newPath + file.slice(request.path.length), contents);
      }
    } else if (url === "/api/file/removeFile") {
      assert(request.path.startsWith("/temp/"));
      for (const file of local.keys()) if (file.startsWith(request.path + "/")) local.delete(file);
    } else throw new Error(url);
    return { code: 0 };
  }
  const context = {
    console, exports: {}, crypto: webcrypto, AbortController, fetch, Headers, FormData, Blob, Uint8Array,
    TextEncoder, TextDecoder, window: { siyuan: { config: { system: { kernelVersion: options.kernel || "3.9.1" } } } },
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; },
    clearTimeout(id) { timers.delete(id); },
    require(name) {
      assert.equal(name, "siyuan");
      return { Plugin: class {}, showMessage() {}, Constants: {},
        fetchPost(url, request, ok, _, failure) { dispatch(url, request).then(ok, failure); } };
    }
  };
  vm.runInNewContext(entry, context);
  return { plugin: new context.exports.default(), local, requests, writes, timers };
}

async function verify() {
  const { plugin, local, requests, timers } = fixture();
  plugin.scheduleUpdates();
  assert.equal(timers.size, 0);
  assert.equal(requests.length, 0);
  plugin.settings.autoUpdate = true;
  plugin.scheduleUpdates();
  const [check] = timers.keys();
  timers.delete(check);
  check();
  assert(Array.from(timers.values()).includes(86400000));
  const status = {};
  await plugin.checkForUpdate(status);
  assert.equal(plugin.installedUpdate, manifest.version, status.textContent);
  assert.equal(timers.size, 0);
  assert.equal(requests.length, 10);
  assert.equal(local.get("/temp/" + manifest.name + "-backup-" + old + "/plugin.json"), original);
  for (const line of sums.toString().trim().split("\n")) {
    const file = line.split("  ")[1];
    assert.deepEqual(Buffer.from(local.get(active + "/" + file)), read(file));
  }
  await plugin.checkForUpdate(status);
  assert.equal(requests.length, 10);
  for (const [options, expected] of [
    [{ release: { tag_name: "v1.7.1" } }, /up to date/],
    [{ release: { tag_name: "v1.2.0" } }, /up to date/],
    [{ unpublished: true }, /No public stable release/],
    [{ release: { tag_name: "v1.9.0-beta.1" } }, /verify/],
    [{ release: { prerelease: true } }, /verify/],
    [{ release: { draft: true } }, /verify/],
    [{ release: { assets: [] } }, /verify/],
    [{ corrupt: true }, /verify/],
    [{ kernel: "3.0.0" }, /requires SiYuan/],
    [{ diskError: true }, /verify/],
    [{ checkout: true }, /standard installation/],
    [{ swapError: true }, /rename failed/]
  ]) {
    const ctx = fixture(options);
    const result = {};
    await ctx.plugin.checkForUpdate(result);
    assert.match(result.textContent, expected);
    if (!options.diskError && !options.checkout && !options.swapError) assert.equal(ctx.writes.length, 0);
    assert.equal(ctx.local.size, 2);
    assert.equal(ctx.local.get(active + "/index.js"), "old code");
    assert.equal(ctx.local.get(active + "/plugin.json"), original);
  }
  console.log("Update scheduling, release checks, install, backup and rollback tests passed.");
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
