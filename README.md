# Light Share Views

Export a SiYuan document as an HTML file or publish a read-only page. Readers can switch between **Table**, **Cards**, **List** and **Board**, search records, combine filters and change the sort order. You can also export a static table at a width you choose.

![Light Share Views displaying the Projects database in table view](preview.png)

## Install

1. Extract the manual installation archive `siyuan-light-share-views.zip` into `<workspace>/data/plugins/`. The resulting path should be `data/plugins/siyuan-light-share-views/plugin.json`.
2. Reload SiYuan and enable **Light Share Views** in the list of installed plugins.
3. Right-click a document in the document tree. Choose **Export HTML file…** to try it without publishing.

If you cloned the repository, run `python3 tools/pack.py` to build the archive in `dist/`. The plugin does not require a separate build or a Node.js server at runtime.

This fork uses its own plugin ID, saved settings and publication list. The default `views-` link prefix and `_views-static` asset directory keep new pages separate from the original Light Share defaults. If you use both plugins, use distinct prefixes and review the directories before running either plugin's cleanup tool.

## Updates

Install version 1.8.0 or later once. Right-click the paper plane and choose **Plugin settings → Plugin updates**. Turn on **Install stable updates automatically** and click **Save**. You can also use **Check and install** once without enabling automatic updates.

Automatic updates are off by default. When enabled, the plugin checks [this fork's latest GitHub release](https://github.com/JaviBite/siyuan-plugin-light-share/releases) at startup and every 24 hours while running. Only enable this if you trust the release publisher to install code in your workspace. GitHub receives the update requests without your notes, SiYuan credentials or publishing settings.

The updater verifies the release files against the SHA-256 digest GitHub reports for the release's `SHA256SUMS` asset. It stages the files and backs up the old plugin folder under the workspace's `temp/` directory before switching versions. Use the desktop app, localhost or HTTPS for verification. Reload SiYuan to run the new version. Regenerate previously shared pages to apply export fixes while keeping their URLs.

## Save a local file

Choose **Export HTML file…**, select a database view and a width, then click **Download HTML file**. This produces an unprotected snapshot without creating or changing a public link. The file embeds local images from the export and the database controls. External image URLs still require network access. Other attachments appear as names.

## Publish a link

1. Open **Plugin settings** from the paper plane's context menu. Check the public domain, path prefix and publishing method. The default domain points to the local SiYuan instance.
2. Under **Databases and tables**, choose the default view and maximum width.
3. Right-click a document and choose **Share with Light Share Views**, or click the paper plane to share the current document. This writes the page immediately.
4. In the share dialog, you can override the default view and width for that link. Choose **Apply to link**. Select **Use plugin settings** and clear the width to follow the defaults on future exports.

Local publication writes to `data/public/<slug>/index.html`. The plugin also supports remote SiYuan and Qiniu Kodo publishing. To share outside your machine, use a reachable public domain and configure the public path on your server. Use the share pages console to regenerate, rename, pause, resume or delete published pages.

## Database options

| Option | What the reader sees |
| --- | --- |
| Follow SiYuan | Opens each database in the layout corresponding to its active view. Gallery opens as Cards and Kanban as Board. |
| Interactive table | A grid with sortable headers. Click a heading to cycle through ascending, descending and original order. |
| Cards | A responsive gallery with covers when available and labeled properties. |
| List | Compact rows with titles and inline properties. |
| Board | Cards grouped into lanes. Choose the grouping field or use the exported SiYuan groups. |
| Static table | An HTML table without database controls. The data is readable with JavaScript disabled on unprotected pages. |

**Maximum table width** accepts a percentage such as `100%` or `85%`, or a pixel value such as `1200px`. The default fills the available column. The width also applies to ordinary tables, which retain their original content and have no database controls. Wide tables scroll inside the page on narrow screens.

**Columns** lets readers hide and show fields in each interactive database. Keep at least one field visible. **Show all** restores the exported fields in their original order. The selection follows you across layouts until you reload the page. Search, filters, sorting and board grouping still use the exported data.

The export follows the column or property order of the active SiYuan view. Cards, List and Board display the primary field as a title when visible. To change the initial order or exclude a field from the HTML, rearrange or hide it in that SiYuan view and export again. The reader's **Columns** menu only changes the display.

**Filter** adds a condition. Choose a field and an operator, then enter or select a value. Conditions are combined with AND. Search, filters and sorting stay in effect when switching layouts within a database. **Reset** clears them. Each database on the page has independent controls.

## Scope and privacy

- The export reads the saved view of each database block, including its filters, sort order and visible fields. It reads additional pages as needed and skips hidden groups. Review visible covers, relations, templates and rollups, which can display values from elsewhere.
- Readers get a snapshot. Their changes stay in the browser. Regenerate the page to include changes made in SiYuan.
- The four layouts are HTML representations. Other SiYuan layouts such as calendar and chart do not have dedicated viewers. Rich text in database cells is exported as display text. A database that cannot be matched to its source block stops the export to avoid publishing the raw flattened table.
- All exported values are in the HTML. Reader filters and the optional four-digit access code cannot protect confidential information. The local download does not inherit a public link's code.
- Published page controls and fallback text are in English. Your document content and field names retain their original language. The plugin also includes Chinese UI translations.

## Development

The plugin entry point is `index.js`. Edit the HTML and CSS sources under `design/` and the translations under `i18n/`. Regenerate the bundled resources after changing those files or the manifest.

```sh
npm install --no-save --no-package-lock jsdom jsqr
node tools/refresh-design-assets.js
node tools/selfcheck.js
node tools/runtime-verify.js
node tools/database-verify.js --demo
python3 tools/pack.py
node tools/update-verify.js
```

Open `dist/interactive.html` and `dist/static.html` to compare the same sample records. Database export has been tested with SiYuan 3.9.1. Older versions can return different HTML or database structures.

For a stable release, bump `plugin.json`, regenerate the bundled resources, run the checks above and push the matching `vX.Y.Z` tag. The Release workflow publishes both archives and `SHA256SUMS`. If Actions is disabled, attach those three files from `dist/` to a stable GitHub release for the same tag. Keep the release tag unchanged. A push to a branch alone does not trigger an installation.

## Credits

Based on [Light Share by Mask](https://github.com/gongpz/siyuan-plugin-light-share), version 1.6.1. Distributed under the [MIT license](LICENSE).
