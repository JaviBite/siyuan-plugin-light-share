// Bundle resources in the single entry point expected by the SiYuan plugin loader.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const manifest = JSON.parse(read("plugin.json"));
const lines = read("index.js").split("\n");
function setConstant(name, value) {
  const prefix = "const " + name + " = ";
  const index = lines.findIndex(line => line.startsWith(prefix));
  if (index < 0) throw new Error("Missing constant " + name);
  lines[index] = prefix + JSON.stringify(value) + ";";
}
setConstant("PLUGIN_NAME", manifest.name);
setConstant("PLUGIN_VERSION", manifest.version);
setConstant("I18N_FALLBACK", JSON.parse(read("i18n/en_US.json")));
setConstant("PAGE_CSS", read("design/siyuan-share-tokens.css").replace(/\/\*[\s\S]*?\*\//g, ""));
setConstant("PAGE_SKELETON", read("design/siyuan-share-skeleton.html"));
fs.writeFileSync(path.join(root, "index.js"), lines.join("\n"));
console.log("Bundled page styles, template and English strings.");
