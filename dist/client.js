window.__ModuleLoader__.load({ id: "@local/dsh-my-desktop", factory: (require) => { var module = { exports: {} }; var exports = module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_react28 = require("react");

// src/shared/types.ts
var MY_DESKTOP_NAMESPACE = "dsh-my-desktop";
var MY_DESKTOP_PANEL_ID = "my-desktop";
var MY_DESKTOP_LOCALE_NS = "my-desktop";
var MY_DESKTOP_WIDGET_SLOT = "my-desktop.widget";
var MY_DESKTOP_COMPOSER_SLOT = "my-desktop.composer";
var MY_DESKTOP_SHORTCUT_ID = "my-desktop.open";
var MY_DESKTOP_CACHE_KEY = "dsh.my-desktop.cache.v1";
var WALLPAPER_API_PATH = "/api/my-desktop/wallpaper";
var WALLPAPER_MAX_BYTES = 25 * 1024 * 1024;
var WALLPAPER_LIBRARY_MAX_ITEMS = 8;
var DEFAULT_WALLPAPER_ID = "default";
var WALLPAPER_ALLOWED_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif"
];
var CANONICAL_GRID_COLS = 6;
var MAX_GRID_COLS = 8;
var MAX_GRID_COLUMNS_OPTIONS = [5, 6, 8];
var SPACIOUS_GRID_ROWS = 3;
var CANONICAL_GRID_ROWS = 4;
var MAX_GRID_ROWS = 5;
var GRID_BREAKPOINTS = {
  ultraWide8MinWidth: 1340,
  ultraWide7MinWidth: 1240,
  extraWideMinWidth: 1160,
  wideMinWidth: 940,
  mediumMinWidth: 720
};
var WIDGET_SIZES = ["1x2", "2x1", "2x2", "3x2", "4x2", "4x3"];
var WIDGET_SIZE_SPANS = {
  "1x2": { cols: 1, rows: 2 },
  "2x1": { cols: 2, rows: 1 },
  "2x2": { cols: 2, rows: 2 },
  "3x2": { cols: 3, rows: 2 },
  "4x2": { cols: 4, rows: 2 },
  "4x3": { cols: 4, rows: 3 }
};
var BACKGROUND_PRESETS = [
  "minimal",
  "glow",
  "dotgrid",
  "aurora",
  "horizon",
  "studiofilm"
];
var WALLPAPER_FIT_MODES = ["fill", "fit", "stretch", "tile", "center"];
var ICON_STYLE_PRESETS = ["default", "dark", "tinted"];
var DEFAULT_ICON_TINT_HUE = 216;
var ICON_SIZE_PRESETS = ["compact", "standard", "large"];
var LABEL_STYLE_PRESETS = ["auto", "pill", "clean"];
var GLASS_STYLE_PRESETS = ["crystal", "balanced", "high-contrast"];
var SPOTLIGHT_STYLE_PRESETS = ["pill", "bar"];
var MY_DESKTOP_PROFILE_SCHEMA = "dsh-my-desktop.profile.v1";

// src/client/i18n/index.ts
var import_react = require("react");

// src/client/i18n/dictionaries.ts
var ZH_DICTIONARY = {
  // Navigation & shell
  "nav.label": "\u684C\u9762",
  "desktop.ariaLabel": "\u5E94\u7528\u684C\u9762",
  "desktop.toolbarAria": "\u684C\u9762\u5DE5\u5177\u680F",
  "desktop.toolbar.addWidget": "\u6DFB\u52A0\u5C0F\u7EC4\u4EF6",
  "desktop.toolbar.edit": "\u6574\u7406\u684C\u9762",
  "desktop.toolbar.done": "\u5B8C\u6210",
  "desktop.toolbar.manage": "\u7BA1\u7406\u684C\u9762",
  "desktop.toolbar.settings": "\u684C\u9762\u8BBE\u7F6E",
  "desktop.editMode.hideAppAria": "\u9690\u85CF\u300C{name}\u300D",
  "desktop.editMode.removeWidgetAria": "\u79FB\u9664\u5C0F\u7EC4\u4EF6\u300C{name}\u300D",
  "desktop.page.label": "\u7B2C {n} \u9875",
  "desktop.page.dotsAria": "\u684C\u9762\u9875\u9762\u5BFC\u822A",
  "desktop.page.prev": "\u4E0A\u4E00\u9875",
  "desktop.page.next": "\u4E0B\u4E00\u9875",
  "desktop.empty.title": "\u684C\u9762\u6682\u65E0\u53EF\u89C1\u5E94\u7528",
  "desktop.empty.description": "\u70B9\u51FB\u53F3\u4E0A\u89D2\u300C\u7BA1\u7406\u684C\u9762\u300D\u5F00\u542F\u9700\u8981\u5C55\u793A\u7684\u63D2\u4EF6\uFF0C\u6216\u6DFB\u52A0\u5C0F\u7EC4\u4EF6\u88C5\u70B9\u684C\u9762\u3002",
  "desktop.empty.manageAction": "\u7BA1\u7406\u684C\u9762",
  "desktop.edgeHint.prev": "\u4E0A\u4E00\u9875",
  "desktop.edgeHint.next": "\u4E0B\u4E00\u9875",
  "desktop.edgeHint.newPage": "\u65B0\u9875\u9762",
  // Context menu
  "menu.openApp": "\u6253\u5F00\u529F\u80FD\u9875",
  "menu.openSettings": "\u6253\u5F00\u8BBE\u7F6E / \u8BE6\u60C5",
  "menu.customizeIcon": "\u81EA\u5B9A\u4E49\u5916\u89C2",
  "menu.removeFromFolder": "\u79FB\u51FA\u6587\u4EF6\u5939",
  "menu.moveEarlier": "\u5411\u524D\u79FB\u52A8",
  "menu.moveLater": "\u5411\u540E\u79FB\u52A8",
  "menu.movePrevPage": "\u79FB\u5230\u4E0A\u4E00\u9875",
  "menu.moveNextPage": "\u79FB\u5230\u4E0B\u4E00\u9875",
  "menu.moveIntoFolder": "\u79FB\u5165\u6587\u4EF6\u5939\u300C{name}\u300D",
  "menu.hideApp": "\u4ECE\u684C\u9762\u9690\u85CF",
  "menu.openFolder": "\u6253\u5F00\u6587\u4EF6\u5939",
  "menu.renameFolder": "\u91CD\u547D\u540D\u6587\u4EF6\u5939",
  "menu.resizeWidget": "\u5207\u6362\u5C3A\u5BF8",
  "menu.openOwningPlugin": "\u6253\u5F00\u6240\u5C5E\u63D2\u4EF6",
  "menu.removeWidget": "\u4ECE\u684C\u9762\u79FB\u9664",
  // Folders
  "folder.defaultTitle": "\u65B0\u5EFA\u6587\u4EF6\u5939",
  "folder.renameHint": "\u70B9\u51FB\u91CD\u547D\u540D\u6587\u4EF6\u5939",
  "folder.renameAria": "\u6587\u4EF6\u5939\u540D\u79F0",
  "folder.close": "\u5173\u95ED\u6587\u4EF6\u5939",
  "folder.dragOutHint": "\u62D6\u51FA\u6846\u5916\u4EE5\u79FB\u56DE\u684C\u9762",
  "folder.mergePreview": "\u677E\u624B\u5408\u5E76\u4E3A\u6587\u4EF6\u5939",
  "folder.appendPreview": "\u677E\u624B\u52A0\u5165\u6587\u4EF6\u5939",
  "folder.itemCount": "{count} \u4E2A\u5E94\u7528",
  // Icon customize dialog
  "customize.title": "\u81EA\u5B9A\u4E49\u56FE\u6807\u5916\u89C2",
  "customize.nameLabel": "\u663E\u793A\u540D\u79F0",
  "customize.namePlaceholder": "\u7559\u7A7A\u5219\u4F7F\u7528\u9ED8\u8BA4\u540D\u79F0",
  "customize.symbolLabel": "\u81EA\u5B9A\u4E49\u7B26\u53F7 / Emoji",
  "customize.symbolAuto": "\u9ED8\u8BA4",
  "customize.symbolVectors": "\u6781\u7B80\u77E2\u91CF",
  "customize.symbolEmojis": "\u5E38\u7528 Emoji",
  "customize.paletteLabel": "\u5E95\u5EA7\u8272\u677F",
  "customize.paletteAuto": "\u81EA\u52A8",
  "customize.customIconNote": "\u6B64\u63D2\u4EF6\u63D0\u4F9B\u81EA\u5E26\u56FE\u6807\uFF1B\u9009\u62E9\u81EA\u5B9A\u4E49\u7B26\u53F7\u6216\u8272\u677F\u53EF\u8986\u76D6\u9ED8\u8BA4\u5916\u89C2\u3002",
  "customize.reset": "\u6062\u590D\u9ED8\u8BA4",
  "customize.cancel": "\u53D6\u6D88",
  "customize.save": "\u4FDD\u5B58",
  // Toast & undo
  "toast.appHidden": "\u5DF2\u9690\u85CF\u300C{name}\u300D",
  "toast.widgetRemoved": "\u5DF2\u79FB\u9664\u5C0F\u7EC4\u4EF6\u300C{name}\u300D",
  "toast.widgetAdded": "\u5DF2\u6DFB\u52A0\u5C0F\u7EC4\u4EF6\u300C{name}\u300D",
  "toast.layoutReset": "\u684C\u9762\u5E03\u5C40\u5DF2\u91CD\u7F6E\u4E3A\u9ED8\u8BA4",
  "toast.layoutCompacted": "\u5DF2\u81EA\u52A8\u5BF9\u9F50\u684C\u9762\u5E03\u5C40",
  "toast.layoutAlreadyCompact": "\u684C\u9762\u5E03\u5C40\u5DF2\u7D27\u51D1\u5BF9\u9F50",
  "toast.undo": "\u64A4\u9500",
  "toast.dismiss": "\u5173\u95ED",
  "toast.saveFailed": "\u684C\u9762\u914D\u7F6E\u4FDD\u5B58\u5931\u8D25\uFF0C\u5DF2\u4FDD\u7559\u672C\u5730\u66F4\u6539",
  "toast.wallpaperMissing": "\u672C\u673A\u58C1\u7EB8\u6587\u4EF6\u4E0D\u5B58\u5728\uFF0C\u5DF2\u56DE\u9000\u81F3\u5185\u7F6E\u80CC\u666F",
  // Spotlight chat pill & embedded composer
  "spotlight.placeholder": "\u8F93\u5165\u4EFB\u52A1\u3001\u641C\u7D22\u5E94\u7528\u6216\u5F00\u59CB\u65B0\u5BF9\u8BDD\u2026",
  "spotlight.draftPrefix": "\u8349\u7A3F\uFF1A",
  "spotlight.openAria": "\u5C55\u5F00\u5BF9\u8BDD\u4E0E\u5FEB\u641C\u9762\u677F",
  "spotlight.closeAria": "\u6536\u8D77\u9762\u677F",
  "spotlight.escHint": "Esc \u6536\u8D77",
  "spotlight.noWorkspaceHint": "\u8BF7\u9009\u62E9\u4E00\u4E2A\u5DE5\u4F5C\u533A\u4EE5\u5F00\u59CB\u5BF9\u8BDD",
  "spotlight.loading": "\u6B63\u5728\u51C6\u5907\u5BF9\u8BDD\u2026",
  "spotlight.mode.chat": "AI \u5BF9\u8BDD",
  "spotlight.mode.search": "\u5FEB\u901F\u68C0\u7D22",
  "spotlight.search.placeholder": "\u641C\u7D22\u63D2\u4EF6\u3001\u6700\u8FD1\u4F1A\u8BDD\u6216\u5DE5\u4F5C\u533A\u2026",
  "spotlight.search.clearAria": "\u6E05\u7A7A\u641C\u7D22",
  "spotlight.search.empty": "\u672A\u627E\u5230\u5339\u914D\u7684\u5E94\u7528\u3001\u4F1A\u8BDD\u6216\u5DE5\u4F5C\u533A",
  "spotlight.search.quickJump": "\u5FEB\u6377\u76F4\u8FBE",
  "spotlight.search.resultsCount": "{count} \u9879\u7ED3\u679C",
  "spotlight.search.kind.app": "\u5E94\u7528",
  "spotlight.search.kind.session": "\u4F1A\u8BDD",
  "spotlight.search.kind.workspace": "\u5DE5\u4F5C\u533A",
  "spotlight.search.navHint": "\u2191\u2193 \u9009\u62E9 \xB7 \u21B5 \u76F4\u8FBE \xB7 Esc \u6536\u8D77",
  "spotlight.error.sessionsUnavailable": "\u4F1A\u8BDD\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5",
  "spotlight.error.invalidSessionRef": "\u65E0\u6CD5\u7ED1\u5B9A\u76EE\u6807\u4F1A\u8BDD\uFF08{id}\uFF09\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00",
  "spotlight.error.uiWorkspaceUnavailable": "\u5DE5\u4F5C\u533A\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5",
  // Widgets
  "widget.gallery.title": "\u6DFB\u52A0\u5C0F\u7EC4\u4EF6",
  "widget.menuAria": "{title} \u83DC\u5355",
  "widget.gallery.subtitle": "\u9009\u62E9\u5C3A\u5BF8\u540E\u4E00\u952E\u6DFB\u52A0\u5230\u5F53\u524D\u684C\u9762\u9875",
  "widget.gallery.empty": "\u6682\u65E0\u53EF\u7528\u5C0F\u7EC4\u4EF6",
  "widget.gallery.add": "\u6DFB\u52A0\u5230\u684C\u9762",
  "widget.gallery.builtinGroup": "\u684C\u9762\u5185\u7F6E",
  "widget.gallery.thirdPartyGroup": "\u5DF2\u5B89\u88C5\u63D2\u4EF6",
  "widget.gallery.previewAria": "{title}\uFF08{size}\uFF09\u5B9E\u65F6\u9884\u89C8",
  "widget.gallery.previewFallback": "\u5B9E\u65F6\u9884\u89C8\u6682\u4E0D\u53EF\u7528",
  "widget.error.title": "\u5C0F\u7EC4\u4EF6\u52A0\u8F7D\u5F02\u5E38",
  "widget.error.retry": "\u91CD\u8BD5",
  "widget.error.remove": "\u79FB\u9664",
  "widget.missing.title": "\u5C0F\u7EC4\u4EF6\u4E0D\u53EF\u7528",
  "widget.missing.description": "\u6240\u5C5E\u63D2\u4EF6\u53EF\u80FD\u5DF2\u505C\u7528\u6216\u5378\u8F7D",
  "widget.clock.title": "\u65F6\u949F\u4E0E\u65E5\u671F",
  "widget.clock.description": "\u5B9E\u65F6\u5C55\u793A\u5F53\u524D\u65F6\u95F4\u3001\u65E5\u671F\u3001\u661F\u671F\u4E0E\u95EE\u5019\u8BED",
  "widget.clock.styleLabel": "\u8868\u76D8\u98CE\u683C",
  "widget.clock.styleDigital": "\u73B0\u4EE3\u6570\u5B57",
  "widget.clock.styleAnalog": "\u7ECF\u5178\u6A21\u62DF",
  "widget.clock.greetingMorning": "\u65E9\u4E0A\u597D",
  "widget.clock.greetingAfternoon": "\u4E0B\u5348\u597D",
  "widget.clock.greetingEvening": "\u665A\u4E0A\u597D",
  "widget.clock.greetingNight": "\u591C\u6DF1\u4E86",
  "widget.recent.title": "\u6700\u8FD1\u4F1A\u8BDD",
  "widget.recent.description": "\u5FEB\u901F\u7EED\u804A\u6700\u8FD1\u6D3B\u8DC3\u7684\u5DE5\u4F5C\u533A\u5BF9\u8BDD",
  "widget.recent.empty": "\u6682\u65E0\u8FD1\u671F\u4F1A\u8BDD",
  "widget.recent.startChat": "\u5F00\u59CB\u65B0\u5BF9\u8BDD",
  "widget.recent.running": "\u8FD0\u884C\u4E2D",
  "widget.recent.untitled": "\u672A\u547D\u540D\u5BF9\u8BDD",
  "widget.recent.justNow": "\u521A\u521A",
  "widget.recent.minutesAgo": "{n} \u5206\u949F\u524D",
  "widget.recent.hoursAgo": "{n} \u5C0F\u65F6\u524D",
  "widget.recent.daysAgo": "{n} \u5929\u524D",
  "widget.pulse.title": "\u5DE5\u4F5C\u533A\u6982\u89C8",
  "widget.pulse.description": "\u4E00\u89C8\u6D3B\u8DC3\u5DE5\u4F5C\u533A\u3001\u8FD0\u884C\u4E2D\u4F1A\u8BDD\u4E0E\u5DF2\u542F\u7528\u5E94\u7528",
  "widget.pulse.workspaces": "\u5DE5\u4F5C\u533A",
  "widget.pulse.running": "\u8FD0\u884C\u4E2D",
  "widget.pulse.sessions": "\u4F1A\u8BDD",
  "widget.pulse.apps": "\u5E94\u7528",
  "widget.pulse.quickLaunch": "\u5FEB\u901F\u8FDB\u5165\u5DE5\u4F5C\u533A",
  "widget.pulse.newChat": "\u65B0\u5EFA\u5BF9\u8BDD",
  "widget.pulse.noWorkspaces": "\u5C1A\u672A\u6253\u5F00\u4EFB\u4F55\u5DE5\u4F5C\u533A",
  "widget.approvals.title": "\u7B49\u5F85\u5BA1\u6279",
  "widget.approvals.description": "\u5B9E\u65F6\u6C47\u805A\u9700\u8981\u5BA1\u6279\u7684\u4F1A\u8BDD\uFF0C\u70B9\u51FB\u76F4\u8FBE\u5BF9\u5E94\u5BF9\u8BDD\u5904\u7406",
  "widget.approvals.badge": "\u5F85\u5BA1\u6279",
  "widget.approvals.countBadge": "{count} \u5F85\u5BA1\u6279",
  "widget.approvals.emptyTitle": "\u6682\u65E0\u5F85\u5BA1\u6279\u4F1A\u8BDD",
  "widget.approvals.emptyDesc": "\u6240\u6709\u8FD0\u884C\u4E2D\u7684\u4F1A\u8BDD\u5747\u65E0\u9700\u4EBA\u5DE5\u786E\u8BA4",
  "widget.approvals.openAria": "\u8FDB\u5165\u5F85\u5BA1\u6279\u4F1A\u8BDD\u300C{title}\u300D",
  "widget.approvals.previewTitle1": "\u90E8\u7F72\u751F\u4EA7\u73AF\u5883\u914D\u7F6E\u53D8\u66F4",
  "widget.approvals.previewTitle2": "\u6E05\u7406\u65E7\u7248\u6784\u5EFA\u7F13\u5B58\u4E0E\u65E5\u5FD7",
  "widget.approvals.previewTitle3": "\u66F4\u65B0\u6570\u636E\u5E93\u8FDE\u63A5\u6C60\u53C2\u6570",
  // Shortcuts
  "shortcut.commandLabel": "\u8FD4\u56DE\u684C\u9762",
  "shortcut.sectionTitle": "\u8FD4\u56DE\u684C\u9762\u5FEB\u6377\u952E",
  "shortcut.sectionDesc": "\u5728\u4EFB\u610F\u9875\u9762\u4E00\u952E\u5524\u8D77\u6216\u5207\u6362\u56DE\u5E94\u7528\u684C\u9762",
  "shortcut.current": "\u5F53\u524D\u5FEB\u6377\u952E",
  "shortcut.unassigned": "\u672A\u8BBE\u7F6E",
  "shortcut.change": "\u4FEE\u6539\u5FEB\u6377\u952E",
  "shortcut.recording": "\u8BF7\u6309\u4E0B\u65B0\u7684\u7EC4\u5408\u952E\u2026\uFF08\u6309 Esc \u53D6\u6D88\uFF09",
  "shortcut.cancelRecording": "\u53D6\u6D88\u5F55\u5236",
  "shortcut.restoreDefaults": "\u6062\u590D\u9ED8\u8BA4\u5FEB\u6377\u952E",
  "shortcut.fixedError": "\u6B64\u952E\u4F4D\u4E3A\u7CFB\u7EDF\u4FDD\u7559\u56FA\u5B9A\u5FEB\u6377\u952E\uFF08{names}\uFF09\uFF0C\u65E0\u6CD5\u8986\u76D6",
  "shortcut.invalidReserved": "\u6B64\u952E\u4F4D\u4E3A\u7CFB\u7EDF\u4FDD\u7559\u56FA\u5B9A\u5FEB\u6377\u952E\uFF0C\u65E0\u6CD5\u8986\u76D6",
  "shortcut.invalidBrowser": "\u6D4F\u89C8\u5668\u4FDD\u7559\u4E86\u6B64\u7EC4\u5408\u952E\uFF0C\u8BF7\u9009\u62E9\u5176\u4ED6\u5FEB\u6377\u952E",
  "shortcut.invalidModifier": "\u5FEB\u6377\u952E\u81F3\u5C11\u9700\u8981\u5305\u542B\u4E00\u4E2A\u4FEE\u9970\u952E\uFF08Cmd / Ctrl / Alt\uFF09",
  "shortcut.invalidKey": "\u4E0D\u652F\u6301\u6B64\u6309\u952E\uFF0C\u8BF7\u4F7F\u7528\u5B57\u6BCD\u3001\u6570\u5B57\u6216\u529F\u80FD\u952E",
  "shortcut.conflictTitle": "\u5FEB\u6377\u952E\u51B2\u7A81\u786E\u8BA4",
  "shortcut.conflictBody": "\u5FEB\u6377\u952E {keys} \u5F53\u524D\u88AB\u300C{label}\u300D\u5360\u7528\u3002\u786E\u8BA4\u66F4\u6539\u540E\u5C06\u6E05\u7A7A\u300C{label}\u300D\u7684\u5FEB\u6377\u952E\u7ED1\u5B9A\uFF1B\u4E4B\u540E\u70B9\u51FB\u6062\u590D\u9ED8\u8BA4\u53EF\u4E00\u5E76\u8FD8\u539F\u3002\u662F\u5426\u7EE7\u7EED\uFF1F",
  "shortcut.conflictConfirm": "\u786E\u8BA4\u66F4\u6539",
  "shortcut.conflictCancel": "\u53D6\u6D88",
  "shortcut.saved": "\u5DF2\u66F4\u65B0\u8FD4\u56DE\u684C\u9762\u5FEB\u6377\u952E",
  "shortcut.restored": "\u5DF2\u6062\u590D\u9ED8\u8BA4\u5FEB\u6377\u952E",
  "shortcut.restoredWithDisplaced": "\u5DF2\u6062\u590D\u9ED8\u8BA4\u5FEB\u6377\u952E\uFF0C\u5E76\u540C\u6B65\u8FD8\u539F\uFF1A{names}",
  "shortcut.saveFailed": "\u4FDD\u5B58\u5FEB\u6377\u952E\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5",
  "shortcut.displacedNote": "\u5DF2\u8BB0\u5F55 {count} \u4E2A\u88AB\u9876\u66FF\u7684\u539F\u5FEB\u6377\u952E\uFF0C\u6062\u590D\u9ED8\u8BA4\u65F6\u5C06\u540C\u6B65\u8FD8\u539F",
  // Settings & wallpaper
  "settings.nav": "\u5E94\u7528\u684C\u9762",
  "settings.title": "\u5E94\u7528\u684C\u9762\uFF08MyDesktop\uFF09",
  "settings.subtitle": "\u5B9A\u5236 iPadOS \u98CE\u683C\u591A\u9875\u684C\u9762\u3001\u672C\u673A\u58C1\u7EB8\u4E0E\u5168\u5C40\u5FEB\u6377\u952E",
  "settings.drawerTitle": "\u684C\u9762\u8BBE\u7F6E",
  "settings.close": "\u5173\u95ED",
  "settings.startupTitle": "\u542F\u52A8\u884C\u4E3A",
  "settings.openOnStartup": "\u542F\u52A8\u65F6\u81EA\u52A8\u8FDB\u5165\u684C\u9762",
  "settings.openOnStartupDesc": "\u6253\u5F00 DeepSeek Harness \u65F6\u81EA\u52A8\u663E\u793A\u5E94\u7528\u684C\u9762\uFF0C\u800C\u975E\u76F4\u63A5\u8FDB\u5165\u5BF9\u8BDD\u533A",
  "settings.iconStyleTitle": "\u56FE\u6807\u89C6\u89C9\u98CE\u683C",
  "settings.iconStyleDesc": "\u4E00\u952E\u5207\u6362\u5168\u5C40\u684C\u9762\u56FE\u6807\u3001Dock \u4E0E\u6587\u4EF6\u5939\u9884\u89C8\u7684\u89C6\u89C9\u6750\u8D28\uFF08iPadOS 18 \u98CE\u683C\uFF09\u3002",
  "settings.iconStyle.default": "\u591A\u5F69\u7ECF\u5178",
  "settings.iconStyle.defaultSub": "\u539F\u751F\u5F69\u8272\u4E0E\u6E10\u53D8",
  "settings.iconStyle.dark": "\u6DF1\u8272\u9002\u914D",
  "settings.iconStyle.darkSub": "\u70AD\u7070\u91D1\u5C5E\u4E0E\u67D4\u548C\u9713\u8679",
  "settings.iconStyle.tinted": "\u7EDF\u4E00\u7740\u8272\u73BB\u7483",
  "settings.iconStyle.tintedSub": "\u5355\u8272\u6DB2\u6001\u901A\u900F\u8D28\u611F",
  "settings.iconTintHue": "\u7740\u8272\u8272\u8C03",
  "settings.iconTintSampleWallpaper": "\u5438\u53D6\u5F53\u524D\u58C1\u7EB8\u4E3B\u8272",
  "settings.iconTintSampleUnavailable": "\u5F53\u524D\u80CC\u666F\u65E0\u4E3B\u8272\u8C03\uFF0C\u5DF2\u4FDD\u6301\u5F53\u524D\u8272\u8C03",
  "settings.iconModeTitle": "\u56FE\u6807\u5C3A\u5BF8\u4E0E\u6807\u7B7E",
  "settings.iconModeDesc": "\u5927\u56FE\u6807\u6A21\u5F0F\u5C06\u56FE\u6807\u653E\u5927\u5E76\u9690\u85CF\u6587\u5B57\u6807\u7B7E\uFF0C\u5728\u6444\u5F71\u58C1\u7EB8\u4E0A\u5448\u73B0\u7EAF\u7CB9\u753B\u5ECA\u89C2\u611F\uFF08\u60AC\u505C\u4ECD\u53EF\u8F7B\u63D0\u793A\u540D\u79F0\uFF09\u3002",
  "settings.iconMode.standard": "\u6807\u51C6\uFF08\u663E\u793A\u540D\u79F0\uFF09",
  "settings.iconMode.large": "\u5927\u56FE\u6807\u6781\u7B80\uFF08\u65E0\u5B57\uFF09",
  "settings.layoutTitle": "\u684C\u9762\u6392\u7248\u4E0E\u7F51\u683C\u5BC6\u5EA6",
  "settings.maxColumns": "\u7F51\u683C\u5BC6\u5EA6",
  "settings.maxColumnsDesc": "\u57FA\u4E8E\u65E0\u635F\u6295\u5F71\u673A\u5236\u81EA\u7531\u8C03\u8282\u6BCF\u9875\u6392\u5E03\u758F\u5BC6\uFF0C\u5207\u6362\u5BC6\u5EA6\u7EDD\u4E0D\u4E22\u5931\u6216\u7834\u574F\u4EFB\u4F55\u56FE\u6807\u4E0E\u5C0F\u7EC4\u4EF6\u3002",
  "settings.maxColumns.5": "\u8212\u5C55 (5\xD73)",
  "settings.maxColumns.6": "\u6807\u51C6 (6\xD74)",
  "settings.maxColumns.8": "\u7D27\u51D1 (8\xD75)",
  "settings.backgroundTitle": "\u58C1\u7EB8\u4E0E\u6C1B\u56F4\u5DE5\u4F5C\u5BA4",
  "settings.modePreset": "\u5185\u7F6E\u80CC\u666F",
  "settings.modeImage": "\u672C\u673A\u58C1\u7EB8",
  "settings.tabCurated": "\u7CBE\u9009\u58C1\u7EB8\u4E0E\u9884\u8BBE",
  "settings.tabLocal": "\u6211\u7684\u672C\u673A\u58C1\u7EB8",
  "settings.preset.minimal": "\u6781\u7B80\u7EAF\u8272",
  "settings.preset.glow": "\u5F25\u6563\u5149\u6655",
  "settings.preset.dotgrid": "\u7EC6\u70B9\u9635",
  "settings.preset.aurora": "\u6781\u5149\u6D41\u4F53",
  "settings.preset.horizon": "\u67D4\u7126\u5C71\u5CE6",
  "settings.preset.studiofilm": "\u6E29\u6DA6\u80F6\u7247",
  "settings.wallpaper.featuredBadge": "\u7CBE\u9009\u6444\u5F71",
  "settings.wallpaper.featuredFiatTitle": "\u963F\u5C14\u5351\u65AF\u516C\u8DEF \xB7 FiatCar",
  "settings.wallpaper.featuredFiatDesc": "\u81EA\u5E26\u9AD8\u6E05\u6444\u5F71\u58C1\u7EB8\uFF0C\u70B9\u4E00\u4E0B\u5373\u523B\u5207\u6362",
  "settings.wallpaper.pairTitle": "\u6D45\u8272 / \u6DF1\u8272\u6A21\u5F0F\u72EC\u7ACB\u58C1\u7EB8",
  "settings.wallpaper.pairDesc": "\u4E3A\u65E5\u95F4\u4E0E\u591C\u95F4\u5206\u522B\u914D\u7F6E\u58C1\u7EB8\u548C\u5149\u5B66\u53C2\u6570\uFF0C\u968F\u5BBF\u4E3B\u4E3B\u9898\u81EA\u52A8\u5207\u6362",
  "settings.wallpaper.pairLight": "\u6D45\u8272\u6A21\u5F0F",
  "settings.wallpaper.pairDark": "\u6DF1\u8272\u6A21\u5F0F",
  "settings.wallpaper.pairActive": "\u5F53\u524D",
  "settings.wallpaper.libraryTitle": "\u672C\u673A\u58C1\u7EB8\u6536\u85CF\u5E93",
  "settings.wallpaper.libraryCount": "{count} / {max} \u5F20",
  "settings.wallpaper.libraryEmpty": "\u8FD8\u6CA1\u6709\u6536\u85CF\u7684\u672C\u673A\u58C1\u7EB8\uFF0C\u62D6\u62FD\u6216\u4E0A\u4F20\u56FE\u7247\u5373\u53EF\u52A0\u5165\u6536\u85CF\u5E93",
  "settings.wallpaper.libraryFull": "\u6536\u85CF\u5E93\u5DF2\u6EE1\uFF08\u6700\u591A {max} \u5F20\uFF09\uFF0C\u8BF7\u5148\u5220\u9664\u4E0D\u9700\u8981\u7684\u58C1\u7EB8\u518D\u4E0A\u4F20",
  "settings.wallpaper.addToLibrary": "\u4E0A\u4F20\u5E76\u52A0\u5165\u6536\u85CF",
  "settings.wallpaper.deleteItemAria": "\u5220\u9664\u58C1\u7EB8\u300C{name}\u300D",
  "settings.wallpaper.upload": "\u9009\u62E9\u672C\u673A\u56FE\u7247",
  "settings.wallpaper.replace": "\u66F4\u6362\u58C1\u7EB8",
  "settings.wallpaper.remove": "\u79FB\u9664\u58C1\u7EB8",
  "settings.wallpaper.removeConfirm": "\u786E\u8BA4\u79FB\u9664",
  "settings.wallpaper.removeConfirmHint": "\u518D\u6B21\u70B9\u51FB\u786E\u8BA4\u79FB\u9664\uFF1B\u81EA\u5B9A\u4E49\u58C1\u7EB8\u6587\u4EF6\u5C06\u88AB\u5220\u9664\uFF0C\u5E76\u6062\u590D\u4E3A\u9ED8\u8BA4\u56FE\u7247\u58C1\u7EB8\u3002",
  "settings.wallpaper.removeCancel": "\u53D6\u6D88",
  "settings.wallpaper.dropHint": "\u62D6\u62FD\u6216\u70B9\u51FB\u4E0A\u4F20 PNG / JPG / WebP / GIF / AVIF\uFF08\u4E0A\u9650 25 MB\uFF09",
  "settings.wallpaper.uploading": "\u6B63\u5728\u4E0A\u4F20\u58C1\u7EB8\u2026",
  "settings.wallpaper.missingNotice": "\u58C1\u7EB8\u6587\u4EF6\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9",
  "settings.wallpaper.invalidType": "\u4E0D\u652F\u6301\u7684\u56FE\u7247\u683C\u5F0F\uFF0C\u8BF7\u9009\u62E9 PNG\u3001JPG\u3001WebP\u3001GIF \u6216 AVIF",
  "settings.wallpaper.tooLarge": "\u56FE\u7247\u8D85\u8FC7 25 MB \u4E0A\u9650",
  "settings.wallpaper.uploadFailed": "\u58C1\u7EB8\u4E0A\u4F20\u5931\u8D25\uFF1A{reason}",
  "settings.wallpaper.removeFailed": "\u79FB\u9664\u58C1\u7EB8\u5931\u8D25\uFF1A{reason}",
  "settings.wallpaper.fitLabel": "\u663E\u793A\u6A21\u5F0F",
  "settings.wallpaper.fit.fill": "\u586B\u5145",
  "settings.wallpaper.fit.fit": "\u9002\u5E94",
  "settings.wallpaper.fit.stretch": "\u62C9\u4F38",
  "settings.wallpaper.fit.tile": "\u5E73\u94FA",
  "settings.wallpaper.fit.center": "\u5C45\u4E2D",
  "settings.wallpaper.edgeColor": "\u8FB9\u7F18\u5E95\u8272",
  "settings.wallpaper.scrimOpacity": "\u906E\u7F69\u538B\u6697",
  "settings.wallpaper.vignetteOpacity": "\u8FB9\u7F18\u6697\u89D2\u6E10\u9690",
  "settings.wallpaper.blurPx": "\u80CC\u666F\u6A21\u7CCA",
  "settings.wallpaper.saturation": "\u58C1\u7EB8\u9971\u548C\u5EA6",
  "settings.glassStyleTitle": "\u73BB\u7483\u6750\u8D28\u6863\u4F4D",
  "settings.glassStyleDesc": "\u8C03\u8282\u5C0F\u7EC4\u4EF6\u3001Dock\u3001\u6587\u4EF6\u5939\u4E0E\u6D6E\u5C42\u7684\u901A\u900F\u5EA6\u4E0E\u6A21\u7CCA\u5F3A\u5EA6\uFF0C\u517C\u987E\u901A\u900F\u7F8E\u611F\u4E0E\u9AD8\u5BF9\u6BD4\u53EF\u8BFB\u6027\u3002",
  "settings.glassStyle.crystal": "\u6676\u900F",
  "settings.glassStyle.crystalSub": "\u66F4\u9AD8\u901A\u900F\u4E0E\u5F3A\u6A21\u7CCA",
  "settings.glassStyle.balanced": "\u5747\u8861",
  "settings.glassStyle.balancedSub": "\u9ED8\u8BA4\u6DB2\u6001\u78E8\u7802",
  "settings.glassStyle.highContrast": "\u9AD8\u5BF9\u6BD4\u78E8\u7802",
  "settings.glassStyle.highContrastSub": "\u66F4\u9AD8\u4E0D\u900F\u660E\u5EA6\u66F4\u6E05\u6670",
  "settings.elementsTitle": "\u754C\u9762\u5143\u7D20\u6309\u9700\u5F00\u5173",
  "settings.elementsDesc": "\u6309\u4E2A\u4EBA\u4E60\u60EF\u81EA\u7531\u7CBE\u7B80\u5E95\u90E8\u60AC\u6D6E\u533A\u4E0E\u5DE5\u5177\u680F\uFF0C\u8BA9\u684C\u9762\u89C6\u91CE\u66F4\u7EAF\u51C0\u3002",
  "settings.showDock": "\u663E\u793A\u5E95\u90E8\u60AC\u6D6E Dock / \u5206\u9875\u80F6\u56CA",
  "settings.showDockDesc": "\u5728\u684C\u9762\u5E95\u90E8\u663E\u793A\u5206\u9875\u5706\u70B9\u4E0E\u5FEB\u901F\u5207\u6362\u80F6\u56CA",
  "settings.showSpotlight": "\u663E\u793A\u5E95\u90E8 Spotlight \u5BF9\u8BDD\u80F6\u56CA",
  "settings.showSpotlightDesc": "\u5728\u684C\u9762\u5E95\u90E8\u5E38\u9A7B\u5FEB\u901F\u5BF9\u8BDD\u5165\u53E3\u80F6\u56CA",
  "settings.autoHideToolbar": "\u53F3\u4E0A\u89D2\u5DE5\u5177\u680F\u81EA\u52A8\u9690\u533F",
  "settings.autoHideToolbarDesc": "\u5E73\u65F6\u4FDD\u6301\u6781\u4F4E\u900F\u660E\u5EA6\uFF0C\u9F20\u6807\u9760\u8FD1\u6216\u6574\u7406\u684C\u9762\u65F6\u67D4\u548C\u6D6E\u73B0",
  "settings.hostTitle": "\u5BBF\u4E3B\u96C6\u6210\u589E\u5F3A",
  "settings.hostDesc": "\u4EE5\u4E0B\u5F00\u5173\u5747\u5B9E\u65F6\u70ED\u751F\u6548\uFF0C\u5173\u95ED\u540E\u7ACB\u5373\u5378\u8F7D\u5BF9\u5E94\u6837\u5F0F\u4E0E\u76D1\u542C\uFF0C\u907F\u514D\u4E0E\u5176\u4ED6\u4FA7\u680F\u63D2\u4EF6\u51B2\u7A81\u3002",
  "settings.host.simplifySidebar": "\u7CBE\u7B80\u5DE6\u4FA7\u680F\uFF08\u9690\u85CF\u5176\u4ED6\u63D2\u4EF6\u884C\uFF09",
  "settings.host.simplifySidebarDesc": "\u5DE6\u4FA7\u680F\u4EC5\u4FDD\u7559\u300C\u684C\u9762\u300D\u5165\u53E3\uFF0C\u628A\u5176\u4ED6\u63D2\u4EF6\u6536\u5F52\u684C\u9762\u7EDF\u4E00\u542F\u52A8",
  "settings.host.autoCollapseSidebar": "\u70B9\u51FB\u684C\u9762\u81EA\u52A8\u6536\u8D77\u5DE6\u4FA7\u680F",
  "settings.host.autoCollapseSidebarDesc": "\u70B9\u51FB\u5DE6\u4FA7\u680F\u300C\u684C\u9762\u300D\u5165\u53E3\u65F6\u81EA\u52A8\u6298\u53E0\u4FA7\u680F\uFF0C\u83B7\u5F97\u66F4\u5F00\u9614\u7684\u753B\u5E03",
  "settings.host.showLeadingHomeButton": "\u4FA7\u680F\u6298\u53E0\u65F6\u9876\u680F\u663E\u793A\u300C\u8FD4\u56DE\u684C\u9762\u300D\u6309\u94AE",
  "settings.host.showLeadingHomeButtonDesc": "\u5DE6\u4FA7\u680F\u6536\u8D77\u72B6\u6001\u4E0B\uFF0C\u5728\u9876\u90E8\u64CD\u4F5C\u680F\u63D0\u4F9B\u4E00\u952E\u8FD4\u56DE\u684C\u9762\u7684\u5FEB\u6377\u6309\u94AE",
  "settings.manageTitle": "\u684C\u9762\u5E94\u7528\u4E0E\u5E03\u5C40",
  "settings.manageDesc": "\u7EDF\u4E00\u7BA1\u7406\u8981\u5728\u684C\u9762\u5C55\u793A\u7684\u7CFB\u7EDF/\u5E02\u573A\u63D2\u4EF6\uFF0C\u6216\u4E00\u952E\u6062\u590D\u9ED8\u8BA4\u6392\u5E03\u3002",
  "settings.manageAppsButton": "\u7BA1\u7406\u684C\u9762\u5E94\u7528",
  "settings.resetLayoutButton": "\u91CD\u7F6E\u9ED8\u8BA4\u5E03\u5C40",
  "settings.backupTitle": "\u7F8E\u5316\u65B9\u6848\u5907\u4EFD\u4E0E\u5206\u4EAB",
  "settings.backupDesc": "\u5C06\u5F53\u524D\u5916\u89C2\u504F\u597D\u3001\u58C1\u7EB8\u53C2\u6570\u3001\u684C\u9762\u6392\u7248\u4E0E\u56FE\u6807\u81EA\u5B9A\u4E49\u5BFC\u51FA\u4E3A JSON \u6587\u4EF6\uFF0C\u6216\u4ECE\u5907\u4EFD\u4E00\u952E\u6062\u590D\u3002",
  "settings.backupExport": "\u5BFC\u51FA\u65B9\u6848 (JSON)",
  "settings.backupImport": "\u5BFC\u5165\u65B9\u6848 (JSON)",
  "settings.backupExportSuccess": "\u5DF2\u5BFC\u51FA\u684C\u9762\u7F8E\u5316\u65B9\u6848 JSON \u6587\u4EF6",
  "settings.backupImportSuccess": "\u5DF2\u6210\u529F\u5BFC\u5165\u684C\u9762\u7F8E\u5316\u65B9\u6848",
  "settings.backupImportError.empty": "\u5BFC\u5165\u5931\u8D25\uFF1A\u6240\u9009\u6587\u4EF6\u5185\u5BB9\u4E3A\u7A7A",
  "settings.backupImportError.invalidJson": "\u5BFC\u5165\u5931\u8D25\uFF1A\u6587\u4EF6\u4E0D\u662F\u6709\u6548\u7684 JSON \u683C\u5F0F",
  "settings.backupImportError.notObject": "\u5BFC\u5165\u5931\u8D25\uFF1AJSON \u9876\u5C42\u7ED3\u6784\u5FC5\u987B\u662F\u5BF9\u8C61",
  "settings.backupImportError.unsupportedSchema": "\u5BFC\u5165\u5931\u8D25\uFF1A\u4E0D\u662F MyDesktop \u5BFC\u51FA\u7684\u7F8E\u5316\u65B9\u6848\u6587\u4EF6",
  "settings.backupImportError.unsupportedVersion": "\u5BFC\u5165\u5931\u8D25\uFF1A\u4E0D\u652F\u6301\u7684\u65B9\u6848\u7248\u672C\u53F7",
  "settings.backupImportError.missingSections": "\u5BFC\u5165\u5931\u8D25\uFF1A\u6587\u4EF6\u4E2D\u4E0D\u5305\u542B\u53EF\u8BC6\u522B\u7684\u684C\u9762\u914D\u7F6E\u9879",
  "settings.backupImportError.readFailed": "\u5BFC\u5165\u5931\u8D25\uFF1A\u65E0\u6CD5\u8BFB\u53D6\u6240\u9009\u6587\u4EF6",
  // Desktop manager
  "manager.title": "\u7BA1\u7406\u684C\u9762",
  "manager.subtitle": "\u6309\u7CFB\u7EDF\u63D2\u4EF6\u4E0E\u5E02\u573A\u63D2\u4EF6\uFF08\u542B\u81EA\u5EFA\uFF09\u7BA1\u7406\u684C\u9762\u5C55\u793A\uFF0C\u6216\u91CD\u7F6E\u9ED8\u8BA4\u5E03\u5C40",
  "manager.systemTab": "\u7CFB\u7EDF\u63D2\u4EF6",
  "manager.marketplaceTab": "\u5E02\u573A\u63D2\u4EF6",
  "manager.systemEmpty": "\u6682\u672A\u53D1\u73B0\u7CFB\u7EDF\u63D2\u4EF6",
  "manager.marketplaceEmpty": "\u6682\u672A\u53D1\u73B0\u5E02\u573A\u6216\u81EA\u5EFA\u63D2\u4EF6",
  "manager.showAllOnDesktop": "\u5728\u684C\u9762\u5C55\u793A\u5168\u90E8",
  "manager.shownCount": "\u5DF2\u5C55\u793A {shown} / {total}",
  "manager.disabledBadge": "\u5DF2\u505C\u7528",
  "manager.disabledPluginNotice": "\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u5F00\u542F\u6B64\u63D2\u4EF6\u529F\u80FD",
  "manager.showOnDesktop": "\u663E\u793A\u5728\u684C\u9762",
  "manager.compactSectionTitle": "\u81EA\u52A8\u5BF9\u9F50\u684C\u9762",
  "manager.compactSectionDesc": "\u5F00\u542F\u540E\u59CB\u7EC8\u4FDD\u6301\u7D27\u51D1\u6392\u5217\uFF0C\u4FDD\u7559\u6587\u4EF6\u5939\u4E0E\u5C0F\u7EC4\u4EF6\u5E76\u81EA\u52A8\u6D88\u9664\u7A7A\u6D1E\u3002",
  "manager.compactButton": "\u81EA\u52A8\u5BF9\u9F50",
  "manager.resetSectionTitle": "\u91CD\u7F6E\u684C\u9762\u5E03\u5C40",
  "manager.resetSectionDesc": "\u89E3\u6563\u6240\u6709\u6587\u4EF6\u5939\u3001\u6E05\u7A7A\u5DF2\u653E\u7F6E\u7684\u5C0F\u7EC4\u4EF6\uFF0C\u5E76\u6309\u9ED8\u8BA4\u987A\u5E8F\u91CD\u65B0\u6392\u5217\u53EF\u89C1\u5E94\u7528\u3002",
  "manager.resetButton": "\u6062\u590D\u9ED8\u8BA4\u5E03\u5C40",
  "manager.resetConfirmTitle": "\u786E\u8BA4\u91CD\u7F6E\u684C\u9762\u5E03\u5C40\uFF1F",
  "manager.resetConfirmBody": "\u6B64\u64CD\u4F5C\u5C06\u6E05\u9664\u5F53\u524D\u5206\u9875\u987A\u5E8F\u3001\u6587\u4EF6\u5939\u4E0E\u5C0F\u7EC4\u4EF6\uFF0C\u4F46\u4FDD\u7559\u58C1\u7EB8\u548C\u5FEB\u6377\u952E\u8BBE\u7F6E\u3002",
  "manager.resetConfirmAction": "\u786E\u8BA4\u91CD\u7F6E",
  "manager.cancel": "\u53D6\u6D88",
  "manager.categoryA": "\u72EC\u7ACB\u9875\u9762",
  "manager.categoryB": "\u914D\u7F6E\u9762\u677F",
  "manager.categoryC": "\u540E\u53F0\u63D2\u4EF6"
};
var EN_DICTIONARY = {
  // Navigation & shell
  "nav.label": "MyDesktop",
  "desktop.ariaLabel": "MyDesktop",
  "desktop.toolbarAria": "Desktop toolbar",
  "desktop.toolbar.addWidget": "Add widget",
  "desktop.toolbar.edit": "Edit desktop",
  "desktop.toolbar.done": "Done",
  "desktop.toolbar.manage": "Manage desktop",
  "desktop.toolbar.settings": "Desktop settings",
  "desktop.editMode.hideAppAria": "Hide {name}",
  "desktop.editMode.removeWidgetAria": "Remove widget {name}",
  "desktop.page.label": "Page {n}",
  "desktop.page.dotsAria": "Desktop page navigation",
  "desktop.page.prev": "Previous page",
  "desktop.page.next": "Next page",
  "desktop.empty.title": "No visible apps on desktop",
  "desktop.empty.description": "Open Manage desktop to choose which plugins appear here, or add widgets to personalize your space.",
  "desktop.empty.manageAction": "Manage desktop",
  "desktop.edgeHint.prev": "Prev",
  "desktop.edgeHint.next": "Next",
  "desktop.edgeHint.newPage": "New page",
  // Context menu
  "menu.openApp": "Open app",
  "menu.openSettings": "Open settings / details",
  "menu.customizeIcon": "Customize appearance",
  "menu.removeFromFolder": "Move out of folder",
  "menu.moveEarlier": "Move earlier",
  "menu.moveLater": "Move later",
  "menu.movePrevPage": "Move to previous page",
  "menu.moveNextPage": "Move to next page",
  "menu.moveIntoFolder": "Move into folder \u201C{name}\u201D",
  "menu.hideApp": "Hide from desktop",
  "menu.openFolder": "Open folder",
  "menu.renameFolder": "Rename folder",
  "menu.resizeWidget": "Resize widget",
  "menu.openOwningPlugin": "Open owning plugin",
  "menu.removeWidget": "Remove from desktop",
  // Folders
  "folder.defaultTitle": "New Folder",
  "folder.renameHint": "Click to rename folder",
  "folder.renameAria": "Folder name",
  "folder.close": "Close folder",
  "folder.dragOutHint": "Drag outside to move to desktop",
  "folder.mergePreview": "Drop to create folder",
  "folder.appendPreview": "Drop to add to folder",
  "folder.itemCount": "{count} apps",
  // Icon customize dialog
  "customize.title": "Customize appearance",
  "customize.nameLabel": "Display name",
  "customize.namePlaceholder": "Leave blank for default name",
  "customize.symbolLabel": "Custom symbol / Emoji",
  "customize.symbolAuto": "Default",
  "customize.symbolVectors": "Minimalist icons",
  "customize.symbolEmojis": "Emoji picks",
  "customize.paletteLabel": "Icon backdrop palette",
  "customize.paletteAuto": "Auto",
  "customize.customIconNote": "This plugin ships its own icon; choosing a custom symbol or palette overrides its default look.",
  "customize.reset": "Reset to default",
  "customize.cancel": "Cancel",
  "customize.save": "Save",
  // Toast & undo
  "toast.appHidden": 'Hidden "{name}"',
  "toast.widgetRemoved": 'Removed widget "{name}"',
  "toast.widgetAdded": 'Added widget "{name}"',
  "toast.layoutReset": "Desktop layout reset to defaults",
  "toast.layoutCompacted": "Desktop layout auto-aligned",
  "toast.layoutAlreadyCompact": "Desktop layout is already aligned",
  "toast.undo": "Undo",
  "toast.dismiss": "Dismiss",
  "toast.saveFailed": "Could not save desktop config; local changes kept",
  "toast.wallpaperMissing": "Wallpaper file missing; showing built-in background",
  // Spotlight chat pill & embedded composer
  "spotlight.placeholder": "Ask anything, search apps, or start a chat\u2026",
  "spotlight.draftPrefix": "Draft: ",
  "spotlight.openAria": "Expand chat & quick search",
  "spotlight.closeAria": "Collapse Spotlight",
  "spotlight.escHint": "Esc to collapse",
  "spotlight.noWorkspaceHint": "Select a workspace to start chatting",
  "spotlight.loading": "Preparing conversation\u2026",
  "spotlight.mode.chat": "AI Chat",
  "spotlight.mode.search": "Quick Search",
  "spotlight.search.placeholder": "Search plugins, recent sessions, or workspaces\u2026",
  "spotlight.search.clearAria": "Clear search",
  "spotlight.search.empty": "No matching apps, sessions, or workspaces",
  "spotlight.search.quickJump": "Quick jump",
  "spotlight.search.resultsCount": "{count} results",
  "spotlight.search.kind.app": "App",
  "spotlight.search.kind.session": "Session",
  "spotlight.search.kind.workspace": "Workspace",
  "spotlight.search.navHint": "\u2191\u2193 Navigate \xB7 \u21B5 Open \xB7 Esc Close",
  "spotlight.error.sessionsUnavailable": "Session service is unavailable. Please try again shortly.",
  "spotlight.error.invalidSessionRef": "Could not attach to session ({id}). Please reopen Spotlight.",
  "spotlight.error.uiWorkspaceUnavailable": "Workspace service is unavailable. Please try again shortly.",
  // Widgets
  "widget.gallery.title": "Add widgets",
  "widget.menuAria": "{title} menu",
  "widget.gallery.subtitle": "Choose a size to place on the current desktop page",
  "widget.gallery.empty": "No widgets available",
  "widget.gallery.add": "Add to desktop",
  "widget.gallery.builtinGroup": "Built-in",
  "widget.gallery.thirdPartyGroup": "Installed plugins",
  "widget.gallery.previewAria": "Live preview of {title} ({size})",
  "widget.gallery.previewFallback": "Preview unavailable",
  "widget.error.title": "Widget failed to render",
  "widget.error.retry": "Retry",
  "widget.error.remove": "Remove",
  "widget.missing.title": "Widget unavailable",
  "widget.missing.description": "The owning plugin may be disabled or removed",
  "widget.clock.title": "Clock & date",
  "widget.clock.description": "Live time, date, weekday, and time-of-day greeting",
  "widget.clock.styleLabel": "Clock style",
  "widget.clock.styleDigital": "Digital",
  "widget.clock.styleAnalog": "Analog",
  "widget.clock.greetingMorning": "Good morning",
  "widget.clock.greetingAfternoon": "Good afternoon",
  "widget.clock.greetingEvening": "Good evening",
  "widget.clock.greetingNight": "Late night",
  "widget.recent.title": "Recent sessions",
  "widget.recent.description": "Jump straight back into your recent workspace chats",
  "widget.recent.empty": "No recent sessions yet",
  "widget.recent.startChat": "Start a conversation",
  "widget.recent.running": "Running",
  "widget.recent.untitled": "Untitled session",
  "widget.recent.justNow": "Just now",
  "widget.recent.minutesAgo": "{n}m ago",
  "widget.recent.hoursAgo": "{n}h ago",
  "widget.recent.daysAgo": "{n}d ago",
  "widget.pulse.title": "Workspace pulse",
  "widget.pulse.description": "Overview of active workspaces, running sessions, and enabled apps",
  "widget.pulse.workspaces": "Workspaces",
  "widget.pulse.running": "Running",
  "widget.pulse.sessions": "Sessions",
  "widget.pulse.apps": "Apps",
  "widget.pulse.quickLaunch": "Quick workspaces",
  "widget.pulse.newChat": "New chat",
  "widget.pulse.noWorkspaces": "No workspaces yet",
  "widget.approvals.title": "Pending Approvals",
  "widget.approvals.description": "Surface sessions waiting for your approval and jump straight in",
  "widget.approvals.badge": "Approval",
  "widget.approvals.countBadge": "{count} pending",
  "widget.approvals.emptyTitle": "No pending approvals",
  "widget.approvals.emptyDesc": "All sessions are clear of approval requests",
  "widget.approvals.openAria": "Open session awaiting approval: {title}",
  "widget.approvals.previewTitle1": "Deploy production config changes",
  "widget.approvals.previewTitle2": "Clean up legacy build cache & logs",
  "widget.approvals.previewTitle3": "Update database pool settings",
  // Shortcuts
  "shortcut.commandLabel": "Open MyDesktop",
  "shortcut.sectionTitle": "MyDesktop shortcut",
  "shortcut.sectionDesc": "Jump to or toggle the app desktop from anywhere",
  "shortcut.current": "Current shortcut",
  "shortcut.unassigned": "Not set",
  "shortcut.change": "Change shortcut",
  "shortcut.recording": "Press a new key combination\u2026 (Esc to cancel)",
  "shortcut.cancelRecording": "Cancel",
  "shortcut.restoreDefaults": "Restore defaults",
  "shortcut.fixedError": "Reserved by system fixed shortcut ({names}) and cannot be overridden",
  "shortcut.invalidReserved": "This combination is reserved by the system and cannot be overridden",
  "shortcut.invalidBrowser": "This shortcut is reserved by the browser; choose another combination",
  "shortcut.invalidModifier": "Shortcuts must include at least one modifier key (Cmd / Ctrl / Alt)",
  "shortcut.invalidKey": "This key is not supported; try a letter, number, or function key",
  "shortcut.conflictTitle": "Shortcut conflict",
  "shortcut.conflictBody": 'Shortcut {keys} is currently assigned to "{label}". Continuing will clear "{label}" \u2014 clicking Restore defaults later will restore both. Continue?',
  "shortcut.conflictConfirm": "Confirm change",
  "shortcut.conflictCancel": "Cancel",
  "shortcut.saved": "MyDesktop shortcut updated",
  "shortcut.restored": "Default shortcut restored",
  "shortcut.restoredWithDisplaced": "Restored defaults, including: {names}",
  "shortcut.saveFailed": "Failed to save shortcut; please try again",
  "shortcut.displacedNote": "{count} displaced shortcut(s) recorded and will be restored with defaults",
  // Settings & wallpaper
  "settings.nav": "MyDesktop",
  "settings.title": "MyDesktop",
  "settings.subtitle": "Customize your iPadOS-style desktop, local wallpaper, and global shortcut",
  "settings.drawerTitle": "Desktop settings",
  "settings.close": "Close",
  "settings.startupTitle": "Startup",
  "settings.openOnStartup": "Open MyDesktop on startup",
  "settings.openOnStartupDesc": "Start on the app desktop instead of a blank conversation when launching DSH",
  "settings.iconStyleTitle": "Icon visual style",
  "settings.iconStyleDesc": "Transform every desktop icon, Dock accent, and folder preview in one click (iPadOS 18 style).",
  "settings.iconStyle.default": "Classic Color",
  "settings.iconStyle.defaultSub": "Full color & gradients",
  "settings.iconStyle.dark": "Dark Icons",
  "settings.iconStyle.darkSub": "Charcoal metal & soft glow",
  "settings.iconStyle.tinted": "Tinted Glass",
  "settings.iconStyle.tintedSub": "Monochrome liquid glass",
  "settings.iconTintHue": "Tint hue",
  "settings.iconTintSampleWallpaper": "Match wallpaper accent",
  "settings.iconTintSampleUnavailable": "Current backdrop has no dominant accent",
  "settings.iconModeTitle": "Icon size & labels",
  "settings.iconModeDesc": "Large minimalist mode enlarges icons and hides text labels for a pure gallery look (hover shows title).",
  "settings.iconMode.standard": "Standard (with labels)",
  "settings.iconMode.large": "Large minimalist (label-free)",
  "settings.layoutTitle": "Desktop grid density",
  "settings.maxColumns": "Grid density",
  "settings.maxColumnsDesc": "Adjust spacing freely via lossless projection\u2014switching density never drops or disrupts icons or widgets.",
  "settings.maxColumns.5": "Spacious (5\xD73)",
  "settings.maxColumns.6": "Standard (6\xD74)",
  "settings.maxColumns.8": "Compact (8\xD75)",
  "settings.backgroundTitle": "Wallpaper Studio",
  "settings.modePreset": "Built-in preset",
  "settings.modeImage": "Local wallpaper",
  "settings.tabCurated": "Curated & Presets",
  "settings.tabLocal": "My Wallpapers",
  "settings.preset.minimal": "Minimal",
  "settings.preset.glow": "Ambient Glow",
  "settings.preset.dotgrid": "Dot Grid",
  "settings.preset.aurora": "Aurora Mesh",
  "settings.preset.horizon": "Horizon",
  "settings.preset.studiofilm": "Studio Film",
  "settings.wallpaper.featuredBadge": "Featured Photo",
  "settings.wallpaper.featuredFiatTitle": "Alpine Road \xB7 FiatCar",
  "settings.wallpaper.featuredFiatDesc": "Bundled photography wallpaper \u2014 click to apply",
  "settings.wallpaper.pairTitle": "Light / Dark independent wallpapers",
  "settings.wallpaper.pairDesc": "Set separate wallpapers and optical tuning for light and dark themes",
  "settings.wallpaper.pairLight": "Light mode",
  "settings.wallpaper.pairDark": "Dark mode",
  "settings.wallpaper.pairActive": "Active",
  "settings.wallpaper.libraryTitle": "Local wallpaper library",
  "settings.wallpaper.libraryCount": "{count} / {max}",
  "settings.wallpaper.libraryEmpty": "No saved local wallpapers yet. Drop or upload an image to add one.",
  "settings.wallpaper.libraryFull": "Library full ({max} max). Delete an existing wallpaper before uploading.",
  "settings.wallpaper.addToLibrary": "Upload to library",
  "settings.wallpaper.deleteItemAria": 'Delete wallpaper "{name}"',
  "settings.wallpaper.upload": "Choose image",
  "settings.wallpaper.replace": "Replace image",
  "settings.wallpaper.remove": "Remove wallpaper",
  "settings.wallpaper.removeConfirm": "Confirm removal",
  "settings.wallpaper.removeConfirmHint": "Confirm again to delete your custom wallpaper and restore the default image.",
  "settings.wallpaper.removeCancel": "Cancel",
  "settings.wallpaper.dropHint": "Drop or choose PNG / JPG / WebP / GIF / AVIF (max 25 MB)",
  "settings.wallpaper.uploading": "Uploading wallpaper\u2026",
  "settings.wallpaper.missingNotice": "Wallpaper file is missing; please choose a new image",
  "settings.wallpaper.invalidType": "Unsupported image format; choose PNG, JPG, WebP, GIF, or AVIF",
  "settings.wallpaper.tooLarge": "Image exceeds the 25 MB size limit",
  "settings.wallpaper.uploadFailed": "Wallpaper upload failed: {reason}",
  "settings.wallpaper.removeFailed": "Failed to remove wallpaper: {reason}",
  "settings.wallpaper.fitLabel": "Display mode",
  "settings.wallpaper.fit.fill": "Fill",
  "settings.wallpaper.fit.fit": "Fit",
  "settings.wallpaper.fit.stretch": "Stretch",
  "settings.wallpaper.fit.tile": "Tile",
  "settings.wallpaper.fit.center": "Center",
  "settings.wallpaper.edgeColor": "Edge fill color",
  "settings.wallpaper.scrimOpacity": "Scrim darkening",
  "settings.wallpaper.vignetteOpacity": "Edge vignette",
  "settings.wallpaper.blurPx": "Background blur",
  "settings.wallpaper.saturation": "Saturation",
  "settings.glassStyleTitle": "Glass material",
  "settings.glassStyleDesc": "Tune translucency and blur across widgets, Dock, folders, and overlays for aesthetics or maximum legibility.",
  "settings.glassStyle.crystal": "Crystal",
  "settings.glassStyle.crystalSub": "Higher translucency & blur",
  "settings.glassStyle.balanced": "Balanced",
  "settings.glassStyle.balancedSub": "Default liquid frost",
  "settings.glassStyle.highContrast": "High Contrast",
  "settings.glassStyle.highContrastSub": "Higher opacity & clarity",
  "settings.elementsTitle": "Interface elements",
  "settings.elementsDesc": "Show or hide floating chrome elements to keep your desktop canvas as clean as you like.",
  "settings.showDock": "Show bottom Dock / page capsule",
  "settings.showDockDesc": "Display the floating page-indicator capsule at the bottom of the desktop",
  "settings.showSpotlight": "Show bottom Spotlight chat pill",
  "settings.showSpotlightDesc": "Keep the quick Spotlight conversation pill anchored at the bottom",
  "settings.autoHideToolbar": "Auto-hide top-right toolbar",
  "settings.autoHideToolbarDesc": "Stay subtle at low opacity until you hover nearby or enter edit mode",
  "settings.hostTitle": "Host integration",
  "settings.hostDesc": "Every toggle hot-applies immediately with zero restart\u2014disable any item to avoid conflicts with other sidebar plugins.",
  "settings.host.simplifySidebar": "Simplify left sidebar (hide other plugin rows)",
  "settings.host.simplifySidebarDesc": "Keep only MyDesktop in the sidebar and launch other plugins from your desktop",
  "settings.host.autoCollapseSidebar": "Auto-collapse sidebar on desktop click",
  "settings.host.autoCollapseSidebarDesc": "Automatically fold the left sidebar when clicking MyDesktop for a wider canvas",
  "settings.host.showLeadingHomeButton": 'Show "Return to Desktop" button when sidebar is collapsed',
  "settings.host.showLeadingHomeButtonDesc": "Add a quick Return to Desktop shortcut button in the leading header while collapsed",
  "settings.manageTitle": "Desktop apps & layout",
  "settings.manageDesc": "Manage which system and marketplace plugins appear on the desktop, or restore the default layout.",
  "settings.manageAppsButton": "Manage desktop apps",
  "settings.resetLayoutButton": "Reset default layout",
  "settings.backupTitle": "Profile backup & sharing",
  "settings.backupDesc": "Export your appearance preferences, wallpaper settings, layout, and icon customizations as JSON, or restore from a backup.",
  "settings.backupExport": "Export profile (JSON)",
  "settings.backupImport": "Import profile (JSON)",
  "settings.backupExportSuccess": "Desktop profile exported as JSON",
  "settings.backupImportSuccess": "Desktop profile imported successfully",
  "settings.backupImportError.empty": "Import failed: the selected file is empty",
  "settings.backupImportError.invalidJson": "Import failed: the file is not valid JSON",
  "settings.backupImportError.notObject": "Import failed: JSON root must be an object",
  "settings.backupImportError.unsupportedSchema": "Import failed: not a MyDesktop profile file",
  "settings.backupImportError.unsupportedVersion": "Import failed: unsupported profile version",
  "settings.backupImportError.missingSections": "Import failed: no recognized desktop configuration found",
  "settings.backupImportError.readFailed": "Import failed: could not read the selected file",
  // Desktop manager
  "manager.title": "Manage desktop",
  "manager.subtitle": "Manage system and marketplace/local plugins on your desktop, or reset your layout",
  "manager.systemTab": "System plugins",
  "manager.marketplaceTab": "Marketplace plugins",
  "manager.systemEmpty": "No system plugins discovered",
  "manager.marketplaceEmpty": "No marketplace or local plugins discovered",
  "manager.showAllOnDesktop": "Show all on desktop",
  "manager.shownCount": "{shown} / {total} shown",
  "manager.disabledBadge": "Disabled",
  "manager.disabledPluginNotice": "Please enable this plugin in Plugin Settings first",
  "manager.showOnDesktop": "Show on desktop",
  "manager.compactSectionTitle": "Auto-align desktop",
  "manager.compactSectionDesc": "Keep folders and widgets intact and automatically close empty gaps whenever the desktop changes.",
  "manager.compactButton": "Auto-align",
  "manager.resetSectionTitle": "Reset desktop layout",
  "manager.resetSectionDesc": "Dissolves all folders, clears placed widgets, and restores visible apps to default order.",
  "manager.resetButton": "Reset layout",
  "manager.resetConfirmTitle": "Reset desktop layout?",
  "manager.resetConfirmBody": "This clears current pages, folders, and widgets while keeping your wallpaper and shortcuts.",
  "manager.resetConfirmAction": "Reset now",
  "manager.cancel": "Cancel",
  "manager.categoryA": "App panel",
  "manager.categoryB": "Settings UI",
  "manager.categoryC": "Background"
};
var MY_DESKTOP_DICTIONARIES = {
  zh: ZH_DICTIONARY,
  en: EN_DICTIONARY
};

// src/client/i18n/index.ts
function interpolateTemplate(template, params) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    const value = params[name];
    return value === void 0 ? match : String(value);
  });
}
function isChineseLocale(localeId) {
  return typeof localeId === "string" && localeId.toLowerCase().startsWith("zh");
}
function createFallbackTranslate(localeId) {
  const dict = isChineseLocale(localeId) ? ZH_DICTIONARY : EN_DICTIONARY;
  return (key, params) => {
    const raw = dict[key] ?? EN_DICTIONARY[key] ?? key;
    return interpolateTemplate(raw, params);
  };
}
function createMyDesktopTranslator(slotT, localeId) {
  const fallback = createFallbackTranslate(localeId);
  if (!slotT) return fallback;
  return (key, params) => {
    const resolved = slotT(key, params);
    if (!resolved || resolved === key) {
      return fallback(key, params);
    }
    return resolved;
  };
}
var NOOP_LOCALE_UNSUBSCRIBE = () => {
};
var getServerLocale = () => "en";
function useMyDesktopLocale(localeService, slotT) {
  const subscribe = (0, import_react.useCallback)(
    (onStoreChange) => localeService ? localeService.subscribe(onStoreChange) : NOOP_LOCALE_UNSUBSCRIBE,
    [localeService]
  );
  const getSnapshot = (0, import_react.useCallback)(
    () => localeService?.getSnapshot().active ?? (typeof navigator !== "undefined" ? navigator.language : "en"),
    [localeService]
  );
  const snapshot = (0, import_react.useSyncExternalStore)(subscribe, getSnapshot, getServerLocale);
  const isZh = isChineseLocale(snapshot);
  const t = (0, import_react.useMemo)(
    () => createMyDesktopTranslator(slotT, snapshot),
    [slotT, snapshot]
  );
  return { localeId: snapshot, isZh, t };
}

// src/client/styles/style-registry.ts
var REGISTRY = /* @__PURE__ */ new WeakMap();
function getDocRegistry(doc) {
  let map = REGISTRY.get(doc);
  if (!map) {
    map = /* @__PURE__ */ new Map();
    REGISTRY.set(doc, map);
  }
  return map;
}
function installScopedStyle(marker, cssText, doc = document) {
  const docMap = getDocRegistry(doc);
  let entry = docMap.get(marker);
  if (!entry) {
    const existing = doc.head.querySelector(
      `style[data-dsh-my-desktop="${marker}"]`
    );
    const style = existing ?? doc.createElement("style");
    if (!existing) {
      style.setAttribute("data-dsh-my-desktop", marker);
      doc.head.appendChild(style);
    }
    entry = {
      style,
      leases: /* @__PURE__ */ new Map()
    };
    docMap.set(marker, entry);
  }
  const token = Symbol(marker);
  entry.leases.set(token, cssText);
  entry.style.textContent = cssText;
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    const current = docMap.get(marker);
    if (!current || !current.leases.has(token)) return;
    current.leases.delete(token);
    if (current.leases.size === 0) {
      current.style.remove();
      docMap.delete(marker);
      return;
    }
    let latestCss = "";
    for (const value of current.leases.values()) {
      latestCss = value;
    }
    current.style.textContent = latestCss;
  };
}

// src/client/sidebar/sidebar-style.ts
var SIDEBAR_STYLE_MARKER = "sidebar";
var MY_DESKTOP_SIDEBAR_ENTRY_ATTR = "data-my-desktop-entry";
var SIDEBAR_SIMPLIFY_CSS = `
/* Keep only the MyDesktop entry inside the sidebar panel navigation (expanded, rail, and drawer modes). */
[data-slot="sidebar"] nav:has([data-my-desktop-entry="true"]) > :not(:has([data-my-desktop-entry="true"])),
[data-sidebar-scrollport] nav:has([data-my-desktop-entry="true"]) > :not(:has([data-my-desktop-entry="true"])) {
  display: none !important;
}

/* Hide the hover unpin control on MyDesktop's own row so it cannot be unpinned into the hidden More menu. */
[data-slot="sidebar"] nav:has([data-my-desktop-entry="true"]) > :has([data-my-desktop-entry="true"]) > button:not(:has([data-my-desktop-entry="true"])),
[data-sidebar-scrollport] nav:has([data-my-desktop-entry="true"]) > :has([data-my-desktop-entry="true"]) > button:not(:has([data-my-desktop-entry="true"])) {
  display: none !important;
}
`.trim();
function installSidebarSimplificationStyle(doc = document) {
  return installScopedStyle(SIDEBAR_STYLE_MARKER, SIDEBAR_SIMPLIFY_CSS, doc);
}

// src/client/sidebar/MyDesktopSidebarIcon.tsx
var import_jsx_runtime = require("react/jsx-runtime");
function MyDesktopSidebarIcon({
  size = 16,
  active = false
}) {
  const strokeWidth = active ? 1.7 : 1.6;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "span",
    {
      "data-my-desktop-entry": "true",
      style: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        lineHeight: 0
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 20 20",
          fill: "none",
          "aria-hidden": "true",
          focusable: "false",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "rect",
              {
                x: "2.25",
                y: "2.25",
                width: "6.5",
                height: "6.5",
                rx: "2.1",
                fill: active ? "currentColor" : "none",
                fillOpacity: active ? 0.92 : 0,
                stroke: "currentColor",
                strokeWidth
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "rect",
              {
                x: "11.25",
                y: "2.25",
                width: "6.5",
                height: "6.5",
                rx: "2.1",
                fill: active ? "currentColor" : "none",
                fillOpacity: active ? 0.52 : 0,
                stroke: "currentColor",
                strokeWidth
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "rect",
              {
                x: "2.25",
                y: "11.25",
                width: "6.5",
                height: "6.5",
                rx: "2.1",
                fill: active ? "currentColor" : "none",
                fillOpacity: active ? 0.52 : 0,
                stroke: "currentColor",
                strokeWidth
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "rect",
              {
                x: "11.25",
                y: "11.25",
                width: "6.5",
                height: "6.5",
                rx: "2.1",
                fill: active ? "currentColor" : "none",
                fillOpacity: active ? 0.92 : 0,
                stroke: "currentColor",
                strokeWidth
              }
            )
          ]
        }
      )
    }
  );
}

// src/client/sidebar/sidebar-auto-collapse.ts
var MY_DESKTOP_ENTRY_SELECTOR = `[${MY_DESKTOP_SIDEBAR_ENTRY_ATTR}="true"]`;
function defaultScheduleFrame(callback) {
  if (typeof requestAnimationFrame === "function") {
    const id = requestAnimationFrame(callback);
    return () => {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
    };
  }
  const timer = setTimeout(callback, 0);
  return () => {
    clearTimeout(timer);
  };
}
function findMyDesktopSidebarButton(target) {
  if (target === null) return null;
  const maybeElement = target;
  const startElement = typeof maybeElement.closest === "function" ? target : maybeElement.parentElement ?? null;
  if (startElement === null || typeof startElement.closest !== "function") return null;
  const button = startElement.closest("button");
  if (button === null || typeof button.querySelector !== "function") return null;
  return button.querySelector(MY_DESKTOP_ENTRY_SELECTOR) !== null ? button : null;
}
function isSidebarCollapsed(button, doc) {
  const host = button.closest("[data-sidebar-collapsed]") ?? doc.querySelector("[data-sidebar-collapsed]");
  if (host === null) return false;
  return host.getAttribute("data-sidebar-collapsed") !== "false";
}
function isSidebarDrawer(button, doc) {
  const host = button.closest("[data-sidebar-drawer]") ?? doc.querySelector("[data-sidebar-drawer]");
  if (host === null) return false;
  return host.getAttribute("data-sidebar-drawer") !== "false";
}
function installSidebarAutoCollapseOnMyDesktopClick({
  doc = document,
  getLayout,
  scheduleFrame = defaultScheduleFrame
}) {
  let cancelPendingFrame = null;
  const onClick = (event) => {
    if (event.defaultPrevented) return;
    const button = findMyDesktopSidebarButton(event.target);
    if (button === null) return;
    if (isSidebarCollapsed(button, doc) || isSidebarDrawer(button, doc)) return;
    const collapseIfExpanded = () => {
      if (isSidebarCollapsed(button, doc) || isSidebarDrawer(button, doc)) return;
      getLayout()?.toggleSidebar();
    };
    cancelPendingFrame?.();
    cancelPendingFrame = scheduleFrame(() => {
      cancelPendingFrame = null;
      collapseIfExpanded();
    });
  };
  doc.addEventListener("click", onClick);
  return () => {
    cancelPendingFrame?.();
    cancelPendingFrame = null;
    doc.removeEventListener("click", onClick);
  };
}

// src/shared/shortcut-restore.ts
var MY_DESKTOP_DEFAULT_SHORTCUTS = {
  "desktop:macos": { code: "KeyH", modifiers: ["primary", "shift"] },
  "desktop:windows": { code: "KeyH", modifiers: ["primary", "shift"] },
  "desktop:linux": { code: "KeyH", modifiers: ["alt", "shift"] },
  "web:macos": { code: "KeyH", modifiers: ["primary", "alt"] },
  "web:windows": { code: "KeyH", modifiers: ["primary", "alt"] }
};
function cloneNormalizedBinding(binding) {
  if (binding === null) return null;
  return {
    code: binding.code,
    ...binding.secondCode !== void 0 ? { secondCode: binding.secondCode } : {},
    modifiers: [...binding.modifiers]
  };
}
function classifyShortcutCandidate(describeResult, catalog, fixedCatalog, selfCommandId = MY_DESKTOP_SHORTCUT_ID) {
  if (describeResult.issue !== null) {
    return { kind: "invalid", issue: describeResult.issue };
  }
  if (describeResult.binding === null) {
    return { kind: "clear" };
  }
  const uniqueConflictIds = [];
  const seen = /* @__PURE__ */ new Set();
  for (const id of describeResult.conflicts) {
    if (id === selfCommandId || seen.has(id)) continue;
    seen.add(id);
    uniqueConflictIds.push(id);
  }
  if (uniqueConflictIds.length === 0) {
    return { kind: "clear" };
  }
  const fixedById = /* @__PURE__ */ new Map();
  for (const entry of fixedCatalog) {
    fixedById.set(entry.id, entry);
  }
  const fixedConflictIds = [];
  const fixedConflictLabels = [];
  for (const id of uniqueConflictIds) {
    const fixedEntry = fixedById.get(id);
    if (fixedEntry) {
      fixedConflictIds.push(fixedEntry.id);
      fixedConflictLabels.push(fixedEntry.label);
    }
  }
  if (fixedConflictIds.length > 0) {
    return {
      kind: "fixed",
      conflictIds: fixedConflictIds,
      conflictLabels: fixedConflictLabels
    };
  }
  const catalogById = /* @__PURE__ */ new Map();
  for (const entry of catalog) {
    catalogById.set(entry.id, entry);
  }
  const editableConflicts = uniqueConflictIds.map((id) => {
    const entry = catalogById.get(id);
    return {
      id,
      label: entry?.label ?? id,
      binding: cloneNormalizedBinding(entry?.binding ?? null),
      modified: entry?.modified ?? false
    };
  });
  return {
    kind: "editable-conflict",
    conflicts: editableConflicts
  };
}
function recordDisplacedShortcuts(existing, newlyDisplaced, selfCommandId = MY_DESKTOP_SHORTCUT_ID) {
  const result = [];
  const recordedIds = /* @__PURE__ */ new Set();
  for (const record of existing) {
    if (!record.commandId || record.commandId === selfCommandId || recordedIds.has(record.commandId)) {
      continue;
    }
    recordedIds.add(record.commandId);
    result.push({
      commandId: record.commandId,
      wasModified: Boolean(record.wasModified),
      previousBinding: cloneNormalizedBinding(record.previousBinding)
    });
  }
  for (const candidate of newlyDisplaced) {
    if (!candidate.id || candidate.id === selfCommandId || recordedIds.has(candidate.id)) {
      continue;
    }
    recordedIds.add(candidate.id);
    result.push({
      commandId: candidate.id,
      wasModified: Boolean(candidate.modified),
      previousBinding: cloneNormalizedBinding(candidate.binding)
    });
  }
  return result;
}
function planShortcutOverwrite(candidate, conflicts, selfCommandId = MY_DESKTOP_SHORTCUT_ID) {
  const ops = [];
  const clearedIds = /* @__PURE__ */ new Set();
  if (candidate !== null) {
    for (const conflict of conflicts) {
      if (!conflict.id || conflict.id === selfCommandId || clearedIds.has(conflict.id)) {
        continue;
      }
      clearedIds.add(conflict.id);
      ops.push({ type: "set", id: conflict.id, binding: null });
    }
  }
  ops.push({
    type: "set",
    id: selfCommandId,
    binding: candidate === null ? null : {
      code: candidate.code,
      ...candidate.secondCode !== void 0 ? { secondCode: candidate.secondCode } : {},
      modifiers: [...candidate.modifiers]
    }
  });
  return ops;
}
function planRestoreDefaults(displaced, currentCatalog, selfCommandId = MY_DESKTOP_SHORTCUT_ID) {
  const operations = [{ type: "reset", id: selfCommandId }];
  const restoredCommandIds = [];
  const skippedCommandIds = [];
  const currentById = /* @__PURE__ */ new Map();
  for (const entry of currentCatalog) {
    currentById.set(entry.id, entry);
  }
  const seen = /* @__PURE__ */ new Set();
  for (const record of displaced) {
    if (!record.commandId || record.commandId === selfCommandId || seen.has(record.commandId)) {
      continue;
    }
    seen.add(record.commandId);
    const current = currentById.get(record.commandId);
    if (current === void 0 || current.binding !== null) {
      skippedCommandIds.push(record.commandId);
      continue;
    }
    if (!record.wasModified) {
      operations.push({ type: "reset", id: record.commandId });
      restoredCommandIds.push(record.commandId);
      continue;
    }
    if (record.previousBinding !== null) {
      operations.push({
        type: "set",
        id: record.commandId,
        binding: {
          code: record.previousBinding.code,
          ...record.previousBinding.secondCode !== void 0 ? { secondCode: record.previousBinding.secondCode } : {},
          modifiers: [...record.previousBinding.modifiers]
        }
      });
      restoredCommandIds.push(record.commandId);
      continue;
    }
    skippedCommandIds.push(record.commandId);
  }
  return {
    operations,
    restoredCommandIds,
    skippedCommandIds
  };
}

// src/client/shortcuts/shortcut-controller.ts
function toggleMyDesktopPanel(layout) {
  if (!layout) return;
  const active = layout.panelInfo.getSnapshot().activePanelId;
  if (active === MY_DESKTOP_PANEL_ID) {
    layout.selectPanel(null);
  } else {
    layout.selectPanel(MY_DESKTOP_PANEL_ID);
  }
}
function formatShortcutKeys(keys, platform = "macos") {
  if (keys.length === 0) return "";
  if (platform === "macos") {
    return keys.join("");
  }
  return keys.join(" ").replace(/\s*\+\s*/gu, "+");
}
function registerMyDesktopShortcut(ctx, t) {
  const shortcuts = ctx.get("shortcuts");
  if (!shortcuts) return () => {
  };
  try {
    return shortcuts.register({
      id: MY_DESKTOP_SHORTCUT_ID,
      label: () => t("shortcut.commandLabel"),
      aliases: ["mydesktop", "my-desktop", "desktop", "home", "\u684C\u9762", "\u5E94\u7528\u684C\u9762"],
      defaults: MY_DESKTOP_DEFAULT_SHORTCUTS,
      regions: ["page", "editable"],
      modals: ["sidebar"],
      resolve: ({ modal }) => {
        if (modal !== null && modal !== "sidebar") {
          return { status: "pass" };
        }
        return {
          status: "handled",
          run: () => {
            toggleMyDesktopPanel(ctx.get("layout") ?? ctx.layout);
          }
        };
      }
    });
  } catch (error) {
    console.warn("[dsh-my-desktop] failed to register my-desktop.open shortcut:", error);
    return () => {
    };
  }
}

// src/client/sidebar/leading-home-button.ts
var LEADING_HOME_STYLE_MARKER = "leading-home";
var LEADING_HOME_BUTTON_ATTR = "data-my-desktop-leading-home";
var SHELL_LEADING_SELECTOR = "[data-shell-leading]";
var SVG_NS = "http://www.w3.org/2000/svg";
var SQUIRCLE_RECTS = [
  { x: "2.5", y: "2.5" },
  { x: "11.25", y: "2.5" },
  { x: "2.5", y: "11.25" },
  { x: "11.25", y: "11.25" }
];
var LEADING_HOME_BUTTON_CSS = `
[${LEADING_HOME_BUTTON_ATTR}="true"] {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-left: 8px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  appearance: none;
  -webkit-app-region: no-drag;
  transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, opacity 150ms ease, box-shadow 180ms ease, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

@media (hover: hover) {
  [${LEADING_HOME_BUTTON_ATTR}="true"]:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-primary, currentColor);
  }
}

[${LEADING_HOME_BUTTON_ATTR}="true"]:active {
  transform: scale(0.93);
}

[${LEADING_HOME_BUTTON_ATTR}="true"]:focus-visible {
  outline: 2px solid var(--dsw-alias-interactive-accent, currentColor);
  outline-offset: -2px;
}

/* Hide the redundant "Return to Desktop" button when MyDesktop itself is active;
   it reappears automatically on conversation or other plugin panels. */
[${LEADING_HOME_BUTTON_ATTR}="true"][data-active="true"],
[${LEADING_HOME_BUTTON_ATTR}="true"][hidden] {
  display: none !important;
}

/* Reserve +36px (8px gap + 28px button) in DSH's leading chrome clearance only
   when the injected Return-to-Desktop button is actually visible (non-desktop
   panels), avoiding empty overhang or layout jump on MyDesktop itself. */
html [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 120px;
}

html:not([data-platform]) [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 84px;
}

html[data-platform='darwin'] [data-sidebar-collapsed]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])),
html[data-platform='darwin'] [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 196px;
}

html[data-platform='darwin'][data-fullscreen] [data-sidebar-collapsed]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])),
html[data-platform='darwin'][data-fullscreen] [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 120px;
}
`.trim();
function defaultScheduleFrame2(callback) {
  if (typeof requestAnimationFrame === "function" && typeof cancelAnimationFrame === "function") {
    const id = requestAnimationFrame(callback);
    return () => {
      cancelAnimationFrame(id);
    };
  }
  const timer = setTimeout(callback, 0);
  return () => {
    clearTimeout(timer);
  };
}
function installLeadingHomeButtonStyle(doc = document) {
  return installScopedStyle(LEADING_HOME_STYLE_MARKER, LEADING_HOME_BUTTON_CSS, doc);
}
function createLeadingHomeButtonElement(doc) {
  const button = doc.createElement("button");
  button.type = "button";
  button.setAttribute(LEADING_HOME_BUTTON_ATTR, "true");
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const spec of SQUIRCLE_RECTS) {
    const rect = doc.createElementNS(SVG_NS, "rect");
    rect.setAttribute("x", spec.x);
    rect.setAttribute("y", spec.y);
    rect.setAttribute("width", "6.25");
    rect.setAttribute("height", "6.25");
    rect.setAttribute("rx", "1.85");
    rect.setAttribute("fill", "none");
    rect.setAttribute("stroke", "currentColor");
    rect.setAttribute("stroke-width", "1.35");
    svg.appendChild(rect);
  }
  button.appendChild(svg);
  const setActive = (active) => {
    button.hidden = active;
    if (active) {
      button.setAttribute("data-active", "true");
      button.setAttribute("aria-current", "page");
      button.setAttribute("hidden", "");
    } else {
      button.removeAttribute("data-active");
      button.removeAttribute("aria-current");
      button.removeAttribute("hidden");
    }
  };
  const setCopy = (label, shortcutHint, shortcutAria) => {
    button.setAttribute("aria-label", label);
    button.title = shortcutHint ? `${label} (${shortcutHint})` : label;
    if (shortcutAria) {
      button.setAttribute("aria-keyshortcuts", shortcutAria);
    } else {
      button.removeAttribute("aria-keyshortcuts");
    }
  };
  return { button, setActive, setCopy };
}
function readShortcutDisplay(shortcuts) {
  if (!shortcuts) return {};
  const entry = shortcuts.catalog.getSnapshot().find((item) => item.id === MY_DESKTOP_SHORTCUT_ID);
  if (!entry) return {};
  const hint = entry.keys.length > 0 ? formatShortcutKeys(entry.keys, shortcuts.platform) : void 0;
  return {
    ...hint ? { hint } : {},
    ...entry.aria ? { aria: entry.aria } : {}
  };
}
function installLeadingHomeButton({
  doc = document,
  getLayout,
  getLabel,
  locale,
  shortcutsSource,
  ObserverCtor = typeof MutationObserver === "function" ? MutationObserver : void 0,
  scheduleFrame = defaultScheduleFrame2
}) {
  const disposeStyle = installLeadingHomeButtonStyle(doc);
  const { button, setActive, setCopy } = createLeadingHomeButtonElement(doc);
  const onClick = () => {
    const layout = getLayout();
    if (!layout) return;
    try {
      layout.selectPanel(MY_DESKTOP_PANEL_ID);
    } catch {
    }
  };
  button.addEventListener("click", onClick);
  const syncActiveState = () => {
    const activePanelId = getLayout()?.panelInfo.getSnapshot().activePanelId ?? null;
    setActive(activePanelId === MY_DESKTOP_PANEL_ID);
  };
  const syncCopy = () => {
    const { hint, aria } = readShortcutDisplay(shortcutsSource?.getSnapshot());
    setCopy(getLabel(), hint, aria);
  };
  let lastSeat = null;
  let cancelScheduledMount = null;
  const syncMount = () => {
    const seat = doc.querySelector(SHELL_LEADING_SELECTOR);
    lastSeat = seat;
    if (seat === null) {
      if (button.parentElement !== null) {
        button.remove();
      }
      return;
    }
    if (button.parentElement !== seat || seat.lastElementChild !== button) {
      seat.appendChild(button);
    }
  };
  const scheduleSyncMount = () => {
    if (button.isConnected === true && lastSeat !== null && button.parentElement === lastSeat && lastSeat.lastElementChild === button) {
      return;
    }
    if (cancelScheduledMount !== null) return;
    cancelScheduledMount = scheduleFrame(() => {
      cancelScheduledMount = null;
      syncMount();
    });
  };
  syncActiveState();
  syncCopy();
  syncMount();
  const unsubPanelInfo = getLayout()?.panelInfo.subscribe(syncActiveState);
  const unsubLocale = locale?.subscribe(syncCopy);
  let unsubCatalog = null;
  const bindCatalog = () => {
    unsubCatalog?.();
    unsubCatalog = null;
    const liveShortcuts = shortcutsSource?.getSnapshot();
    if (liveShortcuts) {
      unsubCatalog = liveShortcuts.catalog.subscribe(syncCopy);
    }
    syncCopy();
  };
  const unsubShortcutsSource = shortcutsSource?.subscribe(bindCatalog);
  if (shortcutsSource) {
    bindCatalog();
  }
  let observer = null;
  const observeRoot = doc.body ?? doc.documentElement;
  if (ObserverCtor && observeRoot) {
    observer = new ObserverCtor(() => {
      scheduleSyncMount();
    });
    observer.observe(observeRoot, { childList: true, subtree: true });
  }
  return () => {
    cancelScheduledMount?.();
    cancelScheduledMount = null;
    lastSeat = null;
    observer?.disconnect();
    observer = null;
    unsubPanelInfo?.();
    unsubLocale?.();
    unsubCatalog?.();
    unsubCatalog = null;
    unsubShortcutsSource?.();
    button.removeEventListener("click", onClick);
    button.remove();
    disposeStyle();
  };
}

// src/client/sidebar/host-enhancements-controller.ts
function installHostEnhancementsController(options) {
  const mountSimplify = options.installSimplifyStyle ?? installSidebarSimplificationStyle;
  const mountAutoCollapse = options.installAutoCollapse ?? installSidebarAutoCollapseOnMyDesktopClick;
  const mountLeadingButton = options.installLeadingButton ?? installLeadingHomeButton;
  let disposeSimplify = null;
  let disposeAutoCollapse = null;
  let disposeLeadingButton = null;
  let disposed = false;
  const sync = () => {
    if (disposed) return;
    const flags = options.getHostIntegration();
    if (flags.simplifySidebar) {
      if (!disposeSimplify) {
        disposeSimplify = mountSimplify(options.doc);
      }
    } else if (disposeSimplify) {
      const cleanup = disposeSimplify;
      disposeSimplify = null;
      cleanup();
    }
    if (flags.autoCollapseSidebar) {
      if (!disposeAutoCollapse) {
        disposeAutoCollapse = mountAutoCollapse(options.autoCollapseOptions);
      }
    } else if (disposeAutoCollapse) {
      const cleanup = disposeAutoCollapse;
      disposeAutoCollapse = null;
      cleanup();
    }
    if (flags.showLeadingHomeButton) {
      if (!disposeLeadingButton) {
        disposeLeadingButton = mountLeadingButton(options.leadingButtonOptions);
      }
    } else if (disposeLeadingButton) {
      const cleanup = disposeLeadingButton;
      disposeLeadingButton = null;
      cleanup();
    }
  };
  sync();
  const unsubscribe = options.subscribe(sync);
  return () => {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    if (disposeSimplify) {
      const cleanup = disposeSimplify;
      disposeSimplify = null;
      cleanup();
    }
    if (disposeAutoCollapse) {
      const cleanup = disposeAutoCollapse;
      disposeAutoCollapse = null;
      cleanup();
    }
    if (disposeLeadingButton) {
      const cleanup = disposeLeadingButton;
      disposeLeadingButton = null;
      cleanup();
    }
  };
}

// src/client/store/my-desktop-store.ts
var import_react2 = require("react");

// src/shared/grid-layout.ts
var WIDGET_SIZE_SET = new Set(WIDGET_SIZES);
var DEFAULT_WIDGET_SIZE = "2x2";
function clampInt(value, min, max) {
  if (!Number.isFinite(value)) return min;
  const floored = Math.floor(value);
  if (floored < min) return min;
  if (floored > max) return max;
  return floored;
}
function sanitizeGridLimit(value, fallback) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(1, Math.floor(value));
}
function markOccupied(occupancy, itemId, col, row, span, cols, rows) {
  const startRow = Math.max(0, row);
  const endRow = Math.min(rows, row + span.rows);
  const startCol = Math.max(0, col);
  const endCol = Math.min(cols, col + span.cols);
  for (let r = startRow; r < endRow; r += 1) {
    const gridRow = occupancy[r];
    if (!gridRow) continue;
    for (let c = startCol; c < endCol; c += 1) {
      gridRow[c] = itemId;
    }
  }
}
function normalizeItemForPlacement(item, col, row) {
  if (item.kind === "widget") {
    return {
      ...item,
      size: normalizeWidgetSize(item.size),
      col,
      row
    };
  }
  if (item.kind === "folder") {
    return {
      ...item,
      children: [...item.children],
      col,
      row
    };
  }
  return {
    ...item,
    col,
    row
  };
}
function getCanonicalGridRows(maxCols = CANONICAL_GRID_COLS) {
  if (maxCols <= 5) return SPACIOUS_GRID_ROWS;
  return maxCols >= 8 ? MAX_GRID_ROWS : CANONICAL_GRID_ROWS;
}
function getGridDimensions(width, height, maxCols = CANONICAL_GRID_COLS) {
  const ceiling = maxCols <= 5 ? 5 : maxCols >= 8 ? 8 : CANONICAL_GRID_COLS;
  let cols;
  if (!Number.isFinite(width) || width < GRID_BREAKPOINTS.mediumMinWidth) {
    cols = 3;
  } else if (width < GRID_BREAKPOINTS.wideMinWidth) {
    cols = 4;
  } else if (ceiling <= 5 || width < GRID_BREAKPOINTS.extraWideMinWidth) {
    cols = 5;
  } else if (ceiling >= 8 && width >= GRID_BREAKPOINTS.ultraWide8MinWidth) {
    cols = 8;
  } else if (ceiling >= 8 && width >= GRID_BREAKPOINTS.ultraWide7MinWidth) {
    cols = 7;
  } else {
    cols = CANONICAL_GRID_COLS;
  }
  const isSpaciousCeiling = ceiling <= 5;
  if (height === void 0 || !Number.isFinite(height) || height <= 0) {
    if (isSpaciousCeiling && cols >= 5) {
      return { cols, rows: SPACIOUS_GRID_ROWS };
    }
    return { cols, rows: cols >= 7 ? MAX_GRID_ROWS : CANONICAL_GRID_ROWS };
  }
  const isCompact = cols <= 3;
  const isMedium = cols === 4;
  const verticalPadding = isCompact ? 22 : 24;
  const rowGap = isCompact ? 16 : isMedium || cols >= 7 ? 20 : isSpaciousCeiling ? 28 : 22;
  const minRowHeight = isCompact ? 100 : isMedium ? 108 : cols >= 8 ? 104 : cols === 7 ? 106 : isSpaciousCeiling ? 126 : 112;
  const maxRows = isSpaciousCeiling ? SPACIOUS_GRID_ROWS : cols >= 7 ? MAX_GRID_ROWS : cols >= 5 ? CANONICAL_GRID_ROWS : isCompact ? 6 : 5;
  const availableHeight = Math.max(0, height - verticalPadding);
  const fittedRows = Math.floor((availableHeight + rowGap) / (minRowHeight + rowGap));
  const rows = clampInt(fittedRows, 2, maxRows);
  return { cols, rows };
}
function isWidgetSize(value) {
  return typeof value === "string" && WIDGET_SIZE_SET.has(value);
}
function normalizeWidgetSize(size, fallback = DEFAULT_WIDGET_SIZE) {
  if (isWidgetSize(size)) return size;
  return isWidgetSize(fallback) ? fallback : DEFAULT_WIDGET_SIZE;
}
function getItemSpan(item, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const maxCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const maxRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  if (item.kind !== "widget") {
    return { cols: 1, rows: 1 };
  }
  const raw = WIDGET_SIZE_SPANS[normalizeWidgetSize(item.size)];
  return {
    cols: Math.max(1, Math.min(raw.cols, maxCols)),
    rows: Math.max(1, Math.min(raw.rows, maxRows))
  };
}
function createPageId(existingPages) {
  const used = new Set(existingPages.map((page) => page.id));
  let index = 1;
  while (used.has(`page-${index}`)) {
    index += 1;
  }
  return `page-${index}`;
}
function createEmptyPage(pageId = "page-1") {
  return { id: pageId, items: [] };
}
function createEmptyLayout(pageId = "page-1") {
  return {
    version: 1,
    pages: [createEmptyPage(pageId)]
  };
}
function sortItemsReadingOrder(items) {
  return items.map((item, index) => ({ item, index })).sort((a, b) => {
    if (a.item.row !== b.item.row) return a.item.row - b.item.row;
    if (a.item.col !== b.item.col) return a.item.col - b.item.col;
    return a.index - b.index;
  }).map((entry) => entry.item);
}
function buildOccupancyMatrix(items, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS, excludeItemId) {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  const matrix = Array.from(
    { length: gridRows },
    () => Array.from({ length: gridCols }, () => null)
  );
  for (const item of items) {
    if (excludeItemId !== void 0 && item.itemId === excludeItemId) continue;
    const span = getItemSpan(item, gridCols, gridRows);
    markOccupied(matrix, item.itemId, Math.floor(item.col), Math.floor(item.row), span, gridCols, gridRows);
  }
  return matrix;
}
function canPlaceAt(occupancy, col, row, span, cols = occupancy[0]?.length ?? CANONICAL_GRID_COLS, rows = occupancy.length || CANONICAL_GRID_ROWS) {
  if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
  if (col < 0 || row < 0 || col + span.cols > cols || row + span.rows > rows) {
    return false;
  }
  for (let r = row; r < row + span.rows; r += 1) {
    const gridRow = occupancy[r];
    if (!gridRow) return false;
    for (let c = col; c < col + span.cols; c += 1) {
      if (gridRow[c] !== null) return false;
    }
  }
  return true;
}
function hasPageCollisions(items, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  const occupancy = Array.from(
    { length: gridRows },
    () => Array.from({ length: gridCols }, () => null)
  );
  for (const item of items) {
    const span = getItemSpan(item, gridCols, gridRows);
    if (!canPlaceAt(occupancy, item.col, item.row, span, gridCols, gridRows)) {
      return true;
    }
    markOccupied(occupancy, item.itemId, item.col, item.row, span, gridCols, gridRows);
  }
  return false;
}
function findFirstFreeSlot(items, span, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS, excludeItemId, startCell = { col: 0, row: 0 }) {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  const occupancy = buildOccupancyMatrix(items, gridCols, gridRows, excludeItemId);
  return findFirstFreeSlotInMatrix(occupancy, span, gridCols, gridRows, startCell);
}
function findFirstFreeSlotInMatrix(occupancy, span, cols, rows, startCell = { col: 0, row: 0 }) {
  if (span.cols > cols || span.rows > rows) return null;
  const startRow = clampInt(startCell.row, 0, rows - 1);
  const startCol = clampInt(startCell.col, 0, cols - 1);
  const maxRow = rows - span.rows;
  const maxCol = cols - span.cols;
  for (let r = startRow; r <= maxRow; r += 1) {
    const firstCol = r === startRow ? startCol : 0;
    for (let c = firstCol; c <= maxCol; c += 1) {
      if (canPlaceAt(occupancy, c, r, span, cols, rows)) {
        return { col: c, row: r };
      }
    }
  }
  return null;
}
function findItemLocation(layout, itemId) {
  for (let pageIndex = 0; pageIndex < layout.pages.length; pageIndex += 1) {
    const page = layout.pages[pageIndex];
    if (!page) continue;
    for (let itemIndex = 0; itemIndex < page.items.length; itemIndex += 1) {
      const item = page.items[itemIndex];
      if (item && item.itemId === itemId) {
        return { pageIndex, itemIndex, item };
      }
    }
  }
  return null;
}
function pruneEmptyTrailingPages(layout) {
  if (layout.pages.length === 0) {
    return createEmptyLayout("page-1");
  }
  let end = layout.pages.length;
  while (end > 1 && (layout.pages[end - 1]?.items.length ?? 0) === 0) {
    end -= 1;
  }
  if (end === layout.pages.length) {
    return {
      version: 1,
      pages: layout.pages.map((page) => ({ id: page.id, items: [...page.items] }))
    };
  }
  return {
    version: 1,
    pages: layout.pages.slice(0, end).map((page) => ({ id: page.id, items: [...page.items] }))
  };
}
function placeItemWithReflow(layout, pageIndex, item, targetCol, targetRow, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  const safePageIndex = Math.max(0, Number.isFinite(pageIndex) ? Math.floor(pageIndex) : 0);
  const pages = layout.pages.length > 0 ? layout.pages.map((page) => ({
    id: page.id,
    items: page.items.filter((existing) => existing.itemId !== item.itemId)
  })) : [createEmptyPage("page-1")];
  while (pages.length <= safePageIndex) {
    pages.push(createEmptyPage(createPageId(pages)));
  }
  const targetSpan = getItemSpan(item, gridCols, gridRows);
  const clampedCol = clampInt(targetCol, 0, gridCols - targetSpan.cols);
  const clampedRow = clampInt(targetRow, 0, gridRows - targetSpan.rows);
  const pinnedItem = normalizeItemForPlacement(item, clampedCol, clampedRow);
  const targetPage = pages[safePageIndex];
  const existingSorted = sortItemsReadingOrder(targetPage ? targetPage.items : []);
  const occupancy = Array.from(
    { length: gridRows },
    () => Array.from({ length: gridCols }, () => null)
  );
  markOccupied(occupancy, pinnedItem.itemId, clampedCol, clampedRow, targetSpan, gridCols, gridRows);
  const placedOnTarget = [pinnedItem];
  const overflow = [];
  for (const existing of existingSorted) {
    const existingSpan = getItemSpan(existing, gridCols, gridRows);
    const origCol = Math.floor(existing.col);
    const origRow = Math.floor(existing.row);
    let chosenSlot = null;
    if (canPlaceAt(occupancy, origCol, origRow, existingSpan, gridCols, gridRows)) {
      chosenSlot = { col: origCol, row: origRow };
    } else {
      const forwardStart = {
        col: clampInt(origCol, 0, gridCols - 1),
        row: clampInt(origRow, 0, gridRows - 1)
      };
      chosenSlot = findFirstFreeSlotInMatrix(occupancy, existingSpan, gridCols, gridRows, forwardStart) ?? findFirstFreeSlotInMatrix(occupancy, existingSpan, gridCols, gridRows, { col: 0, row: 0 });
    }
    if (chosenSlot !== null) {
      markOccupied(
        occupancy,
        existing.itemId,
        chosenSlot.col,
        chosenSlot.row,
        existingSpan,
        gridCols,
        gridRows
      );
      placedOnTarget.push(normalizeItemForPlacement(existing, chosenSlot.col, chosenSlot.row));
    } else {
      overflow.push(existing);
    }
  }
  pages[safePageIndex] = {
    id: targetPage ? targetPage.id : createPageId(pages),
    items: sortItemsReadingOrder(placedOnTarget)
  };
  for (const displaced of overflow) {
    const displacedSpan = getItemSpan(displaced, gridCols, gridRows);
    let placed = false;
    for (let nextIdx = safePageIndex + 1; nextIdx < pages.length; nextIdx += 1) {
      const candidatePage = pages[nextIdx];
      if (!candidatePage) continue;
      const slot = findFirstFreeSlot(candidatePage.items, displacedSpan, gridCols, gridRows);
      if (slot !== null) {
        const updatedItems = sortItemsReadingOrder([
          ...candidatePage.items,
          normalizeItemForPlacement(displaced, slot.col, slot.row)
        ]);
        pages[nextIdx] = { id: candidatePage.id, items: updatedItems };
        placed = true;
        break;
      }
    }
    if (!placed) {
      const newPageId = createPageId(pages);
      pages.push({
        id: newPageId,
        items: [normalizeItemForPlacement(displaced, 0, 0)]
      });
    }
  }
  return { version: 1, pages };
}
function computeDragPreview(layout, dragItem, targetPageIndex, targetCol, targetRow, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  return placeItemWithReflow(layout, targetPageIndex, dragItem, targetCol, targetRow, cols, rows);
}
function projectPageForColumns(page, cols, rows = CANONICAL_GRID_ROWS) {
  const targetCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const baseRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  if (targetCols >= CANONICAL_GRID_COLS && !hasPageCollisions(page.items, targetCols, baseRows)) {
    const projected2 = page.items.map((item) => {
      const span = getItemSpan(item, targetCols, baseRows);
      return {
        item,
        col: item.col,
        row: item.row,
        colSpan: span.cols,
        rowSpan: span.rows
      };
    });
    return {
      pageId: page.id,
      cols: targetCols,
      rows: baseRows,
      items: projected2
    };
  }
  const sorted = sortItemsReadingOrder(page.items);
  const occupancy = Array.from(
    { length: baseRows },
    () => Array.from({ length: targetCols }, () => null)
  );
  const ensureRows = (neededRows) => {
    while (occupancy.length < neededRows) {
      occupancy.push(Array.from({ length: targetCols }, () => null));
    }
  };
  const projected = [];
  let maxRowExtent = baseRows;
  for (const item of sorted) {
    const span = getItemSpan(item, targetCols, baseRows);
    let placedCell = null;
    let r = 0;
    while (placedCell === null) {
      ensureRows(r + span.rows);
      for (let c = 0; c <= targetCols - span.cols; c += 1) {
        if (canPlaceAt(occupancy, c, r, span, targetCols, occupancy.length)) {
          placedCell = { col: c, row: r };
          break;
        }
      }
      if (placedCell === null) {
        r += 1;
      }
    }
    markOccupied(occupancy, item.itemId, placedCell.col, placedCell.row, span, targetCols, occupancy.length);
    maxRowExtent = Math.max(maxRowExtent, placedCell.row + span.rows);
    projected.push({
      item,
      col: placedCell.col,
      row: placedCell.row,
      colSpan: span.cols,
      rowSpan: span.rows
    });
  }
  return {
    pageId: page.id,
    cols: targetCols,
    rows: maxRowExtent,
    items: projected
  };
}
function projectLayoutForViewport(layout, cols, rows = CANONICAL_GRID_ROWS) {
  const targetCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const targetRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  if (layout.pages.length === 0) {
    return [
      {
        key: "page-1",
        pageId: "page-1",
        sourcePageIndex: 0,
        subPageIndex: 0,
        cols: targetCols,
        rows: targetRows,
        items: []
      }
    ];
  }
  const result = [];
  for (let sourcePageIndex = 0; sourcePageIndex < layout.pages.length; sourcePageIndex += 1) {
    const page = layout.pages[sourcePageIndex];
    if (!page) continue;
    if (page.items.length === 0) {
      result.push({
        key: page.id,
        pageId: page.id,
        sourcePageIndex,
        subPageIndex: 0,
        cols: targetCols,
        rows: targetRows,
        items: []
      });
      continue;
    }
    if (targetCols >= CANONICAL_GRID_COLS && targetRows >= CANONICAL_GRID_ROWS && !hasPageCollisions(page.items, targetCols, targetRows)) {
      const projectedItems = page.items.map((item) => {
        const span = getItemSpan(item, targetCols, targetRows);
        return {
          item,
          col: item.col,
          row: item.row,
          colSpan: span.cols,
          rowSpan: span.rows
        };
      });
      result.push({
        key: page.id,
        pageId: page.id,
        sourcePageIndex,
        subPageIndex: 0,
        cols: targetCols,
        rows: targetRows,
        items: projectedItems
      });
      continue;
    }
    const sorted = sortItemsReadingOrder(page.items);
    const createSlice = () => ({
      occupancy: Array.from(
        { length: targetRows },
        () => Array.from({ length: targetCols }, () => null)
      ),
      items: []
    });
    const slices = [createSlice()];
    for (const item of sorted) {
      const span = getItemSpan(item, targetCols, targetRows);
      let placed = false;
      for (const slice of slices) {
        const slot = findFirstFreeSlotInMatrix(slice.occupancy, span, targetCols, targetRows, {
          col: 0,
          row: 0
        });
        if (slot !== null) {
          markOccupied(
            slice.occupancy,
            item.itemId,
            slot.col,
            slot.row,
            span,
            targetCols,
            targetRows
          );
          slice.items.push({
            item,
            col: slot.col,
            row: slot.row,
            colSpan: span.cols,
            rowSpan: span.rows
          });
          placed = true;
          break;
        }
      }
      if (!placed) {
        const fresh = createSlice();
        markOccupied(fresh.occupancy, item.itemId, 0, 0, span, targetCols, targetRows);
        fresh.items.push({
          item,
          col: 0,
          row: 0,
          colSpan: span.cols,
          rowSpan: span.rows
        });
        slices.push(fresh);
      }
    }
    for (let subPageIndex = 0; subPageIndex < slices.length; subPageIndex += 1) {
      const slice = slices[subPageIndex];
      result.push({
        key: subPageIndex === 0 ? page.id : `${page.id}#${subPageIndex}`,
        pageId: page.id,
        sourcePageIndex,
        subPageIndex,
        cols: targetCols,
        rows: targetRows,
        items: slice.items
      });
    }
  }
  return result;
}
function placeItemInFirstFreeSlot(layout, item, preferredPageIndex, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  const pages = layout.pages.length > 0 ? layout.pages.map((page) => ({
    id: page.id,
    items: page.items.filter((existing) => existing.itemId !== item.itemId)
  })) : [createEmptyPage("page-1")];
  const startIdx = preferredPageIndex !== void 0 && Number.isFinite(preferredPageIndex) ? clampInt(preferredPageIndex, 0, pages.length - 1) : pages.length - 1;
  const span = getItemSpan(item, gridCols, gridRows);
  for (let idx = startIdx; idx < pages.length; idx += 1) {
    const page = pages[idx];
    if (!page) continue;
    const slot = findFirstFreeSlot(page.items, span, gridCols, gridRows);
    if (slot !== null) {
      pages[idx] = {
        id: page.id,
        items: sortItemsReadingOrder([
          ...page.items,
          normalizeItemForPlacement(item, slot.col, slot.row)
        ])
      };
      return { version: 1, pages };
    }
  }
  pages.push({
    id: createPageId(pages),
    items: [normalizeItemForPlacement(item, 0, 0)]
  });
  return { version: 1, pages };
}
function removeItemFromLayout(layout, itemId, prune = true) {
  const next = {
    version: 1,
    pages: layout.pages.length > 0 ? layout.pages.map((page) => ({
      id: page.id,
      items: page.items.filter((item) => item.itemId !== itemId)
    })) : [createEmptyPage("page-1")]
  };
  return prune ? pruneEmptyTrailingPages(next) : next;
}
function moveItemAcrossPages(layout, itemId, targetPageIndex, targetCell, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const located = findItemLocation(layout, itemId);
  if (located === null) return layout;
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  const safeTargetPage = Math.max(0, Number.isFinite(targetPageIndex) ? Math.floor(targetPageIndex) : 0);
  if (targetCell !== void 0) {
    const moved = placeItemWithReflow(
      layout,
      safeTargetPage,
      located.item,
      targetCell.col,
      targetCell.row,
      gridCols,
      gridRows
    );
    return pruneEmptyTrailingPages(moved);
  }
  const withoutItem = removeItemFromLayout(layout, itemId, false);
  const pages = [...withoutItem.pages];
  while (pages.length <= safeTargetPage) {
    pages.push(createEmptyPage(createPageId(pages)));
  }
  const destPage = pages[safeTargetPage];
  const span = getItemSpan(located.item, gridCols, gridRows);
  const freeSlot = destPage ? findFirstFreeSlot(destPage.items, span, gridCols, gridRows) : null;
  if (freeSlot !== null && destPage) {
    pages[safeTargetPage] = {
      id: destPage.id,
      items: sortItemsReadingOrder([
        ...destPage.items,
        normalizeItemForPlacement(located.item, freeSlot.col, freeSlot.row)
      ])
    };
    return pruneEmptyTrailingPages({ version: 1, pages });
  }
  const reflowed = placeItemWithReflow(
    { version: 1, pages },
    safeTargetPage,
    located.item,
    0,
    0,
    gridCols,
    gridRows
  );
  return pruneEmptyTrailingPages(reflowed);
}
function resizeWidget(layout, itemId, newSize, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  if (!isWidgetSize(newSize)) return layout;
  const located = findItemLocation(layout, itemId);
  if (located === null || located.item.kind !== "widget") return layout;
  if (located.item.size === newSize) return layout;
  const resized = {
    ...located.item,
    size: newSize
  };
  return placeItemWithReflow(
    layout,
    located.pageIndex,
    resized,
    located.item.col,
    located.item.row,
    cols,
    rows
  );
}
function compactLayout(layout, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS);
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS);
  const orderedItems = [];
  const seenItemIds = /* @__PURE__ */ new Set();
  for (const page of layout.pages) {
    if (!page) continue;
    for (const item of sortItemsReadingOrder(page.items)) {
      if (seenItemIds.has(item.itemId)) continue;
      seenItemIds.add(item.itemId);
      if (item.kind === "folder") {
        const uniqueChildren = [];
        for (const childId of item.children) {
          if (seenItemIds.has(childId)) continue;
          seenItemIds.add(childId);
          uniqueChildren.push(childId);
        }
        orderedItems.push({ ...item, children: uniqueChildren });
      } else {
        orderedItems.push(item);
      }
    }
  }
  const preferredPageIds = [];
  const seenPreferredPageIds = /* @__PURE__ */ new Set();
  for (const page of layout.pages) {
    if (!page || !page.id || seenPreferredPageIds.has(page.id)) continue;
    seenPreferredPageIds.add(page.id);
    preferredPageIds.push(page.id);
  }
  if (orderedItems.length === 0) {
    return createEmptyLayout(preferredPageIds[0] ?? "page-1");
  }
  const createEmptyOccupancy = () => Array.from({ length: gridRows }, () => Array.from({ length: gridCols }, () => null));
  const workingPages = [];
  const usedPageIds = /* @__PURE__ */ new Set();
  const allocatePage = () => {
    const preferred = preferredPageIds[workingPages.length];
    const id = preferred !== void 0 && !usedPageIds.has(preferred) ? preferred : createPageId(workingPages);
    usedPageIds.add(id);
    const page = {
      id,
      items: [],
      occupancy: createEmptyOccupancy()
    };
    workingPages.push(page);
    return page;
  };
  for (const item of orderedItems) {
    const span = getItemSpan(item, gridCols, gridRows);
    let placed = false;
    for (const page of workingPages) {
      const slot = findFirstFreeSlotInMatrix(page.occupancy, span, gridCols, gridRows, {
        col: 0,
        row: 0
      });
      if (slot !== null) {
        markOccupied(page.occupancy, item.itemId, slot.col, slot.row, span, gridCols, gridRows);
        page.items.push(normalizeItemForPlacement(item, slot.col, slot.row));
        placed = true;
        break;
      }
    }
    if (!placed) {
      const newPage = allocatePage();
      markOccupied(newPage.occupancy, item.itemId, 0, 0, span, gridCols, gridRows);
      newPage.items.push(normalizeItemForPlacement(item, 0, 0));
    }
  }
  const compactedPages = workingPages.map((page) => ({
    id: page.id,
    items: sortItemsReadingOrder(page.items)
  }));
  return pruneEmptyTrailingPages({
    version: 1,
    pages: compactedPages
  });
}

// src/shared/folder-ops.ts
var DEFAULT_FALLBACK_FOLDER_TITLE = "New Folder";
var fallbackIdCounter = 0;
function defaultUuid() {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  fallbackIdCounter += 1;
  return `lp-${Date.now().toString(36)}-${fallbackIdCounter.toString(36)}`;
}
function normalizeFolderTitle(title, fallback) {
  const trimmed = title.trim();
  if (trimmed.length > 0) return trimmed;
  const trimmedFallback = fallback.trim();
  return trimmedFallback.length > 0 ? trimmedFallback : DEFAULT_FALLBACK_FOLDER_TITLE;
}
function dedupeStrings(values) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}
function findAppInFolders(layout, appId) {
  for (let pageIndex = 0; pageIndex < layout.pages.length; pageIndex += 1) {
    const page = layout.pages[pageIndex];
    if (!page) continue;
    for (const item of page.items) {
      if (item.kind !== "folder") continue;
      const childIndex = item.children.indexOf(appId);
      if (childIndex !== -1) {
        return { pageIndex, folderId: item.itemId, childIndex };
      }
    }
  }
  return null;
}
function dissolveSingleChildFolders(layout) {
  const pages = layout.pages.map((page) => {
    const nextItems = [];
    for (const item of page.items) {
      if (item.kind !== "folder") {
        nextItems.push(item);
        continue;
      }
      const children = dedupeStrings(item.children);
      if (children.length === 0) {
        continue;
      }
      if (children.length === 1) {
        const soleChildId = children[0];
        if (soleChildId !== void 0) {
          const dissolvedApp = {
            kind: "app",
            itemId: soleChildId,
            col: item.col,
            row: item.row
          };
          nextItems.push(dissolvedApp);
        }
        continue;
      }
      const normalizedFolder = {
        ...item,
        children
      };
      nextItems.push(normalizedFolder);
    }
    return {
      id: page.id,
      items: nextItems
    };
  });
  return pruneEmptyTrailingPages({ version: 1, pages });
}
function mergeAppsIntoFolder(layout, draggedAppId, targetAppId, defaultTitle = DEFAULT_FALLBACK_FOLDER_TITLE, uuidFn = defaultUuid) {
  if (draggedAppId === targetAppId) return layout;
  const targetLoc = findItemLocation(layout, targetAppId);
  if (targetLoc === null || targetLoc.item.kind !== "app") return layout;
  const draggedTopLoc = findItemLocation(layout, draggedAppId);
  let draggedFromFolderId = null;
  if (draggedTopLoc !== null) {
    if (draggedTopLoc.item.kind !== "app") return layout;
  } else {
    const inFolder = findAppInFolders(layout, draggedAppId);
    if (inFolder === null) return layout;
    draggedFromFolderId = inFolder.folderId;
  }
  const newFolder = {
    kind: "folder",
    itemId: `folder:${uuidFn()}`,
    title: normalizeFolderTitle(defaultTitle, DEFAULT_FALLBACK_FOLDER_TITLE),
    col: targetLoc.item.col,
    row: targetLoc.item.row,
    children: [targetAppId, draggedAppId]
  };
  const pages = layout.pages.map((page, pageIndex) => {
    const nextItems = [];
    for (const item of page.items) {
      if (draggedTopLoc !== null && item.itemId === draggedAppId) {
        continue;
      }
      if (pageIndex === targetLoc.pageIndex && item.itemId === targetAppId) {
        nextItems.push(newFolder);
        continue;
      }
      if (draggedFromFolderId !== null && item.kind === "folder" && item.itemId === draggedFromFolderId) {
        nextItems.push({
          ...item,
          children: item.children.filter((childId) => childId !== draggedAppId)
        });
        continue;
      }
      nextItems.push(item);
    }
    return { id: page.id, items: nextItems };
  });
  return dissolveSingleChildFolders({ version: 1, pages });
}
function addAppToFolder(layout, draggedAppId, folderId) {
  if (draggedAppId === folderId) return layout;
  const folderLoc = findItemLocation(layout, folderId);
  if (folderLoc === null || folderLoc.item.kind !== "folder") return layout;
  if (folderLoc.item.children.includes(draggedAppId)) {
    return layout;
  }
  const draggedTopLoc = findItemLocation(layout, draggedAppId);
  let sourceFolderId = null;
  if (draggedTopLoc !== null) {
    if (draggedTopLoc.item.kind !== "app") return layout;
  } else {
    const inFolder = findAppInFolders(layout, draggedAppId);
    if (inFolder === null) return layout;
    sourceFolderId = inFolder.folderId;
  }
  const pages = layout.pages.map((page) => {
    const nextItems = [];
    for (const item of page.items) {
      if (draggedTopLoc !== null && item.itemId === draggedAppId) {
        continue;
      }
      if (item.kind === "folder" && item.itemId === folderId) {
        nextItems.push({
          ...item,
          children: dedupeStrings([...item.children, draggedAppId])
        });
        continue;
      }
      if (sourceFolderId !== null && item.kind === "folder" && item.itemId === sourceFolderId) {
        nextItems.push({
          ...item,
          children: item.children.filter((childId) => childId !== draggedAppId)
        });
        continue;
      }
      nextItems.push(item);
    }
    return { id: page.id, items: nextItems };
  });
  return dissolveSingleChildFolders({ version: 1, pages });
}
function renameFolder(layout, folderId, newTitle, fallbackTitle) {
  const located = findItemLocation(layout, folderId);
  if (located === null || located.item.kind !== "folder") return layout;
  const resolvedTitle = normalizeFolderTitle(
    newTitle,
    fallbackTitle !== void 0 ? fallbackTitle : located.item.title
  );
  if (resolvedTitle === located.item.title) return layout;
  const pages = layout.pages.map((page, pageIndex) => {
    if (pageIndex !== located.pageIndex) return page;
    return {
      id: page.id,
      items: page.items.map(
        (item) => item.kind === "folder" && item.itemId === folderId ? { ...item, title: resolvedTitle } : item
      )
    };
  });
  return { version: 1, pages };
}
function reorderFolderChildren(layout, folderId, fromIndex, toIndex) {
  const located = findItemLocation(layout, folderId);
  if (located === null || located.item.kind !== "folder") return layout;
  const children = located.item.children;
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex) || fromIndex < 0 || toIndex < 0 || fromIndex >= children.length || toIndex >= children.length || fromIndex === toIndex) {
    return layout;
  }
  const reordered = [...children];
  const [moved] = reordered.splice(fromIndex, 1);
  if (moved === void 0) return layout;
  reordered.splice(toIndex, 0, moved);
  const pages = layout.pages.map((page, pageIndex) => {
    if (pageIndex !== located.pageIndex) return page;
    return {
      id: page.id,
      items: page.items.map(
        (item) => item.kind === "folder" && item.itemId === folderId ? { ...item, children: reordered } : item
      )
    };
  });
  return { version: 1, pages };
}
function extractAppFromFolder(layout, folderId, appId, dropTarget, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const located = findItemLocation(layout, folderId);
  if (located === null || located.item.kind !== "folder") return layout;
  if (!located.item.children.includes(appId)) return layout;
  const folder = located.item;
  const remaining = folder.children.filter((id) => id !== appId);
  const pagesAfterRemoval = layout.pages.map((page, pageIndex) => {
    if (pageIndex !== located.pageIndex) {
      return { id: page.id, items: [...page.items] };
    }
    const nextItems = [];
    for (const item of page.items) {
      if (item.itemId !== folderId) {
        nextItems.push(item);
        continue;
      }
      if (remaining.length === 1) {
        const soleChildId = remaining[0];
        if (soleChildId !== void 0) {
          nextItems.push({
            kind: "app",
            itemId: soleChildId,
            col: folder.col,
            row: folder.row
          });
        }
      } else if (remaining.length >= 2) {
        nextItems.push({
          ...folder,
          children: remaining
        });
      }
    }
    return { id: page.id, items: nextItems };
  });
  const extractedApp = {
    kind: "app",
    itemId: appId,
    col: folder.col,
    row: folder.row
  };
  if (dropTarget !== void 0) {
    const placed = placeItemWithReflow(
      { version: 1, pages: pagesAfterRemoval },
      dropTarget.pageIndex,
      extractedApp,
      dropTarget.col,
      dropTarget.row,
      cols,
      rows
    );
    return pruneEmptyTrailingPages(placed);
  }
  const samePage = pagesAfterRemoval[located.pageIndex];
  const span = { cols: 1, rows: 1 };
  if (samePage) {
    const slot = findFirstFreeSlot(samePage.items, span, cols, rows, void 0, {
      col: folder.col,
      row: folder.row
    }) ?? findFirstFreeSlot(samePage.items, span, cols, rows);
    if (slot !== null) {
      pagesAfterRemoval[located.pageIndex] = {
        id: samePage.id,
        items: sortItemsReadingOrder([
          ...samePage.items,
          { ...extractedApp, col: slot.col, row: slot.row }
        ])
      };
      return pruneEmptyTrailingPages({ version: 1, pages: pagesAfterRemoval });
    }
  }
  for (let idx = located.pageIndex + 1; idx < pagesAfterRemoval.length; idx += 1) {
    const page = pagesAfterRemoval[idx];
    if (!page) continue;
    const slot = findFirstFreeSlot(page.items, span, cols, rows);
    if (slot !== null) {
      pagesAfterRemoval[idx] = {
        id: page.id,
        items: sortItemsReadingOrder([
          ...page.items,
          { ...extractedApp, col: slot.col, row: slot.row }
        ])
      };
      return pruneEmptyTrailingPages({ version: 1, pages: pagesAfterRemoval });
    }
  }
  pagesAfterRemoval.push({
    id: createPageId(pagesAfterRemoval),
    items: [{ ...extractedApp, col: 0, row: 0 }]
  });
  return pruneEmptyTrailingPages({ version: 1, pages: pagesAfterRemoval });
}

// src/shared/plugin-merge.ts
var DEFAULT_VISIBILITY_CONFIG = {
  hiddenIds: [],
  shownBackgroundIds: []
};
var DEFAULT_EXCLUDED_PACKAGES = ["@local/dsh-my-desktop"];
function toPanelItemId(panelId) {
  return `panel:${panelId}`;
}
function toBundleItemId(packageName) {
  return `bundle:${packageName}`;
}
function extractPackageSlug(packageName) {
  const withoutScope = packageName.includes("/") ? packageName.slice(packageName.lastIndexOf("/") + 1) : packageName;
  return withoutScope.replace(/^dsh-client-ui-/u, "").replace(/^dsh-/u, "").toLowerCase();
}
var ACRONYM_WORDS = /* @__PURE__ */ new Set(["ai", "api", "cli", "http", "https", "id", "llm", "mcp", "sdk", "sql", "ui", "url"]);
function readableBundleTitle(packageName) {
  const trimmed = packageName.trim();
  if (trimmed.length === 0) return trimmed;
  const slug = trimmed.slice(trimmed.lastIndexOf("/") + 1);
  const withoutUiPrefix = slug.replace(/^dsh-client-ui-/iu, "");
  const hasBrandPrefix = /^dsh-/iu.test(withoutUiPrefix);
  const bare = hasBrandPrefix ? withoutUiPrefix.slice(4) : withoutUiPrefix;
  const words = bare.split(/[-_.\s]+/u).filter((word) => word.length > 0);
  const cased = words.map(
    (word) => ACRONYM_WORDS.has(word.toLowerCase()) ? word.toUpperCase() : `${word.charAt(0).toUpperCase()}${word.slice(1)}`
  );
  const label = [hasBrandPrefix ? "DSH" : "", ...cased].filter((part) => part.length > 0).join(" ");
  return label.length > 0 ? label : slug;
}
function resolveBundleTitle(title, packageName) {
  const trimmed = title.trim();
  if (trimmed.length === 0 || trimmed === packageName) return readableBundleTitle(packageName);
  return trimmed;
}
function compareCategory(a, b) {
  const rank = (cat) => cat === "A" ? 0 : cat === "B" ? 1 : 2;
  return rank(a) - rank(b);
}
function classifyPluginSource(bundle, packageName) {
  if (bundle?.availability === "installation") return "system";
  if (bundle?.availability === "profile") return "marketplace";
  if (bundle?.official === true) return "system";
  if (bundle?.official === false) return "marketplace";
  const pkg = bundle?.name ?? packageName;
  if (!pkg) return "marketplace";
  if (pkg.startsWith("@deepseek-ai/")) return "system";
  return "marketplace";
}
function mergePluginSources(panels, bundles, excludePanelIds = [MY_DESKTOP_PANEL_ID], excludePackageNames = DEFAULT_EXCLUDED_PACKAGES) {
  const excludedPanels = new Set(excludePanelIds);
  const excludedPackages = new Set(excludePackageNames);
  const enabledBundles = [];
  const disabledBundles = [];
  const seenBundleNames = /* @__PURE__ */ new Set();
  for (const bundle of bundles) {
    if (excludedPackages.has(bundle.name)) continue;
    if (bundle.rowModules.some((mod) => excludedPackages.has(mod))) continue;
    if (bundle.availability === "missing") continue;
    if (bundle.installed === false && !bundle.enabled) continue;
    if (seenBundleNames.has(bundle.name)) continue;
    seenBundleNames.add(bundle.name);
    if (bundle.enabled) {
      enabledBundles.push(bundle);
    } else {
      disabledBundles.push(bundle);
    }
  }
  const bundleByName = /* @__PURE__ */ new Map();
  const bundleByRowModule = /* @__PURE__ */ new Map();
  const bundlesBySlug = /* @__PURE__ */ new Map();
  for (const bundle of enabledBundles) {
    bundleByName.set(bundle.name, bundle);
    for (const rowModule of bundle.rowModules) {
      if (!bundleByRowModule.has(rowModule)) {
        bundleByRowModule.set(rowModule, bundle);
      }
    }
    const slug = extractPackageSlug(bundle.name);
    const bucket = bundlesBySlug.get(slug);
    if (bucket) {
      bucket.push(bundle);
    } else {
      bundlesBySlug.set(slug, [bundle]);
    }
  }
  const uniquePanels = [];
  const seenPanelIds = /* @__PURE__ */ new Set();
  for (const panel of panels) {
    if (!panel.id || excludedPanels.has(panel.id)) continue;
    if (panel.module !== void 0 && excludedPackages.has(panel.module)) continue;
    if (seenPanelIds.has(panel.id)) continue;
    seenPanelIds.add(panel.id);
    uniquePanels.push(panel);
  }
  const matchedBundleByPanelId = /* @__PURE__ */ new Map();
  const matchedBundleNames = /* @__PURE__ */ new Set();
  for (const panel of uniquePanels) {
    if (!panel.module) continue;
    const bundle = bundleByName.get(panel.module) ?? bundleByRowModule.get(panel.module);
    if (bundle) {
      matchedBundleByPanelId.set(panel.id, bundle);
      matchedBundleNames.add(bundle.name);
    }
  }
  for (const panel of uniquePanels) {
    if (matchedBundleByPanelId.has(panel.id)) continue;
    const candidates = (bundlesBySlug.get(panel.id.toLowerCase()) ?? []).filter(
      (candidate) => !matchedBundleNames.has(candidate.name)
    );
    if (candidates.length === 1) {
      const onlyMatch = candidates[0];
      if (onlyMatch) {
        matchedBundleByPanelId.set(panel.id, onlyMatch);
        matchedBundleNames.add(onlyMatch.name);
      }
    }
  }
  const discovered = [];
  const sortedPanels = [...uniquePanels].sort((a, b) => {
    const orderA = Number.isFinite(a.order) ? a.order : 0;
    const orderB = Number.isFinite(b.order) ? b.order : 0;
    if (orderA !== orderB) return orderA - orderB;
    return a.id.localeCompare(b.id);
  });
  for (const panel of sortedPanels) {
    const matched = matchedBundleByPanelId.get(panel.id);
    const labelTrimmed = panel.label.trim();
    const bundleTitle = matched?.title.trim() ?? "";
    const title = labelTrimmed || bundleTitle || panel.id;
    const packageName = matched?.name ?? panel.module;
    const source = classifyPluginSource(matched, packageName);
    discovered.push({
      itemId: toPanelItemId(panel.id),
      category: "A",
      source,
      enabled: true,
      title,
      ...matched?.description !== void 0 ? { description: matched.description } : {},
      panelId: panel.id,
      ...packageName !== void 0 ? { packageName } : {},
      ...matched?.settingsSectionId !== void 0 ? { settingsSectionId: matched.settingsSectionId } : {},
      ...matched?.iconUrl !== void 0 ? { iconUrl: matched.iconUrl } : {},
      defaultVisible: source !== "system",
      order: Number.isFinite(panel.order) ? panel.order : 0
    });
  }
  const isUserFacingBundle = (bundle) => {
    const source = classifyPluginSource(bundle, bundle.name);
    if (source !== "system") return true;
    if (bundle.hasConfigUi || bundle.settingsSectionId !== void 0) return true;
    if (bundle.rowModules.length === 0) return false;
    if (bundle.hasMetaTitle === false) return false;
    return true;
  };
  const remainingBundles = enabledBundles.filter(
    (bundle) => !matchedBundleNames.has(bundle.name) && isUserFacingBundle(bundle)
  );
  const classBBundles = [];
  const classCBundles = [];
  for (const bundle of remainingBundles) {
    const isClassB = bundle.hasConfigUi || bundle.hasClientModule || bundle.settingsSectionId !== void 0;
    if (isClassB) {
      classBBundles.push(bundle);
    } else {
      classCBundles.push(bundle);
    }
  }
  const sortBundles = (list) => list.sort((a, b) => {
    const titleCmp = (a.title.trim() || a.name).localeCompare(b.title.trim() || b.name);
    if (titleCmp !== 0) return titleCmp;
    return a.name.localeCompare(b.name);
  });
  sortBundles(classBBundles).forEach((bundle, index) => {
    const source = classifyPluginSource(bundle, bundle.name);
    discovered.push({
      itemId: toBundleItemId(bundle.name),
      category: "B",
      source,
      enabled: true,
      title: resolveBundleTitle(bundle.title, bundle.name),
      ...bundle.description !== void 0 ? { description: bundle.description } : {},
      packageName: bundle.name,
      ...bundle.settingsSectionId !== void 0 ? { settingsSectionId: bundle.settingsSectionId } : {},
      ...bundle.iconUrl !== void 0 ? { iconUrl: bundle.iconUrl } : {},
      defaultVisible: source !== "system",
      order: 1e4 + index
    });
  });
  sortBundles(classCBundles).forEach((bundle, index) => {
    discovered.push({
      itemId: toBundleItemId(bundle.name),
      category: "C",
      source: classifyPluginSource(bundle, bundle.name),
      enabled: true,
      title: resolveBundleTitle(bundle.title, bundle.name),
      ...bundle.description !== void 0 ? { description: bundle.description } : {},
      packageName: bundle.name,
      ...bundle.settingsSectionId !== void 0 ? { settingsSectionId: bundle.settingsSectionId } : {},
      ...bundle.iconUrl !== void 0 ? { iconUrl: bundle.iconUrl } : {},
      defaultVisible: false,
      order: 2e4 + index
    });
  });
  const visibleDisabledBundles = disabledBundles.filter((bundle) => isUserFacingBundle(bundle));
  sortBundles(visibleDisabledBundles).forEach((bundle, index) => {
    const isClassB = bundle.hasConfigUi || bundle.hasClientModule || bundle.settingsSectionId !== void 0;
    discovered.push({
      itemId: toBundleItemId(bundle.name),
      category: isClassB ? "B" : "C",
      source: classifyPluginSource(bundle, bundle.name),
      enabled: false,
      title: resolveBundleTitle(bundle.title, bundle.name),
      ...bundle.description !== void 0 ? { description: bundle.description } : {},
      packageName: bundle.name,
      ...bundle.settingsSectionId !== void 0 ? { settingsSectionId: bundle.settingsSectionId } : {},
      ...bundle.iconUrl !== void 0 ? { iconUrl: bundle.iconUrl } : {},
      defaultVisible: false,
      order: 3e4 + index
    });
  });
  const iconUrlCounts = /* @__PURE__ */ new Map();
  for (const app of discovered) {
    if (app.iconUrl !== void 0) {
      iconUrlCounts.set(app.iconUrl, (iconUrlCounts.get(app.iconUrl) ?? 0) + 1);
    }
  }
  const deduped = discovered.map((app) => {
    const iconUrl = app.iconUrl;
    if (iconUrl === void 0 || (iconUrlCounts.get(iconUrl) ?? 0) < 2) return app;
    return {
      itemId: app.itemId,
      category: app.category,
      source: app.source,
      enabled: app.enabled,
      title: app.title,
      ...app.description !== void 0 ? { description: app.description } : {},
      ...app.panelId !== void 0 ? { panelId: app.panelId } : {},
      ...app.packageName !== void 0 ? { packageName: app.packageName } : {},
      ...app.settingsSectionId !== void 0 ? { settingsSectionId: app.settingsSectionId } : {},
      defaultVisible: app.defaultVisible,
      order: app.order
    };
  });
  return deduped.sort((a, b) => {
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
    const catCmp = compareCategory(a.category, b.category);
    if (catCmp !== 0) return catCmp;
    if (a.order !== b.order) return a.order - b.order;
    return a.itemId.localeCompare(b.itemId);
  });
}
function isAppVisible(app, visibility) {
  if (!app.enabled) return false;
  const isHidden = visibility.hiddenIds.includes(app.itemId);
  if (isHidden) return false;
  if (!app.defaultVisible) {
    return visibility.shownBackgroundIds.includes(app.itemId);
  }
  return true;
}
function getVisibleApps(discoveredApps, visibility) {
  const hiddenSet = new Set(visibility.hiddenIds);
  const shownBgSet = new Set(visibility.shownBackgroundIds);
  return discoveredApps.filter((app) => {
    if (!app.enabled) return false;
    if (hiddenSet.has(app.itemId)) return false;
    if (!app.defaultVisible) return shownBgSet.has(app.itemId);
    return true;
  });
}
function reconcileLayout(savedLayout, discoveredApps, visibility = DEFAULT_VISIBILITY_CONFIG, registeredWidgetIds, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  const visibleApps = getVisibleApps(discoveredApps, visibility);
  const visibleAppIdSet = new Set(visibleApps.map((app) => app.itemId));
  const liveWidgetIds = registeredWidgetIds === void 0 ? null : registeredWidgetIds instanceof Set ? registeredWidgetIds : new Set(registeredWidgetIds);
  const seenAppIds = /* @__PURE__ */ new Set();
  const seenItemIds = /* @__PURE__ */ new Set();
  const sourcePages = savedLayout.pages.length > 0 ? savedLayout.pages : createEmptyLayout("page-1").pages;
  const filteredPages = sourcePages.map((page) => {
    const keptItems = [];
    for (const item of page.items) {
      if (seenItemIds.has(item.itemId)) continue;
      if (item.kind === "app") {
        if (!visibleAppIdSet.has(item.itemId) || seenAppIds.has(item.itemId)) {
          continue;
        }
        seenItemIds.add(item.itemId);
        seenAppIds.add(item.itemId);
        keptItems.push(item);
        continue;
      }
      if (item.kind === "folder") {
        const survivingChildren = [];
        for (const childId of item.children) {
          if (!visibleAppIdSet.has(childId) || seenAppIds.has(childId)) continue;
          seenAppIds.add(childId);
          survivingChildren.push(childId);
        }
        if (survivingChildren.length === 0) continue;
        seenItemIds.add(item.itemId);
        keptItems.push({
          ...item,
          children: survivingChildren
        });
        continue;
      }
      if (liveWidgetIds !== null && !liveWidgetIds.has(item.widgetId)) {
        continue;
      }
      seenItemIds.add(item.itemId);
      keptItems.push(item);
    }
    return {
      id: page.id,
      items: keptItems
    };
  });
  let reconciled = dissolveSingleChildFolders({ version: 1, pages: filteredPages });
  for (const app of visibleApps) {
    if (seenAppIds.has(app.itemId)) continue;
    seenAppIds.add(app.itemId);
    const newItem = {
      kind: "app",
      itemId: app.itemId,
      col: 0,
      row: 0
    };
    reconciled = placeItemInFirstFreeSlot(reconciled, newItem, void 0, cols, rows);
  }
  return reconciled;
}
function resetLayoutToDefault(discoveredApps, visibility = DEFAULT_VISIBILITY_CONFIG, cols = CANONICAL_GRID_COLS, rows = CANONICAL_GRID_ROWS) {
  return reconcileLayout(
    createEmptyLayout("page-1"),
    discoveredApps,
    visibility,
    void 0,
    cols,
    rows
  );
}

// src/shared/background.ts
var MIN_SCRIM_OPACITY = 0;
var MAX_SCRIM_OPACITY = 0.6;
var MIN_BLUR_PX = 0;
var MAX_BLUR_PX = 16;
var MIN_VIGNETTE_OPACITY = 0;
var MAX_VIGNETTE_OPACITY = 0.6;
var MIN_SATURATION = 0.8;
var MAX_SATURATION = 1.3;
var WALLPAPER_ID_PATTERN = /^(?:default|wp-[a-f0-9]{12,32})$/u;
var WALLPAPER_BLUR_INSET_MULTIPLIER = 2.5;
var DEFAULT_BACKGROUND_CONFIG = {
  mode: "preset",
  preset: "glow",
  wallpaperId: null,
  imageFit: "fill",
  imageBgColor: "#10141c",
  imageVersion: 0,
  scrimOpacity: 0.15,
  blurPx: 0,
  vignetteOpacity: 0,
  saturation: 1
};
var PRESET_SET = new Set(BACKGROUND_PRESETS);
var FIT_MODE_SET = new Set(WALLPAPER_FIT_MODES);
var HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/u;
var RGB_COLOR_RE = /^rgba?\(\s*(?:\d{1,3}%?)\s*,\s*(?:\d{1,3}%?)\s*,\s*(?:\d{1,3}%?)(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/u;
var HSL_COLOR_RE = /^hsla?\(\s*\d{1,3}(?:deg)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/u;
function clampNumber(value, min, max, fallback) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}
function isBackgroundMode(value) {
  return value === "preset" || value === "image";
}
function isBackgroundPreset(value) {
  return typeof value === "string" && PRESET_SET.has(value);
}
function isWallpaperFitMode(value) {
  return typeof value === "string" && FIT_MODE_SET.has(value);
}
function sanitizeWallpaperId(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return WALLPAPER_ID_PATTERN.test(trimmed) ? trimmed : null;
}
function isValidCssColor(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 64) return false;
  if (trimmed.toLowerCase() === "transparent") return true;
  return HEX_COLOR_RE.test(trimmed) || RGB_COLOR_RE.test(trimmed) || HSL_COLOR_RE.test(trimmed);
}
function sanitizeBackgroundConfig(input) {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ...DEFAULT_BACKGROUND_CONFIG };
  }
  const obj = input;
  const mode = isBackgroundMode(obj.mode) ? obj.mode : DEFAULT_BACKGROUND_CONFIG.mode;
  const preset = isBackgroundPreset(obj.preset) ? obj.preset : DEFAULT_BACKGROUND_CONFIG.preset;
  const wallpaperId = sanitizeWallpaperId(obj.wallpaperId);
  const imageFit = isWallpaperFitMode(obj.imageFit) ? obj.imageFit : DEFAULT_BACKGROUND_CONFIG.imageFit;
  const imageBgColor = isValidCssColor(obj.imageBgColor) ? obj.imageBgColor.trim() : DEFAULT_BACKGROUND_CONFIG.imageBgColor;
  const rawVersion = obj.imageVersion;
  const imageVersion = typeof rawVersion === "number" && Number.isFinite(rawVersion) && rawVersion >= 0 ? Math.floor(rawVersion) : DEFAULT_BACKGROUND_CONFIG.imageVersion;
  const scrimOpacity = Math.round(
    clampNumber(
      obj.scrimOpacity,
      MIN_SCRIM_OPACITY,
      MAX_SCRIM_OPACITY,
      DEFAULT_BACKGROUND_CONFIG.scrimOpacity
    ) * 1e3
  ) / 1e3;
  const blurPx = Math.round(
    clampNumber(obj.blurPx, MIN_BLUR_PX, MAX_BLUR_PX, DEFAULT_BACKGROUND_CONFIG.blurPx) * 100
  ) / 100;
  const vignetteOpacity = Math.round(
    clampNumber(
      obj.vignetteOpacity,
      MIN_VIGNETTE_OPACITY,
      MAX_VIGNETTE_OPACITY,
      DEFAULT_BACKGROUND_CONFIG.vignetteOpacity
    ) * 1e3
  ) / 1e3;
  const saturation = Math.round(
    clampNumber(
      obj.saturation,
      MIN_SATURATION,
      MAX_SATURATION,
      DEFAULT_BACKGROUND_CONFIG.saturation
    ) * 1e3
  ) / 1e3;
  return {
    mode,
    preset,
    wallpaperId,
    imageFit,
    imageBgColor,
    imageVersion,
    scrimOpacity,
    blurPx,
    vignetteOpacity,
    saturation
  };
}
function buildWallpaperUrl(imageVersion, apiPath = WALLPAPER_API_PATH, wallpaperId) {
  const safeId = sanitizeWallpaperId(wallpaperId);
  const safeVersion = Number.isFinite(imageVersion) && imageVersion > 0 ? Math.floor(imageVersion) : 0;
  if (safeId === DEFAULT_WALLPAPER_ID) {
    return `${apiPath}?default=1`;
  }
  const params = [];
  if (safeId !== null) {
    params.push(`id=${encodeURIComponent(safeId)}`);
  }
  if (safeVersion > 0) {
    params.push(`v=${safeVersion}`);
  }
  return params.length > 0 ? `${apiPath}?${params.join("&")}` : apiPath;
}
function buildWallpaperLayerStyle(config, wallpaperUrl) {
  const safe = sanitizeBackgroundConfig(config);
  const resolvedUrl = wallpaperUrl ?? buildWallpaperUrl(safe.imageVersion, WALLPAPER_API_PATH, safe.wallpaperId);
  const sanitizedUrl = resolvedUrl.replace(/["'()\\\r\n]/gu, "");
  const backgroundImage = `url("${sanitizedUrl}")`;
  let fitProps;
  switch (safe.imageFit) {
    case "fill":
      fitProps = {
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat"
      };
      break;
    case "fit":
      fitProps = {
        backgroundSize: "contain",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundColor: safe.imageBgColor
      };
      break;
    case "stretch":
      fitProps = {
        backgroundSize: "100% 100%",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat"
      };
      break;
    case "tile":
      fitProps = {
        backgroundSize: "auto",
        backgroundPosition: "top left",
        backgroundRepeat: "repeat"
      };
      break;
    case "center":
      fitProps = {
        backgroundSize: "auto",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundColor: safe.imageBgColor
      };
      break;
  }
  const filterParts = [];
  if (safe.blurPx > 0) {
    filterParts.push(`blur(${safe.blurPx}px)`);
  }
  if (Math.abs(safe.saturation - 1) > 1e-3) {
    filterParts.push(`saturate(${safe.saturation})`);
  }
  const filter = filterParts.length > 0 ? filterParts.join(" ") : void 0;
  const inset = safe.blurPx > 0 ? `-${Math.ceil(safe.blurPx * WALLPAPER_BLUR_INSET_MULTIPLIER)}px` : void 0;
  return {
    backgroundImage,
    ...fitProps,
    ...filter !== void 0 ? { filter } : {},
    ...inset !== void 0 ? { inset } : {}
  };
}
function buildScrimLayerStyle(config) {
  const safe = sanitizeBackgroundConfig(config);
  return {
    backgroundColor: "#000000",
    opacity: safe.scrimOpacity
  };
}
function buildVignetteLayerStyle(config) {
  const safe = sanitizeBackgroundConfig(config);
  return {
    background: "radial-gradient(ellipse 106% 96% at 50% 48%, rgba(6, 10, 18, 0) 44%, rgba(6, 10, 18, 0.42) 76%, rgba(6, 10, 18, 0.92) 100%)",
    opacity: safe.vignetteOpacity
  };
}
function useLightForegroundOverImage(config, wallpaperAvailable = true) {
  const safe = sanitizeBackgroundConfig(config);
  return safe.mode === "image" && wallpaperAvailable;
}
function shouldUseLightForegroundOverImage(config, wallpaperAvailable = true) {
  return useLightForegroundOverImage(config, wallpaperAvailable);
}

// src/shared/wallpaper-analysis.ts
var WALLPAPER_SAMPLE_SIZE = 32;
var LIGHT_PHOTO_LOW_SCRIM_THRESHOLD = 0.24;
var LOWER_REGION_START_RATIO = 0.45;
var TOP_REGION_END_RATIO = 0.25;
var LIGHT_LOWER_THRESHOLD = 0.56;
var LIGHT_OVERALL_THRESHOLD = 0.58;
var HUE_BUCKETS = 12;
var MIN_ACCENT_SATURATION = 0.22;
var MIN_ACCENT_LIGHTNESS = 0.16;
var MAX_ACCENT_LIGHTNESS = 0.88;
function clamp01(value) {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}
function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  if (delta === 0) return [0, 0, l];
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / delta % 6;
  } else if (max === gn) {
    h = (bn - rn) / delta + 2;
  } else {
    h = (rn - gn) / delta + 4;
  }
  h *= 60;
  if (h < 0) h += 360;
  return [h, clamp01(s), clamp01(l)];
}
function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(h / 60 % 2 - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }
  return [
    Math.round(clamp01(r1 + m) * 255),
    Math.round(clamp01(g1 + m) * 255),
    Math.round(clamp01(b1 + m) * 255)
  ];
}
function toHexByte(n) {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
}
function rgbToHex(r, g, b) {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}
function analyzeWallpaperPixels(rgba, width, height) {
  const safeW = Math.max(0, Math.floor(width));
  const safeH = Math.max(0, Math.floor(height));
  const pixelCount = Math.min(safeW * safeH, Math.floor(rgba.length / 4));
  if (pixelCount === 0) {
    return {
      overallLuminance: 0.5,
      lowerLuminance: 0.5,
      topLuminance: 0.5,
      tone: "dark-photo",
      dominantAccent: null
    };
  }
  const lowerStartRow = Math.floor(safeH * LOWER_REGION_START_RATIO);
  const topEndRow = Math.max(1, Math.ceil(safeH * TOP_REGION_END_RATIO));
  let totalLum = 0;
  let totalCount = 0;
  let lowerLum = 0;
  let lowerCount = 0;
  let topLum = 0;
  let topCount = 0;
  const buckets = Array.from({ length: HUE_BUCKETS }, () => ({
    weight: 0,
    count: 0,
    rSum: 0,
    gSum: 0,
    bSum: 0
  }));
  for (let idx = 0; idx < pixelCount; idx += 1) {
    const offset = idx * 4;
    const a = rgba[offset + 3] ?? 255;
    if (a < 16) continue;
    const r = rgba[offset] ?? 0;
    const g = rgba[offset + 1] ?? 0;
    const b = rgba[offset + 2] ?? 0;
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const row = Math.floor(idx / safeW);
    totalLum += lum;
    totalCount += 1;
    if (row >= lowerStartRow) {
      lowerLum += lum;
      lowerCount += 1;
    }
    if (row < topEndRow) {
      topLum += lum;
      topCount += 1;
    }
    const [h, s, l] = rgbToHsl(r, g, b);
    if (s >= MIN_ACCENT_SATURATION && l >= MIN_ACCENT_LIGHTNESS && l <= MAX_ACCENT_LIGHTNESS) {
      const bucketIndex = Math.floor(h / (360 / HUE_BUCKETS)) % HUE_BUCKETS;
      const bucket = buckets[bucketIndex];
      if (bucket) {
        const w = s * (1 - Math.abs(l - 0.5) * 0.9);
        bucket.weight += w;
        bucket.count += 1;
        bucket.rSum += r * w;
        bucket.gSum += g * w;
        bucket.bSum += b * w;
      }
    }
  }
  if (totalCount === 0) {
    return {
      overallLuminance: 0.5,
      lowerLuminance: 0.5,
      topLuminance: 0.5,
      tone: "dark-photo",
      dominantAccent: null
    };
  }
  const overallLuminance = Math.round(totalLum / totalCount * 1e3) / 1e3;
  const lowerLuminance = lowerCount > 0 ? Math.round(lowerLum / lowerCount * 1e3) / 1e3 : overallLuminance;
  const topLuminance = topCount > 0 ? Math.round(topLum / topCount * 1e3) / 1e3 : overallLuminance;
  const tone = lowerLuminance >= LIGHT_LOWER_THRESHOLD || overallLuminance >= LIGHT_OVERALL_THRESHOLD ? "light-photo" : "dark-photo";
  let bestBucket = null;
  for (const bucket of buckets) {
    if (bucket.weight > (bestBucket?.weight ?? 0)) {
      bestBucket = bucket;
    }
  }
  const minQualifyingPixels = Math.max(4, Math.floor(totalCount * 0.02));
  let dominantAccent = null;
  if (bestBucket && bestBucket.count >= minQualifyingPixels && bestBucket.weight > 0) {
    const avgR = bestBucket.rSum / bestBucket.weight;
    const avgG = bestBucket.gSum / bestBucket.weight;
    const avgB = bestBucket.bSum / bestBucket.weight;
    const [h, s, l] = rgbToHsl(avgR, avgG, avgB);
    const balancedS = Math.max(0.38, Math.min(0.76, s));
    const balancedL = Math.max(0.42, Math.min(0.58, l));
    const [outR, outG, outB] = hslToRgb(h, balancedS, balancedL);
    dominantAccent = rgbToHex(outR, outG, outB);
  }
  return {
    overallLuminance,
    lowerLuminance,
    topLuminance,
    tone,
    dominantAccent
  };
}

// src/shared/icon-palette.ts
var ICON_PALETTE = [
  {
    id: "indigo",
    labelZh: "\u975B\u84DD",
    labelEn: "Indigo",
    gradient: "linear-gradient(180deg, #6373f5 0%, #4856db 100%)",
    accent: "#5564e8",
    darkAccent: "#8fa2ff",
    rim: "rgba(255, 255, 255, 0.22)"
  },
  {
    id: "amber",
    labelZh: "\u7425\u73C0\u6A59",
    labelEn: "Amber",
    gradient: "linear-gradient(180deg, #f7a343 0%, #e07b20 100%)",
    accent: "#eb8f31",
    darkAccent: "#ffb969",
    rim: "rgba(255, 255, 255, 0.22)"
  },
  {
    id: "emerald",
    labelZh: "\u7FE1\u7FE0\u7EFF",
    labelEn: "Emerald",
    gradient: "linear-gradient(180deg, #3ec78e 0%, #20a16b 100%)",
    accent: "#2eb47c",
    darkAccent: "#5ee8ad",
    rim: "rgba(255, 255, 255, 0.22)"
  },
  {
    id: "coral",
    labelZh: "\u73CA\u745A\u7EA2",
    labelEn: "Coral",
    gradient: "linear-gradient(180deg, #f46b66 0%, #db484a 100%)",
    accent: "#e75958",
    darkAccent: "#ff8a86",
    rim: "rgba(255, 255, 255, 0.22)"
  },
  {
    id: "ocean-teal",
    labelZh: "\u6DF1\u6D77\u9752",
    labelEn: "Ocean Teal",
    gradient: "linear-gradient(180deg, #38b4cc 0%, #1d8ea8 100%)",
    accent: "#2aa1ba",
    darkAccent: "#67dbf2",
    rim: "rgba(255, 255, 255, 0.22)"
  },
  {
    id: "violet",
    labelZh: "\u7D2B\u7F57\u5170",
    labelEn: "Violet",
    gradient: "linear-gradient(180deg, #9a72f2 0%, #784ed8 100%)",
    accent: "#8960e5",
    darkAccent: "#be9eff",
    rim: "rgba(255, 255, 255, 0.22)"
  },
  {
    id: "rose",
    labelZh: "\u73AB\u7470\u7C89",
    labelEn: "Rose",
    gradient: "linear-gradient(180deg, #ef6ba3 0%, #d44682 100%)",
    accent: "#e25892",
    darkAccent: "#ff8fc0",
    rim: "rgba(255, 255, 255, 0.22)"
  },
  {
    id: "graphite",
    labelZh: "\u77F3\u58A8\u7070",
    labelEn: "Graphite",
    gradient: "linear-gradient(180deg, #68707d 0%, #4a515d 100%)",
    accent: "#59606d",
    darkAccent: "#c4cdd9",
    rim: "rgba(255, 255, 255, 0.20)"
  },
  {
    id: "warm-gold",
    labelZh: "\u6696\u91D1",
    labelEn: "Warm Gold",
    gradient: "linear-gradient(180deg, #e9bf4e 0%, #cf9a24 100%)",
    accent: "#dcac39",
    darkAccent: "#ffd975",
    rim: "rgba(255, 255, 255, 0.24)"
  },
  {
    id: "turquoise",
    labelZh: "\u677E\u77F3\u84DD",
    labelEn: "Turquoise",
    gradient: "linear-gradient(180deg, #45c7ba 0%, #25a399 100%)",
    accent: "#35b5aa",
    darkAccent: "#69e8dc",
    rim: "rgba(255, 255, 255, 0.22)"
  }
];
var ICON_GLYPH_PREFIX = "glyph:";
var ICON_GLYPH_PRESETS = [
  { id: "terminal", labelZh: "\u7EC8\u7AEF", labelEn: "Terminal" },
  { id: "planet", labelZh: "\u661F\u7403", labelEn: "Planet" },
  { id: "book", labelZh: "\u4E66\u672C", labelEn: "Book" },
  { id: "sparkles", labelZh: "\u706B\u82B1", labelEn: "Sparkles" },
  { id: "gauge", labelZh: "\u4EEA\u8868\u76D8", labelEn: "Gauge" },
  { id: "bolt", labelZh: "\u95EA\u7535", labelEn: "Bolt" },
  { id: "compass", labelZh: "\u6307\u5357\u9488", labelEn: "Compass" },
  { id: "layers", labelZh: "\u56FE\u5C42", labelEn: "Layers" },
  { id: "cpu", labelZh: "\u82AF\u7247", labelEn: "Chip" },
  { id: "palette", labelZh: "\u8C03\u8272\u76D8", labelEn: "Palette" },
  { id: "music", labelZh: "\u97F3\u4E50", labelEn: "Music" },
  { id: "shield", labelZh: "\u76FE\u724C", labelEn: "Shield" }
];
var ICON_GLYPH_ID_SET = new Set(ICON_GLYPH_PRESETS.map((g) => g.id));
var ICON_EMOJI_PRESETS = [
  "\u{1F680}",
  "\u{1FA90}",
  "\u2728",
  "\u26A1",
  "\u{1F4DA}",
  "\u{1F9E0}",
  "\u{1F39B}\uFE0F",
  "\u{1F3A8}",
  "\u{1F3B5}",
  "\u{1F52C}",
  "\u{1F33F}",
  "\u{1F48E}"
];
var PALETTE_BY_ID = new Map(
  ICON_PALETTE.map((entry) => [entry.id, entry])
);
var FNV1A_OFFSET_BASIS = 2166136261;
var FNV1A_PRIME = 16777619;
function fnv1aHash(input) {
  let hash = FNV1A_OFFSET_BASIS;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV1A_PRIME) >>> 0;
  }
  return hash >>> 0;
}
function sanitizeIconTintHue(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_ICON_TINT_HUE;
  }
  const rounded = Math.round(value);
  if (rounded < 0) return (rounded % 360 + 360) % 360;
  if (rounded > 360) return rounded % 360;
  return rounded;
}
function hexToHue(hex) {
  if (typeof hex !== "string") return null;
  const clean = hex.trim().replace(/^#/, "");
  let rByte;
  let gByte;
  let bByte;
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    rByte = Number.parseInt(clean.slice(0, 2), 16);
    gByte = Number.parseInt(clean.slice(2, 4), 16);
    bByte = Number.parseInt(clean.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    rByte = Number.parseInt(clean[0] + clean[0], 16);
    gByte = Number.parseInt(clean[1] + clean[1], 16);
    bByte = Number.parseInt(clean[2] + clean[2], 16);
  } else {
    return null;
  }
  const r = rByte / 255;
  const g = gByte / 255;
  const b = bByte / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta < 1e-4) return null;
  let hue;
  if (max === r) {
    hue = (g - b) / delta % 6;
  } else if (max === g) {
    hue = (b - r) / delta + 2;
  } else {
    hue = (r - g) / delta + 4;
  }
  const deg = Math.round(hue * 60);
  return (deg % 360 + 360) % 360;
}
function parseCustomSymbol(symbol) {
  if (typeof symbol !== "string") return null;
  const trimmed = symbol.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.startsWith(ICON_GLYPH_PREFIX)) {
    const id = trimmed.slice(ICON_GLYPH_PREFIX.length);
    return ICON_GLYPH_ID_SET.has(id) ? { kind: "glyph", glyphId: id } : null;
  }
  return { kind: "emoji", text: trimmed };
}
function resolveIconCustomSymbol(itemId, overrides) {
  return parseCustomSymbol(overrides?.[itemId]?.customSymbol);
}
function getPaletteById(paletteId) {
  if (!paletteId) return void 0;
  return PALETTE_BY_ID.get(paletteId);
}
function getDefaultPaletteForItem(itemId) {
  const index = fnv1aHash(itemId) % ICON_PALETTE.length;
  return ICON_PALETTE[index] ?? ICON_PALETTE[0];
}
function resolveIconPalette(itemId, overrides) {
  const overridePaletteId = overrides?.[itemId]?.paletteId;
  const matched = getPaletteById(overridePaletteId);
  return matched ?? getDefaultPaletteForItem(itemId);
}
function resolveIconDisplayTitle(itemId, defaultTitle, overrides) {
  const customTitle = overrides?.[itemId]?.customTitle?.trim();
  return customTitle && customTitle.length > 0 ? customTitle : defaultTitle;
}

// src/shared/persistence.ts
var PHYSICAL_MODIFIER_ORDER = ["control", "alt", "shift", "meta"];
var PHYSICAL_MODIFIER_SET = new Set(PHYSICAL_MODIFIER_ORDER);
var MAX_CUSTOM_TITLE_LENGTH = 80;
var MAX_CUSTOM_SYMBOL_LENGTH = 24;
var MAX_FOLDER_TITLE_LENGTH = 80;
var ICON_STYLE_SET = new Set(ICON_STYLE_PRESETS);
var ICON_SIZE_SET = new Set(ICON_SIZE_PRESETS);
var LABEL_STYLE_SET = new Set(LABEL_STYLE_PRESETS);
var GLASS_STYLE_SET = new Set(GLASS_STYLE_PRESETS);
var SPOTLIGHT_STYLE_SET = new Set(SPOTLIGHT_STYLE_PRESETS);
var DEFAULT_HOST_INTEGRATION = {
  simplifySidebar: true,
  autoCollapseSidebar: true,
  showLeadingHomeButton: true
};
var DEFAULT_PREFERENCES_V1 = {
  version: 1,
  wallpaperPair: {
    enabled: false,
    light: { ...DEFAULT_BACKGROUND_CONFIG },
    dark: { ...DEFAULT_BACKGROUND_CONFIG }
  },
  appearance: {
    iconStyle: "default",
    iconTintHue: DEFAULT_ICON_TINT_HUE,
    iconSize: "standard",
    labelStyle: "auto",
    glassStyle: "balanced",
    autoHideToolbar: false,
    reduceMotion: false
  },
  dock: {
    showDock: true,
    showSpotlight: true,
    spotlightStyle: "pill",
    showPageDots: true
  },
  hostIntegration: { ...DEFAULT_HOST_INTEGRATION }
};
function createDefaultPreferences() {
  return {
    version: 1,
    wallpaperPair: {
      enabled: false,
      light: { ...DEFAULT_BACKGROUND_CONFIG },
      dark: { ...DEFAULT_BACKGROUND_CONFIG }
    },
    appearance: { ...DEFAULT_PREFERENCES_V1.appearance },
    dock: { ...DEFAULT_PREFERENCES_V1.dock },
    hostIntegration: { ...DEFAULT_HOST_INTEGRATION }
  };
}
function sanitizeMaxColumns(value) {
  if (value === 5) return 5;
  if (value === 8) return 8;
  return CANONICAL_GRID_COLS;
}
function isPlainRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function safeJsonParse(raw) {
  if (typeof raw !== "string") return void 0;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return void 0;
  try {
    return JSON.parse(trimmed);
  } catch (_error) {
    return void 0;
  }
}
function sanitizeGridCoord(value, fallbackMax, absoluteMax) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  const floored = Math.floor(value);
  if (floored < 0) return 0;
  if (floored <= absoluteMax) return floored;
  return fallbackMax;
}
function dedupeNonEmptyStrings(value) {
  if (!Array.isArray(value)) return [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}
function sanitizeWidgetConfig(value) {
  if (!isPlainRecord(value)) return void 0;
  const result = {};
  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(value)) {
    if (count >= 16) break;
    const key = rawKey.trim();
    if (key.length === 0 || key.length > 48) continue;
    if (typeof rawVal === "string") {
      const trimmed = rawVal.trim().slice(0, 64);
      if (trimmed.length > 0) {
        result[key] = trimmed;
        count += 1;
      }
    } else if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
      result[key] = rawVal;
      count += 1;
    } else if (typeof rawVal === "boolean") {
      result[key] = rawVal;
      count += 1;
    }
  }
  return count > 0 ? result : void 0;
}
function sanitizeDesktopItem(raw, seenItemIds, seenAppIds, fallbackCols, fallbackRows) {
  if (!isPlainRecord(raw)) return null;
  const kind = raw.kind;
  const itemId = typeof raw.itemId === "string" ? raw.itemId.trim() : "";
  if (itemId.length === 0 || seenItemIds.has(itemId)) return null;
  if (kind === "app") {
    if (seenAppIds.has(itemId)) return null;
    seenItemIds.add(itemId);
    seenAppIds.add(itemId);
    const app = {
      kind: "app",
      itemId,
      col: sanitizeGridCoord(raw.col, fallbackCols - 1, MAX_GRID_COLS - 1),
      row: sanitizeGridCoord(raw.row, fallbackRows - 1, MAX_GRID_ROWS - 1)
    };
    return app;
  }
  if (kind === "folder") {
    const rawChildren = dedupeNonEmptyStrings(raw.children).filter(
      (childId) => childId !== itemId && !childId.startsWith("folder:") && !childId.startsWith("widget:") && !seenAppIds.has(childId) && !seenItemIds.has(childId)
    );
    if (rawChildren.length === 0) return null;
    for (const childId of rawChildren) {
      seenAppIds.add(childId);
    }
    seenItemIds.add(itemId);
    const rawTitle = typeof raw.title === "string" ? raw.title.trim() : "";
    const title = (rawTitle.length > 0 ? rawTitle : "New Folder").slice(0, MAX_FOLDER_TITLE_LENGTH);
    const folder = {
      kind: "folder",
      itemId,
      title,
      col: sanitizeGridCoord(raw.col, fallbackCols - 1, MAX_GRID_COLS - 1),
      row: sanitizeGridCoord(raw.row, fallbackRows - 1, MAX_GRID_ROWS - 1),
      children: rawChildren
    };
    return folder;
  }
  if (kind === "widget") {
    const widgetId = typeof raw.widgetId === "string" ? raw.widgetId.trim() : "";
    if (widgetId.length === 0) return null;
    const size = normalizeWidgetSize(raw.size);
    const span = getItemSpan({ kind: "widget", size }, MAX_GRID_COLS, MAX_GRID_ROWS);
    const config = sanitizeWidgetConfig(raw.config);
    seenItemIds.add(itemId);
    const widget = {
      kind: "widget",
      itemId,
      widgetId,
      size,
      col: sanitizeGridCoord(raw.col, Math.max(0, fallbackCols - span.cols), MAX_GRID_COLS - span.cols),
      row: sanitizeGridCoord(raw.row, Math.max(0, fallbackRows - span.rows), MAX_GRID_ROWS - span.rows),
      ...config !== void 0 ? { config } : {}
    };
    return widget;
  }
  return null;
}
function sanitizeLayoutValue(value, fallbackCols = CANONICAL_GRID_COLS) {
  if (!isPlainRecord(value) || value.version !== 1 || !Array.isArray(value.pages)) {
    return createEmptyLayout("page-1");
  }
  const fallbackRows = getCanonicalGridRows(fallbackCols);
  const seenItemIds = /* @__PURE__ */ new Set();
  const seenAppIds = /* @__PURE__ */ new Set();
  const pages = [];
  const seenPageIds = /* @__PURE__ */ new Set();
  for (const rawPage of value.pages) {
    if (!isPlainRecord(rawPage) || !Array.isArray(rawPage.items)) continue;
    const rawId = typeof rawPage.id === "string" ? rawPage.id.trim() : "";
    const pageId = rawId.length > 0 && !seenPageIds.has(rawId) ? rawId : createPageId(pages);
    seenPageIds.add(pageId);
    const items = [];
    for (const rawItem of rawPage.items) {
      const sanitized = sanitizeDesktopItem(rawItem, seenItemIds, seenAppIds, fallbackCols, fallbackRows);
      if (sanitized !== null) {
        items.push(sanitized);
      }
    }
    pages.push({ id: pageId, items });
  }
  if (pages.length === 0) {
    return createEmptyLayout("page-1");
  }
  let layout = dissolveSingleChildFolders({ version: 1, pages });
  for (let i = 0; i < layout.pages.length; i += 1) {
    const page = layout.pages[i];
    if (!page || !hasPageCollisions(page.items, MAX_GRID_COLS, MAX_GRID_ROWS)) {
      continue;
    }
    const healCols = page.items.some((it) => it.col + getItemSpan(it, MAX_GRID_COLS, MAX_GRID_ROWS).cols > fallbackCols) ? MAX_GRID_COLS : fallbackCols;
    const healRows = page.items.some((it) => it.row + getItemSpan(it, MAX_GRID_COLS, MAX_GRID_ROWS).rows > fallbackRows) ? MAX_GRID_ROWS : fallbackRows;
    const itemsToPlace = [...page.items];
    const clearedPages = layout.pages.map((p, idx) => idx === i ? { id: p.id, items: [] } : p);
    layout = { version: 1, pages: clearedPages };
    for (const item of itemsToPlace) {
      layout = placeItemWithReflow(
        layout,
        i,
        item,
        item.col,
        item.row,
        healCols,
        healRows
      );
    }
  }
  return pruneEmptyTrailingPages(layout);
}
function sanitizeNormalizedBinding(value) {
  if (value === null || value === void 0) return null;
  if (!isPlainRecord(value)) return null;
  if (typeof value.code !== "string" || value.code.trim().length === 0) return null;
  if (!Array.isArray(value.modifiers)) return null;
  const seenMods = /* @__PURE__ */ new Set();
  for (const mod of value.modifiers) {
    if (typeof mod !== "string" || !PHYSICAL_MODIFIER_SET.has(mod)) {
      return null;
    }
    seenMods.add(mod);
  }
  const orderedModifiers = PHYSICAL_MODIFIER_ORDER.filter((mod) => seenMods.has(mod));
  const secondCode = typeof value.secondCode === "string" && value.secondCode.trim().length > 0 ? value.secondCode.trim() : void 0;
  return {
    code: value.code.trim(),
    ...secondCode !== void 0 ? { secondCode } : {},
    modifiers: orderedModifiers
  };
}
function sanitizeIconOverridesValue(value) {
  if (!isPlainRecord(value)) return {};
  const result = {};
  for (const [key, entry] of Object.entries(value)) {
    const itemId = key.trim();
    if (itemId.length === 0 || !isPlainRecord(entry)) continue;
    const rawCustomTitle = typeof entry.customTitle === "string" ? entry.customTitle.trim().slice(0, MAX_CUSTOM_TITLE_LENGTH) : "";
    const rawPaletteId = typeof entry.paletteId === "string" ? entry.paletteId.trim() : "";
    const rawCustomSymbol = typeof entry.customSymbol === "string" ? entry.customSymbol.trim().slice(0, MAX_CUSTOM_SYMBOL_LENGTH) : "";
    const override = {
      ...rawCustomTitle.length > 0 ? { customTitle: rawCustomTitle } : {},
      ...rawPaletteId.length > 0 ? { paletteId: rawPaletteId } : {},
      ...rawCustomSymbol.length > 0 ? { customSymbol: rawCustomSymbol } : {}
    };
    if (override.customTitle !== void 0 || override.paletteId !== void 0 || override.customSymbol !== void 0) {
      result[itemId] = override;
    }
  }
  return result;
}
function sanitizeVisibilityValue(value) {
  if (!isPlainRecord(value)) {
    return {
      hiddenIds: [...DEFAULT_VISIBILITY_CONFIG.hiddenIds],
      shownBackgroundIds: [...DEFAULT_VISIBILITY_CONFIG.shownBackgroundIds]
    };
  }
  return {
    hiddenIds: dedupeNonEmptyStrings(value.hiddenIds),
    shownBackgroundIds: dedupeNonEmptyStrings(value.shownBackgroundIds)
  };
}
function sanitizeDisplacedShortcutsValue(value) {
  if (!Array.isArray(value)) return [];
  const seen = /* @__PURE__ */ new Set();
  const records = [];
  for (const entry of value) {
    if (!isPlainRecord(entry)) continue;
    const commandId = typeof entry.commandId === "string" ? entry.commandId.trim() : "";
    if (commandId.length === 0 || seen.has(commandId)) continue;
    if (typeof entry.wasModified !== "boolean") continue;
    const previousBinding = sanitizeNormalizedBinding(entry.previousBinding);
    if (entry.previousBinding !== null && entry.previousBinding !== void 0 && previousBinding === null) {
      continue;
    }
    seen.add(commandId);
    records.push({
      commandId,
      wasModified: entry.wasModified,
      previousBinding
    });
  }
  return records;
}
function sanitizeGlassStyle(value) {
  if (typeof value === "string") {
    if (GLASS_STYLE_SET.has(value)) return value;
    if (value === "clear") return "crystal";
    if (value === "frosted") return "balanced";
    if (value === "tinted") return "high-contrast";
  }
  return DEFAULT_PREFERENCES_V1.appearance.glassStyle;
}
function sanitizePreferences(value) {
  if (!isPlainRecord(value)) {
    return createDefaultPreferences();
  }
  if (value.version !== void 0 && value.version !== 1) {
    return createDefaultPreferences();
  }
  const rawPair = isPlainRecord(value.wallpaperPair) ? value.wallpaperPair : {};
  const rawAppearance = isPlainRecord(value.appearance) ? value.appearance : {};
  const rawDock = isPlainRecord(value.dock) ? value.dock : {};
  const rawHost = isPlainRecord(value.hostIntegration) ? value.hostIntegration : {};
  const iconStyle = typeof rawAppearance.iconStyle === "string" && ICON_STYLE_SET.has(rawAppearance.iconStyle) ? rawAppearance.iconStyle : DEFAULT_PREFERENCES_V1.appearance.iconStyle;
  const iconTintHue = sanitizeIconTintHue(rawAppearance.iconTintHue);
  const iconSize = typeof rawAppearance.iconSize === "string" && ICON_SIZE_SET.has(rawAppearance.iconSize) ? rawAppearance.iconSize : DEFAULT_PREFERENCES_V1.appearance.iconSize;
  const labelStyle = typeof rawAppearance.labelStyle === "string" && LABEL_STYLE_SET.has(rawAppearance.labelStyle) ? rawAppearance.labelStyle : DEFAULT_PREFERENCES_V1.appearance.labelStyle;
  const glassStyle = sanitizeGlassStyle(rawAppearance.glassStyle);
  const autoHideToolbar = typeof rawAppearance.autoHideToolbar === "boolean" ? rawAppearance.autoHideToolbar : DEFAULT_PREFERENCES_V1.appearance.autoHideToolbar;
  const reduceMotion = typeof rawAppearance.reduceMotion === "boolean" ? rawAppearance.reduceMotion : DEFAULT_PREFERENCES_V1.appearance.reduceMotion;
  const showDock = typeof rawDock.showDock === "boolean" ? rawDock.showDock : DEFAULT_PREFERENCES_V1.dock.showDock;
  const showSpotlight = typeof rawDock.showSpotlight === "boolean" ? rawDock.showSpotlight : DEFAULT_PREFERENCES_V1.dock.showSpotlight;
  const spotlightStyle = typeof rawDock.spotlightStyle === "string" && SPOTLIGHT_STYLE_SET.has(rawDock.spotlightStyle) ? rawDock.spotlightStyle : DEFAULT_PREFERENCES_V1.dock.spotlightStyle;
  const showPageDots = typeof rawDock.showPageDots === "boolean" ? rawDock.showPageDots : DEFAULT_PREFERENCES_V1.dock.showPageDots;
  const hostIntegration = {
    simplifySidebar: typeof rawHost.simplifySidebar === "boolean" ? rawHost.simplifySidebar : DEFAULT_HOST_INTEGRATION.simplifySidebar,
    autoCollapseSidebar: typeof rawHost.autoCollapseSidebar === "boolean" ? rawHost.autoCollapseSidebar : DEFAULT_HOST_INTEGRATION.autoCollapseSidebar,
    showLeadingHomeButton: typeof rawHost.showLeadingHomeButton === "boolean" ? rawHost.showLeadingHomeButton : DEFAULT_HOST_INTEGRATION.showLeadingHomeButton
  };
  return {
    version: 1,
    wallpaperPair: {
      enabled: typeof rawPair.enabled === "boolean" ? rawPair.enabled : false,
      light: sanitizeBackgroundConfig(rawPair.light),
      dark: sanitizeBackgroundConfig(rawPair.dark)
    },
    appearance: {
      iconStyle,
      iconTintHue,
      iconSize,
      labelStyle,
      glassStyle,
      autoHideToolbar,
      reduceMotion
    },
    dock: {
      showDock,
      showSpotlight,
      spotlightStyle,
      showPageDots
    },
    hostIntegration
  };
}
function resolveEffectiveBackground(background, preferences, colorScheme) {
  if (preferences.wallpaperPair.enabled) {
    return sanitizeBackgroundConfig(preferences.wallpaperPair[colorScheme]);
  }
  return sanitizeBackgroundConfig(background);
}
function createDefaultSnapshot() {
  return {
    openOnStartup: false,
    maxColumns: CANONICAL_GRID_COLS,
    autoAlign: false,
    layout: createEmptyLayout("page-1"),
    background: { ...DEFAULT_BACKGROUND_CONFIG },
    preferences: createDefaultPreferences(),
    iconOverrides: {},
    visibility: { hiddenIds: [], shownBackgroundIds: [] },
    displacedShortcuts: []
  };
}
function areConfigValuesEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!areConfigValuesEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const recA = a;
  const recB = b;
  const keysA = Object.keys(recA);
  const keysB = Object.keys(recB);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i += 1) {
    const key = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(recB, key) || !areConfigValuesEqual(recA[key], recB[key])) {
      return false;
    }
  }
  return true;
}
function areWidgetConfigsEqual(a, b) {
  if (a === b) return true;
  const keysA = a ? Object.keys(a) : [];
  const keysB = b ? Object.keys(b) : [];
  if (keysA.length !== keysB.length) return false;
  if (keysA.length === 0) return true;
  if (!a || !b) return false;
  for (let i = 0; i < keysA.length; i += 1) {
    const key = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(b, key) || !areConfigValuesEqual(a[key], b[key])) {
      return false;
    }
  }
  return true;
}
function areDesktopItemsEqual(a, b) {
  if (a === b) return true;
  if (a.kind !== b.kind || a.itemId !== b.itemId || a.col !== b.col || a.row !== b.row) {
    return false;
  }
  if (a.kind === "folder" && b.kind === "folder") {
    if (a.title !== b.title || a.children.length !== b.children.length) return false;
    for (let i = 0; i < a.children.length; i += 1) {
      if (a.children[i] !== b.children[i]) return false;
    }
    return true;
  }
  if (a.kind === "widget" && b.kind === "widget") {
    return a.widgetId === b.widgetId && a.size === b.size && areWidgetConfigsEqual(a.config, b.config);
  }
  return true;
}
function areLayoutsEqual(a, b) {
  if (a === b) return true;
  if (a.version !== b.version || a.pages.length !== b.pages.length) return false;
  for (let p = 0; p < a.pages.length; p += 1) {
    const pageA = a.pages[p];
    const pageB = b.pages[p];
    if (!pageA || !pageB) return false;
    if (pageA === pageB) continue;
    if (pageA.id !== pageB.id || pageA.items.length !== pageB.items.length) return false;
    for (let i = 0; i < pageA.items.length; i += 1) {
      const itemA = pageA.items[i];
      const itemB = pageB.items[i];
      if (!itemA || !itemB || !areDesktopItemsEqual(itemA, itemB)) return false;
    }
  }
  return true;
}
function parseBackgroundJson(raw) {
  return sanitizeBackgroundConfig(safeJsonParse(raw));
}
function serializeBackgroundJson(config) {
  return JSON.stringify(sanitizeBackgroundConfig(config));
}
function parsePreferencesJson(raw) {
  return sanitizePreferences(safeJsonParse(raw));
}
function serializePreferencesJson(preferences) {
  return JSON.stringify(sanitizePreferences(preferences));
}
function parseIconOverridesJson(raw) {
  return sanitizeIconOverridesValue(safeJsonParse(raw));
}
function serializeIconOverridesJson(overrides) {
  return JSON.stringify(sanitizeIconOverridesValue(overrides));
}
function parseVisibilityJson(raw) {
  return sanitizeVisibilityValue(safeJsonParse(raw));
}
function serializeVisibilityJson(visibility) {
  return JSON.stringify(sanitizeVisibilityValue(visibility));
}
function parseDisplacedShortcutsJson(raw) {
  return sanitizeDisplacedShortcutsValue(safeJsonParse(raw));
}
function serializeDisplacedShortcutsJson(records) {
  return JSON.stringify(sanitizeDisplacedShortcutsValue(records));
}
function parseHostConfig(raw) {
  if (!isPlainRecord(raw)) {
    return createDefaultSnapshot();
  }
  const maxColumns = sanitizeMaxColumns(raw.maxColumns);
  return {
    openOnStartup: typeof raw.openOnStartup === "boolean" ? raw.openOnStartup : false,
    maxColumns,
    autoAlign: typeof raw.autoAlign === "boolean" ? raw.autoAlign : false,
    layout: sanitizeLayoutValue(safeJsonParse(raw.layoutJson), maxColumns),
    background: parseBackgroundJson(raw.backgroundJson),
    preferences: parsePreferencesJson(raw.preferencesJson),
    iconOverrides: parseIconOverridesJson(raw.iconOverridesJson),
    visibility: parseVisibilityJson(raw.visibilityJson),
    displacedShortcuts: parseDisplacedShortcutsJson(raw.displacedShortcutsJson)
  };
}
function serializeSnapshotToHostConfig(snapshot) {
  const maxColumns = sanitizeMaxColumns(snapshot.maxColumns);
  return {
    openOnStartup: Boolean(snapshot.openOnStartup),
    maxColumns,
    autoAlign: Boolean(snapshot.autoAlign),
    layoutJson: JSON.stringify(sanitizeLayoutValue(snapshot.layout, maxColumns)),
    backgroundJson: serializeBackgroundJson(snapshot.background),
    preferencesJson: serializePreferencesJson(snapshot.preferences),
    iconOverridesJson: serializeIconOverridesJson(snapshot.iconOverrides),
    visibilityJson: serializeVisibilityJson(snapshot.visibility),
    displacedShortcutsJson: serializeDisplacedShortcutsJson(snapshot.displacedShortcuts)
  };
}
function parseWarmCacheJson(raw) {
  const parsed = safeJsonParse(raw);
  if (!isPlainRecord(parsed) || parsed.version !== 1) return null;
  if (!isPlainRecord(parsed.snapshot)) return null;
  const savedAt = typeof parsed.savedAt === "number" && Number.isFinite(parsed.savedAt) && parsed.savedAt >= 0 ? Math.floor(parsed.savedAt) : 0;
  const rawSnap = parsed.snapshot;
  const maxColumns = sanitizeMaxColumns(rawSnap.maxColumns);
  const snapshot = {
    openOnStartup: typeof rawSnap.openOnStartup === "boolean" ? rawSnap.openOnStartup : false,
    maxColumns,
    autoAlign: typeof rawSnap.autoAlign === "boolean" ? rawSnap.autoAlign : false,
    layout: sanitizeLayoutValue(rawSnap.layout, maxColumns),
    background: sanitizeBackgroundConfig(rawSnap.background),
    preferences: sanitizePreferences(rawSnap.preferences),
    iconOverrides: sanitizeIconOverridesValue(rawSnap.iconOverrides),
    visibility: sanitizeVisibilityValue(rawSnap.visibility),
    displacedShortcuts: sanitizeDisplacedShortcutsValue(rawSnap.displacedShortcuts)
  };
  return {
    version: 1,
    savedAt,
    snapshot
  };
}
function serializeWarmCache(snapshot, savedAt = Date.now()) {
  const safeSavedAt = Number.isFinite(savedAt) && savedAt >= 0 ? Math.floor(savedAt) : 0;
  const maxColumns = sanitizeMaxColumns(snapshot.maxColumns);
  const payload = {
    version: 1,
    savedAt: safeSavedAt,
    snapshot: {
      openOnStartup: Boolean(snapshot.openOnStartup),
      maxColumns,
      autoAlign: Boolean(snapshot.autoAlign),
      layout: sanitizeLayoutValue(snapshot.layout, maxColumns),
      background: sanitizeBackgroundConfig(snapshot.background),
      preferences: sanitizePreferences(snapshot.preferences),
      iconOverrides: sanitizeIconOverridesValue(snapshot.iconOverrides),
      visibility: sanitizeVisibilityValue(snapshot.visibility),
      displacedShortcuts: sanitizeDisplacedShortcutsValue(snapshot.displacedShortcuts)
    }
  };
  return JSON.stringify(payload);
}
function serializeProfileExport(snapshot, exportedAt = (/* @__PURE__ */ new Date()).toISOString()) {
  const maxColumns = sanitizeMaxColumns(snapshot.maxColumns);
  const payload = {
    schema: MY_DESKTOP_PROFILE_SCHEMA,
    version: 1,
    exportedAt,
    maxColumns,
    autoAlign: Boolean(snapshot.autoAlign),
    background: sanitizeBackgroundConfig(snapshot.background),
    preferences: sanitizePreferences(snapshot.preferences),
    layout: sanitizeLayoutValue(snapshot.layout, maxColumns),
    iconOverrides: sanitizeIconOverridesValue(snapshot.iconOverrides),
    visibility: sanitizeVisibilityValue(snapshot.visibility)
  };
  return JSON.stringify(payload, null, 2);
}
function parseProfileImport(raw) {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, error: "empty" };
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (_error) {
    return { ok: false, error: "invalid_json" };
  }
  if (!isPlainRecord(parsed)) {
    return { ok: false, error: "not_object" };
  }
  if (parsed.schema !== void 0 && parsed.schema !== MY_DESKTOP_PROFILE_SCHEMA) {
    return { ok: false, error: "unsupported_schema" };
  }
  if (parsed.version !== void 0 && parsed.version !== 1) {
    return { ok: false, error: "unsupported_version" };
  }
  const hasMaxColumns = parsed.maxColumns === 5 || parsed.maxColumns === 6 || parsed.maxColumns === 8;
  const maxColumns = hasMaxColumns ? sanitizeMaxColumns(parsed.maxColumns) : void 0;
  const autoAlign = typeof parsed.autoAlign === "boolean" ? parsed.autoAlign : void 0;
  const background = isPlainRecord(parsed.background) ? sanitizeBackgroundConfig(parsed.background) : void 0;
  const preferences = isPlainRecord(parsed.preferences) ? sanitizePreferences(parsed.preferences) : void 0;
  const layout = isPlainRecord(parsed.layout) && parsed.layout.version === 1 && Array.isArray(parsed.layout.pages) ? sanitizeLayoutValue(parsed.layout, maxColumns ?? CANONICAL_GRID_COLS) : void 0;
  const iconOverrides = isPlainRecord(parsed.iconOverrides) ? sanitizeIconOverridesValue(parsed.iconOverrides) : void 0;
  const visibility = isPlainRecord(parsed.visibility) ? sanitizeVisibilityValue(parsed.visibility) : void 0;
  if (maxColumns === void 0 && autoAlign === void 0 && background === void 0 && preferences === void 0 && layout === void 0 && iconOverrides === void 0 && visibility === void 0) {
    return { ok: false, error: "missing_sections" };
  }
  const profile = {
    ...maxColumns !== void 0 ? { maxColumns } : {},
    ...autoAlign !== void 0 ? { autoAlign } : {},
    ...background !== void 0 ? { background } : {},
    ...preferences !== void 0 ? { preferences } : {},
    ...layout !== void 0 ? { layout } : {},
    ...iconOverrides !== void 0 ? { iconOverrides } : {},
    ...visibility !== void 0 ? { visibility } : {}
  };
  return { ok: true, profile };
}

// src/client/store/my-desktop-store.ts
var DEBOUNCE_MS = 250;
var DEFAULT_TOAST_MS = 4500;
function getBrowserStorage() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch (_err) {
    return null;
  }
}
function readWarmSnapshot(storage) {
  if (!storage) return createDefaultSnapshot();
  try {
    const raw = storage.getItem(MY_DESKTOP_CACHE_KEY);
    const parsed = parseWarmCacheJson(raw);
    return parsed ? parsed.snapshot : createDefaultSnapshot();
  } catch (_err) {
    return createDefaultSnapshot();
  }
}
function writeWarmSnapshot(storage, snapshot) {
  if (!storage) return;
  try {
    storage.setItem(MY_DESKTOP_CACHE_KEY, serializeWarmCache(snapshot));
  } catch (_err) {
  }
}
function generateInstanceUuid() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function extractConfigSnapshot(state) {
  return {
    openOnStartup: state.openOnStartup,
    maxColumns: state.maxColumns,
    autoAlign: state.autoAlign,
    layout: state.layout,
    background: state.background,
    preferences: state.preferences,
    iconOverrides: state.iconOverrides,
    visibility: state.visibility,
    displacedShortcuts: state.displacedShortcuts
  };
}
function clampPageIndex(index, layout) {
  const maxPage = Math.max(0, layout.pages.length - 1);
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(Math.floor(index), maxPage));
}
function removeAppEverywhere(layout, itemId) {
  const pagesWithoutApp = layout.pages.map((page) => ({
    id: page.id,
    items: page.items.flatMap((item) => {
      if (item.kind === "app" && item.itemId === itemId) return [];
      if (item.kind === "folder" && item.children.includes(itemId)) {
        const remaining = item.children.filter((cid) => cid !== itemId);
        if (remaining.length === 0) return [];
        if (remaining.length === 1 && remaining[0] !== void 0) {
          return [
            {
              kind: "app",
              itemId: remaining[0],
              col: item.col,
              row: item.row
            }
          ];
        }
        return [{ ...item, children: remaining }];
      }
      return [item];
    })
  }));
  return pruneEmptyTrailingPages({
    version: 1,
    pages: pagesWithoutApp.length > 0 ? pagesWithoutApp : layout.pages
  });
}
function dedupeAppIds(values) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}
function isAppPresentAnywhere(layout, itemId) {
  return findItemLocation(layout, itemId) !== null || findAppInFolders(layout, itemId) !== null;
}
function stripAppOccurrences(layout, appIds, keepInFolderId) {
  const pages = layout.pages.map((page) => {
    const items = [];
    for (const item of page.items) {
      if (item.kind === "app") {
        if (!appIds.has(item.itemId)) items.push(item);
        continue;
      }
      if (item.kind === "folder") {
        if (item.itemId === keepInFolderId) {
          items.push({ ...item, children: dedupeAppIds(item.children) });
          continue;
        }
        const children = dedupeAppIds(item.children.filter((childId) => !appIds.has(childId)));
        if (children.length === 0) continue;
        if (children.length === 1) {
          const soleChildId = children[0];
          if (soleChildId !== void 0) {
            items.push({
              kind: "app",
              itemId: soleChildId,
              col: item.col,
              row: item.row
            });
          }
          continue;
        }
        items.push({ ...item, children });
        continue;
      }
      items.push(item);
    }
    return { id: page.id, items };
  });
  return pruneEmptyTrailingPages({ version: 1, pages });
}
function findContainingTopLevelItem(layout, itemId) {
  for (let pageIndex = 0; pageIndex < layout.pages.length; pageIndex += 1) {
    const page = layout.pages[pageIndex];
    if (!page) continue;
    for (const item of page.items) {
      if (item.kind === "app" && item.itemId === itemId) return { pageIndex, item };
      if (item.kind === "folder" && item.children.includes(itemId)) return { pageIndex, item };
    }
  }
  return null;
}
function restoreHiddenAppLayout(current, previous, itemId, currentlyHiddenIds = /* @__PURE__ */ new Set(), cols, rows = getCanonicalGridRows(cols)) {
  const containing = findContainingTopLevelItem(previous, itemId);
  if (!containing) return current;
  if (containing.item.kind === "app") {
    if (isAppPresentAnywhere(current, containing.item.itemId)) return current;
    return placeItemWithReflow(
      current,
      containing.pageIndex,
      containing.item,
      containing.item.col,
      containing.item.row,
      cols,
      rows
    );
  }
  if (containing.item.kind !== "folder") return current;
  const prevFolder = containing.item;
  const currentFolderLoc = findItemLocation(current, prevFolder.itemId);
  if (currentFolderLoc && currentFolderLoc.item.kind === "folder") {
    const cleaned2 = stripAppOccurrences(current, /* @__PURE__ */ new Set([itemId]), prevFolder.itemId);
    const cleanedFolderLoc = findItemLocation(cleaned2, prevFolder.itemId);
    if (!cleanedFolderLoc || cleanedFolderLoc.item.kind !== "folder") return cleaned2;
    if (cleanedFolderLoc.item.children.includes(itemId)) return cleaned2;
    const prevIndex = prevFolder.children.indexOf(itemId);
    const children = [...cleanedFolderLoc.item.children];
    const insertAt = prevIndex >= 0 ? Math.min(prevIndex, children.length) : children.length;
    children.splice(insertAt, 0, itemId);
    return {
      version: 1,
      pages: cleaned2.pages.map(
        (page, pageIndex) => pageIndex === cleanedFolderLoc.pageIndex ? {
          ...page,
          items: page.items.map(
            (item, itemIndex) => itemIndex === cleanedFolderLoc.itemIndex ? { ...cleanedFolderLoc.item, children } : item
          )
        } : page
      )
    };
  }
  const survivingChildren = dedupeAppIds(prevFolder.children).filter(
    (childId) => childId === itemId || !currentlyHiddenIds.has(childId) && isAppPresentAnywhere(current, childId)
  );
  if (survivingChildren.length <= 1) {
    if (isAppPresentAnywhere(current, itemId)) return current;
    return pruneEmptyTrailingPages(
      placeItemWithReflow(
        current,
        containing.pageIndex,
        { kind: "app", itemId, col: prevFolder.col, row: prevFolder.row },
        prevFolder.col,
        prevFolder.row,
        cols,
        rows
      )
    );
  }
  const cleaned = stripAppOccurrences(current, new Set(survivingChildren));
  return pruneEmptyTrailingPages(
    placeItemWithReflow(
      cleaned,
      containing.pageIndex,
      { ...prevFolder, children: survivingChildren },
      prevFolder.col,
      prevFolder.row,
      cols,
      rows
    )
  );
}
function hostConfigsEqual(a, b) {
  return a.openOnStartup === b.openOnStartup && a.maxColumns === b.maxColumns && a.autoAlign === b.autoAlign && a.layoutJson === b.layoutJson && a.backgroundJson === b.backgroundJson && a.preferencesJson === b.preferencesJson && a.iconOverridesJson === b.iconOverridesJson && a.visibilityJson === b.visibilityJson && a.displacedShortcutsJson === b.displacedShortcutsJson;
}
function createMyDesktopStore(ctx, options) {
  const storage = options?.storage !== void 0 ? options.storage : getBrowserStorage();
  const debounceMs = options?.debounceMs ?? DEBOUNCE_MS;
  const form = ctx.configForms?.get(MY_DESKTOP_NAMESPACE);
  const warm = readWarmSnapshot(storage);
  let state = {
    ...warm,
    activePageIndex: 0,
    hydrated: false,
    configWritable: false,
    saveError: false,
    wallpaperMissing: false,
    toast: null
  };
  const listeners = /* @__PURE__ */ new Set();
  const dirtyFields = /* @__PURE__ */ new Set();
  let debounceTimer = null;
  let toastTimer = null;
  let pendingWrites = 0;
  let flushImmediateQueued = false;
  let toastSeq = 0;
  let disposed = false;
  const emit = () => {
    for (const listener of [...listeners]) {
      listener();
    }
  };
  const setState = (patch) => {
    state = { ...state, ...patch };
    emit();
  };
  const flushDirtyFields = async () => {
    if (disposed || !form || dirtyFields.size === 0) return;
    if (pendingWrites > 0) {
      flushImmediateQueued = true;
      return;
    }
    const fieldsToWrite = [...dirtyFields];
    dirtyFields.clear();
    const serialized = serializeSnapshotToHostConfig(extractConfigSnapshot(state));
    const preWriteHostSnap = form.getSnapshot();
    pendingWrites += 1;
    let accepted = true;
    try {
      if (typeof form.mutate === "function") {
        const ops = fieldsToWrite.map((field) => ({
          op: "set",
          path: [field],
          value: serialized[field]
        }));
        const ok = await form.mutate(ops);
        accepted = ok !== false;
      } else {
        for (const field of fieldsToWrite) {
          const ok = await form.set(field, serialized[field]);
          if (ok === false) accepted = false;
        }
      }
    } catch (_err) {
      accepted = false;
    } finally {
      pendingWrites = Math.max(0, pendingWrites - 1);
      const runImmediate = flushImmediateQueued;
      flushImmediateQueued = false;
      if (!disposed) {
        if (!accepted) {
          for (const field of fieldsToWrite) {
            dirtyFields.add(field);
          }
        }
        if (state.saveError !== !accepted) {
          setState({ saveError: !accepted });
        }
        if (accepted) {
          if (dirtyFields.size > 0) {
            if (runImmediate) {
              void flushDirtyFields();
            } else {
              scheduleFlush();
            }
          } else if (pendingWrites === 0 && form.getSnapshot() !== preWriteHostSnap) {
            adoptFromHost();
          }
        }
      }
    }
  };
  const scheduleFlush = () => {
    if (disposed || !form) return;
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void flushDirtyFields();
    }, debounceMs);
  };
  const flushNow = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (dirtyFields.size > 0) {
      void flushDirtyFields();
    }
  };
  const commitLocalChange = (patch, changedFields) => {
    const prevSerialized = serializeSnapshotToHostConfig(extractConfigSnapshot(state));
    const nextLayout = patch.layout ?? state.layout;
    const nextPageIndex = patch.activePageIndex !== void 0 ? clampPageIndex(patch.activePageIndex, nextLayout) : clampPageIndex(state.activePageIndex, nextLayout);
    const nextState = {
      ...state,
      ...patch,
      activePageIndex: nextPageIndex
    };
    const nextSerialized = serializeSnapshotToHostConfig(extractConfigSnapshot(nextState));
    const effectiveChangedFields = changedFields.filter(
      (field) => prevSerialized[field] !== nextSerialized[field]
    );
    const uiStateChanged = nextState.activePageIndex !== state.activePageIndex || nextState.wallpaperMissing !== state.wallpaperMissing;
    if (effectiveChangedFields.length === 0 && !uiStateChanged) {
      return;
    }
    state = nextState;
    if (effectiveChangedFields.length > 0) {
      writeWarmSnapshot(storage, extractConfigSnapshot(state));
      for (const field of effectiveChangedFields) {
        dirtyFields.add(field);
      }
    }
    emit();
    if (effectiveChangedFields.length > 0) {
      scheduleFlush();
    }
  };
  const adoptFromHost = () => {
    if (disposed || !form) return;
    const snap = form.getSnapshot();
    const nextHydrated = snap.status !== "loading";
    const nextWritable = snap.writable;
    if (pendingWrites > 0 || dirtyFields.size > 0) {
      if (state.hydrated !== nextHydrated || state.configWritable !== nextWritable) {
        setState({ hydrated: nextHydrated, configWritable: nextWritable });
      }
      return;
    }
    if (snap.status !== "ready" || snap.value === void 0) {
      if (state.hydrated !== nextHydrated || state.configWritable !== nextWritable) {
        setState({ hydrated: nextHydrated, configWritable: nextWritable });
      }
      return;
    }
    const parsedHost = parseHostConfig(snap.value);
    const currentSerialized = serializeSnapshotToHostConfig(extractConfigSnapshot(state));
    const incomingSerialized = serializeSnapshotToHostConfig(parsedHost);
    if (hostConfigsEqual(currentSerialized, incomingSerialized)) {
      if (state.hydrated !== nextHydrated || state.configWritable !== nextWritable) {
        setState({ hydrated: nextHydrated, configWritable: nextWritable });
      }
      return;
    }
    const wallpaperChanged = parsedHost.background.imageVersion !== state.background.imageVersion || parsedHost.background.mode !== state.background.mode || parsedHost.background.wallpaperId !== state.background.wallpaperId || parsedHost.preferences.wallpaperPair.enabled !== state.preferences.wallpaperPair.enabled || parsedHost.preferences.wallpaperPair.light.wallpaperId !== state.preferences.wallpaperPair.light.wallpaperId || parsedHost.preferences.wallpaperPair.dark.wallpaperId !== state.preferences.wallpaperPair.dark.wallpaperId;
    state = {
      ...state,
      ...parsedHost,
      activePageIndex: clampPageIndex(state.activePageIndex, parsedHost.layout),
      hydrated: nextHydrated,
      configWritable: nextWritable,
      wallpaperMissing: wallpaperChanged ? false : state.wallpaperMissing
    };
    writeWarmSnapshot(storage, extractConfigSnapshot(state));
    emit();
  };
  const unsubscribeForm = form ? form.subscribe(adoptFromHost) : () => {
  };
  adoptFromHost();
  const lifecycleWindow = typeof window !== "undefined" && typeof window.addEventListener === "function" ? window : null;
  const lifecycleDocument = typeof document !== "undefined" && typeof document.addEventListener === "function" ? document : null;
  const handlePageHide = () => {
    flushNow();
  };
  const handleBeforeUnload = () => {
    flushNow();
  };
  const handleVisibilityChange = () => {
    if (lifecycleDocument?.visibilityState === "hidden") {
      flushNow();
    }
  };
  lifecycleWindow?.addEventListener("pagehide", handlePageHide);
  lifecycleWindow?.addEventListener("beforeunload", handleBeforeUnload);
  lifecycleDocument?.addEventListener("visibilitychange", handleVisibilityChange);
  const removeLifecycleListeners = () => {
    lifecycleWindow?.removeEventListener("pagehide", handlePageHide);
    lifecycleWindow?.removeEventListener("beforeunload", handleBeforeUnload);
    lifecycleDocument?.removeEventListener("visibilitychange", handleVisibilityChange);
  };
  const showToast = (toast, durationMs = DEFAULT_TOAST_MS) => {
    if (toastTimer !== null) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    const id = ++toastSeq;
    setState({ toast: { ...toast, id } });
    if (durationMs > 0) {
      toastTimer = setTimeout(() => {
        toastTimer = null;
        if (state.toast?.id === id) {
          setState({ toast: null });
        }
      }, durationMs);
    }
  };
  const dismissToast = () => {
    if (toastTimer !== null) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (state.toast !== null) {
      setState({ toast: null });
    }
  };
  const store = {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      flushNow();
      disposed = true;
      removeLifecycleListeners();
      unsubscribeForm();
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      if (toastTimer !== null) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      listeners.clear();
    },
    setActivePageIndex(index) {
      const clamped = clampPageIndex(index, state.layout);
      if (clamped !== state.activePageIndex) {
        setState({ activePageIndex: clamped });
      }
    },
    setWallpaperMissing(missing) {
      if (state.wallpaperMissing !== missing) {
        setState({ wallpaperMissing: missing });
      }
    },
    showToast,
    dismissToast,
    setOpenOnStartup(value) {
      const next = Boolean(value);
      if (state.openOnStartup === next) return;
      commitLocalChange({ openOnStartup: next }, ["openOnStartup"]);
    },
    setMaxColumns(value) {
      const next = sanitizeMaxColumns(value);
      if (state.maxColumns === next) return;
      if (state.autoAlign) {
        const aligned = compactLayout(state.layout, next, getCanonicalGridRows(next));
        commitLocalChange({ maxColumns: next, layout: aligned }, ["maxColumns", "layoutJson"]);
      } else {
        commitLocalChange({ maxColumns: next }, ["maxColumns"]);
      }
    },
    setAutoAlign(value) {
      const next = Boolean(value);
      if (state.autoAlign === next) return;
      if (next) {
        const aligned = compactLayout(
          state.layout,
          state.maxColumns,
          getCanonicalGridRows(state.maxColumns)
        );
        commitLocalChange({ autoAlign: true, layout: aligned }, ["autoAlign", "layoutJson"]);
      } else {
        commitLocalChange({ autoAlign: false }, ["autoAlign"]);
      }
    },
    setLayout(nextLayout, nextPageIndex) {
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const effectiveLayout = state.autoAlign ? compactLayout(nextLayout, state.maxColumns, canonicalRows) : nextLayout;
      if (areLayoutsEqual(state.layout, effectiveLayout)) {
        if (nextPageIndex !== void 0) {
          store.setActivePageIndex(nextPageIndex);
        }
        return;
      }
      commitLocalChange(
        {
          layout: effectiveLayout,
          ...nextPageIndex !== void 0 ? { activePageIndex: nextPageIndex } : {}
        },
        ["layoutJson"]
      );
    },
    updateLayout(updater, nextPageIndex) {
      const nextLayout = updater(state.layout);
      store.setLayout(nextLayout, nextPageIndex);
    },
    reconcileWithApps(apps, reconcileOpts) {
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const allowPruneAndPersist = reconcileOpts?.allowPruneAndPersist === true;
      if (!allowPruneAndPersist) {
        const presentAppIds = /* @__PURE__ */ new Set();
        for (const page of state.layout.pages) {
          for (const item of page.items) {
            if (item.kind === "app") presentAppIds.add(item.itemId);
            else if (item.kind === "folder") {
              for (const childId of item.children) presentAppIds.add(childId);
            }
          }
        }
        const hiddenSet = new Set(state.visibility.hiddenIds);
        const shownBgSet = new Set(state.visibility.shownBackgroundIds);
        let nextLayout = state.layout;
        let added = false;
        for (const app of apps) {
          if (!app.enabled) continue;
          if (hiddenSet.has(app.itemId)) continue;
          if (!app.defaultVisible && !shownBgSet.has(app.itemId)) continue;
          if (presentAppIds.has(app.itemId)) continue;
          presentAppIds.add(app.itemId);
          nextLayout = placeItemInFirstFreeSlot(
            nextLayout,
            {
              kind: "app",
              itemId: app.itemId,
              col: 0,
              row: 0
            },
            void 0,
            state.maxColumns,
            canonicalRows
          );
          added = true;
        }
        if (added) {
          const effectiveLayout = state.autoAlign ? compactLayout(nextLayout, state.maxColumns, canonicalRows) : nextLayout;
          setState({
            layout: effectiveLayout,
            activePageIndex: clampPageIndex(state.activePageIndex, effectiveLayout)
          });
        }
        return;
      }
      const rawReconciled = reconcileLayout(
        state.layout,
        apps,
        state.visibility,
        reconcileOpts?.registeredWidgetIds,
        state.maxColumns,
        canonicalRows
      );
      const reconciled = state.autoAlign ? compactLayout(rawReconciled, state.maxColumns, canonicalRows) : rawReconciled;
      if (areLayoutsEqual(reconciled, state.layout)) {
        return;
      }
      commitLocalChange({ layout: reconciled }, ["layoutJson"]);
    },
    compactLayout(compactOptions) {
      const prevLayout = state.layout;
      const prevPageIndex = state.activePageIndex;
      const nextLayout = compactLayout(
        prevLayout,
        state.maxColumns,
        getCanonicalGridRows(state.maxColumns)
      );
      if (areLayoutsEqual(nextLayout, prevLayout)) {
        if (compactOptions?.alreadyCompactText) {
          showToast({
            text: compactOptions.alreadyCompactText,
            tone: "neutral"
          });
        }
        return false;
      }
      commitLocalChange({ layout: nextLayout }, ["layoutJson"]);
      if (compactOptions?.compactedText) {
        showToast({
          text: compactOptions.compactedText,
          tone: "success",
          ...compactOptions.undoLabel ? { undoLabel: compactOptions.undoLabel } : {},
          onUndo: () => {
            commitLocalChange(
              { layout: prevLayout, activePageIndex: prevPageIndex },
              ["layoutJson"]
            );
            dismissToast();
          }
        });
      }
      return true;
    },
    resetLayout(apps) {
      const fresh = resetLayoutToDefault(
        apps,
        state.visibility,
        state.maxColumns,
        getCanonicalGridRows(state.maxColumns)
      );
      commitLocalChange({ layout: fresh, activePageIndex: 0 }, ["layoutJson"]);
    },
    hideApp(itemId, undoLabel, hiddenText, hideOptions) {
      const prevLayout = state.layout;
      const prevVisibility = state.visibility;
      const isNonDefaultVisible = hideOptions?.defaultVisible === false || hideOptions?.defaultVisible === void 0 && prevVisibility.shownBackgroundIds.includes(itemId);
      const nextHidden = isNonDefaultVisible ? prevVisibility.hiddenIds.filter((id) => id !== itemId) : prevVisibility.hiddenIds.includes(itemId) ? prevVisibility.hiddenIds : [...prevVisibility.hiddenIds, itemId];
      const nextShownBg = prevVisibility.shownBackgroundIds.filter((id) => id !== itemId);
      const nextVisibility = {
        hiddenIds: nextHidden,
        shownBackgroundIds: nextShownBg
      };
      const rawNextLayout = removeAppEverywhere(prevLayout, itemId);
      const nextLayout = state.autoAlign ? compactLayout(
        rawNextLayout,
        state.maxColumns,
        getCanonicalGridRows(state.maxColumns)
      ) : rawNextLayout;
      commitLocalChange(
        { layout: nextLayout, visibility: nextVisibility },
        ["layoutJson", "visibilityJson"]
      );
      showToast({
        text: hiddenText,
        tone: "neutral",
        undoLabel,
        onUndo: () => {
          const undoRows = getCanonicalGridRows(state.maxColumns);
          const currentlyHidden = new Set(state.visibility.hiddenIds);
          currentlyHidden.delete(itemId);
          const rawRestored = restoreHiddenAppLayout(
            state.layout,
            prevLayout,
            itemId,
            currentlyHidden,
            state.maxColumns,
            undoRows
          );
          const restoredLayout = state.autoAlign ? compactLayout(rawRestored, state.maxColumns, undoRows) : rawRestored;
          const shownSet = new Set(state.visibility.shownBackgroundIds);
          if (prevVisibility.shownBackgroundIds.includes(itemId) || isNonDefaultVisible) {
            shownSet.add(itemId);
          }
          const restoredVisibility = {
            hiddenIds: state.visibility.hiddenIds.filter((id) => id !== itemId),
            shownBackgroundIds: [...shownSet]
          };
          commitLocalChange(
            { layout: restoredLayout, visibility: restoredVisibility },
            ["layoutJson", "visibilityJson"]
          );
          dismissToast();
        }
      });
    },
    restoreApp(itemId) {
      const nextHidden = state.visibility.hiddenIds.filter((id) => id !== itemId);
      if (nextHidden.length === state.visibility.hiddenIds.length) return;
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const nextVisibility = {
        ...state.visibility,
        hiddenIds: nextHidden
      };
      const rawNextLayout = isAppPresentAnywhere(state.layout, itemId) ? state.layout : placeItemInFirstFreeSlot(
        state.layout,
        {
          kind: "app",
          itemId,
          col: 0,
          row: 0
        },
        void 0,
        state.maxColumns,
        canonicalRows
      );
      const nextLayout = state.autoAlign ? compactLayout(rawNextLayout, state.maxColumns, canonicalRows) : rawNextLayout;
      commitLocalChange(
        { layout: nextLayout, visibility: nextVisibility },
        ["layoutJson", "visibilityJson"]
      );
    },
    setBackgroundPluginShown(itemId, shown) {
      const hasShown = state.visibility.shownBackgroundIds.includes(itemId);
      if (shown === hasShown && !state.visibility.hiddenIds.includes(itemId)) return;
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const nextVisibility = {
        hiddenIds: state.visibility.hiddenIds.filter((id) => id !== itemId),
        shownBackgroundIds: shown ? hasShown ? state.visibility.shownBackgroundIds : [...state.visibility.shownBackgroundIds, itemId] : state.visibility.shownBackgroundIds.filter((id) => id !== itemId)
      };
      const rawNextLayout = shown ? isAppPresentAnywhere(state.layout, itemId) ? state.layout : placeItemInFirstFreeSlot(
        state.layout,
        {
          kind: "app",
          itemId,
          col: 0,
          row: 0
        },
        void 0,
        state.maxColumns,
        canonicalRows
      ) : removeAppEverywhere(state.layout, itemId);
      const nextLayout = state.autoAlign ? compactLayout(rawNextLayout, state.maxColumns, canonicalRows) : rawNextLayout;
      commitLocalChange(
        { layout: nextLayout, visibility: nextVisibility },
        ["layoutJson", "visibilityJson"]
      );
    },
    setAppsVisible(targetApps, shown) {
      if (targetApps.length === 0) return;
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const hiddenSet = new Set(state.visibility.hiddenIds);
      const shownBgSet = new Set(state.visibility.shownBackgroundIds);
      let nextLayout = state.layout;
      for (const app of targetApps) {
        if (!app.enabled) continue;
        if (shown) {
          hiddenSet.delete(app.itemId);
          if (!app.defaultVisible) {
            shownBgSet.add(app.itemId);
          }
          if (!isAppPresentAnywhere(nextLayout, app.itemId)) {
            nextLayout = placeItemInFirstFreeSlot(
              nextLayout,
              {
                kind: "app",
                itemId: app.itemId,
                col: 0,
                row: 0
              },
              void 0,
              state.maxColumns,
              canonicalRows
            );
          }
        } else {
          if (!app.defaultVisible) {
            shownBgSet.delete(app.itemId);
            hiddenSet.delete(app.itemId);
          } else {
            hiddenSet.add(app.itemId);
          }
          nextLayout = removeAppEverywhere(nextLayout, app.itemId);
        }
      }
      if (state.autoAlign) {
        nextLayout = compactLayout(nextLayout, state.maxColumns, canonicalRows);
      }
      const nextHidden = [...hiddenSet];
      const nextShownBg = [...shownBgSet];
      const visibilityChanged = nextHidden.length !== state.visibility.hiddenIds.length || nextShownBg.length !== state.visibility.shownBackgroundIds.length || nextHidden.some((id, index) => id !== state.visibility.hiddenIds[index]) || nextShownBg.some((id, index) => id !== state.visibility.shownBackgroundIds[index]);
      const layoutChanged = !areLayoutsEqual(nextLayout, state.layout);
      if (!visibilityChanged && !layoutChanged) return;
      commitLocalChange(
        {
          layout: nextLayout,
          visibility: { hiddenIds: nextHidden, shownBackgroundIds: nextShownBg }
        },
        ["layoutJson", "visibilityJson"]
      );
    },
    setIconOverride(itemId, override) {
      const next = { ...state.iconOverrides };
      const customTitle = override?.customTitle?.trim();
      const paletteId = override?.paletteId?.trim();
      const customSymbol = override?.customSymbol?.trim();
      if (!override || !customTitle && !paletteId && !customSymbol) {
        delete next[itemId];
      } else {
        next[itemId] = {
          ...customTitle ? { customTitle } : {},
          ...paletteId ? { paletteId } : {},
          ...customSymbol ? { customSymbol } : {}
        };
      }
      commitLocalChange({ iconOverrides: next }, ["iconOverridesJson"]);
    },
    addWidget(widgetId, size, pageIndex, config) {
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const itemId = `widget:${widgetId}:${generateInstanceUuid()}`;
      const sanitizedConfig = sanitizeWidgetConfig(config);
      const widgetItem = {
        kind: "widget",
        itemId,
        widgetId,
        size,
        col: 0,
        row: 0,
        ...sanitizedConfig !== void 0 ? { config: sanitizedConfig } : {}
      };
      const targetPage = pageIndex ?? state.activePageIndex;
      const rawNextLayout = placeItemInFirstFreeSlot(
        state.layout,
        widgetItem,
        targetPage,
        state.maxColumns,
        canonicalRows
      );
      const nextLayout = state.autoAlign ? compactLayout(rawNextLayout, state.maxColumns, canonicalRows) : rawNextLayout;
      const placed = findItemLocation(nextLayout, itemId);
      commitLocalChange(
        {
          layout: nextLayout,
          ...placed ? { activePageIndex: placed.pageIndex } : {}
        },
        ["layoutJson"]
      );
      return itemId;
    },
    resizeWidget(itemId, newSize) {
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const rawNextLayout = resizeWidget(
        state.layout,
        itemId,
        newSize,
        state.maxColumns,
        canonicalRows
      );
      if (rawNextLayout === state.layout) return;
      const nextLayout = state.autoAlign ? compactLayout(rawNextLayout, state.maxColumns, canonicalRows) : rawNextLayout;
      commitLocalChange({ layout: nextLayout }, ["layoutJson"]);
    },
    updateWidgetConfig(itemId, patch) {
      const loc = findItemLocation(state.layout, itemId);
      if (!loc || loc.item.kind !== "widget") return;
      const merged = { ...loc.item.config ?? {} };
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === void 0) {
          delete merged[key];
        } else {
          merged[key] = value;
        }
      }
      const sanitized = sanitizeWidgetConfig(merged);
      const nextItem = {
        kind: "widget",
        itemId: loc.item.itemId,
        widgetId: loc.item.widgetId,
        size: loc.item.size,
        col: loc.item.col,
        row: loc.item.row,
        ...sanitized !== void 0 ? { config: sanitized } : {}
      };
      const nextLayout = {
        version: 1,
        pages: state.layout.pages.map(
          (page, pageIndex) => pageIndex === loc.pageIndex ? {
            ...page,
            items: page.items.map(
              (item, itemIndex) => itemIndex === loc.itemIndex ? nextItem : item
            )
          } : page
        )
      };
      if (areLayoutsEqual(nextLayout, state.layout)) return;
      commitLocalChange({ layout: nextLayout }, ["layoutJson"]);
    },
    removeWidget(itemId, undoLabel, removedText) {
      const canonicalRows = getCanonicalGridRows(state.maxColumns);
      const prevLayout = state.layout;
      const prevLocation = findItemLocation(prevLayout, itemId);
      const rawNextLayout = removeItemFromLayout(prevLayout, itemId);
      const nextLayout = state.autoAlign ? compactLayout(rawNextLayout, state.maxColumns, canonicalRows) : rawNextLayout;
      if (areLayoutsEqual(nextLayout, prevLayout)) return;
      commitLocalChange({ layout: nextLayout }, ["layoutJson"]);
      showToast({
        text: removedText,
        tone: "neutral",
        undoLabel,
        onUndo: () => {
          const undoRows = getCanonicalGridRows(state.maxColumns);
          const current = state.layout;
          let restored = current;
          if (prevLocation && prevLocation.item.kind === "widget" && !findItemLocation(current, itemId)) {
            const rawRestored = placeItemWithReflow(
              current,
              prevLocation.pageIndex,
              prevLocation.item,
              prevLocation.item.col,
              prevLocation.item.row,
              state.maxColumns,
              undoRows
            );
            restored = state.autoAlign ? compactLayout(rawRestored, state.maxColumns, undoRows) : rawRestored;
          }
          commitLocalChange({ layout: restored }, ["layoutJson"]);
          dismissToast();
        }
      });
    },
    updateBackground(patch) {
      const merged = sanitizeBackgroundConfig({ ...state.background, ...patch });
      const resetMissing = patch.mode !== void 0 || patch.imageVersion !== void 0 || patch.wallpaperId !== void 0;
      commitLocalChange(
        {
          background: merged,
          ...resetMissing ? { wallpaperMissing: false } : {}
        },
        ["backgroundJson"]
      );
    },
    setBackground(next) {
      const sanitized = sanitizeBackgroundConfig(next);
      commitLocalChange(
        { background: sanitized, wallpaperMissing: false },
        ["backgroundJson"]
      );
    },
    updatePreferences(updater) {
      const rawNext = typeof updater === "function" ? updater(state.preferences) : { ...state.preferences, ...updater };
      const sanitized = sanitizePreferences(rawNext);
      commitLocalChange({ preferences: sanitized }, ["preferencesJson"]);
    },
    setWallpaperPairEnabled(enabled) {
      const nextEnabled = Boolean(enabled);
      if (state.preferences.wallpaperPair.enabled === nextEnabled) return;
      const currentPair = state.preferences.wallpaperPair;
      const shouldSeed = nextEnabled && currentPair.light.mode === "preset" && currentPair.light.preset === "glow" && currentPair.light.wallpaperId === null && currentPair.dark.mode === "preset" && currentPair.dark.preset === "glow" && currentPair.dark.wallpaperId === null;
      const seededBase = sanitizeBackgroundConfig(state.background);
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        wallpaperPair: {
          enabled: nextEnabled,
          light: shouldSeed ? { ...seededBase } : currentPair.light,
          dark: shouldSeed ? { ...seededBase } : currentPair.dark
        }
      });
      commitLocalChange(
        { preferences: nextPreferences, wallpaperMissing: false },
        ["preferencesJson"]
      );
    },
    updatePairedBackground(scheme, patch) {
      const currentSchemeBg = state.preferences.wallpaperPair[scheme];
      const merged = sanitizeBackgroundConfig({ ...currentSchemeBg, ...patch });
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        wallpaperPair: {
          ...state.preferences.wallpaperPair,
          [scheme]: merged
        }
      });
      const resetMissing = patch.mode !== void 0 || patch.imageVersion !== void 0 || patch.wallpaperId !== void 0;
      commitLocalChange(
        {
          preferences: nextPreferences,
          ...resetMissing ? { wallpaperMissing: false } : {}
        },
        ["preferencesJson"]
      );
    },
    setDisplacedShortcuts(records) {
      commitLocalChange({ displacedShortcuts: [...records] }, ["displacedShortcutsJson"]);
    },
    exportProfileJson() {
      return serializeProfileExport(extractConfigSnapshot(state));
    },
    importProfile(rawJson) {
      const result = parseProfileImport(rawJson);
      if (!result.ok) return result;
      const { profile } = result;
      const nextMaxColumns = profile.maxColumns ?? state.maxColumns;
      const nextAutoAlign = profile.autoAlign ?? state.autoAlign;
      const nextRows = getCanonicalGridRows(nextMaxColumns);
      const rawLayout = profile.layout ?? state.layout;
      const effectiveLayout = nextAutoAlign ? compactLayout(rawLayout, nextMaxColumns, nextRows) : rawLayout;
      const patch = {
        ...profile.maxColumns !== void 0 ? { maxColumns: nextMaxColumns } : {},
        ...profile.autoAlign !== void 0 ? { autoAlign: nextAutoAlign } : {},
        ...profile.background !== void 0 ? { background: profile.background, wallpaperMissing: false } : {},
        ...profile.preferences !== void 0 ? { preferences: profile.preferences, wallpaperMissing: false } : {},
        ...profile.layout !== void 0 || nextAutoAlign ? { layout: effectiveLayout, activePageIndex: 0 } : {},
        ...profile.iconOverrides !== void 0 ? { iconOverrides: profile.iconOverrides } : {},
        ...profile.visibility !== void 0 ? { visibility: profile.visibility } : {}
      };
      const changedFields = [];
      if (profile.maxColumns !== void 0) changedFields.push("maxColumns");
      if (profile.autoAlign !== void 0) changedFields.push("autoAlign");
      if (profile.background !== void 0) changedFields.push("backgroundJson");
      if (profile.preferences !== void 0) changedFields.push("preferencesJson");
      if (profile.layout !== void 0 || nextAutoAlign) changedFields.push("layoutJson");
      if (profile.iconOverrides !== void 0) changedFields.push("iconOverridesJson");
      if (profile.visibility !== void 0) changedFields.push("visibilityJson");
      if (changedFields.length > 0) {
        commitLocalChange(patch, changedFields);
      }
      return result;
    }
  };
  return store;
}
function useMyDesktopStore(store) {
  return (0, import_react2.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
}

// src/client/desktop/MyDesktopView.tsx
var import_react13 = require("react");
var import_react_dom4 = require("react-dom");

// src/client/discovery/useDiscoveredApps.ts
var import_react3 = require("react");
var DISCOVERY_SLOTS = [
  "sidebar.panellist",
  "settings.section",
  "plugins.bundle.config",
  "plugins.row.config"
];
var NOOP_SUBSCRIBE = () => () => {
};
var EMPTY_BRIDGE_SNAPSHOT = Object.freeze({
  pluginManager: void 0,
  revision: 0
});
function resolveSlotLabel(label) {
  if (typeof label === "function") {
    try {
      return label();
    } catch (_err) {
      return void 0;
    }
  }
  return label;
}
function collectLoadedModuleIds(ctx) {
  const modules = ctx.get("modules");
  if (!modules?.loadCache || typeof modules.loadCache.keys !== "function") {
    return /* @__PURE__ */ new Set();
  }
  const ids = /* @__PURE__ */ new Set();
  for (const key of modules.loadCache.keys()) {
    ids.add(key);
    if (key.endsWith("/client")) {
      ids.add(key.slice(0, -"/client".length));
    }
  }
  return ids;
}
function readSlotSources(ctx) {
  const panels = [];
  for (const entry of ctx.slots.entriesOfSlot("sidebar.panellist")) {
    const id = entry.options.id;
    if (!id) continue;
    const resolved = resolveSlotLabel(entry.options.label);
    panels.push({
      id,
      label: resolved && resolved.trim().length > 0 ? resolved : id,
      order: entry.options.order ?? 0,
      ...entry.module !== void 0 ? { module: entry.module } : {}
    });
  }
  const settingsSectionByModule = /* @__PURE__ */ new Map();
  for (const entry of ctx.slots.entries("settings.section")) {
    const id = entry.options.id;
    if (id && entry.module && !settingsSectionByModule.has(entry.module)) {
      settingsSectionByModule.set(entry.module, id);
    }
  }
  const configBundleNames = /* @__PURE__ */ new Set();
  for (const entry of ctx.slots.entries("plugins.bundle.config")) {
    if (entry.options.key) {
      configBundleNames.add(entry.options.key);
    }
  }
  for (const entry of ctx.slots.entries("plugins.row.config")) {
    const key = entry.options.key;
    if (!key) continue;
    const hashIdx = key.indexOf("#");
    const bundleName = hashIdx > 0 ? key.slice(0, hashIdx) : key;
    if (bundleName) configBundleNames.add(bundleName);
  }
  return { panels, settingsSectionByModule, configBundleNames };
}
function toBundleSources(ctx, bundles, settingsSectionByModule, configBundleNames, loadedModules) {
  return bundles.map((bundle) => {
    const rowModules = bundle.rows.map((row) => row.moduleName).filter(Boolean);
    const resolvedTitle = bundle.meta?.title !== void 0 ? ctx.locale.resolveText(bundle.meta.title).trim() : "";
    const resolvedDescription = bundle.meta?.description !== void 0 ? ctx.locale.resolveText(bundle.meta.description) || void 0 : bundle.description;
    const iconUrl = bundle.meta?.icon;
    let settingsSectionId = settingsSectionByModule.get(bundle.name);
    if (settingsSectionId === void 0) {
      for (const rowMod of rowModules) {
        const hit = settingsSectionByModule.get(rowMod);
        if (hit !== void 0) {
          settingsSectionId = hit;
          break;
        }
      }
    }
    const hasConfigUi = configBundleNames.has(bundle.name) || settingsSectionId !== void 0;
    const hasClientModule = loadedModules.has(bundle.name) || loadedModules.has(`${bundle.name}/client`) || rowModules.some(
      (mod) => loadedModules.has(mod) || loadedModules.has(`${mod}/client`)
    );
    return {
      name: bundle.name,
      title: resolvedTitle || readableBundleTitle(bundle.name),
      ...resolvedDescription !== void 0 ? { description: resolvedDescription } : {},
      ...typeof iconUrl === "string" && iconUrl.length > 0 ? { iconUrl } : {},
      enabled: bundle.enabled,
      installed: bundle.installed,
      official: bundle.official,
      availability: bundle.availability,
      hasMetaTitle: resolvedTitle.length > 0,
      hasClientModule,
      hasConfigUi,
      ...settingsSectionId !== void 0 ? { settingsSectionId } : {},
      rowModules
    };
  });
}
var getEmptyBridgeSnapshot = () => EMPTY_BRIDGE_SNAPSHOT;
var getServerSlotAndLocaleStamp = () => "0:0:0:0|0";
function useDiscoveredApps(ctx, pluginManagerBridge) {
  const subscribeBridge = (0, import_react3.useCallback)(
    (onStoreChange) => pluginManagerBridge ? pluginManagerBridge.subscribe(onStoreChange) : NOOP_SUBSCRIBE(),
    [pluginManagerBridge]
  );
  const getBridgeSnapshot = (0, import_react3.useCallback)(
    () => pluginManagerBridge?.getSnapshot() ?? EMPTY_BRIDGE_SNAPSHOT,
    [pluginManagerBridge]
  );
  const bridgeSnapshot = (0, import_react3.useSyncExternalStore)(
    subscribeBridge,
    getBridgeSnapshot,
    getEmptyBridgeSnapshot
  );
  const pluginManager = bridgeSnapshot.pluginManager;
  const bridgeRevision = bridgeSnapshot.revision;
  const subscribeSlotsAndLocale = (0, import_react3.useCallback)(
    (onStoreChange) => {
      const disposers = [
        ...DISCOVERY_SLOTS.map((slot) => ctx.slots.subscribe(slot, onStoreChange)),
        ctx.locale.subscribe(onStoreChange)
      ];
      return () => {
        for (const dispose of disposers) dispose();
      };
    },
    [ctx]
  );
  const getSlotAndLocaleStamp = (0, import_react3.useCallback)(() => {
    const slotVersions = DISCOVERY_SLOTS.map((slot) => ctx.slots.getVersion(slot)).join(":");
    const localeRev = ctx.locale.getSnapshot().revision;
    return `${slotVersions}|${localeRev}`;
  }, [ctx]);
  const slotAndLocaleStamp = (0, import_react3.useSyncExternalStore)(
    subscribeSlotsAndLocale,
    getSlotAndLocaleStamp,
    getServerSlotAndLocaleStamp
  );
  const [bundles, setBundles] = (0, import_react3.useState)([]);
  const [bundlesAvailable, setBundlesAvailable] = (0, import_react3.useState)(false);
  const [loadingBundles, setLoadingBundles] = (0, import_react3.useState)(false);
  const [bundlesSettled, setBundlesSettled] = (0, import_react3.useState)(false);
  (0, import_react3.useEffect)(() => {
    let disposed = false;
    let requestSeq = 0;
    let accessAllowed = true;
    let disposeAccess;
    const remoteAccess = ctx.get("remoteAccess");
    const loadBundles = async () => {
      if (!pluginManager || typeof pluginManager.listBundles !== "function") {
        if (!disposed) {
          setBundles([]);
          setBundlesAvailable(false);
          setLoadingBundles(false);
          setBundlesSettled(false);
        }
        return;
      }
      const seq = ++requestSeq;
      if (!disposed) {
        setLoadingBundles(true);
        setBundlesSettled(false);
      }
      try {
        const result = await pluginManager.listBundles({});
        if (disposed || seq !== requestSeq) return;
        if (result && result.ok && Array.isArray(result.value)) {
          setBundles(result.value);
          setBundlesAvailable(true);
          setBundlesSettled(true);
        } else {
          setBundles([]);
          setBundlesAvailable(false);
          setBundlesSettled(false);
        }
      } catch (_err) {
        if (!disposed && seq === requestSeq) {
          setBundles([]);
          setBundlesAvailable(false);
          setBundlesSettled(false);
        }
      } finally {
        if (!disposed && seq === requestSeq) {
          setLoadingBundles(false);
        }
      }
    };
    if (!pluginManager || typeof pluginManager.listBundles !== "function") {
      setBundles([]);
      setBundlesAvailable(false);
      setLoadingBundles(false);
      setBundlesSettled(false);
    } else if (remoteAccess && typeof remoteAccess.whenAccess === "function") {
      accessAllowed = false;
      disposeAccess = remoteAccess.whenAccess("pluginManager/listBundles", () => {
        accessAllowed = true;
        void loadBundles();
        return () => {
          accessAllowed = false;
          requestSeq += 1;
          if (!disposed) {
            setBundles([]);
            setBundlesAvailable(false);
            setLoadingBundles(false);
            setBundlesSettled(false);
          }
        };
      });
    } else {
      void loadBundles();
    }
    const disposers = [];
    if (typeof ctx.on === "function") {
      disposers.push(
        ctx.on("connection/reset", () => {
          if (accessAllowed) void loadBundles();
        })
      );
    }
    return () => {
      disposed = true;
      disposeAccess?.();
      for (const dispose of disposers) dispose();
    };
  }, [ctx, pluginManager, bridgeRevision]);
  const apps = (0, import_react3.useMemo)(() => {
    void slotAndLocaleStamp;
    const { panels, settingsSectionByModule, configBundleNames } = readSlotSources(ctx);
    const loadedModules = collectLoadedModuleIds(ctx);
    const bundleSources = toBundleSources(
      ctx,
      bundles,
      settingsSectionByModule,
      configBundleNames,
      loadedModules
    );
    return mergePluginSources(panels, bundleSources);
  }, [ctx, bundles, slotAndLocaleStamp]);
  return {
    apps,
    bundlesAvailable,
    loadingBundles,
    bundlesSettled
  };
}

// src/client/discovery/plugin-manager-bridge.ts
var EMPTY_SNAPSHOT = Object.freeze({
  pluginManager: void 0,
  revision: 0
});
function createPluginManagerBridge(ctx) {
  let snapshot = EMPTY_SNAPSHOT;
  let disposed = false;
  const listeners = /* @__PURE__ */ new Set();
  const notify = () => {
    if (disposed) return;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        console.error("[dsh-my-desktop] plugin-manager bridge listener failed:", error);
      }
    }
  };
  const publish = (pluginManager) => {
    if (disposed) return;
    if (snapshot.pluginManager === pluginManager && snapshot.revision > 0) return;
    snapshot = Object.freeze({
      pluginManager,
      revision: snapshot.revision + 1
    });
    notify();
  };
  const notifyChanged = () => {
    if (disposed) return;
    snapshot = Object.freeze({
      pluginManager: snapshot.pluginManager,
      revision: snapshot.revision + 1
    });
    notify();
  };
  ctx.inject(["remote", "remote.pluginManager"], (scope) => {
    scope.effect(() => {
      if (disposed) return void 0;
      const remote = scope.get("remote");
      const pluginManager = remote?.pluginManager;
      publish(pluginManager);
      let disposeChanged;
      try {
        if (remote && typeof remote.$on === "function") {
          disposeChanged = remote.$on("plugin-manager/changed", notifyChanged);
        }
      } catch (error) {
        console.warn("[dsh-my-desktop] plugin-manager change subscription unavailable:", error);
      }
      return () => {
        disposeChanged?.();
        publish(void 0);
      };
    }, "my-desktop: plugin-manager remote bridge");
  });
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      if (disposed) return () => {
      };
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      listeners.clear();
      snapshot = EMPTY_SNAPSHOT;
    }
  };
}

// src/client/desktop/AppIconTile.tsx
var import_react4 = require("react");

// src/client/desktop/motion-state.ts
var GHOST_SETTLE_DURATION_MS = 180;
var FLIP_REFLOW_DURATION_MS = 260;
var FLIP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
var FOLDER_CLOSE_DURATION_MS = 190;
var BLANK_LONG_PRESS_MS = 500;
var BLANK_LONG_PRESS_MOVE_TOLERANCE_PX = 6;
function computeFlipDeltas(prevRects, nextRects, excludeIds, minDeltaPx = 0.5) {
  const deltas = /* @__PURE__ */ new Map();
  for (const [id, next] of nextRects) {
    if (excludeIds?.has(id)) continue;
    const prev = prevRects.get(id);
    if (!prev) continue;
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) >= minDeltaPx || Math.abs(dy) >= minDeltaPx) {
      deltas.set(id, { dx, dy });
    }
  }
  return deltas;
}
function computeFolderTransformOrigin(originPoint, containerRect) {
  if (!originPoint || !containerRect || containerRect.width <= 0 || containerRect.height <= 0) {
    return "50% 50%";
  }
  const rawX = originPoint.x - containerRect.left;
  const rawY = originPoint.y - containerRect.top;
  const minX = -containerRect.width * 1.25;
  const maxX = containerRect.width * 2.25;
  const minY = -containerRect.height * 1.25;
  const maxY = containerRect.height * 2.25;
  const clampedX = Math.round(Math.max(minX, Math.min(maxX, rawX)));
  const clampedY = Math.round(Math.max(minY, Math.min(maxY, rawY)));
  return `${clampedX}px ${clampedY}px`;
}
function resolveWidgetGhostSummary(widgetId, size, resolvedTitle) {
  const span = WIDGET_SIZE_SPANS[size] ?? { cols: 2, rows: 2 };
  const sizeLabel = `${span.cols}\xD7${span.rows}`;
  const trimmed = resolvedTitle?.trim();
  if (trimmed && trimmed.length > 0 && trimmed !== widgetId) {
    return {
      title: trimmed,
      sizeLabel,
      cols: span.cols,
      rows: span.rows
    };
  }
  const slug = widgetId.includes(":") ? widgetId.split(":").pop() ?? widgetId : widgetId;
  const humanized = slug.replace(/[-_]+/g, " ").trim().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  return {
    title: humanized || "Widget",
    sizeLabel,
    cols: span.cols,
    rows: span.rows
  };
}
function shouldActivateAppInMode(editMode, suppressClick) {
  return !editMode && !suppressClick;
}
function isBlankDesktopTarget(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest(
    '.dsh-lp-tile, .dsh-lp-widget-card, .dsh-lp-jiggle-remove-btn, .dsh-lp-toolbar, .dsh-lp-footer, .dsh-lp-toast, .dsh-lp-empty, button, a, input, textarea, select, [role="menu"], [role="dialog"]'
  ) !== null) {
    return false;
  }
  return target.closest(".dsh-lp-stage, .dsh-lp-grid, .dsh-lp-page-slide") !== null;
}
function hashJiggleSeed(input) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}
function nextUnit(seed, salt) {
  const mixed = hashJiggleSeed(`${seed}:${salt}`);
  return (mixed & 16777215) / 16777216;
}
function lerp(min, max, t) {
  return min + (max - min) * t;
}
function computeJiggleMotionProfile(itemId, kind = "app", colSpan = 1, rowSpan = 1) {
  const seed = hashJiggleSeed(itemId || "item");
  const uRotDur = nextUnit(seed, 1);
  const uRotDelay = nextUnit(seed, 2);
  const uRotDir = nextUnit(seed, 3);
  const uAngle = nextUnit(seed, 4);
  const uPosDur = nextUnit(seed, 5);
  const uPosDelay = nextUnit(seed, 6);
  const uPosDir = nextUnit(seed, 7);
  const uTx = nextUnit(seed, 8);
  const uTy = nextUnit(seed, 9);
  const uSignX = nextUnit(seed, 10);
  const uSignY = nextUnit(seed, 11);
  const uOriginX = nextUnit(seed, 12);
  const uOriginY = nextUnit(seed, 13);
  const area = Math.max(1, colSpan * rowSpan);
  const maxSpan = Math.max(1, colSpan, rowSpan);
  let rotMin = 122;
  let rotMax = 146;
  let angleMin = 1.75;
  let angleMax = 2.25;
  let driftMin = 0.45;
  let driftMax = 0.9;
  let originYMin = 37;
  let originYMax = 43;
  if (kind === "widget") {
    originYMin = 47;
    originYMax = 53;
    if (area >= 6 || maxSpan >= 4) {
      rotMin = 146;
      rotMax = 172;
      angleMin = 0.48;
      angleMax = 0.66;
      driftMin = 0.4;
      driftMax = 0.72;
    } else if (area >= 4) {
      rotMin = 138;
      rotMax = 164;
      angleMin = 0.78;
      angleMax = 1.02;
      driftMin = 0.45;
      driftMax = 0.78;
    } else {
      rotMin = 132;
      rotMax = 156;
      angleMin = 0.95;
      angleMax = 1.22;
      driftMin = 0.45;
      driftMax = 0.82;
    }
  }
  const rotDurationMs = Math.round(lerp(rotMin, rotMax, uRotDur));
  const posDurationMs = Math.round(rotDurationMs + lerp(26, 54, uPosDur));
  const rotDelayMs = -Math.round(lerp(8, rotDurationMs * 2, uRotDelay));
  const posDelayMs = -Math.round(lerp(12, posDurationMs * 2, uPosDelay));
  const angleDeg = Number(lerp(angleMin, angleMax, uAngle).toFixed(2));
  const signX = uSignX < 0.5 ? -1 : 1;
  const signY = uSignY < 0.5 ? -1 : 1;
  const translateXPx = Number((lerp(driftMin, driftMax, uTx) * signX).toFixed(2));
  const translateYPx = Number((lerp(driftMin, driftMax, uTy) * signY).toFixed(2));
  const originX = Math.round(lerp(46, 54, uOriginX));
  const originY = Math.round(lerp(originYMin, originYMax, uOriginY));
  return {
    rotDurationMs,
    rotDelayMs,
    rotDirection: uRotDir < 0.5 ? "alternate" : "alternate-reverse",
    angleDeg,
    posDurationMs,
    posDelayMs,
    posDirection: uPosDir < 0.5 ? "alternate" : "alternate-reverse",
    translateXPx,
    translateYPx,
    origin: `${originX}% ${originY}%`
  };
}
function buildJiggleCssVars(profile) {
  return {
    "--lp-jiggle-rot-dur": `${profile.rotDurationMs}ms`,
    "--lp-jiggle-rot-delay": `${profile.rotDelayMs}ms`,
    "--lp-jiggle-rot-dir": profile.rotDirection,
    "--lp-jiggle-deg": `${profile.angleDeg}deg`,
    "--lp-jiggle-pos-dur": `${profile.posDurationMs}ms`,
    "--lp-jiggle-pos-delay": `${profile.posDelayMs}ms`,
    "--lp-jiggle-pos-dir": profile.posDirection,
    "--lp-jiggle-tx": `${profile.translateXPx}px`,
    "--lp-jiggle-ty": `${profile.translateYPx}px`,
    "--lp-jiggle-origin": profile.origin
  };
}
function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// src/client/desktop/AppIconTile.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function buildAppMonogram(title) {
  const cleaned = title.trim();
  if (!cleaned) return "?";
  const firstChar = Array.from(cleaned)[0] ?? "?";
  if (/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/u.test(firstChar)) {
    return firstChar;
  }
  const words = cleaned.split(/[\s\-_/.]+/u).filter(Boolean);
  if (words.length >= 2) {
    const a = Array.from(words[0] ?? "")[0] ?? "";
    const b = Array.from(words[1] ?? "")[0] ?? "";
    return (a + b).toUpperCase();
  }
  return Array.from(cleaned).slice(0, 2).join("").toUpperCase();
}
function CustomVectorGlyph({
  glyphId,
  size = 28
}) {
  const common = {
    viewBox: "0 0 24 24",
    width: size,
    height: size,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true
  };
  switch (glyphId) {
    case "terminal":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "3", y: "4.5", width: "18", height: "15", rx: "3.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M7.5 10l3 2.5-3 2.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12.5 15h4" })
      ] });
    case "planet":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "12", cy: "12", r: "5.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4.2 15.8c-1.4-.9-1.5-2.7.5-4.3" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M19.8 8.2c1.4.9 1.5 2.7-.5 4.3-2.6 2.1-7.4 4.1-11.2 4.3-1.9.1-3.3-.2-3.9-1" })
      ] });
    case "book":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16.5H7a2.5 2.5 0 0 0-2.5 2.5V5.5z" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4.5 19.5A2.5 2.5 0 0 1 7 17h11.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9 8h6" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9 11.5h4.5" })
      ] });
    case "sparkles":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 3.5l1.7 4.8L18.5 10l-4.8 1.7L12 16.5l-1.7-4.8L5.5 10l4.8-1.7L12 3.5z" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5.5 15.5l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5.5-1.4z" })
      ] });
    case "gauge":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4.5 16.5a8.5 8.5 0 1 1 15 0" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 14.5l4-4.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "12", cy: "14.5", r: "1.4", fill: "currentColor", stroke: "none" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M7.5 17.5h9" })
      ] });
    case "bolt":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { ...common, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M13.2 3L5.5 13.2h6L10.8 21l7.7-10.2h-6L13.2 3z" }) });
    case "compass":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "12", cy: "12", r: "8.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("polygon", { points: "15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" })
      ] });
    case "layers":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("polygon", { points: "12,4 20,8.5 12,13 4,8.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4 12.5L12 17l8-4.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4 16.5L12 21l8-4.5" })
      ] });
    case "cpu":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "7", y: "7", width: "10", height: "10", rx: "2" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "10", y: "10", width: "4", height: "4", rx: "0.8" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9.5 4v3M14.5 4v3M9.5 17v3M14.5 17v3M4 9.5h3M4 14.5h3M17 9.5h3M17 14.5h3" })
      ] });
    case "palette":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 3.5a8.5 8.5 0 1 0 0 17h1.4a2.2 2.2 0 0 0 1.6-3.7 1.8 1.8 0 0 1 1.3-3.1h1.7A4.5 4.5 0 0 0 20.5 9.8C20.5 6.3 16.7 3.5 12 3.5z" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "8.2", cy: "10.2", r: "1", fill: "currentColor", stroke: "none" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "11.4", cy: "7.8", r: "1", fill: "currentColor", stroke: "none" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "15.2", cy: "9.2", r: "1", fill: "currentColor", stroke: "none" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "8.6", cy: "14.2", r: "1", fill: "currentColor", stroke: "none" })
      ] });
    case "music":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9.5 17.5V6.5l10-2v11" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "7", cy: "17.5", r: "2.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "17", cy: "15.5", r: "2.5" })
      ] });
    case "shield":
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { ...common, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 3.5l7 3v5.2c0 4.6-3 7.8-7 9.3-4-1.5-7-4.7-7-9.3V6.5l7-3z" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9.2 12.2l2 2 3.8-4" })
      ] });
  }
}
function AppIconVisualInner({
  app,
  overrides,
  renderFactorySlot,
  variant = "full",
  compact = false
}) {
  const [failedUrl, setFailedUrl] = (0, import_react4.useState)(null);
  const palette = resolveIconPalette(app.itemId, overrides);
  const customSymbol = resolveIconCustomSymbol(app.itemId, overrides);
  const hasExplicitPalette = Boolean(overrides?.[app.itemId]?.paletteId);
  const canUseCustomImg = customSymbol === null && typeof app.iconUrl === "string" && app.iconUrl.length > 0 && app.iconUrl !== failedUrl;
  const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides);
  const glyphSize = variant === "mini" ? 12 : compact ? 26 : 32;
  const renderInner = () => {
    if (customSymbol !== null) {
      if (customSymbol.kind === "glyph") {
        return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-lp-squircle-glyph dsh-lp-squircle-custom-glyph", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CustomVectorGlyph, { glyphId: customSymbol.glyphId, size: glyphSize }) });
      }
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "span",
        {
          className: "dsh-lp-squircle-emoji",
          style: variant === "mini" ? { fontSize: 11 } : void 0,
          children: customSymbol.text
        }
      );
    }
    if (canUseCustomImg && app.iconUrl) {
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "img",
        {
          src: app.iconUrl,
          alt: "",
          draggable: false,
          className: "dsh-lp-squircle-custom-img",
          "data-padded": hasExplicitPalette ? "true" : void 0,
          onError: () => {
            setFailedUrl(app.iconUrl ?? null);
          }
        }
      );
    }
    if (app.panelId && renderFactorySlot) {
      const rendered = renderFactorySlot("sidebar.panel.icon", {
        id: app.panelId,
        size: glyphSize,
        active: false
      });
      if (rendered !== null && rendered !== void 0 && rendered !== false) {
        return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-lp-squircle-glyph", children: rendered });
      }
    }
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "span",
      {
        className: "dsh-lp-squircle-monogram",
        style: variant === "mini" ? { fontSize: 9 } : void 0,
        children: buildAppMonogram(displayTitle)
      }
    );
  };
  const className = variant === "mini" ? "dsh-lp-mini-squircle" : "dsh-lp-squircle";
  const useNeutralImgBacking = canUseCustomImg && !hasExplicitPalette;
  const squircleStyle = {
    ...useNeutralImgBacking ? {} : { background: palette.gradient },
    "--lp-swatch-accent": palette.accent,
    "--lp-swatch-dark-accent": palette.darkAccent
  };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    "span",
    {
      className,
      "data-lp-squircle": variant === "full" ? "true" : void 0,
      "data-custom-icon": useNeutralImgBacking ? "true" : void 0,
      "data-has-custom-symbol": customSymbol !== null ? customSymbol.kind : void 0,
      style: squircleStyle,
      "aria-hidden": "true",
      children: renderInner()
    }
  );
}
var AppIconVisual = (0, import_react4.memo)(AppIconVisualInner);
function AppIconTileInner({
  app,
  item,
  pageIndex,
  overrides,
  renderFactorySlot,
  compact = false,
  editMode = false,
  removeAriaLabel,
  isMergeTarget = false,
  mergeHintLabel,
  onActivate,
  onQuickRemove,
  onContextMenu,
  onPointerDown,
  onItemPointerDown
}) {
  const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides);
  const longPressTimerRef = (0, import_react4.useRef)(null);
  const longPressResetTimerRef = (0, import_react4.useRef)(null);
  const longPressFiredRef = (0, import_react4.useRef)(false);
  const pressOriginRef = (0, import_react4.useRef)(null);
  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  };
  const clearLongPressReset = () => {
    if (longPressResetTimerRef.current !== null) {
      window.clearTimeout(longPressResetTimerRef.current);
      longPressResetTimerRef.current = null;
    }
  };
  (0, import_react4.useEffect)(
    () => () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (longPressResetTimerRef.current !== null) {
        window.clearTimeout(longPressResetTimerRef.current);
        longPressResetTimerRef.current = null;
      }
    },
    []
  );
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-lp-tile-shell", "data-edit-mode": editMode ? "true" : void 0, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        type: "button",
        className: "dsh-lp-tile",
        "data-lp-drop-target": "true",
        "data-lp-item-id": app.itemId,
        "data-lp-item-kind": "app",
        "data-merge-target": isMergeTarget ? "true" : void 0,
        "data-edit-mode": editMode ? "true" : void 0,
        "aria-label": displayTitle,
        title: app.description ? `${displayTitle} \u2014 ${app.description}` : displayTitle,
        onClick: () => {
          if (longPressFiredRef.current) {
            longPressFiredRef.current = false;
            clearLongPressReset();
            return;
          }
          if (!shouldActivateAppInMode(editMode, false)) return;
          onActivate(app);
        },
        onContextMenu: (event) => {
          event.preventDefault();
          event.stopPropagation();
          onContextMenu({ clientX: event.clientX, clientY: event.clientY }, app);
        },
        onKeyDown: (event) => {
          if (event.key === "ContextMenu" || event.shiftKey && event.key === "F10") {
            event.preventDefault();
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            onContextMenu(
              { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
              app
            );
          }
        },
        onPointerDown: (event) => {
          clearLongPressReset();
          longPressFiredRef.current = false;
          onPointerDown?.(event);
          if (item !== void 0 && pageIndex !== void 0) {
            onItemPointerDown?.(event, item, pageIndex);
          }
          if (editMode || event.pointerType === "mouse") return;
          clearLongPress();
          const rect = event.currentTarget.getBoundingClientRect();
          pressOriginRef.current = {
            x: event.clientX,
            y: event.clientY,
            pointerId: event.pointerId
          };
          longPressTimerRef.current = window.setTimeout(() => {
            longPressTimerRef.current = null;
            if (!pressOriginRef.current) return;
            longPressFiredRef.current = true;
            onContextMenu(
              { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
              app
            );
          }, 500);
        },
        onPointerMove: (event) => {
          const origin = pressOriginRef.current;
          if (!origin || origin.pointerId !== event.pointerId) return;
          if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 6) {
            clearLongPress();
          }
        },
        onPointerUp: () => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
          pressOriginRef.current = null;
          if (longPressFiredRef.current) {
            clearLongPressReset();
            longPressResetTimerRef.current = window.setTimeout(() => {
              longPressResetTimerRef.current = null;
              longPressFiredRef.current = false;
            }, 0);
          }
        },
        onPointerCancel: () => {
          clearLongPress();
          clearLongPressReset();
          longPressFiredRef.current = false;
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "dsh-lp-squircle-wrap", children: [
            isMergeTarget && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-lp-merge-ring", "aria-hidden": "true" }),
              mergeHintLabel && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-lp-merge-badge", "aria-hidden": "true", children: mergeHintLabel })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              AppIconVisual,
              {
                app,
                overrides,
                renderFactorySlot,
                variant: "full",
                compact
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-lp-tile-label", children: displayTitle }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-lp-tile-hover-tip", "aria-hidden": "true", children: displayTitle })
        ]
      }
    ),
    editMode && onQuickRemove && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "button",
      {
        type: "button",
        className: "dsh-lp-jiggle-remove-btn",
        "data-no-drag": "true",
        "aria-label": removeAriaLabel ?? displayTitle,
        title: removeAriaLabel ?? displayTitle,
        onPointerDown: (event) => {
          event.stopPropagation();
        },
        onClick: (event) => {
          event.preventDefault();
          event.stopPropagation();
          onQuickRemove(app);
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-lp-jiggle-remove-minus", "aria-hidden": "true" })
      }
    )
  ] });
}
var AppIconTile = (0, import_react4.memo)(AppIconTileInner);

// src/client/desktop/BackgroundLayer.tsx
var import_react5 = require("react");
var import_jsx_runtime3 = require("react/jsx-runtime");
function sampleImageElement(img) {
  if (typeof document === "undefined") return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = WALLPAPER_SAMPLE_SIZE;
    canvas.height = WALLPAPER_SAMPLE_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, WALLPAPER_SAMPLE_SIZE, WALLPAPER_SAMPLE_SIZE);
    const { data } = ctx.getImageData(0, 0, WALLPAPER_SAMPLE_SIZE, WALLPAPER_SAMPLE_SIZE);
    return analyzeWallpaperPixels(data, WALLPAPER_SAMPLE_SIZE, WALLPAPER_SAMPLE_SIZE);
  } catch {
    return null;
  }
}
function BackgroundLayerInner({
  config,
  colorScheme,
  onWallpaperStateChange,
  onWallpaperAnalysisChange
}) {
  const safe = sanitizeBackgroundConfig(config);
  const imageUrl = safe.mode === "image" ? buildWallpaperUrl(safe.imageVersion, WALLPAPER_API_PATH, safe.wallpaperId) : null;
  const [status, setStatus] = (0, import_react5.useState)("idle");
  const [displayedUrl, setDisplayedUrl] = (0, import_react5.useState)(null);
  const [previousUrl, setPreviousUrl] = (0, import_react5.useState)(null);
  const [analysis, setAnalysis] = (0, import_react5.useState)(null);
  const displayedUrlRef = (0, import_react5.useRef)(null);
  displayedUrlRef.current = displayedUrl;
  (0, import_react5.useEffect)(() => {
    if (!imageUrl) {
      setStatus("idle");
      setDisplayedUrl(null);
      setPreviousUrl(null);
      setAnalysis(null);
      onWallpaperStateChange?.("idle");
      onWallpaperAnalysisChange?.(null);
      return;
    }
    let cancelled = false;
    const prevLoaded = displayedUrlRef.current;
    if (prevLoaded && prevLoaded !== imageUrl) {
      setPreviousUrl(prevLoaded);
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const sampled = sampleImageElement(img);
      setDisplayedUrl(imageUrl);
      setStatus("loaded");
      setAnalysis(sampled);
      onWallpaperStateChange?.("loaded");
      onWallpaperAnalysisChange?.(sampled);
    };
    img.onerror = () => {
      if (cancelled) return;
      setDisplayedUrl(null);
      setPreviousUrl(null);
      setStatus("missing");
      setAnalysis(null);
      onWallpaperStateChange?.("missing");
      onWallpaperAnalysisChange?.(null);
    };
    img.src = imageUrl;
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [imageUrl, onWallpaperStateChange, onWallpaperAnalysisChange]);
  (0, import_react5.useEffect)(() => {
    if (!previousUrl || status !== "loaded" || displayedUrl !== imageUrl) return void 0;
    const timer = window.setTimeout(() => {
      setPreviousUrl(null);
    }, 420);
    return () => {
      window.clearTimeout(timer);
    };
  }, [previousUrl, status, displayedUrl, imageUrl]);
  const hasVisibleImage = imageUrl !== null && status !== "missing" && (displayedUrl !== null || previousUrl !== null);
  const fallbackPreset = safe.mode === "image" ? "glow" : safe.preset;
  const currentStyle = displayedUrl !== null && status !== "missing" ? buildWallpaperLayerStyle(safe, displayedUrl) : void 0;
  const previousStyle = previousUrl !== null && status !== "missing" ? buildWallpaperLayerStyle(safe, previousUrl) : void 0;
  const scrimStyle = hasVisibleImage ? buildScrimLayerStyle(safe) : void 0;
  const userVignetteStyle = hasVisibleImage ? buildVignetteLayerStyle(safe) : void 0;
  const enableLightPhotoVignette = hasVisibleImage && analysis?.tone === "light-photo" && safe.scrimOpacity < LIGHT_PHOTO_LOW_SCRIM_THRESHOLD;
  const blurCssVar = { "--lp-blur-px": `${safe.blurPx}px` };
  const isBlurred = safe.blurPx > 0;
  const isTransitioning = previousUrl !== null || imageUrl !== null && (status !== "loaded" || displayedUrl !== imageUrl);
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
    "div",
    {
      className: "dsh-lp-bg-layer",
      "data-bg-mode": hasVisibleImage ? "image" : "preset",
      "data-bg-preset": fallbackPreset,
      "data-color-scheme": colorScheme,
      "data-wallpaper-tone": analysis?.tone,
      style: blurCssVar,
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: `dsh-lp-preset-${fallbackPreset}` }),
        previousStyle && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "div",
          {
            className: "dsh-lp-wallpaper-canvas is-previous",
            "data-wallpaper-fit": safe.imageFit,
            "data-blurred": isBlurred ? "true" : void 0,
            "data-transitioning": "true",
            style: {
              backgroundImage: previousStyle.backgroundImage,
              backgroundSize: previousStyle.backgroundSize,
              backgroundPosition: previousStyle.backgroundPosition,
              backgroundRepeat: previousStyle.backgroundRepeat,
              backgroundColor: previousStyle.backgroundColor,
              filter: previousStyle.filter,
              inset: previousStyle.inset,
              opacity: 1
            }
          }
        ),
        currentStyle && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "div",
          {
            className: "dsh-lp-wallpaper-canvas is-current",
            "data-wallpaper-fit": safe.imageFit,
            "data-blurred": isBlurred ? "true" : void 0,
            "data-transitioning": isTransitioning ? "true" : void 0,
            style: {
              backgroundImage: currentStyle.backgroundImage,
              backgroundSize: currentStyle.backgroundSize,
              backgroundPosition: currentStyle.backgroundPosition,
              backgroundRepeat: currentStyle.backgroundRepeat,
              backgroundColor: currentStyle.backgroundColor,
              filter: currentStyle.filter,
              inset: currentStyle.inset,
              opacity: status === "loaded" && displayedUrl === imageUrl ? 1 : 0
            }
          }
        ),
        hasVisibleImage && scrimStyle && scrimStyle.opacity > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "div",
          {
            className: "dsh-lp-scrim",
            style: {
              backgroundColor: scrimStyle.backgroundColor,
              opacity: status === "loaded" || previousUrl !== null ? scrimStyle.opacity : 0
            }
          }
        ),
        hasVisibleImage && userVignetteStyle && userVignetteStyle.opacity > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "div",
          {
            className: "dsh-lp-wallpaper-user-vignette",
            style: {
              background: userVignetteStyle.background,
              opacity: status === "loaded" || previousUrl !== null ? userVignetteStyle.opacity : 0
            }
          }
        ),
        hasVisibleImage && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "div",
          {
            className: "dsh-lp-wallpaper-vignette",
            "data-active": enableLightPhotoVignette ? "true" : void 0
          }
        )
      ]
    }
  );
}
var BackgroundLayer = (0, import_react5.memo)(BackgroundLayerInner);

// src/client/desktop/ContextMenu.tsx
var import_react6 = require("react");
var import_react_dom = require("react-dom");
var import_jsx_runtime4 = require("react/jsx-runtime");
var VIEWPORT_MARGIN = 12;
function ContextMenu({
  menu,
  colorScheme,
  glassStyle = "balanced",
  onClose
}) {
  const menuRef = (0, import_react6.useRef)(null);
  const [position, setPosition] = (0, import_react6.useState)(null);
  const restoreFocusRef = (0, import_react6.useRef)(null);
  (0, import_react6.useLayoutEffect)(() => {
    if (!menu) {
      setPosition(null);
      return;
    }
    const el = menuRef.current;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const width = el?.offsetWidth ?? 224;
    const height = el?.offsetHeight ?? 200;
    const left2 = Math.max(
      VIEWPORT_MARGIN,
      Math.min(menu.x, vw - width - VIEWPORT_MARGIN)
    );
    const top2 = Math.max(
      VIEWPORT_MARGIN,
      Math.min(menu.y, vh - height - VIEWPORT_MARGIN)
    );
    setPosition({ left: left2, top: top2 });
  }, [menu]);
  (0, import_react6.useEffect)(() => {
    if (!menu) return;
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      restoreFocusRef.current = document.activeElement;
    }
    const focusFrame = window.requestAnimationFrame(() => {
      menuRef.current?.querySelector('button[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
    });
    const onPointerDown = (event) => {
      const target = event.target;
      if (target instanceof Node && menuRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
        const buttons = menuRef.current?.querySelectorAll(
          'button[role="menuitem"]:not(:disabled)'
        );
        if (!buttons || buttons.length === 0) return;
        event.preventDefault();
        const list = Array.from(buttons);
        const currentIndex = list.indexOf(document.activeElement);
        let nextIndex = 0;
        if (event.key === "ArrowDown") {
          nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % list.length;
        } else if (event.key === "ArrowUp") {
          nextIndex = currentIndex <= 0 ? list.length - 1 : currentIndex - 1;
        } else if (event.key === "End") {
          nextIndex = list.length - 1;
        }
        list[nextIndex]?.focus();
      }
    };
    const onWindowDismiss = () => {
      onClose();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onWindowDismiss);
    window.addEventListener("blur", onWindowDismiss);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onWindowDismiss);
      window.removeEventListener("blur", onWindowDismiss);
      const target = restoreFocusRef.current;
      restoreFocusRef.current = null;
      if (target && target.isConnected) {
        const activeEl = document.activeElement;
        if (!activeEl || activeEl === document.body || menuRef.current?.contains(activeEl)) {
          target.focus({ preventScroll: true });
        }
      }
    };
  }, [menu, onClose]);
  if (!menu || typeof document === "undefined") return null;
  const left = position?.left ?? menu.x;
  const top = position?.top ?? menu.y;
  const content = /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      "div",
      {
        className: "dsh-lp-context-menu-backdrop",
        "data-no-drag": "true",
        "aria-hidden": "true",
        onPointerDown: (event) => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        },
        onContextMenu: (event) => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      "div",
      {
        ref: menuRef,
        role: "menu",
        "aria-label": menu.ariaLabel,
        className: "dsh-lp-context-menu",
        "data-color-scheme": colorScheme,
        "data-glass-style": glassStyle,
        style: { left, top },
        onContextMenu: (event) => {
          event.preventDefault();
          onClose();
        },
        children: menu.items.map((entry) => {
          if (entry.kind === "separator") {
            return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { role: "separator", className: "dsh-lp-menu-sep" }, entry.id);
          }
          if (entry.kind === "sizes") {
            return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "dsh-lp-menu-section-label", children: entry.label }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "dsh-lp-menu-size-row", children: entry.sizes.map((size) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                "button",
                {
                  type: "button",
                  role: "menuitem",
                  className: "dsh-lp-menu-size-chip",
                  "data-active": size === entry.currentSize ? "true" : void 0,
                  onClick: () => {
                    entry.onSelectSize(size);
                    onClose();
                  },
                  children: size.replace("x", "\xD7")
                },
                size
              )) })
            ] }, entry.id);
          }
          return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
            "button",
            {
              type: "button",
              role: "menuitem",
              className: "dsh-lp-menu-item",
              "data-danger": entry.danger ? "true" : void 0,
              disabled: entry.disabled,
              onClick: () => {
                entry.onSelect();
                onClose();
              },
              children: [
                entry.icon && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { "aria-hidden": "true", children: entry.icon }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: entry.label })
              ]
            },
            entry.id
          );
        })
      }
    )
  ] });
  return (0, import_react_dom.createPortal)(content, document.body);
}

// src/client/desktop/DesktopGrid.tsx
var import_react8 = require("react");

// src/client/desktop/FolderTile.tsx
var import_react7 = require("react");
var import_jsx_runtime5 = require("react/jsx-runtime");
function FolderTileInner({
  folder,
  pageIndex,
  appsById,
  overrides,
  renderFactorySlot,
  isMergeTarget = false,
  mergeHintLabel,
  itemCountAria,
  onOpen,
  onContextMenu,
  onPointerDown,
  onItemPointerDown
}) {
  const longPressTimerRef = (0, import_react7.useRef)(null);
  const longPressResetTimerRef = (0, import_react7.useRef)(null);
  const longPressFiredRef = (0, import_react7.useRef)(false);
  const pressOriginRef = (0, import_react7.useRef)(null);
  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  };
  const clearLongPressReset = () => {
    if (longPressResetTimerRef.current !== null) {
      window.clearTimeout(longPressResetTimerRef.current);
      longPressResetTimerRef.current = null;
    }
  };
  (0, import_react7.useEffect)(
    () => () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (longPressResetTimerRef.current !== null) {
        window.clearTimeout(longPressResetTimerRef.current);
        longPressResetTimerRef.current = null;
      }
    },
    []
  );
  const previewApps = folder.children.map((childId) => appsById.get(childId)).filter((app) => app !== void 0).slice(0, 4);
  const ariaLabel = itemCountAria ? `${folder.title}, ${itemCountAria}` : folder.title;
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
    "button",
    {
      type: "button",
      className: "dsh-lp-tile",
      "data-lp-drop-target": "true",
      "data-lp-item-id": folder.itemId,
      "data-lp-item-kind": "folder",
      "data-merge-target": isMergeTarget ? "true" : void 0,
      "aria-label": ariaLabel,
      onClick: (event) => {
        if (longPressFiredRef.current) {
          longPressFiredRef.current = false;
          clearLongPressReset();
          return;
        }
        const squircle = event.currentTarget.querySelector('[data-lp-squircle="true"]') ?? event.currentTarget;
        const rect = squircle.getBoundingClientRect();
        const originPoint = rect.width > 0 && rect.height > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : void 0;
        onOpen(folder, originPoint);
      },
      onContextMenu: (event) => {
        event.preventDefault();
        event.stopPropagation();
        onContextMenu({ clientX: event.clientX, clientY: event.clientY }, folder);
      },
      onKeyDown: (event) => {
        if (event.key === "ContextMenu" || event.shiftKey && event.key === "F10") {
          event.preventDefault();
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          onContextMenu(
            { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
            folder
          );
        }
      },
      onPointerDown: (event) => {
        clearLongPressReset();
        longPressFiredRef.current = false;
        onPointerDown?.(event);
        if (pageIndex !== void 0) {
          onItemPointerDown?.(event, folder, pageIndex);
        }
        if (event.pointerType === "mouse") return;
        clearLongPress();
        const rect = event.currentTarget.getBoundingClientRect();
        pressOriginRef.current = {
          x: event.clientX,
          y: event.clientY,
          pointerId: event.pointerId
        };
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          if (!pressOriginRef.current) return;
          longPressFiredRef.current = true;
          onContextMenu(
            { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
            folder
          );
        }, 500);
      },
      onPointerMove: (event) => {
        const origin = pressOriginRef.current;
        if (!origin || origin.pointerId !== event.pointerId) return;
        if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 6) {
          clearLongPress();
        }
      },
      onPointerUp: () => {
        if (longPressTimerRef.current !== null) {
          window.clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        pressOriginRef.current = null;
        if (longPressFiredRef.current) {
          clearLongPressReset();
          longPressResetTimerRef.current = window.setTimeout(() => {
            longPressResetTimerRef.current = null;
            longPressFiredRef.current = false;
          }, 0);
        }
      },
      onPointerCancel: () => {
        clearLongPress();
        clearLongPressReset();
        longPressFiredRef.current = false;
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: "dsh-lp-squircle-wrap", children: [
          isMergeTarget && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-lp-merge-ring", "aria-hidden": "true" }),
            mergeHintLabel && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-lp-merge-badge", "aria-hidden": "true", children: mergeHintLabel })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            "span",
            {
              className: "dsh-lp-folder-squircle",
              "data-lp-squircle": "true",
              "aria-hidden": "true",
              children: previewApps.map((childApp) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                AppIconVisual,
                {
                  app: childApp,
                  overrides,
                  renderFactorySlot,
                  variant: "mini"
                },
                childApp.itemId
              ))
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-lp-tile-label", children: folder.title }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-lp-tile-hover-tip", "aria-hidden": "true", children: folder.title })
      ]
    }
  );
}
var FolderTile = (0, import_react7.memo)(FolderTileInner);

// src/client/desktop/DesktopGrid.tsx
var import_jsx_runtime6 = require("react/jsx-runtime");
var stopPointerPropagation = (event) => {
  event.stopPropagation();
};
var DesktopWidgetCell = (0, import_react8.memo)(function DesktopWidgetCellInner({
  item,
  pageIndex,
  colSpan,
  rowSpan,
  colorScheme,
  isDraggedOrigin,
  isSettling,
  editMode,
  cellStyle,
  cellRef,
  t,
  renderWidgetItem,
  resolveWidgetTitle,
  onItemPointerDown,
  onResizeWidget,
  onRemoveWidget
}) {
  const widgetSummary = resolveWidgetGhostSummary(
    item.widgetId,
    item.size,
    resolveWidgetTitle?.(item.widgetId)
  );
  const handlePointerDown = (0, import_react8.useCallback)(
    (event) => {
      onItemPointerDown(event, item, pageIndex);
    },
    [onItemPointerDown, item, pageIndex]
  );
  const handleRemoveClick = (0, import_react8.useCallback)(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      onRemoveWidget(item.itemId, widgetSummary.title);
    },
    [onRemoveWidget, item.itemId, widgetSummary.title]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    "div",
    {
      ref: cellRef,
      className: "dsh-lp-grid-cell dsh-lp-grid-cell-widget",
      "data-drag-origin": isDraggedOrigin ? "true" : void 0,
      "data-drag-settling": isSettling ? "true" : void 0,
      "data-edit-mode": editMode ? "true" : void 0,
      "data-lp-item-id": item.itemId,
      "data-lp-item-kind": "widget",
      style: cellStyle,
      onPointerDown: handlePointerDown,
      children: [
        isDraggedOrigin && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "dsh-lp-placeholder-outline", "aria-hidden": "true" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "dsh-lp-widget-jiggle-wrap", "data-edit-mode": editMode ? "true" : void 0, children: [
          renderWidgetItem ? renderWidgetItem({
            item,
            colSpan,
            rowSpan,
            colorScheme,
            isDragging: isDraggedOrigin,
            onResizeWidget,
            onRemoveWidget
          }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "dsh-lp-widget-surface", style: { padding: 14 }, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { style: { fontSize: 13, fontWeight: 600 }, children: widgetSummary.title }) }),
          editMode && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-lp-jiggle-remove-btn is-widget",
              "data-no-drag": "true",
              "aria-label": t("desktop.editMode.removeWidgetAria", { name: widgetSummary.title }),
              title: t("desktop.editMode.removeWidgetAria", { name: widgetSummary.title }),
              onPointerDown: stopPointerPropagation,
              onClick: handleRemoveClick,
              children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "dsh-lp-jiggle-remove-minus", "aria-hidden": "true" })
            }
          )
        ] })
      ]
    }
  );
});
function DesktopGridInner({
  page,
  projectedPage,
  pageIndex,
  cols,
  rows,
  colorScheme,
  appsById,
  overrides,
  activeDrag,
  settlingItemId = null,
  editMode = false,
  t,
  renderFactorySlot,
  renderWidgetItem,
  resolveWidgetTitle,
  setGridElementRef,
  onActivateApp,
  onOpenFolder,
  onQuickHideApp,
  onAppContextMenu,
  onFolderContextMenu,
  onItemPointerDown,
  onResizeWidget,
  onRemoveWidget
}) {
  const projected = (0, import_react8.useMemo)(
    () => projectedPage ?? projectPageForColumns(page, cols, rows),
    [projectedPage, page, cols, rows]
  );
  const compact = cols <= 3;
  const gridNodeRef = (0, import_react8.useRef)(null);
  const cellNodesRef = (0, import_react8.useRef)(/* @__PURE__ */ new Map());
  const prevRectsRef = (0, import_react8.useRef)(/* @__PURE__ */ new Map());
  const prevContextRef = (0, import_react8.useRef)({
    pageIndex,
    cols: projected.cols,
    rows: projected.rows
  });
  const flipCleanupTimersRef = (0, import_react8.useRef)(/* @__PURE__ */ new Map());
  const flipRafRef = (0, import_react8.useRef)(null);
  const layoutSignature = (0, import_react8.useMemo)(
    () => projected.items.map((p) => `${p.item.itemId}:${p.col},${p.row},${p.colSpan}x${p.rowSpan}`).join("|"),
    [projected.items]
  );
  const draggedItemId = activeDrag?.item.itemId ?? null;
  (0, import_react8.useLayoutEffect)(() => {
    const nextRects = /* @__PURE__ */ new Map();
    for (const [id, el] of cellNodesRef.current) {
      if (!el.isConnected) continue;
      const rect = el.getBoundingClientRect();
      nextRects.set(id, { left: rect.left, top: rect.top });
    }
    const prevCtx = prevContextRef.current;
    const sameGridContext = prevCtx.pageIndex === pageIndex && prevCtx.cols === projected.cols && prevCtx.rows === projected.rows;
    if (sameGridContext && prevRectsRef.current.size > 0 && !prefersReducedMotion()) {
      const excludeIds = /* @__PURE__ */ new Set();
      if (draggedItemId) excludeIds.add(draggedItemId);
      if (settlingItemId) excludeIds.add(settlingItemId);
      const deltas = computeFlipDeltas(prevRectsRef.current, nextRects, excludeIds);
      if (deltas.size > 0) {
        const animatedNodes = [];
        for (const [id, { dx, dy }] of deltas) {
          const el = cellNodesRef.current.get(id);
          if (!el || !el.isConnected) continue;
          const existingTimer = flipCleanupTimersRef.current.get(id);
          if (existingTimer !== void 0) {
            clearTimeout(existingTimer);
            flipCleanupTimersRef.current.delete(id);
          }
          el.style.transition = "none";
          el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          animatedNodes.push({ id, el });
        }
        if (animatedNodes.length > 0) {
          void gridNodeRef.current?.offsetHeight;
          if (flipRafRef.current !== null) {
            cancelAnimationFrame(flipRafRef.current);
          }
          flipRafRef.current = requestAnimationFrame(() => {
            flipRafRef.current = null;
            for (const { id, el } of animatedNodes) {
              if (!el.isConnected) continue;
              el.style.transition = `transform ${FLIP_REFLOW_DURATION_MS}ms ${FLIP_EASING}`;
              el.style.transform = "";
              const timer = setTimeout(() => {
                flipCleanupTimersRef.current.delete(id);
                if (el.isConnected) {
                  el.style.transition = "";
                }
              }, FLIP_REFLOW_DURATION_MS + 40);
              flipCleanupTimersRef.current.set(id, timer);
            }
          });
        }
      }
    }
    prevRectsRef.current = nextRects;
    prevContextRef.current = {
      pageIndex,
      cols: projected.cols,
      rows: projected.rows
    };
  }, [layoutSignature, pageIndex, projected.cols, projected.rows, draggedItemId, settlingItemId]);
  (0, import_react8.useLayoutEffect)(() => {
    return () => {
      if (flipRafRef.current !== null) {
        cancelAnimationFrame(flipRafRef.current);
        flipRafRef.current = null;
      }
      for (const timer of flipCleanupTimersRef.current.values()) {
        clearTimeout(timer);
      }
      flipCleanupTimersRef.current.clear();
    };
  }, []);
  const gridStyle = (0, import_react8.useMemo)(
    () => ({
      "--dsh-lp-cols": projected.cols,
      "--dsh-lp-rows": projectedPage ? projected.rows : Math.max(rows, projected.rows)
    }),
    [projected.cols, projected.rows, projectedPage, rows]
  );
  const handleGridRef = (0, import_react8.useCallback)(
    (el) => {
      gridNodeRef.current = el;
      setGridElementRef(pageIndex, el);
    },
    [pageIndex, setGridElementRef]
  );
  const cellRefCallbacksRef = (0, import_react8.useRef)(/* @__PURE__ */ new Map());
  const getCellRefCallback = (0, import_react8.useCallback)((itemId) => {
    let cb = cellRefCallbacksRef.current.get(itemId);
    if (!cb) {
      cb = (el) => {
        if (el) cellNodesRef.current.set(itemId, el);
        else cellNodesRef.current.delete(itemId);
      };
      cellRefCallbacksRef.current.set(itemId, cb);
    }
    return cb;
  }, []);
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
    "div",
    {
      ref: handleGridRef,
      className: "dsh-lp-grid",
      "data-lp-page-index": pageIndex,
      "data-edit-mode": editMode ? "true" : void 0,
      style: gridStyle,
      children: projected.items.map((placed) => {
        const { item, col, row, colSpan, rowSpan } = placed;
        const isDraggedOrigin = activeDrag?.item.itemId === item.itemId;
        const isSettling = settlingItemId === item.itemId;
        const isMergeTarget = activeDrag?.armedMerge?.targetId === item.itemId && activeDrag.currentPageIndex === pageIndex;
        const cellStyle = {
          gridColumn: `${col + 1} / span ${colSpan}`,
          gridRow: `${row + 1} / span ${rowSpan}`,
          ...editMode ? buildJiggleCssVars(
            computeJiggleMotionProfile(item.itemId, item.kind, colSpan, rowSpan)
          ) : void 0
        };
        if (item.kind === "app") {
          const app = appsById.get(item.itemId);
          if (!app) return null;
          const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides);
          return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
            "div",
            {
              ref: getCellRefCallback(item.itemId),
              className: "dsh-lp-grid-cell",
              "data-drag-origin": isDraggedOrigin ? "true" : void 0,
              "data-drag-settling": isSettling ? "true" : void 0,
              "data-edit-mode": editMode ? "true" : void 0,
              style: cellStyle,
              children: [
                isDraggedOrigin && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "dsh-lp-placeholder-outline", "aria-hidden": "true" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  AppIconTile,
                  {
                    app,
                    item,
                    pageIndex,
                    overrides,
                    renderFactorySlot,
                    compact,
                    editMode,
                    removeAriaLabel: t("desktop.editMode.hideAppAria", { name: displayTitle }),
                    isMergeTarget,
                    mergeHintLabel: isMergeTarget ? t("folder.mergePreview") : void 0,
                    onActivate: onActivateApp,
                    onQuickRemove: onQuickHideApp,
                    onContextMenu: onAppContextMenu,
                    onItemPointerDown
                  }
                )
              ]
            },
            item.itemId
          );
        }
        if (item.kind === "folder") {
          return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
            "div",
            {
              ref: getCellRefCallback(item.itemId),
              className: "dsh-lp-grid-cell",
              "data-drag-origin": isDraggedOrigin ? "true" : void 0,
              "data-drag-settling": isSettling ? "true" : void 0,
              "data-edit-mode": editMode ? "true" : void 0,
              style: cellStyle,
              children: [
                isDraggedOrigin && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "dsh-lp-placeholder-outline", "aria-hidden": "true" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  FolderTile,
                  {
                    folder: item,
                    pageIndex,
                    appsById,
                    overrides,
                    renderFactorySlot,
                    isMergeTarget,
                    mergeHintLabel: isMergeTarget ? t("folder.appendPreview") : void 0,
                    itemCountAria: t("folder.itemCount", { count: item.children.length }),
                    onOpen: onOpenFolder,
                    onContextMenu: onFolderContextMenu,
                    onItemPointerDown
                  }
                )
              ]
            },
            item.itemId
          );
        }
        return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          DesktopWidgetCell,
          {
            item,
            pageIndex,
            colSpan,
            rowSpan,
            colorScheme,
            isDraggedOrigin,
            isSettling,
            editMode,
            cellStyle,
            cellRef: getCellRefCallback(item.itemId),
            t,
            renderWidgetItem,
            resolveWidgetTitle,
            onItemPointerDown,
            onResizeWidget,
            onRemoveWidget
          },
          item.itemId
        );
      })
    }
  );
}
var DesktopGrid = (0, import_react8.memo)(DesktopGridInner);

// src/client/desktop/FolderModal.tsx
var import_react10 = require("react");
var import_react_dom2 = require("react-dom");

// src/client/a11y/useFocusTrap.ts
var import_react9 = require("react");
var FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]'
].join(",");
var trapStack = [];
function visibleFocusables(container) {
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0 && el.getAttribute("aria-hidden") !== "true" && !el.hasAttribute("inert") && !el.closest("[inert]")
  );
}
function useFocusTrap(active, containerRef, options) {
  const optionsRef = (0, import_react9.useRef)(options);
  optionsRef.current = options;
  (0, import_react9.useLayoutEffect)(() => {
    if (!active) return void 0;
    const container = containerRef.current;
    if (!container || typeof document === "undefined") return void 0;
    const entry = {
      id: Symbol("my-desktop-focus-trap"),
      container,
      restore: document.activeElement instanceof HTMLElement ? document.activeElement : null
    };
    trapStack.push(entry);
    const focusInitial = () => {
      if (trapStack[trapStack.length - 1] !== entry) return;
      const opts = optionsRef.current;
      if (opts?.skipInitialFocus) return;
      const explicit = opts?.initialFocusRef?.current;
      if (explicit && explicit.isConnected) {
        explicit.focus({ preventScroll: true });
        return;
      }
      if (opts?.initialFocusSelector) {
        const selectorTarget = container.querySelector(opts.initialFocusSelector);
        if (selectorTarget && selectorTarget.isConnected) {
          selectorTarget.focus({ preventScroll: true });
          return;
        }
      }
      const focusables = visibleFocusables(container);
      if (focusables[0]) {
        focusables[0].focus({ preventScroll: true });
        return;
      }
      if (!container.hasAttribute("tabindex")) container.setAttribute("tabindex", "-1");
      container.focus({ preventScroll: true });
    };
    focusInitial();
    const onKeyDown = (event) => {
      if (event.key !== "Tab" || trapStack[trapStack.length - 1] !== entry) return;
      const focusables = visibleFocusables(container);
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      const activeEl = document.activeElement;
      if (event.shiftKey) {
        if (activeEl === first || activeEl === container || !container.contains(activeEl)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (activeEl === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      const idx = trapStack.indexOf(entry);
      if (idx >= 0) trapStack.splice(idx, 1);
      if (optionsRef.current?.skipRestoreFocus) return;
      const explicit = optionsRef.current?.restoreFocusRef?.current ?? null;
      const restoreTarget = explicit !== null && explicit.isConnected ? explicit : entry.restore;
      if (restoreTarget && restoreTarget.isConnected) {
        const activeEl = document.activeElement;
        if (!activeEl || activeEl === document.body || container.contains(activeEl)) {
          restoreTarget.focus({ preventScroll: true });
        }
      }
    };
  }, [active, containerRef]);
}

// src/client/desktop/click-suppression.ts
var CLICK_SUPPRESS_FALLBACK_MS = 0;
function createClickSuppression(timers, fallbackMs = CLICK_SUPPRESS_FALLBACK_MS) {
  let armed = false;
  let expiry = null;
  const cancelExpiry = () => {
    if (expiry !== null) {
      timers.clearTimeout(expiry);
      expiry = null;
    }
  };
  return {
    arm: () => {
      cancelExpiry();
      armed = true;
    },
    expireAfterPointerUp: () => {
      if (!armed) return;
      cancelExpiry();
      expiry = timers.setTimeout(() => {
        expiry = null;
        armed = false;
      }, fallbackMs);
    },
    consume: () => {
      if (!armed) return false;
      armed = false;
      cancelExpiry();
      return true;
    },
    reset: () => {
      armed = false;
      cancelExpiry();
    },
    isArmed: () => armed
  };
}
function createBrowserClickSuppression() {
  return createClickSuppression({
    setTimeout: (handler, delayMs) => setTimeout(handler, delayMs),
    clearTimeout: (handle) => clearTimeout(handle)
  });
}

// src/client/desktop/folder-child-index.ts
function resolveFolderChildren(childIds, appsById) {
  const resolved = [];
  for (let rawIndex = 0; rawIndex < childIds.length; rawIndex += 1) {
    const childId = childIds[rawIndex];
    if (childId === void 0) continue;
    const app = appsById.get(childId);
    if (app !== void 0) resolved.push({ app, rawIndex });
  }
  return resolved;
}
function parseFolderChildIndex(value) {
  if (value === null || !/^[0-9]+$/.test(value)) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
function resolveReorderTargetIndex(hoveredRawIndex, currentRawIndex, childCount) {
  if (hoveredRawIndex === null) return null;
  if (!Number.isInteger(hoveredRawIndex)) return null;
  if (hoveredRawIndex < 0 || hoveredRawIndex >= childCount) return null;
  if (hoveredRawIndex === currentRawIndex) return null;
  return hoveredRawIndex;
}

// src/client/desktop/FolderModal.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
var DRAG_THRESHOLD_PX = 6;
var DRAG_OUTSIDE_HANDOFF_MS = 300;
function FolderModal({
  folder,
  folderPageIndex,
  originPoint = null,
  autoFocusRename = false,
  editMode = false,
  appsById,
  overrides,
  colorScheme,
  glassStyle = "balanced",
  iconStyle = "default",
  iconTintHue = 216,
  t,
  renderFactorySlot,
  onClose,
  onRename,
  onReorderChildren,
  onActivateApp,
  onQuickHideApp,
  onAppContextMenu,
  onHandoffToDesktopDrag
}) {
  const titleId = (0, import_react10.useId)();
  const shellRef = (0, import_react10.useRef)(null);
  const modalCardRef = (0, import_react10.useRef)(null);
  const gridRef = (0, import_react10.useRef)(null);
  const titleInputRef = (0, import_react10.useRef)(null);
  const ghostRef = (0, import_react10.useRef)(null);
  const [editingTitle, setEditingTitle] = (0, import_react10.useState)(false);
  const [titleDraft, setTitleDraft] = (0, import_react10.useState)("");
  const [closing, setClosing] = (0, import_react10.useState)(false);
  const [transformOrigin, setTransformOrigin] = (0, import_react10.useState)("50% 50%");
  const [internalDrag, setInternalDrag] = (0, import_react10.useState)(null);
  const [settlingGhost, setSettlingGhost] = (0, import_react10.useState)(null);
  const folderRef = (0, import_react10.useRef)(folder);
  folderRef.current = folder;
  const dragRef = (0, import_react10.useRef)(null);
  const pendingRef = (0, import_react10.useRef)(null);
  const outsideTimerRef = (0, import_react10.useRef)(null);
  const closeTimerRef = (0, import_react10.useRef)(null);
  const settleTimerRef = (0, import_react10.useRef)(null);
  const settleRafRef = (0, import_react10.useRef)(null);
  const lastPointerRef = (0, import_react10.useRef)({ x: 0, y: 0 });
  const clickSuppressionRef = (0, import_react10.useRef)(null);
  const clickSuppression = clickSuppressionRef.current ?? (clickSuppressionRef.current = createBrowserClickSuppression());
  const windowCleanupRef = (0, import_react10.useRef)(null);
  const rafRef = (0, import_react10.useRef)(null);
  const childNodesRef = (0, import_react10.useRef)(/* @__PURE__ */ new Map());
  const prevChildRectsRef = (0, import_react10.useRef)(
    /* @__PURE__ */ new Map()
  );
  const flipTimersRef = (0, import_react10.useRef)(/* @__PURE__ */ new Map());
  const flipRafRef = (0, import_react10.useRef)(null);
  useFocusTrap(folder !== null && !closing, shellRef);
  const folderId = folder?.itemId ?? null;
  const folderTitle = folder?.title ?? "";
  const childrenSignature = folder ? folder.children.join("|") : "";
  const clearSettle = (0, import_react10.useCallback)(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (settleRafRef.current !== null) {
      cancelAnimationFrame(settleRafRef.current);
      settleRafRef.current = null;
    }
    setSettlingGhost(null);
  }, []);
  const clearCloseTimer = (0, import_react10.useCallback)(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);
  const requestClose = (0, import_react10.useCallback)(
    (immediate = false) => {
      if (!folderRef.current) return;
      clearCloseTimer();
      clearSettle();
      if (immediate || prefersReducedMotion()) {
        setClosing(false);
        onClose();
        return;
      }
      setClosing(true);
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        setClosing(false);
        onClose();
      }, FOLDER_CLOSE_DURATION_MS);
    },
    [clearCloseTimer, clearSettle, onClose]
  );
  (0, import_react10.useEffect)(() => {
    clearCloseTimer();
    setClosing(false);
    prevChildRectsRef.current = /* @__PURE__ */ new Map();
    if (!folderId) {
      setEditingTitle(false);
      setTransformOrigin("50% 50%");
      return;
    }
    setTitleDraft(folderTitle);
    setEditingTitle(autoFocusRename);
  }, [folderId, folderTitle, autoFocusRename, clearCloseTimer]);
  (0, import_react10.useLayoutEffect)(() => {
    if (!folderId) return;
    const shellEl = shellRef.current;
    if (!shellEl) return;
    const rect = shellEl.getBoundingClientRect();
    setTransformOrigin(computeFolderTransformOrigin(originPoint, rect));
  }, [folderId, originPoint]);
  (0, import_react10.useLayoutEffect)(() => {
    if (!folderId) {
      prevChildRectsRef.current = /* @__PURE__ */ new Map();
      return;
    }
    const nextRects = /* @__PURE__ */ new Map();
    for (const [id, el] of childNodesRef.current) {
      if (!el.isConnected) continue;
      const rect = el.getBoundingClientRect();
      nextRects.set(id, { left: rect.left, top: rect.top });
    }
    if (prevChildRectsRef.current.size > 0 && !prefersReducedMotion()) {
      const excludeIds = /* @__PURE__ */ new Set();
      if (internalDrag?.appId) excludeIds.add(internalDrag.appId);
      if (settlingGhost?.appId) excludeIds.add(settlingGhost.appId);
      const deltas = computeFlipDeltas(prevChildRectsRef.current, nextRects, excludeIds);
      if (deltas.size > 0) {
        const animatedNodes = [];
        for (const [id, { dx, dy }] of deltas) {
          const el = childNodesRef.current.get(id);
          if (!el || !el.isConnected) continue;
          const existingTimer = flipTimersRef.current.get(id);
          if (existingTimer !== void 0) {
            clearTimeout(existingTimer);
            flipTimersRef.current.delete(id);
          }
          el.style.transition = "none";
          el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          animatedNodes.push({ id, el });
        }
        if (animatedNodes.length > 0) {
          void gridRef.current?.offsetHeight;
          if (flipRafRef.current !== null) cancelAnimationFrame(flipRafRef.current);
          flipRafRef.current = requestAnimationFrame(() => {
            flipRafRef.current = null;
            for (const { id, el } of animatedNodes) {
              if (!el.isConnected) continue;
              el.style.transition = `transform ${FLIP_REFLOW_DURATION_MS}ms ${FLIP_EASING}`;
              el.style.transform = "";
              const timer = setTimeout(() => {
                flipTimersRef.current.delete(id);
                if (el.isConnected) {
                  el.style.transition = "";
                }
              }, FLIP_REFLOW_DURATION_MS + 40);
              flipTimersRef.current.set(id, timer);
            }
          });
        }
      }
    }
    prevChildRectsRef.current = nextRects;
  }, [folderId, childrenSignature, internalDrag?.appId, settlingGhost?.appId]);
  (0, import_react10.useEffect)(() => {
    if (!editingTitle) return;
    const timer = setTimeout(() => {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }, 20);
    return () => {
      clearTimeout(timer);
    };
  }, [editingTitle]);
  const clearDragTimers = (0, import_react10.useCallback)(() => {
    if (outsideTimerRef.current !== null) {
      clearTimeout(outsideTimerRef.current);
      outsideTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);
  const stopInternalDrag = (0, import_react10.useCallback)(() => {
    clearDragTimers();
    windowCleanupRef.current?.();
    windowCleanupRef.current = null;
    pendingRef.current = null;
    dragRef.current = null;
    setInternalDrag(null);
  }, [clearDragTimers]);
  (0, import_react10.useEffect)(() => {
    return () => {
      stopInternalDrag();
      clearSettle();
      clearCloseTimer();
      clickSuppression.reset();
      if (flipRafRef.current !== null) {
        cancelAnimationFrame(flipRafRef.current);
        flipRafRef.current = null;
      }
      for (const timer of flipTimersRef.current.values()) {
        clearTimeout(timer);
      }
      flipTimersRef.current.clear();
    };
  }, [stopInternalDrag, clearSettle, clearCloseTimer, clickSuppression]);
  (0, import_react10.useEffect)(() => {
    if (!folder) return;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (dragRef.current) {
        event.preventDefault();
        event.stopPropagation();
        stopInternalDrag();
        return;
      }
      if (editingTitle) {
        event.preventDefault();
        event.stopPropagation();
        setTitleDraft(folder.title);
        setEditingTitle(false);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      requestClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [folder, editingTitle, requestClose, stopInternalDrag]);
  const commitTitle = () => {
    if (!folder) return;
    const trimmed = titleDraft.trim();
    if (trimmed.length > 0 && trimmed !== folder.title) {
      onRename(folder.itemId, trimmed);
    } else {
      setTitleDraft(folder.title);
    }
    setEditingTitle(false);
  };
  const updateGhostPosition = (0, import_react10.useCallback)((clientX, clientY) => {
    lastPointerRef.current = { x: clientX, y: clientY };
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const el = ghostRef.current;
      const cur = dragRef.current;
      if (!el || !cur) return;
      const x = lastPointerRef.current.x - cur.offsetX;
      const y = lastPointerRef.current.y - cur.offsetY;
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.06)`;
    });
  }, []);
  const findHoveredChildIndex = (0, import_react10.useCallback)((clientX, clientY) => {
    const grid = gridRef.current;
    if (!grid) return null;
    const cells = grid.querySelectorAll("[data-lp-folder-child-index]");
    for (const cell of cells) {
      const rect = cell.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        const parsed = parseFolderChildIndex(cell.getAttribute("data-lp-folder-child-index"));
        if (parsed !== null) return parsed;
      }
    }
    return null;
  }, []);
  const handleChildPointerDown = (event, appId, rawIndex) => {
    if (event.button !== 0 || editingTitle || closing || !folder) return;
    if (dragRef.current || pendingRef.current) return;
    clearSettle();
    const rect = event.currentTarget.getBoundingClientRect();
    const ghostWidth = Math.max(72, Math.round(rect.width));
    const ghostHeight = Math.max(72, Math.round(rect.height));
    pendingRef.current = {
      pointerId: event.pointerId,
      appId,
      index: rawIndex,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      ghostWidth,
      ghostHeight
    };
    clickSuppression.reset();
    const onMove = (moveEvent) => {
      const pending = pendingRef.current;
      if (pending && moveEvent.pointerId === pending.pointerId && !dragRef.current) {
        const dist = Math.hypot(
          moveEvent.clientX - pending.startX,
          moveEvent.clientY - pending.startY
        );
        if (dist < DRAG_THRESHOLD_PX) return;
        const started = {
          pointerId: pending.pointerId,
          appId: pending.appId,
          currentIndex: pending.index,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          ghostWidth: pending.ghostWidth,
          ghostHeight: pending.ghostHeight,
          leaving: false
        };
        pendingRef.current = null;
        dragRef.current = started;
        setInternalDrag(started);
        clickSuppression.arm();
        updateGhostPosition(moveEvent.clientX, moveEvent.clientY);
        return;
      }
      const active = dragRef.current;
      if (!active) return;
      if (moveEvent.pointerId !== active.pointerId) return;
      updateGhostPosition(moveEvent.clientX, moveEvent.clientY);
      const cardRect = modalCardRef.current?.getBoundingClientRect();
      const isOutside = cardRect !== void 0 && (moveEvent.clientX < cardRect.left || moveEvent.clientX > cardRect.right || moveEvent.clientY < cardRect.top || moveEvent.clientY > cardRect.bottom);
      if (isOutside) {
        if (!active.leaving) {
          const updated = { ...active, leaving: true };
          dragRef.current = updated;
          setInternalDrag(updated);
        }
        if (outsideTimerRef.current === null) {
          outsideTimerRef.current = setTimeout(() => {
            outsideTimerRef.current = null;
            const liveDrag = dragRef.current;
            const liveFolder2 = folderRef.current;
            if (!liveDrag || !liveFolder2) return;
            const pointer = lastPointerRef.current;
            stopInternalDrag();
            clickSuppression.reset();
            requestClose(true);
            onHandoffToDesktopDrag({
              pointerId: liveDrag.pointerId,
              appId: liveDrag.appId,
              sourceFolderId: liveFolder2.itemId,
              originPageIndex: folderPageIndex,
              clientX: pointer.x,
              clientY: pointer.y,
              offsetX: liveDrag.offsetX,
              offsetY: liveDrag.offsetY,
              ghostWidth: liveDrag.ghostWidth,
              ghostHeight: liveDrag.ghostHeight
            });
          }, DRAG_OUTSIDE_HANDOFF_MS);
        }
        return;
      }
      if (outsideTimerRef.current !== null) {
        clearTimeout(outsideTimerRef.current);
        outsideTimerRef.current = null;
      }
      if (active.leaving) {
        const backInside = { ...active, leaving: false };
        dragRef.current = backInside;
        setInternalDrag(backInside);
      }
      const hoveredIndex = findHoveredChildIndex(moveEvent.clientX, moveEvent.clientY);
      const liveFolder = folderRef.current;
      if (!liveFolder) return;
      const targetIndex = resolveReorderTargetIndex(
        hoveredIndex,
        active.currentIndex,
        liveFolder.children.length
      );
      if (targetIndex !== null) {
        onReorderChildren(liveFolder.itemId, active.currentIndex, targetIndex);
        const moved = { ...active, currentIndex: targetIndex };
        dragRef.current = moved;
        setInternalDrag(moved);
      }
    };
    const onEnd = (endEvent) => {
      const pointerId = "pointerId" in endEvent ? endEvent.pointerId : void 0;
      const active = dragRef.current;
      const pending = pendingRef.current;
      if (pointerId !== void 0) {
        if (active && pointerId !== active.pointerId) return;
        if (!active && pending && pointerId !== pending.pointerId) return;
      }
      const wasDragging = active !== null;
      const fromX = active ? lastPointerRef.current.x - active.offsetX : 0;
      const fromY = active ? lastPointerRef.current.y - active.offsetY : 0;
      stopInternalDrag();
      if (wasDragging && endEvent.type === "pointerup") {
        clickSuppression.expireAfterPointerUp();
        if (active && !prefersReducedMotion()) {
          clearSettle();
          setSettlingGhost({
            appId: active.appId,
            ghostWidth: active.ghostWidth,
            ghostHeight: active.ghostHeight,
            fromX,
            fromY,
            toX: fromX,
            toY: fromY,
            settling: false
          });
          settleRafRef.current = requestAnimationFrame(() => {
            settleRafRef.current = null;
            const tile = gridRef.current?.querySelector(
              `[data-lp-item-id="${CSS.escape(active.appId)}"]`
            );
            const targetRect = tile?.getBoundingClientRect();
            if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
              setSettlingGhost(null);
              return;
            }
            setSettlingGhost(
              (prev) => prev && prev.appId === active.appId ? {
                ...prev,
                toX: targetRect.left,
                toY: targetRect.top,
                settling: true
              } : prev
            );
            settleTimerRef.current = setTimeout(() => {
              settleTimerRef.current = null;
              setSettlingGhost(null);
            }, GHOST_SETTLE_DURATION_MS + 20);
          });
        }
      } else if (endEvent.type !== "pointerup") {
        clickSuppression.reset();
      }
    };
    windowCleanupRef.current?.();
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      window.removeEventListener("blur", onEnd);
    };
    windowCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    window.addEventListener("blur", onEnd);
  };
  if (!folder || typeof document === "undefined") return null;
  const childApps = resolveFolderChildren(folder.children, appsById);
  const ghostAppId = internalDrag?.appId ?? settlingGhost?.appId ?? null;
  const ghostApp = ghostAppId ? appsById.get(ghostAppId) : void 0;
  const ghostDisplayTitle = ghostApp ? resolveIconDisplayTitle(ghostApp.itemId, ghostApp.title, overrides) : "";
  const registerChildRef = (appId) => (el) => {
    if (el) childNodesRef.current.set(appId, el);
    else childNodesRef.current.delete(appId);
  };
  const portalStyle = {
    "--lp-icon-tint-hue": String(iconTintHue)
  };
  return (0, import_react_dom2.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
      "div",
      {
        className: "dsh-lp-modal-backdrop is-folder",
        "data-color-scheme": colorScheme,
        "data-glass-style": glassStyle,
        "data-icon-style": iconStyle,
        "data-closing": closing ? "true" : void 0,
        style: portalStyle,
        onPointerDown: (event) => {
          if (event.target === event.currentTarget) {
            if (editingTitle) commitTitle();
            requestClose();
          }
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "div",
            {
              ref: shellRef,
              role: "dialog",
              "aria-modal": "true",
              "aria-labelledby": titleId,
              className: "dsh-lp-folder-shell",
              "data-color-scheme": colorScheme,
              "data-closing": closing ? "true" : void 0,
              style: { transformOrigin },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-lp-folder-title-area", children: editingTitle ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                  "input",
                  {
                    ref: titleInputRef,
                    id: titleId,
                    type: "text",
                    className: "dsh-lp-folder-title-input",
                    "aria-label": t("folder.renameAria"),
                    maxLength: 80,
                    value: titleDraft,
                    onChange: (event) => {
                      setTitleDraft(event.target.value);
                    },
                    onBlur: commitTitle,
                    onKeyDown: (event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitTitle();
                      }
                    }
                  }
                ) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                  "button",
                  {
                    id: titleId,
                    type: "button",
                    className: "dsh-lp-folder-title-btn",
                    title: t("folder.renameHint"),
                    onClick: () => {
                      setTitleDraft(folder.title);
                      setEditingTitle(true);
                    },
                    children: folder.title
                  }
                ) }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
                  "div",
                  {
                    ref: modalCardRef,
                    className: "dsh-lp-folder-modal",
                    "data-color-scheme": colorScheme,
                    "data-drag-leaving": internalDrag?.leaving ? "true" : void 0,
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "dsh-lp-folder-close",
                          "aria-label": t("folder.close"),
                          title: t("folder.close"),
                          onClick: () => {
                            requestClose();
                          },
                          children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("svg", { viewBox: "0 0 16 16", width: "12", height: "12", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                            "path",
                            {
                              d: "M4 4l8 8M12 4l-8 8",
                              stroke: "currentColor",
                              strokeWidth: "1.6",
                              strokeLinecap: "round"
                            }
                          ) })
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                        "div",
                        {
                          ref: gridRef,
                          className: "dsh-lp-folder-grid",
                          "data-edit-mode": editMode ? "true" : void 0,
                          children: childApps.map(({ app, rawIndex }) => {
                            const isBeingDragged = internalDrag?.appId === app.itemId;
                            const isSettling = settlingGhost?.appId === app.itemId;
                            const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides);
                            return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                              "div",
                              {
                                ref: registerChildRef(app.itemId),
                                className: "dsh-lp-folder-cell",
                                "data-lp-folder-child-index": rawIndex,
                                "data-drag-origin": isBeingDragged ? "true" : void 0,
                                "data-drag-settling": isSettling ? "true" : void 0,
                                "data-edit-mode": editMode ? "true" : void 0,
                                style: editMode ? buildJiggleCssVars(
                                  computeJiggleMotionProfile(app.itemId, "app", 1, 1)
                                ) : void 0,
                                children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                                  AppIconTile,
                                  {
                                    app,
                                    overrides,
                                    renderFactorySlot,
                                    editMode,
                                    removeAriaLabel: t("desktop.editMode.hideAppAria", { name: displayTitle }),
                                    onActivate: (clicked) => {
                                      if (clickSuppression.consume()) return;
                                      requestClose(true);
                                      onActivateApp(clicked);
                                    },
                                    onQuickRemove: onQuickHideApp,
                                    onContextMenu: (point, target) => {
                                      onAppContextMenu(point, target, folder.itemId);
                                    },
                                    onPointerDown: (event) => {
                                      handleChildPointerDown(event, app.itemId, rawIndex);
                                    }
                                  }
                                )
                              },
                              app.itemId
                            );
                          })
                        }
                      )
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "dsh-lp-folder-hint", children: t("folder.dragOutHint") })
              ]
            }
          ),
          internalDrag && ghostApp && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "div",
            {
              ref: ghostRef,
              className: "dsh-lp-drag-ghost",
              "data-color-scheme": colorScheme,
              style: {
                transform: `translate3d(${lastPointerRef.current.x - internalDrag.offsetX}px, ${lastPointerRef.current.y - internalDrag.offsetY}px, 0) scale(1.06)`
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-lp-tile", style: { width: internalDrag.ghostWidth }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                  AppIconVisual,
                  {
                    app: ghostApp,
                    overrides,
                    renderFactorySlot,
                    variant: "full"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "dsh-lp-tile-label", children: ghostDisplayTitle })
              ] })
            }
          ),
          !internalDrag && settlingGhost && ghostApp && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "div",
            {
              className: "dsh-lp-drag-ghost is-settling",
              "data-color-scheme": colorScheme,
              style: {
                transform: settlingGhost.settling ? `translate3d(${settlingGhost.toX}px, ${settlingGhost.toY}px, 0) scale(1)` : `translate3d(${settlingGhost.fromX}px, ${settlingGhost.fromY}px, 0) scale(1.06)`,
                transition: settlingGhost.settling ? `transform ${GHOST_SETTLE_DURATION_MS}ms ${FLIP_EASING}, filter ${GHOST_SETTLE_DURATION_MS}ms ease` : "none"
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-lp-tile", style: { width: settlingGhost.ghostWidth }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                  AppIconVisual,
                  {
                    app: ghostApp,
                    overrides,
                    renderFactorySlot,
                    variant: "full"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "dsh-lp-tile-label", children: ghostDisplayTitle })
              ] })
            }
          )
        ]
      }
    ),
    document.body
  );
}

// src/client/desktop/IconCustomizeDialog.tsx
var import_react11 = require("react");
var import_react_dom3 = require("react-dom");
var import_jsx_runtime8 = require("react/jsx-runtime");
function IconCustomizeDialog({
  app,
  currentOverride,
  colorScheme,
  glassStyle = "balanced",
  iconStyle = "default",
  iconTintHue = 216,
  isZh,
  t,
  renderFactorySlot,
  returnFocusRef,
  onSave,
  onClose
}) {
  const titleId = (0, import_react11.useId)();
  const inputId = (0, import_react11.useId)();
  const formRef = (0, import_react11.useRef)(null);
  const inputRef = (0, import_react11.useRef)(null);
  const [nameDraft, setNameDraft] = (0, import_react11.useState)("");
  const [paletteDraft, setPaletteDraft] = (0, import_react11.useState)(void 0);
  const [symbolDraft, setSymbolDraft] = (0, import_react11.useState)(void 0);
  useFocusTrap(app !== null, formRef, { initialFocusRef: inputRef, restoreFocusRef: returnFocusRef });
  const appId = app?.itemId ?? null;
  const currentOverrideRef = (0, import_react11.useRef)(currentOverride);
  currentOverrideRef.current = currentOverride;
  (0, import_react11.useEffect)(() => {
    if (!appId) return;
    const latestOverride = currentOverrideRef.current;
    setNameDraft(latestOverride?.customTitle ?? "");
    setPaletteDraft(latestOverride?.paletteId);
    setSymbolDraft(latestOverride?.customSymbol);
    const timer = setTimeout(() => {
      const input = inputRef.current;
      if (!input) return;
      const active = document.activeElement;
      if (active !== input && formRef.current?.contains(active)) return;
      input.focus();
      input.select();
    }, 30);
    return () => {
      clearTimeout(timer);
    };
  }, [appId]);
  (0, import_react11.useEffect)(() => {
    if (!app) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [app, onClose]);
  const previewOverrides = (0, import_react11.useMemo)(() => {
    if (!app) return {};
    const trimmed = nameDraft.trim();
    const sym = symbolDraft?.trim();
    if (!trimmed && !paletteDraft && !sym) return {};
    return {
      [app.itemId]: {
        ...trimmed ? { customTitle: trimmed } : {},
        ...paletteDraft ? { paletteId: paletteDraft } : {},
        ...sym ? { customSymbol: sym } : {}
      }
    };
  }, [app, nameDraft, paletteDraft, symbolDraft]);
  if (!app || typeof document === "undefined") return null;
  const previewLabel = nameDraft.trim() || app.title;
  const backdropStyle = {
    "--lp-icon-tint-hue": String(iconTintHue)
  };
  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = nameDraft.trim();
    const sym = symbolDraft?.trim();
    if (!trimmed && !paletteDraft && !sym) {
      onSave(app.itemId, null);
    } else {
      onSave(app.itemId, {
        ...trimmed ? { customTitle: trimmed } : {},
        ...paletteDraft ? { paletteId: paletteDraft } : {},
        ...sym ? { customSymbol: sym } : {}
      });
    }
    onClose();
  };
  const handleReset = () => {
    onSave(app.itemId, null);
    onClose();
  };
  return (0, import_react_dom3.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
      "div",
      {
        className: "dsh-lp-modal-backdrop",
        "data-color-scheme": colorScheme,
        "data-glass-style": glassStyle,
        "data-icon-style": iconStyle,
        style: backdropStyle,
        onPointerDown: (event) => {
          if (event.target === event.currentTarget) onClose();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
          "form",
          {
            ref: formRef,
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": titleId,
            className: "dsh-lp-modal dsh-lp-customize-modal",
            "data-color-scheme": colorScheme,
            onSubmit: handleSubmit,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-modal-header", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("h2", { id: titleId, className: "dsh-lp-modal-title", children: t("customize.title") }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "dsh-lp-icon-close-btn",
                    "aria-label": t("customize.cancel"),
                    onClick: onClose,
                    children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                      "path",
                      {
                        d: "M4 4l8 8M12 4l-8 8",
                        stroke: "currentColor",
                        strokeWidth: "1.6",
                        strokeLinecap: "round"
                      }
                    ) })
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-customize-preview", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  AppIconVisual,
                  {
                    app,
                    overrides: previewOverrides,
                    renderFactorySlot,
                    variant: "full"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "dsh-lp-tile-label", style: { maxWidth: 200 }, children: previewLabel })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("label", { htmlFor: inputId, className: "dsh-lp-field-label", children: t("customize.nameLabel") }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  "input",
                  {
                    ref: inputRef,
                    id: inputId,
                    type: "text",
                    className: "dsh-lp-input",
                    maxLength: 80,
                    value: nameDraft,
                    placeholder: t("customize.namePlaceholder"),
                    onChange: (event) => {
                      setNameDraft(event.target.value);
                    }
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-field-label-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "dsh-lp-field-label", children: t("customize.symbolLabel") }),
                  symbolDraft && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-inline-clear-btn",
                      onClick: () => {
                        setSymbolDraft(void 0);
                      },
                      children: t("customize.symbolAuto")
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-symbol-picker", role: "group", "aria-label": t("customize.symbolLabel"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "dsh-lp-symbol-sublabel", children: t("customize.symbolVectors") }),
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-symbol-grid", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "dsh-lp-symbol-btn dsh-lp-symbol-btn--auto",
                        "aria-pressed": symbolDraft === void 0,
                        title: t("customize.symbolAuto"),
                        onClick: () => {
                          setSymbolDraft(void 0);
                        },
                        children: t("customize.symbolAuto")
                      }
                    ),
                    ICON_GLYPH_PRESETS.map((glyph) => {
                      const token = `${ICON_GLYPH_PREFIX}${glyph.id}`;
                      const label = isZh ? glyph.labelZh : glyph.labelEn;
                      return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "dsh-lp-symbol-btn",
                          "aria-label": label,
                          "aria-pressed": symbolDraft === token,
                          title: label,
                          onClick: () => {
                            setSymbolDraft(token);
                          },
                          children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CustomVectorGlyph, { glyphId: glyph.id, size: 17 })
                        },
                        glyph.id
                      );
                    })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "dsh-lp-symbol-sublabel", children: t("customize.symbolEmojis") }),
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "dsh-lp-symbol-grid dsh-lp-symbol-grid--emoji", children: ICON_EMOJI_PRESETS.map((emoji) => /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-symbol-btn dsh-lp-symbol-btn--emoji",
                      "aria-label": emoji,
                      "aria-pressed": symbolDraft === emoji,
                      onClick: () => {
                        setSymbolDraft(emoji);
                      },
                      children: emoji
                    },
                    emoji
                  )) })
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "dsh-lp-field-label", children: t("customize.paletteLabel") }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-palette-grid", role: "group", "aria-label": t("customize.paletteLabel"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-palette-swatch dsh-lp-palette-auto",
                      "aria-pressed": paletteDraft === void 0,
                      title: t("customize.paletteAuto"),
                      onClick: () => {
                        setPaletteDraft(void 0);
                      },
                      children: isZh ? "\u81EA\u52A8" : "Auto"
                    }
                  ),
                  ICON_PALETTE.map((swatch) => {
                    const label = isZh ? swatch.labelZh : swatch.labelEn;
                    return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "dsh-lp-palette-swatch",
                        style: { background: swatch.gradient },
                        "aria-label": label,
                        "aria-pressed": paletteDraft === swatch.id,
                        title: label,
                        onClick: () => {
                          setPaletteDraft(swatch.id);
                        }
                      },
                      swatch.id
                    );
                  })
                ] }),
                app.iconUrl && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "dsh-lp-note", children: t("customize.customIconNote") })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-modal-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "dsh-lp-pill-btn dsh-lp-pill-btn--ghost",
                    onClick: handleReset,
                    children: t("customize.reset")
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-lp-modal-actions-end", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle", onClick: onClose, children: t("customize.cancel") }),
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "submit", className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary", children: t("customize.save") })
                ] })
              ] })
            ]
          }
        )
      }
    ),
    document.body
  );
}

// src/client/desktop/useDesktopDrag.ts
var import_react12 = require("react");
var DRAG_THRESHOLD_PX2 = 6;
var MERGE_HOVER_MS = 350;
var EDGE_FLIP_MS = 400;
var EDGE_ZONE_WIDTH_PX = 48;
var MERGE_CORE_INSET_RATIO = 0.2;
function isInteractiveWidgetControl(target) {
  if (!(target instanceof Element)) return false;
  return target.closest('button, a, input, textarea, select, [data-no-drag="true"]') !== null;
}
function captureDragGeometry(workingBase, pageIndex, hasTempTrailingPage, visibleCols, visibleRows, stageEl, gridEl, draggedItemId, sourceFolderId) {
  const projectedWorking = projectLayoutForViewport(workingBase, visibleCols, visibleRows);
  const stageRect = stageEl?.getBoundingClientRect();
  const stageLeft = stageRect?.left ?? 0;
  const stageRight = stageRect?.right ?? 0;
  const stageWidth = stageRect?.width ?? 0;
  if (!gridEl) {
    return {
      pageIndex,
      hasTempTrailingPage,
      stageLeft,
      stageRight,
      stageWidth,
      hasGrid: false,
      gridLeft: 0,
      gridTop: 0,
      gridWidth: 0,
      gridHeight: 0,
      projectedWorking,
      squircleCores: []
    };
  }
  const rawGridRect = gridEl.getBoundingClientRect();
  if (rawGridRect.width <= 0 || rawGridRect.height <= 0) {
    return {
      pageIndex,
      hasTempTrailingPage,
      stageLeft,
      stageRight,
      stageWidth,
      hasGrid: false,
      gridLeft: 0,
      gridTop: 0,
      gridWidth: 0,
      gridHeight: 0,
      projectedWorking,
      squircleCores: []
    };
  }
  let slideOffsetX = 0;
  const slideEl = gridEl.closest(".dsh-lp-page-slide");
  const viewportEl = gridEl.closest(".dsh-lp-carousel-viewport");
  if (slideEl && viewportEl) {
    slideOffsetX = viewportEl.getBoundingClientRect().left - slideEl.getBoundingClientRect().left;
  }
  const gridLeft = rawGridRect.left + slideOffsetX;
  const gridTop = rawGridRect.top;
  const gridWidth = rawGridRect.width;
  const gridHeight = rawGridRect.height;
  const projectedPage = projectedWorking[pageIndex];
  const squircleCores = [];
  if (projectedPage) {
    const pCols = projectedPage.cols;
    const pRows = projectedPage.rows;
    const style = getComputedStyle(gridEl);
    const colGap = Number.parseFloat(style.columnGap) || 0;
    const rowGap = Number.parseFloat(style.rowGap) || 0;
    const cellWidth = (gridWidth - colGap * Math.max(0, pCols - 1)) / pCols;
    const cellHeight = (gridHeight - rowGap * Math.max(0, pRows - 1)) / pRows;
    if (cellWidth > 0 && cellHeight > 0) {
      for (const placed of projectedPage.items) {
        const item = placed.item;
        if (item.kind !== "app" && item.kind !== "folder") continue;
        if (item.itemId === draggedItemId || item.itemId === sourceFolderId) continue;
        const cellLeft = gridLeft + placed.col * (cellWidth + colGap);
        const cellTop = gridTop + placed.row * (cellHeight + rowGap);
        const cellW = placed.colSpan * cellWidth + (placed.colSpan - 1) * colGap;
        const cellH = placed.rowSpan * cellHeight + (placed.rowSpan - 1) * rowGap;
        const cellCenterX = cellLeft + cellW / 2;
        const cellCenterY = cellTop + cellH / 2;
        const squircle = gridEl.querySelector(
          `[data-lp-item-id="${CSS.escape(item.itemId)}"] [data-lp-squircle="true"]`
        );
        const squircleRect = squircle?.getBoundingClientRect();
        if (!squircle || !squircleRect || squircleRect.width <= 0 || squircleRect.height <= 0) {
          continue;
        }
        const cellEl = squircle.closest(".dsh-lp-grid-cell");
        const cellElRect = cellEl?.getBoundingClientRect();
        const offsetX = cellElRect ? squircleRect.left + squircleRect.width / 2 - (cellElRect.left + cellElRect.width / 2) : 0;
        const offsetY = cellElRect ? squircleRect.top + squircleRect.height / 2 - (cellElRect.top + cellElRect.height / 2) : 0;
        squircleCores.push({
          itemId: item.itemId,
          kind: item.kind,
          centerX: cellCenterX + offsetX,
          centerY: cellCenterY + offsetY,
          halfCoreW: squircleRect.width * (0.5 - MERGE_CORE_INSET_RATIO),
          halfCoreH: squircleRect.height * (0.5 - MERGE_CORE_INSET_RATIO)
        });
      }
    }
  }
  return {
    pageIndex,
    hasTempTrailingPage,
    stageLeft,
    stageRight,
    stageWidth,
    hasGrid: true,
    gridLeft,
    gridTop,
    gridWidth,
    gridHeight,
    projectedWorking,
    squircleCores
  };
}
function hitTestMergeCandidate(cores, clientX, clientY) {
  for (let i = 0; i < cores.length; i += 1) {
    const core = cores[i];
    if (Math.abs(clientX - core.centerX) <= core.halfCoreW && Math.abs(clientY - core.centerY) <= core.halfCoreH) {
      return { itemId: core.itemId, kind: core.kind };
    }
  }
  return null;
}
function computeCellFromCachedRect(cache, clientX, clientY, visibleCols, visibleRows) {
  if (!cache.hasGrid || cache.gridWidth <= 0 || cache.gridHeight <= 0) return null;
  const relX = Math.max(0, Math.min(cache.gridWidth - 1, clientX - cache.gridLeft));
  const relY = Math.max(0, Math.min(cache.gridHeight - 1, clientY - cache.gridTop));
  const rawCol = Math.floor(relX / cache.gridWidth * visibleCols);
  const rawRow = Math.floor(relY / cache.gridHeight * visibleRows);
  return {
    col: Math.max(0, Math.min(visibleCols - 1, rawCol)),
    row: Math.max(0, Math.min(visibleRows - 1, rawRow))
  };
}
function computeCellFromPoint(gridEl, clientX, clientY, visibleCols, visibleRows) {
  if (!gridEl) return null;
  const rect = gridEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
  const relY = Math.max(0, Math.min(rect.height - 1, clientY - rect.top));
  const rawCol = Math.floor(relX / rect.width * visibleCols);
  const rawRow = Math.floor(relY / rect.height * visibleRows);
  return {
    col: Math.max(0, Math.min(visibleCols - 1, rawCol)),
    row: Math.max(0, Math.min(visibleRows - 1, rawRow))
  };
}
function mapDisplayCellToCanonical(projectedPages, displayPageIndex, cell, visibleCols, visibleRows, canonicalCols = CANONICAL_GRID_COLS, canonicalRows = CANONICAL_GRID_ROWS) {
  const slice = projectedPages[displayPageIndex];
  const canonicalPageIndex = slice?.sourcePageIndex ?? Math.max(0, displayPageIndex);
  if (visibleCols >= canonicalCols && visibleRows >= canonicalRows) {
    return {
      canonicalPageIndex,
      col: Math.max(0, Math.min(canonicalCols - 1, cell.col)),
      row: Math.max(0, Math.min(canonicalRows - 1, cell.row))
    };
  }
  if (slice) {
    const occupant = slice.items.find(
      (placed) => cell.col >= placed.col && cell.col < placed.col + placed.colSpan && cell.row >= placed.row && cell.row < placed.row + placed.rowSpan
    );
    if (occupant) {
      return {
        canonicalPageIndex,
        col: Math.max(0, Math.min(canonicalCols - 1, occupant.item.col)),
        row: Math.max(0, Math.min(canonicalRows - 1, occupant.item.row))
      };
    }
    const linearIdx = slice.subPageIndex * visibleCols * visibleRows + cell.row * visibleCols + cell.col;
    const maxCanonicalSlot = canonicalCols * canonicalRows - 1;
    const clamped = Math.max(0, Math.min(maxCanonicalSlot, linearIdx));
    return {
      canonicalPageIndex,
      col: clamped % canonicalCols,
      row: Math.floor(clamped / canonicalCols)
    };
  }
  return {
    canonicalPageIndex,
    col: Math.max(0, Math.min(canonicalCols - 1, cell.col)),
    row: Math.max(0, Math.min(canonicalRows - 1, cell.row))
  };
}
function useDesktopDrag(options) {
  const optionsRef = (0, import_react12.useRef)(options);
  optionsRef.current = options;
  const ghostRef = (0, import_react12.useRef)(null);
  const [activeDrag, setActiveDrag] = (0, import_react12.useState)(null);
  const [settlingGhost, setSettlingGhost] = (0, import_react12.useState)(null);
  const [previewLayout, setPreviewLayout] = (0, import_react12.useState)(null);
  const pendingRef = (0, import_react12.useRef)(null);
  const activeRef = (0, import_react12.useRef)(null);
  const previewRef = (0, import_react12.useRef)(null);
  const baseLayoutRef = (0, import_react12.useRef)(options.layout);
  const geometryCacheRef = (0, import_react12.useRef)(null);
  const clickSuppressionRef = (0, import_react12.useRef)(null);
  const clickSuppression = clickSuppressionRef.current ?? (clickSuppressionRef.current = createBrowserClickSuppression());
  const mergeTimerRef = (0, import_react12.useRef)(null);
  const mergeCandidateIdRef = (0, import_react12.useRef)(null);
  const edgeTimerRef = (0, import_react12.useRef)(null);
  const edgeDirectionRef = (0, import_react12.useRef)(null);
  const moveRafRef = (0, import_react12.useRef)(null);
  const pendingMoveRef = (0, import_react12.useRef)(null);
  const settleTimerRef = (0, import_react12.useRef)(null);
  const settleRafRef = (0, import_react12.useRef)(null);
  const lastPointerRef = (0, import_react12.useRef)({ x: 0, y: 0 });
  const clearSettle = (0, import_react12.useCallback)(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (settleRafRef.current !== null) {
      cancelAnimationFrame(settleRafRef.current);
      settleRafRef.current = null;
    }
    setSettlingGhost(null);
  }, []);
  const clearTimers = (0, import_react12.useCallback)(() => {
    if (mergeTimerRef.current !== null) {
      clearTimeout(mergeTimerRef.current);
      mergeTimerRef.current = null;
    }
    mergeCandidateIdRef.current = null;
    if (edgeTimerRef.current !== null) {
      clearTimeout(edgeTimerRef.current);
      edgeTimerRef.current = null;
    }
    edgeDirectionRef.current = null;
    if (moveRafRef.current !== null) {
      cancelAnimationFrame(moveRafRef.current);
      moveRafRef.current = null;
    }
    pendingMoveRef.current = null;
  }, []);
  const applyGhostTransform = (0, import_react12.useCallback)((x, y) => {
    const el = ghostRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.06)`;
  }, []);
  const markSuppressClick = (0, import_react12.useCallback)(() => {
    clickSuppression.arm();
  }, [clickSuppression]);
  const scheduleSuppressClickExpiry = (0, import_react12.useCallback)(() => {
    clickSuppression.expireAfterPointerUp();
  }, [clickSuppression]);
  const shouldSuppressClick = (0, import_react12.useCallback)(() => {
    return clickSuppression.consume();
  }, [clickSuppression]);
  const resetClickSuppression = (0, import_react12.useCallback)(() => {
    clickSuppression.reset();
  }, [clickSuppression]);
  const activeCleanupRef = (0, import_react12.useRef)(null);
  const resetAllDragState = (0, import_react12.useCallback)(
    (restorePage) => {
      activeCleanupRef.current?.();
      clearTimers();
      clearSettle();
      const current = activeRef.current;
      pendingRef.current = null;
      activeRef.current = null;
      previewRef.current = null;
      geometryCacheRef.current = null;
      setActiveDrag(null);
      setPreviewLayout(null);
      clickSuppression.reset();
      if (restorePage && current && current.hasTempTrailingPage) {
        const projectedCount = projectLayoutForViewport(
          optionsRef.current.layout,
          optionsRef.current.visibleCols,
          optionsRef.current.visibleRows
        ).length;
        const safeIdx = Math.min(current.originPageIndex, Math.max(0, projectedCount - 1));
        optionsRef.current.onPageChange(safeIdx);
      }
    },
    [clearSettle, clearTimers, clickSuppression]
  );
  const cancelDrag = (0, import_react12.useCallback)(() => {
    resetAllDragState(true);
  }, [resetAllDragState]);
  const computeWorkingLayout = (0, import_react12.useCallback)(
    (base, hasTempTrailingPage) => {
      if (!hasTempTrailingPage) return base;
      return {
        version: 1,
        pages: [...base.pages, createEmptyPage(createPageId(base.pages))]
      };
    },
    []
  );
  const refreshGeometryCache = (0, import_react12.useCallback)(
    (drag) => {
      const workingBase = computeWorkingLayout(baseLayoutRef.current, drag.hasTempTrailingPage);
      const cache = captureDragGeometry(
        workingBase,
        drag.currentPageIndex,
        drag.hasTempTrailingPage,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows,
        optionsRef.current.stageRef.current,
        optionsRef.current.getActiveGridElement(drag.currentPageIndex),
        drag.item.itemId,
        drag.sourceFolderId
      );
      geometryCacheRef.current = cache;
      return cache;
    },
    [computeWorkingLayout]
  );
  const refreshPreview = (0, import_react12.useCallback)(
    (drag) => {
      const canonicalCols = optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS;
      const canonicalRows = optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS;
      const workingBase = computeWorkingLayout(baseLayoutRef.current, drag.hasTempTrailingPage);
      if (drag.armedMerge !== null || drag.mergeCandidate !== null) {
        previewRef.current = workingBase;
        setPreviewLayout(workingBase);
        return;
      }
      if (drag.sourceFolderId !== null) {
        const extractedPreview = extractAppFromFolder(
          workingBase,
          drag.sourceFolderId,
          drag.item.itemId,
          {
            pageIndex: drag.canonicalPageIndex,
            col: drag.targetCol,
            row: drag.targetRow
          },
          canonicalCols,
          canonicalRows
        );
        previewRef.current = extractedPreview;
        setPreviewLayout(extractedPreview);
        return;
      }
      const nextPreview = computeDragPreview(
        workingBase,
        drag.item,
        drag.canonicalPageIndex,
        drag.targetCol,
        drag.targetRow,
        canonicalCols,
        canonicalRows
      );
      previewRef.current = nextPreview;
      setPreviewLayout(nextPreview);
    },
    [computeWorkingLayout]
  );
  const armEdgeFlip = (0, import_react12.useCallback)(
    (direction) => {
      if (edgeDirectionRef.current === direction) return;
      if (edgeTimerRef.current !== null) {
        clearTimeout(edgeTimerRef.current);
        edgeTimerRef.current = null;
      }
      edgeDirectionRef.current = direction;
      if (direction !== null) {
        if (mergeTimerRef.current !== null) {
          clearTimeout(mergeTimerRef.current);
          mergeTimerRef.current = null;
        }
        mergeCandidateIdRef.current = null;
      }
      const cur = activeRef.current;
      if (!cur) return;
      const shouldClearMerge = direction !== null && (cur.mergeCandidate !== null || cur.armedMerge !== null);
      if (shouldClearMerge || cur.armedEdge !== direction) {
        const updated = {
          ...cur,
          pointerX: lastPointerRef.current.x,
          pointerY: lastPointerRef.current.y,
          ...shouldClearMerge ? { mergeCandidate: null, armedMerge: null } : {},
          armedEdge: direction
        };
        activeRef.current = updated;
        setActiveDrag(updated);
      }
      if (direction === null) return;
      edgeTimerRef.current = setTimeout(() => {
        edgeTimerRef.current = null;
        edgeDirectionRef.current = null;
        const live = activeRef.current;
        if (!live) return;
        if (mergeTimerRef.current !== null) {
          clearTimeout(mergeTimerRef.current);
          mergeTimerRef.current = null;
        }
        mergeCandidateIdRef.current = null;
        const workingBase = computeWorkingLayout(baseLayoutRef.current, live.hasTempTrailingPage);
        const projectedWorking = projectLayoutForViewport(
          workingBase,
          optionsRef.current.visibleCols,
          optionsRef.current.visibleRows
        );
        const totalDisplayPages = projectedWorking.length;
        if (direction === "left" && live.currentPageIndex > 0) {
          const nextPageIndex = live.currentPageIndex - 1;
          const nextCanonical = projectedWorking[nextPageIndex]?.sourcePageIndex ?? nextPageIndex;
          const nextDrag = {
            ...live,
            pointerX: lastPointerRef.current.x,
            pointerY: lastPointerRef.current.y,
            currentPageIndex: nextPageIndex,
            canonicalPageIndex: nextCanonical,
            mergeCandidate: null,
            armedMerge: null,
            armedEdge: null
          };
          activeRef.current = nextDrag;
          geometryCacheRef.current = null;
          setActiveDrag(nextDrag);
          optionsRef.current.onPageChange(nextPageIndex);
          refreshGeometryCache(nextDrag);
          refreshPreview(nextDrag);
          return;
        }
        if (direction === "right") {
          if (live.currentPageIndex + 1 < totalDisplayPages) {
            const nextPageIndex = live.currentPageIndex + 1;
            const nextCanonical = projectedWorking[nextPageIndex]?.sourcePageIndex ?? nextPageIndex;
            const nextDrag = {
              ...live,
              pointerX: lastPointerRef.current.x,
              pointerY: lastPointerRef.current.y,
              currentPageIndex: nextPageIndex,
              canonicalPageIndex: nextCanonical,
              mergeCandidate: null,
              armedMerge: null,
              armedEdge: null
            };
            activeRef.current = nextDrag;
            geometryCacheRef.current = null;
            setActiveDrag(nextDrag);
            optionsRef.current.onPageChange(nextPageIndex);
            refreshGeometryCache(nextDrag);
            refreshPreview(nextDrag);
            return;
          }
          const currentCanonicalPage = baseLayoutRef.current.pages[live.canonicalPageIndex];
          const hasOtherContent = (currentCanonicalPage?.items.some((it) => it.itemId !== live.item.itemId) ?? false) || live.sourceFolderId !== null;
          if (!live.hasTempTrailingPage && hasOtherContent) {
            const nextDisplayIndex = totalDisplayPages;
            const nextCanonicalIndex = baseLayoutRef.current.pages.length;
            const nextDrag = {
              ...live,
              pointerX: lastPointerRef.current.x,
              pointerY: lastPointerRef.current.y,
              currentPageIndex: nextDisplayIndex,
              canonicalPageIndex: nextCanonicalIndex,
              targetCol: 0,
              targetRow: 0,
              mergeCandidate: null,
              armedMerge: null,
              armedEdge: null,
              hasTempTrailingPage: true
            };
            activeRef.current = nextDrag;
            geometryCacheRef.current = null;
            setActiveDrag(nextDrag);
            optionsRef.current.onPageChange(nextDisplayIndex);
            refreshPreview(nextDrag);
          }
        }
      }, EDGE_FLIP_MS);
    },
    [computeWorkingLayout, refreshGeometryCache, refreshPreview]
  );
  const processDragFrame = (0, import_react12.useCallback)(() => {
    moveRafRef.current = null;
    const move = pendingMoveRef.current;
    pendingMoveRef.current = null;
    const active = activeRef.current;
    if (!move || !active) return;
    const { clientX, clientY } = move;
    applyGhostTransform(clientX - active.offsetX, clientY - active.offsetY);
    let cache = geometryCacheRef.current;
    if (!cache || cache.pageIndex !== active.currentPageIndex || cache.hasTempTrailingPage !== active.hasTempTrailingPage || !cache.hasGrid) {
      cache = refreshGeometryCache(active);
    }
    const projectedWorking = cache.projectedWorking;
    const totalDisplayPages = projectedWorking.length;
    const currentCanonicalPage = baseLayoutRef.current.pages[active.canonicalPageIndex];
    const hasOtherContentOnPage = (currentCanonicalPage?.items.some((it) => it.itemId !== active.item.itemId) ?? false) || active.sourceFolderId !== null;
    const canFlipRight = active.currentPageIndex + 1 < totalDisplayPages || !active.hasTempTrailingPage && hasOtherContentOnPage;
    let inEdgeZone = false;
    if (cache.stageWidth > EDGE_ZONE_WIDTH_PX * 3) {
      if (clientX <= cache.stageLeft + EDGE_ZONE_WIDTH_PX && active.currentPageIndex > 0) {
        armEdgeFlip("left");
        inEdgeZone = true;
      } else if (canFlipRight && clientX >= cache.stageRight - EDGE_ZONE_WIDTH_PX) {
        armEdgeFlip("right");
        inEdgeZone = true;
      } else {
        armEdgeFlip(null);
      }
    }
    if (inEdgeZone) {
      const live2 = activeRef.current;
      if (live2 && (live2.mergeCandidate !== null || live2.armedMerge !== null)) {
        const cleaned = {
          ...live2,
          pointerX: clientX,
          pointerY: clientY,
          mergeCandidate: null,
          armedMerge: null
        };
        activeRef.current = cleaned;
        setActiveDrag(cleaned);
      }
      return;
    }
    if (active.item.kind === "app" && active.sourceFolderId === null) {
      const hit = hitTestMergeCandidate(cache.squircleCores, clientX, clientY);
      if (hit) {
        if (mergeCandidateIdRef.current !== hit.itemId) {
          if (mergeTimerRef.current !== null) clearTimeout(mergeTimerRef.current);
          mergeCandidateIdRef.current = hit.itemId;
          const pendingCandidate = {
            ...active,
            pointerX: clientX,
            pointerY: clientY,
            mergeCandidate: { targetId: hit.itemId, targetKind: hit.kind },
            armedMerge: null
          };
          activeRef.current = pendingCandidate;
          setActiveDrag(pendingCandidate);
          previewRef.current = null;
          setPreviewLayout(null);
          const expectedPageIndex = active.currentPageIndex;
          mergeTimerRef.current = setTimeout(() => {
            mergeTimerRef.current = null;
            const cur = activeRef.current;
            if (!cur || mergeCandidateIdRef.current !== hit.itemId || cur.currentPageIndex !== expectedPageIndex) {
              return;
            }
            if (!baseLayoutRef.current.pages[cur.canonicalPageIndex]?.items.some(
              (item) => item.itemId === hit.itemId
            )) {
              return;
            }
            const armed = {
              ...cur,
              pointerX: lastPointerRef.current.x,
              pointerY: lastPointerRef.current.y,
              mergeCandidate: { targetId: hit.itemId, targetKind: hit.kind },
              armedMerge: { targetId: hit.itemId, targetKind: hit.kind }
            };
            activeRef.current = armed;
            setActiveDrag(armed);
            refreshPreview(armed);
          }, MERGE_HOVER_MS);
        }
        return;
      }
    }
    if (mergeTimerRef.current !== null) {
      clearTimeout(mergeTimerRef.current);
      mergeTimerRef.current = null;
    }
    mergeCandidateIdRef.current = null;
    if (active.armedMerge !== null || active.mergeCandidate !== null) {
      const disarmed = {
        ...active,
        pointerX: clientX,
        pointerY: clientY,
        mergeCandidate: null,
        armedMerge: null
      };
      activeRef.current = disarmed;
      setActiveDrag(disarmed);
    }
    const cell = computeCellFromCachedRect(
      cache,
      clientX,
      clientY,
      optionsRef.current.visibleCols,
      optionsRef.current.visibleRows
    );
    if (!cell) return;
    const canonicalTarget = mapDisplayCellToCanonical(
      projectedWorking,
      active.currentPageIndex,
      cell,
      optionsRef.current.visibleCols,
      optionsRef.current.visibleRows,
      optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
      optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS
    );
    const live = activeRef.current;
    if (!live) return;
    if (canonicalTarget.canonicalPageIndex === live.canonicalPageIndex && canonicalTarget.col === live.targetCol && canonicalTarget.row === live.targetRow && previewRef.current !== null) {
      return;
    }
    const nextDrag = {
      ...live,
      pointerX: clientX,
      pointerY: clientY,
      canonicalPageIndex: canonicalTarget.canonicalPageIndex,
      targetCol: canonicalTarget.col,
      targetRow: canonicalTarget.row
    };
    activeRef.current = nextDrag;
    setActiveDrag(nextDrag);
    refreshPreview(nextDrag);
  }, [applyGhostTransform, armEdgeFlip, refreshGeometryCache, refreshPreview]);
  const handlePointerMove = (0, import_react12.useCallback)(
    (event) => {
      lastPointerRef.current = { x: event.clientX, y: event.clientY };
      const pending = pendingRef.current;
      if (pending && event.pointerId === pending.pointerId && !activeRef.current) {
        const dist = Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY);
        if (dist < DRAG_THRESHOLD_PX2) return;
        window.getSelection?.()?.removeAllRanges();
        baseLayoutRef.current = optionsRef.current.layout;
        const projectedBase = projectLayoutForViewport(
          baseLayoutRef.current,
          optionsRef.current.visibleCols,
          optionsRef.current.visibleRows
        );
        const startDisplayPage = Math.max(
          0,
          Math.min(optionsRef.current.activePageIndex, Math.max(0, projectedBase.length - 1))
        );
        const startCanonicalPage = projectedBase[startDisplayPage]?.sourcePageIndex ?? startDisplayPage;
        const started = {
          pointerId: pending.pointerId,
          item: pending.item,
          sourceFolderId: null,
          originPageIndex: pending.originPageIndex,
          currentPageIndex: startDisplayPage,
          canonicalPageIndex: startCanonicalPage,
          targetCol: pending.item.col,
          targetRow: pending.item.row,
          pointerX: event.clientX,
          pointerY: event.clientY,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          ghostWidth: pending.ghostWidth,
          ghostHeight: pending.ghostHeight,
          mergeCandidate: null,
          armedMerge: null,
          armedEdge: null,
          hasTempTrailingPage: false
        };
        pendingRef.current = null;
        activeRef.current = started;
        setActiveDrag(started);
        markSuppressClick();
        refreshGeometryCache(started);
        refreshPreview(started);
        pendingMoveRef.current = { clientX: event.clientX, clientY: event.clientY };
        if (moveRafRef.current === null) {
          moveRafRef.current = requestAnimationFrame(processDragFrame);
        }
        return;
      }
      const active = activeRef.current;
      if (!active || event.pointerId !== active.pointerId) return;
      pendingMoveRef.current = { clientX: event.clientX, clientY: event.clientY };
      if (moveRafRef.current === null) {
        moveRafRef.current = requestAnimationFrame(processDragFrame);
      }
    },
    [markSuppressClick, processDragFrame, refreshGeometryCache, refreshPreview]
  );
  const handlePointerUp = (0, import_react12.useCallback)((event) => {
    if (pendingRef.current && !activeRef.current) {
      if (event && event.pointerId !== pendingRef.current.pointerId) return false;
      pendingRef.current = null;
      return true;
    }
    const active = activeRef.current;
    if (!active) return false;
    if (event && event.pointerId !== active.pointerId) return false;
    clearTimers();
    geometryCacheRef.current = null;
    const base = baseLayoutRef.current;
    const working = computeWorkingLayout(base, active.hasTempTrailingPage);
    let committed;
    const mergeTargetStillOnPage = active.armedMerge !== null && (baseLayoutRef.current.pages[active.canonicalPageIndex]?.items.some(
      (item) => item.itemId === active.armedMerge?.targetId
    ) ?? false);
    if (active.armedMerge !== null && mergeTargetStillOnPage && active.item.kind === "app") {
      committed = active.armedMerge.targetKind === "app" ? mergeAppsIntoFolder(
        base,
        active.item.itemId,
        active.armedMerge.targetId,
        optionsRef.current.defaultFolderTitle
      ) : addAppToFolder(base, active.item.itemId, active.armedMerge.targetId);
    } else if (active.mergeCandidate !== null) {
      committed = base;
    } else if (active.sourceFolderId !== null) {
      committed = extractAppFromFolder(
        working,
        active.sourceFolderId,
        active.item.itemId,
        {
          pageIndex: active.canonicalPageIndex,
          col: active.targetCol,
          row: active.targetRow
        },
        optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
        optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS
      );
    } else {
      committed = previewRef.current ?? computeDragPreview(
        working,
        active.item,
        active.canonicalPageIndex,
        active.targetCol,
        active.targetRow,
        optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
        optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS
      );
    }
    const pruned = pruneEmptyTrailingPages(committed);
    const clampedPage = Math.max(0, Math.min(active.canonicalPageIndex, pruned.pages.length - 1));
    const wasMerged = active.armedMerge !== null && mergeTargetStillOnPage && active.item.kind === "app";
    const fromX = lastPointerRef.current.x - active.offsetX;
    const fromY = lastPointerRef.current.y - active.offsetY;
    const settledItem = active.item;
    const settledWidth = active.ghostWidth;
    const settledHeight = active.ghostHeight;
    const targetDisplayPage = active.currentPageIndex;
    activeRef.current = null;
    previewRef.current = null;
    setActiveDrag(null);
    setPreviewLayout(null);
    optionsRef.current.onCommitLayout(pruned, clampedPage);
    if (!wasMerged && !prefersReducedMotion()) {
      clearSettle();
      setSettlingGhost({
        item: settledItem,
        ghostWidth: settledWidth,
        ghostHeight: settledHeight,
        fromX,
        fromY,
        toX: fromX,
        toY: fromY,
        settling: false
      });
      settleRafRef.current = requestAnimationFrame(() => {
        settleRafRef.current = null;
        const gridEl = optionsRef.current.getActiveGridElement(targetDisplayPage);
        const escapedId = CSS.escape(settledItem.itemId);
        const landedNode = gridEl?.querySelector(`[data-lp-item-id="${escapedId}"]`) ?? document.querySelector(`[data-lp-item-id="${escapedId}"]`);
        const rect = landedNode?.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) {
          setSettlingGhost(null);
          return;
        }
        const targetX = rect.left;
        const targetY = rect.top;
        setSettlingGhost(
          (prev) => prev && prev.item.itemId === settledItem.itemId ? {
            ...prev,
            toX: targetX,
            toY: targetY,
            settling: true
          } : prev
        );
        settleTimerRef.current = setTimeout(() => {
          settleTimerRef.current = null;
          setSettlingGhost(null);
        }, GHOST_SETTLE_DURATION_MS + 20);
      });
    }
    scheduleSuppressClickExpiry();
    return true;
  }, [clearSettle, clearTimers, computeWorkingLayout, scheduleSuppressClickExpiry]);
  const bindWindowListeners = (0, import_react12.useCallback)(() => {
    const onMove = (event) => {
      handlePointerMove(event);
    };
    const onUp = (event) => {
      if (handlePointerUp(event)) cleanup();
    };
    const onCancel = (event) => {
      const owner = activeRef.current?.pointerId ?? pendingRef.current?.pointerId;
      if (owner !== void 0 && event.pointerId !== owner) return;
      resetAllDragState(true);
      cleanup();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        resetAllDragState(true);
        cleanup();
      }
    };
    const onBlur = () => {
      resetAllDragState(true);
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onBlur);
      activeCleanupRef.current = null;
    };
    activeCleanupRef.current?.();
    activeCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", onBlur);
    return cleanup;
  }, [handlePointerMove, handlePointerUp, resetAllDragState]);
  (0, import_react12.useEffect)(() => {
    if (options.disabled && (activeRef.current || pendingRef.current)) {
      cancelDrag();
    }
  }, [options.disabled, cancelDrag]);
  (0, import_react12.useEffect)(() => {
    return () => {
      activeCleanupRef.current?.();
      clearTimers();
      clearSettle();
      geometryCacheRef.current = null;
      clickSuppression.reset();
    };
  }, [clearSettle, clearTimers, clickSuppression]);
  const onItemPointerDown = (0, import_react12.useCallback)(
    (event, item, pageIndex) => {
      if (optionsRef.current.disabled) return;
      if (event.button !== 0) return;
      if (activeRef.current || pendingRef.current) return;
      if (item.kind === "widget" && isInteractiveWidgetControl(event.target)) return;
      clearSettle();
      resetClickSuppression();
      const rect = event.currentTarget.getBoundingClientRect();
      pendingRef.current = {
        pointerId: event.pointerId,
        item,
        originPageIndex: pageIndex,
        startX: event.clientX,
        startY: event.clientY,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        ghostWidth: Math.max(72, Math.round(rect.width)),
        ghostHeight: Math.max(72, Math.round(rect.height))
      };
      bindWindowListeners();
    },
    [bindWindowListeners, clearSettle, resetClickSuppression]
  );
  const startExtractedAppDrag = (0, import_react12.useCallback)(
    (args) => {
      clearSettle();
      resetClickSuppression();
      lastPointerRef.current = { x: args.clientX, y: args.clientY };
      baseLayoutRef.current = optionsRef.current.layout;
      const ghostWidth = args.ghostWidth ?? 96;
      const ghostHeight = args.ghostHeight ?? 100;
      const offsetX = args.offsetX ?? ghostWidth / 2;
      const offsetY = args.offsetY ?? ghostHeight / 2;
      const item = {
        kind: "app",
        itemId: args.appId,
        col: 0,
        row: 0
      };
      const projectedBase = projectLayoutForViewport(
        baseLayoutRef.current,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows
      );
      const startDisplayPage = Math.max(
        0,
        Math.min(args.originPageIndex, Math.max(0, projectedBase.length - 1))
      );
      const gridEl = optionsRef.current.getActiveGridElement(startDisplayPage);
      const cell = computeCellFromPoint(
        gridEl,
        args.clientX,
        args.clientY,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows
      ) ?? { col: 0, row: 0 };
      const canonicalTarget = mapDisplayCellToCanonical(
        projectedBase,
        startDisplayPage,
        cell,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows,
        optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
        optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS
      );
      const started = {
        pointerId: args.pointerId,
        item,
        sourceFolderId: args.sourceFolderId,
        originPageIndex: startDisplayPage,
        currentPageIndex: startDisplayPage,
        canonicalPageIndex: canonicalTarget.canonicalPageIndex,
        targetCol: canonicalTarget.col,
        targetRow: canonicalTarget.row,
        pointerX: args.clientX,
        pointerY: args.clientY,
        offsetX,
        offsetY,
        ghostWidth,
        ghostHeight,
        mergeCandidate: null,
        armedMerge: null,
        armedEdge: null,
        hasTempTrailingPage: false
      };
      pendingRef.current = null;
      activeRef.current = started;
      setActiveDrag(started);
      markSuppressClick();
      refreshGeometryCache(started);
      refreshPreview(started);
      pendingMoveRef.current = { clientX: args.clientX, clientY: args.clientY };
      if (moveRafRef.current === null) {
        moveRafRef.current = requestAnimationFrame(processDragFrame);
      }
      bindWindowListeners();
    },
    [
      bindWindowListeners,
      clearSettle,
      markSuppressClick,
      processDragFrame,
      refreshGeometryCache,
      refreshPreview,
      resetClickSuppression
    ]
  );
  return {
    activeDrag,
    settlingGhost,
    displayLayout: previewLayout ?? options.layout,
    ghostRef,
    onItemPointerDown,
    startExtractedAppDrag,
    shouldSuppressClick,
    cancelDrag
  };
}

// src/client/desktop/MyDesktopView.tsx
var import_jsx_runtime9 = require("react/jsx-runtime");
var WHEEL_COOLDOWN_MS = 420;
var WHEEL_MIN_DELTA_X = 28;
function isEditableElement(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return el.isContentEditable;
}
function findIconTileOpener(itemId, point) {
  if (typeof document === "undefined") return null;
  const hit = document.elementFromPoint(point.clientX, point.clientY);
  const hitTile = hit instanceof Element ? hit.closest("[data-lp-item-id]") : null;
  if (hitTile?.dataset.lpItemId === itemId) return hitTile;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.dataset.lpItemId === itemId) return active;
  for (const tile of document.querySelectorAll("[data-lp-item-id]")) {
    if (tile.dataset.lpItemId === itemId && tile.getClientRects().length > 0) return tile;
  }
  return null;
}
function ToolbarPlusIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("svg", { width: "18", height: "18", viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
      "path",
      {
        d: "M10.25 3.25H5.5A2.25 2.25 0 0 0 3.25 5.5v9a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25V9.75",
        stroke: "currentColor",
        strokeWidth: "1.35",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
      "path",
      {
        d: "M15 2.75v4.5M12.75 5h4.5",
        stroke: "currentColor",
        strokeWidth: "1.35",
        strokeLinecap: "round"
      }
    )
  ] });
}
function ToolbarManageIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("svg", { width: "18", height: "18", viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("rect", { x: "3.25", y: "4.5", width: "3.5", height: "3.5", rx: "1", stroke: "currentColor", strokeWidth: "1.35" }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("path", { d: "M9.5 6.25h7.25", stroke: "currentColor", strokeWidth: "1.35", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("rect", { x: "3.25", y: "12", width: "3.5", height: "3.5", rx: "1", stroke: "currentColor", strokeWidth: "1.35" }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("path", { d: "M9.5 13.75h7.25", stroke: "currentColor", strokeWidth: "1.35", strokeLinecap: "round" })
  ] });
}
function ToolbarEditIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("svg", { width: "18", height: "18", viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
      "path",
      {
        d: "M13.5 3.75a1.85 1.85 0 0 1 2.62 2.62L8.4 14.1l-3.65.9.9-3.65 7.85-7.6Z",
        stroke: "currentColor",
        strokeWidth: "1.35",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("path", { d: "M11.8 5.45 14.42 8.07", stroke: "currentColor", strokeWidth: "1.35", strokeLinecap: "round" })
  ] });
}
function ToolbarSettingsIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("svg", { width: "18", height: "18", viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("path", { d: "M3.25 6.5h3.5M10.75 6.5h6", stroke: "currentColor", strokeWidth: "1.35", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("circle", { cx: "8.75", cy: "6.5", r: "2", stroke: "currentColor", strokeWidth: "1.35" }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("path", { d: "M3.25 13.5h6.5M13.75 13.5h3", stroke: "currentColor", strokeWidth: "1.35", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("circle", { cx: "11.75", cy: "13.5", r: "2", stroke: "currentColor", strokeWidth: "1.35" })
  ] });
}
var DesktopDock = (0, import_react13.memo)(function DesktopDockInner({
  showDock,
  showSpotlight,
  pageCount,
  projectedPages,
  safePageIndex,
  colorScheme,
  glassStyle,
  spotlightExpanded,
  spotlightInitialMode,
  isDesktopActive,
  discoveredApps,
  iconOverrides,
  localeId,
  t,
  goToDisplayPage,
  onSpotlightExpandedChange,
  onActivateApp,
  renderSpotlight
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
    "footer",
    {
      className: "dsh-lp-footer",
      "data-empty": !showDock && !showSpotlight ? "true" : void 0,
      children: [
        showDock && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          "div",
          {
            className: "dsh-lp-page-dots-slot",
            "aria-hidden": pageCount <= 1 ? "true" : void 0,
            children: pageCount > 1 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
              "div",
              {
                className: "dsh-lp-page-dots",
                role: "tablist",
                "aria-label": t("desktop.page.dotsAria"),
                children: projectedPages.map((projectedPage, index) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                  "button",
                  {
                    type: "button",
                    role: "tab",
                    className: "dsh-lp-page-dot",
                    "aria-selected": index === safePageIndex,
                    "aria-controls": `dsh-lp-page-${projectedPage.key}`,
                    tabIndex: index === safePageIndex ? 0 : -1,
                    "aria-label": t("desktop.page.label", { n: index + 1 }),
                    onClick: () => {
                      goToDisplayPage(index);
                    }
                  },
                  projectedPage.key
                ))
              }
            )
          }
        ),
        showSpotlight && renderSpotlight && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-lp-spotlight-slot", children: renderSpotlight({
          colorScheme,
          glassStyle,
          expanded: spotlightExpanded,
          initialMode: spotlightInitialMode,
          onExpandedChange: onSpotlightExpandedChange,
          isDesktopActive,
          discoveredApps,
          iconOverrides,
          onActivateApp,
          localeId
        }) })
      ]
    }
  );
});
function MyDesktopView({
  ctx,
  store,
  pluginManagerBridge,
  t: slotT,
  useTheme,
  usePanelInfo,
  renderFactorySlot,
  renderWidgetItem,
  resolveWidgetTitle,
  renderSpotlight,
  renderWidgetGallery,
  renderSettingsDrawer,
  renderDesktopManager,
  widgetGalleryOpen: controlledGalleryOpen,
  onOpenWidgetGallery,
  settingsDrawerOpen: controlledSettingsOpen,
  onOpenSettings,
  managerOpen: controlledManagerOpen,
  onOpenManager
}) {
  const state = useMyDesktopStore(store);
  const { isZh, localeId, t } = useMyDesktopLocale(ctx.locale, slotT);
  const {
    apps: discoveredApps,
    loadingBundles,
    bundlesSettled
  } = useDiscoveredApps(ctx, pluginManagerBridge);
  const glassStyle = state.preferences.appearance.glassStyle;
  const autoHideToolbar = state.preferences.appearance.autoHideToolbar;
  const showDock = state.preferences.dock.showDock;
  const showSpotlight = state.preferences.dock.showSpotlight;
  const themeColorScheme = useTheme?.((snap) => snap.active.colorScheme);
  const colorScheme = themeColorScheme ?? ctx.theme?.getTheme().active.colorScheme ?? "light";
  const activePanelId = usePanelInfo?.((info) => info.activePanelId);
  const isDesktopActive = activePanelId === void 0 || activePanelId === MY_DESKTOP_PANEL_ID;
  const [uncontrolledGalleryOpen, setUncontrolledGalleryOpen] = (0, import_react13.useState)(false);
  const [uncontrolledSettingsOpen, setUncontrolledSettingsOpen] = (0, import_react13.useState)(false);
  const [uncontrolledManagerOpen, setUncontrolledManagerOpen] = (0, import_react13.useState)(false);
  const [spotlightExpanded, setSpotlightExpanded] = (0, import_react13.useState)(false);
  const [spotlightInitialMode, setSpotlightInitialMode] = (0, import_react13.useState)("chat");
  (0, import_react13.useEffect)(() => {
    if (!showSpotlight && spotlightExpanded) {
      setSpotlightExpanded(false);
    }
  }, [showSpotlight, spotlightExpanded]);
  const galleryOpen = controlledGalleryOpen ?? uncontrolledGalleryOpen;
  const settingsOpen = controlledSettingsOpen ?? uncontrolledSettingsOpen;
  const managerOpen = controlledManagerOpen ?? uncontrolledManagerOpen;
  const setGalleryOpen = (0, import_react13.useCallback)(
    (open) => {
      if (onOpenWidgetGallery) onOpenWidgetGallery(open);
      else setUncontrolledGalleryOpen(open);
    },
    [onOpenWidgetGallery]
  );
  const setSettingsOpen = (0, import_react13.useCallback)(
    (open) => {
      if (onOpenSettings) onOpenSettings(open);
      else setUncontrolledSettingsOpen(open);
    },
    [onOpenSettings]
  );
  const setManagerOpen = (0, import_react13.useCallback)(
    (open) => {
      if (onOpenManager) onOpenManager(open);
      else setUncontrolledManagerOpen(open);
    },
    [onOpenManager]
  );
  const [editMode, setEditMode] = (0, import_react13.useState)(false);
  const [openFolderState, setOpenFolderState] = (0, import_react13.useState)(null);
  const [contextMenu, setContextMenu] = (0, import_react13.useState)(null);
  const closeContextMenu = (0, import_react13.useCallback)(() => {
    setContextMenu(null);
  }, []);
  const [customizingAppId, setCustomizingAppId] = (0, import_react13.useState)(null);
  const customizeReturnFocusRef = (0, import_react13.useRef)(null);
  const [wallpaperLoadState, setWallpaperLoadState] = (0, import_react13.useState)("idle");
  const [wallpaperAnalysis, setWallpaperAnalysis] = (0, import_react13.useState)(null);
  const rootRef = (0, import_react13.useRef)(null);
  const stageRef = (0, import_react13.useRef)(null);
  const gridRefs = (0, import_react13.useRef)(/* @__PURE__ */ new Map());
  const lastWheelFlipRef = (0, import_react13.useRef)(0);
  const blankPressTimerRef = (0, import_react13.useRef)(null);
  const blankPressOriginRef = (0, import_react13.useRef)(null);
  const suppressBlankClickRef = (0, import_react13.useRef)(false);
  const suppressBlankResetTimerRef = (0, import_react13.useRef)(null);
  const canonicalRows = getCanonicalGridRows(state.maxColumns);
  const [gridDims, setGridDims] = (0, import_react13.useState)({
    cols: state.maxColumns,
    rows: canonicalRows
  });
  const [displayPageIndex, setDisplayPageIndex] = (0, import_react13.useState)(state.activePageIndex);
  (0, import_react13.useEffect)(() => {
    const rootEl = rootRef.current;
    const stageEl = stageRef.current;
    if (!rootEl || typeof ResizeObserver === "undefined") return;
    let raf = null;
    let disposed = false;
    const measure = () => {
      const width = rootEl.getBoundingClientRect().width;
      if (width <= 0) return;
      const stageHeight = stageEl?.getBoundingClientRect().height;
      const next = getGridDimensions(
        width,
        stageHeight && stageHeight > 0 ? stageHeight : void 0,
        state.maxColumns
      );
      setGridDims(
        (prev) => prev.cols === next.cols && prev.rows === next.rows ? prev : next
      );
    };
    measure();
    const observer = new ResizeObserver(() => {
      if (disposed) return;
      raf ??= requestAnimationFrame(() => {
        raf = null;
        measure();
      });
    });
    observer.observe(rootEl);
    if (stageEl) observer.observe(stageEl);
    return () => {
      disposed = true;
      observer.disconnect();
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [state.maxColumns]);
  (0, import_react13.useEffect)(() => {
    store.reconcileWithApps(discoveredApps, {
      // Never prune saved Class B/C entries until a real `listBundles` response
      // succeeded; absent, pending, denied, or failed discovery preserves layout.
      allowPruneAndPersist: state.hydrated && bundlesSettled
    });
  }, [store, discoveredApps, state.hydrated, bundlesSettled, state.visibility]);
  const prevSaveErrorRef = (0, import_react13.useRef)(false);
  (0, import_react13.useEffect)(() => {
    if (state.saveError && !prevSaveErrorRef.current) {
      store.showToast({ text: t("toast.saveFailed"), tone: "danger" });
    }
    prevSaveErrorRef.current = state.saveError;
  }, [state.saveError, store, t]);
  const appsById = (0, import_react13.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    for (const app of discoveredApps) {
      map.set(app.itemId, app);
    }
    return map;
  }, [discoveredApps]);
  const setGridElementRef = (0, import_react13.useCallback)(
    (pageIndex, el) => {
      if (el) gridRefs.current.set(pageIndex, el);
      else gridRefs.current.delete(pageIndex);
    },
    []
  );
  const getActiveGridElement = (0, import_react13.useCallback)(
    (pageIndex) => gridRefs.current.get(pageIndex) ?? null,
    []
  );
  const handleWallpaperStateChange = (0, import_react13.useCallback)(
    (loadState) => {
      setWallpaperLoadState(loadState);
      if (loadState === "missing") {
        store.setWallpaperMissing(true);
      } else if (loadState === "loaded") {
        store.setWallpaperMissing(false);
      }
    },
    [store]
  );
  const overlayActive = openFolderState !== null || contextMenu !== null || customizingAppId !== null || galleryOpen || settingsOpen || managerOpen || spotlightExpanded;
  const baseProjectedPages = (0, import_react13.useMemo)(
    () => projectLayoutForViewport(state.layout, gridDims.cols, gridDims.rows),
    [state.layout, gridDims.cols, gridDims.rows]
  );
  const goToDisplayPage = (0, import_react13.useCallback)(
    (nextDisplayIdx) => {
      const clamped = Math.max(0, Math.min(nextDisplayIdx, Math.max(0, baseProjectedPages.length - 1)));
      setDisplayPageIndex(clamped);
      const sourceIdx = baseProjectedPages[clamped]?.sourcePageIndex;
      if (sourceIdx !== void 0 && sourceIdx !== state.activePageIndex) {
        store.setActivePageIndex(sourceIdx);
      }
    },
    [baseProjectedPages, state.activePageIndex, store]
  );
  const drag = useDesktopDrag({
    layout: state.layout,
    activePageIndex: displayPageIndex,
    visibleCols: gridDims.cols,
    visibleRows: gridDims.rows,
    canonicalCols: state.maxColumns,
    canonicalRows,
    stageRef,
    getActiveGridElement,
    defaultFolderTitle: t("folder.defaultTitle"),
    disabled: overlayActive,
    onPageChange: (nextDisplayIdx) => {
      setDisplayPageIndex(nextDisplayIdx);
      const sourceIdx = baseProjectedPages[nextDisplayIdx]?.sourcePageIndex;
      if (sourceIdx !== void 0) {
        store.setActivePageIndex(sourceIdx);
      }
    },
    onCommitLayout: (nextLayout, nextCanonicalPageIndex) => {
      store.setLayout(nextLayout, nextCanonicalPageIndex);
    }
  });
  const projectedPages = (0, import_react13.useMemo)(
    () => projectLayoutForViewport(drag.displayLayout, gridDims.cols, gridDims.rows),
    [drag.displayLayout, gridDims.cols, gridDims.rows]
  );
  (0, import_react13.useEffect)(() => {
    if (drag.activeDrag !== null) return;
    const currentSlice = baseProjectedPages[displayPageIndex];
    if (currentSlice && currentSlice.sourcePageIndex === state.activePageIndex) {
      return;
    }
    const matchingIdx = baseProjectedPages.findIndex(
      (slice) => slice.sourcePageIndex === state.activePageIndex
    );
    const nextIdx = matchingIdx >= 0 ? matchingIdx : Math.max(0, Math.min(displayPageIndex, Math.max(0, baseProjectedPages.length - 1)));
    if (nextIdx !== displayPageIndex) {
      setDisplayPageIndex(nextIdx);
    }
  }, [baseProjectedPages, displayPageIndex, drag.activeDrag, state.activePageIndex]);
  const pageCount = projectedPages.length;
  const requestedPageIndex = drag.activeDrag?.currentPageIndex ?? displayPageIndex;
  const safePageIndex = Math.max(0, Math.min(requestedPageIndex, Math.max(0, pageCount - 1)));
  const activeCanonicalPageIndex = projectedPages[safePageIndex]?.sourcePageIndex ?? state.activePageIndex;
  const [isCarouselSliding, setIsCarouselSliding] = (0, import_react13.useState)(false);
  const prevSafePageIndexRef = (0, import_react13.useRef)(safePageIndex);
  const slideEndTimerRef = (0, import_react13.useRef)(null);
  const clearSlideEndTimer = (0, import_react13.useCallback)(() => {
    if (slideEndTimerRef.current !== null) {
      clearTimeout(slideEndTimerRef.current);
      slideEndTimerRef.current = null;
    }
  }, []);
  (0, import_react13.useEffect)(() => {
    if (prevSafePageIndexRef.current !== safePageIndex) {
      prevSafePageIndexRef.current = safePageIndex;
      setIsCarouselSliding(true);
      clearSlideEndTimer();
      slideEndTimerRef.current = setTimeout(() => {
        slideEndTimerRef.current = null;
        setIsCarouselSliding(false);
      }, 460);
    }
  }, [safePageIndex, clearSlideEndTimer]);
  (0, import_react13.useEffect)(() => clearSlideEndTimer, [clearSlideEndTimer]);
  const handleCarouselTransitionEnd = (0, import_react13.useCallback)(
    (event) => {
      if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
      clearSlideEndTimer();
      setIsCarouselSliding(false);
    },
    [clearSlideEndTimer]
  );
  const handleSpotlightExpandedChange = (0, import_react13.useCallback)(
    (expanded) => {
      if (expanded) {
        setGalleryOpen(false);
        setSettingsOpen(false);
        setManagerOpen(false);
        setOpenFolderState(null);
        setContextMenu(null);
      } else {
        setSpotlightInitialMode("chat");
      }
      setSpotlightExpanded(expanded);
    },
    [setGalleryOpen, setSettingsOpen, setManagerOpen]
  );
  const clearBlankLongPress = (0, import_react13.useCallback)(() => {
    if (blankPressTimerRef.current !== null) {
      clearTimeout(blankPressTimerRef.current);
      blankPressTimerRef.current = null;
    }
    blankPressOriginRef.current = null;
  }, []);
  (0, import_react13.useEffect)(() => {
    return () => {
      clearBlankLongPress();
      if (suppressBlankResetTimerRef.current !== null) {
        clearTimeout(suppressBlankResetTimerRef.current);
        suppressBlankResetTimerRef.current = null;
      }
    };
  }, [clearBlankLongPress]);
  (0, import_react13.useEffect)(() => {
    if (!isDesktopActive || overlayActive || contextMenu !== null || drag.activeDrag !== null) {
      return;
    }
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (isEditableElement(document.activeElement)) return;
      if (event.key === "Escape" && editMode) {
        event.preventDefault();
        setEditMode(false);
        return;
      }
      const isSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
      const isCmdK = (event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
      if (showSpotlight && renderSpotlight && (isSlash || isCmdK)) {
        event.preventDefault();
        setEditMode(false);
        setSpotlightInitialMode(isCmdK ? "search" : "chat");
        setSpotlightExpanded(true);
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.key === "ArrowLeft" && safePageIndex > 0) {
        event.preventDefault();
        goToDisplayPage(safePageIndex - 1);
      } else if (event.key === "ArrowRight" && safePageIndex < pageCount - 1) {
        event.preventDefault();
        goToDisplayPage(safePageIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    isDesktopActive,
    overlayActive,
    contextMenu,
    drag.activeDrag,
    editMode,
    showSpotlight,
    renderSpotlight,
    safePageIndex,
    pageCount,
    goToDisplayPage
  ]);
  const handleWheel = (0, import_react13.useCallback)(
    (event) => {
      if (overlayActive || drag.activeDrag !== null || pageCount <= 1) return;
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      if (absX < WHEEL_MIN_DELTA_X || absX <= absY * 1.25) return;
      const now = Date.now();
      if (now - lastWheelFlipRef.current < WHEEL_COOLDOWN_MS) return;
      if (event.deltaX > 0 && safePageIndex < pageCount - 1) {
        lastWheelFlipRef.current = now;
        goToDisplayPage(safePageIndex + 1);
      } else if (event.deltaX < 0 && safePageIndex > 0) {
        lastWheelFlipRef.current = now;
        goToDisplayPage(safePageIndex - 1);
      }
    },
    [overlayActive, drag.activeDrag, pageCount, safePageIndex, goToDisplayPage]
  );
  const openAppTarget = (0, import_react13.useCallback)(
    (app) => {
      if (app.category === "A" && app.panelId) {
        ctx.layout.selectPanel(app.panelId);
        return;
      }
      if (app.packageName) {
        ctx.get("pluginNavigation")?.openBundle(app.packageName);
        return;
      }
      if (app.settingsSectionId) {
        ctx.get("pluginNavigation")?.openItem(app.settingsSectionId);
      }
    },
    [ctx]
  );
  const handleActivateApp = (0, import_react13.useCallback)(
    (app) => {
      if (!shouldActivateAppInMode(editMode, drag.shouldSuppressClick())) return;
      openAppTarget(app);
    },
    [drag, editMode, openAppTarget]
  );
  const handleQuickHideApp = (0, import_react13.useCallback)(
    (app) => {
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides);
      store.hideApp(
        app.itemId,
        t("toast.undo"),
        t("toast.appHidden", { name: displayTitle }),
        { defaultVisible: app.defaultVisible }
      );
    },
    [state.iconOverrides, store, t]
  );
  const handleOpenFolder = (0, import_react13.useCallback)(
    (folder, originPoint) => {
      if (drag.shouldSuppressClick()) return;
      setContextMenu(null);
      setOpenFolderState({
        folderId: folder.itemId,
        autoFocusRename: false,
        originPoint: originPoint ?? null
      });
    },
    [drag]
  );
  const openAppContextMenu = (0, import_react13.useCallback)(
    (point, app, folderId) => {
      drag.cancelDrag();
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides);
      const returnFocusTarget = findIconTileOpener(app.itemId, point);
      const items = [];
      if (app.category === "A" && app.panelId) {
        items.push({
          kind: "action",
          id: "open-app",
          label: t("menu.openApp"),
          onSelect: () => {
            setOpenFolderState(null);
            ctx.layout.selectPanel(app.panelId ?? null);
          }
        });
      }
      if (app.packageName) {
        items.push({
          kind: "action",
          id: "open-settings",
          label: t("menu.openSettings"),
          onSelect: () => {
            setOpenFolderState(null);
            ctx.get("pluginNavigation")?.openBundle(app.packageName);
          }
        });
      } else if (app.settingsSectionId) {
        items.push({
          kind: "action",
          id: "open-settings",
          label: t("menu.openSettings"),
          onSelect: () => {
            setOpenFolderState(null);
            ctx.get("pluginNavigation")?.openItem(app.settingsSectionId);
          }
        });
      }
      const layout = store.getSnapshot().layout;
      const location = findItemLocation(layout, app.itemId);
      if (!folderId && location && location.item.kind === "app") {
        const siblings = layout.pages[location.pageIndex]?.items ?? [];
        const prev = location.itemIndex > 0 ? siblings[location.itemIndex - 1] : void 0;
        const next = location.itemIndex < siblings.length - 1 ? siblings[location.itemIndex + 1] : void 0;
        if (prev) {
          items.push({
            kind: "action",
            id: "move-earlier",
            label: t("menu.moveEarlier"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  prev.col,
                  prev.row,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
        if (next) {
          items.push({
            kind: "action",
            id: "move-later",
            label: t("menu.moveLater"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  next.col,
                  next.row,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
        if (location.pageIndex > 0) {
          items.push({
            kind: "action",
            id: "move-prev-page",
            label: t("menu.movePrevPage"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => moveItemAcrossPages(
                  cur,
                  app.itemId,
                  location.pageIndex - 1,
                  void 0,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
        if (location.pageIndex < layout.pages.length - 1) {
          items.push({
            kind: "action",
            id: "move-next-page",
            label: t("menu.moveNextPage"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => moveItemAcrossPages(
                  cur,
                  app.itemId,
                  location.pageIndex + 1,
                  void 0,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
        const folders = layout.pages.flatMap((page) => page.items).filter(
          (item) => item.kind === "folder" && !item.children.includes(app.itemId)
        );
        for (const folder of folders.slice(0, 3)) {
          items.push({
            kind: "action",
            id: `move-into-folder:${folder.itemId}`,
            label: t("menu.moveIntoFolder", { name: folder.title }),
            onSelect: () => {
              store.updateLayout((cur) => addAppToFolder(cur, app.itemId, folder.itemId));
            }
          });
        }
      }
      items.push({
        kind: "action",
        id: "customize",
        label: t("menu.customizeIcon"),
        onSelect: () => {
          customizeReturnFocusRef.current = returnFocusTarget;
          setCustomizingAppId(app.itemId);
        }
      });
      if (folderId) {
        items.push({
          kind: "action",
          id: "remove-from-folder",
          label: t("menu.removeFromFolder"),
          onSelect: () => {
            store.updateLayout((cur) => extractAppFromFolder(cur, folderId, app.itemId));
          }
        });
      }
      items.push({ kind: "separator", id: "sep-danger" });
      items.push({
        kind: "action",
        id: "hide-app",
        label: t("menu.hideApp"),
        danger: true,
        onSelect: () => {
          store.hideApp(
            app.itemId,
            t("toast.undo"),
            t("toast.appHidden", { name: displayTitle }),
            { defaultVisible: app.defaultVisible }
          );
        }
      });
      setContextMenu({
        x: point.clientX,
        y: point.clientY,
        ariaLabel: displayTitle,
        items
      });
    },
    [ctx, drag, state.iconOverrides, store, t]
  );
  const openFolderContextMenu = (0, import_react13.useCallback)(
    (point, folder) => {
      drag.cancelDrag();
      const items = [
        {
          kind: "action",
          id: "open-folder",
          label: t("menu.openFolder"),
          onSelect: () => {
            setOpenFolderState({
              folderId: folder.itemId,
              autoFocusRename: false,
              originPoint: { x: point.clientX, y: point.clientY }
            });
          }
        },
        {
          kind: "action",
          id: "rename-folder",
          label: t("menu.renameFolder"),
          onSelect: () => {
            setOpenFolderState({
              folderId: folder.itemId,
              autoFocusRename: true,
              originPoint: { x: point.clientX, y: point.clientY }
            });
          }
        }
      ];
      const layout = store.getSnapshot().layout;
      const location = findItemLocation(layout, folder.itemId);
      if (location) {
        const siblings = layout.pages[location.pageIndex]?.items ?? [];
        const prev = location.itemIndex > 0 ? siblings[location.itemIndex - 1] : void 0;
        const next = location.itemIndex < siblings.length - 1 ? siblings[location.itemIndex + 1] : void 0;
        if (prev) {
          items.push({
            kind: "action",
            id: "move-earlier",
            label: t("menu.moveEarlier"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  prev.col,
                  prev.row,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
        if (next) {
          items.push({
            kind: "action",
            id: "move-later",
            label: t("menu.moveLater"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  next.col,
                  next.row,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
        if (location.pageIndex > 0) {
          items.push({
            kind: "action",
            id: "move-prev-page",
            label: t("menu.movePrevPage"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => moveItemAcrossPages(
                  cur,
                  folder.itemId,
                  location.pageIndex - 1,
                  void 0,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
        if (location.pageIndex < layout.pages.length - 1) {
          items.push({
            kind: "action",
            id: "move-next-page",
            label: t("menu.moveNextPage"),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns;
              store.updateLayout(
                (cur) => moveItemAcrossPages(
                  cur,
                  folder.itemId,
                  location.pageIndex + 1,
                  void 0,
                  maxCols,
                  getCanonicalGridRows(maxCols)
                )
              );
            }
          });
        }
      }
      setContextMenu({
        x: point.clientX,
        y: point.clientY,
        ariaLabel: folder.title,
        items
      });
    },
    [drag, store, t]
  );
  const handleResizeWidget = (0, import_react13.useCallback)(
    (itemId, newSize) => {
      store.resizeWidget(itemId, newSize);
    },
    [store]
  );
  const handleRemoveWidget = (0, import_react13.useCallback)(
    (itemId, displayName) => {
      store.removeWidget(
        itemId,
        t("toast.undo"),
        t("toast.widgetRemoved", { name: displayName })
      );
    },
    [store, t]
  );
  const openFolderLocated = (0, import_react13.useMemo)(() => {
    if (!openFolderState) return null;
    const loc = findItemLocation(state.layout, openFolderState.folderId);
    if (!loc || loc.item.kind !== "folder") return null;
    return { folder: loc.item, pageIndex: loc.pageIndex };
  }, [openFolderState, state.layout]);
  (0, import_react13.useEffect)(() => {
    if (openFolderState && !openFolderLocated) {
      setOpenFolderState(null);
    }
  }, [openFolderState, openFolderLocated]);
  const customizingApp = customizingAppId ? appsById.get(customizingAppId) ?? null : null;
  (0, import_react13.useEffect)(() => {
    if (customizingAppId !== null && customizingApp === null) {
      setCustomizingAppId(null);
    }
  }, [customizingAppId, customizingApp]);
  const effectiveBackground = (0, import_react13.useMemo)(
    () => resolveEffectiveBackground(state.background, state.preferences, colorScheme),
    [state.background, state.preferences, colorScheme]
  );
  const useWallpaperLightText = shouldUseLightForegroundOverImage(
    effectiveBackground,
    wallpaperLoadState === "loaded"
  );
  const isDesktopEmpty = drag.displayLayout.pages.length === 1 && (drag.displayLayout.pages[0]?.items.length ?? 0) === 0 && !loadingBundles;
  const toggleGallery = () => {
    const next = !galleryOpen;
    setSettingsOpen(false);
    setManagerOpen(false);
    setSpotlightExpanded(false);
    setGalleryOpen(next);
  };
  const toggleManager = () => {
    const next = !managerOpen;
    setGalleryOpen(false);
    setSettingsOpen(false);
    setSpotlightExpanded(false);
    setEditMode(false);
    setManagerOpen(next);
  };
  const toggleSettings = () => {
    const next = !settingsOpen;
    setGalleryOpen(false);
    setManagerOpen(false);
    setSpotlightExpanded(false);
    setEditMode(false);
    setSettingsOpen(next);
  };
  const toggleEditMode = () => {
    setGalleryOpen(false);
    setManagerOpen(false);
    setSettingsOpen(false);
    setSpotlightExpanded(false);
    setContextMenu(null);
    setEditMode((prev) => !prev);
  };
  const handleStagePointerDown = (0, import_react13.useCallback)(
    (event) => {
      clearBlankLongPress();
      if (overlayActive || editMode || event.button !== 0) return;
      if (!isBlankDesktopTarget(event.target)) return;
      blankPressOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        pointerId: event.pointerId
      };
      blankPressTimerRef.current = setTimeout(() => {
        blankPressTimerRef.current = null;
        if (!blankPressOriginRef.current) return;
        blankPressOriginRef.current = null;
        suppressBlankClickRef.current = true;
        setEditMode(true);
      }, BLANK_LONG_PRESS_MS);
    },
    [clearBlankLongPress, editMode, overlayActive]
  );
  const handleStagePointerMove = (0, import_react13.useCallback)(
    (event) => {
      const origin = blankPressOriginRef.current;
      if (!origin || origin.pointerId !== event.pointerId) return;
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > BLANK_LONG_PRESS_MOVE_TOLERANCE_PX) {
        clearBlankLongPress();
      }
    },
    [clearBlankLongPress]
  );
  const handleStagePointerEnd = (0, import_react13.useCallback)(() => {
    clearBlankLongPress();
    if (suppressBlankClickRef.current) {
      if (suppressBlankResetTimerRef.current !== null) {
        clearTimeout(suppressBlankResetTimerRef.current);
      }
      suppressBlankResetTimerRef.current = setTimeout(() => {
        suppressBlankResetTimerRef.current = null;
        suppressBlankClickRef.current = false;
      }, 0);
    }
  }, [clearBlankLongPress]);
  const handleStageClick = (0, import_react13.useCallback)(
    (event) => {
      if (!editMode || overlayActive || drag.activeDrag !== null) return;
      if (!isBlankDesktopTarget(event.target)) return;
      if (suppressBlankClickRef.current) {
        suppressBlankClickRef.current = false;
        return;
      }
      setEditMode(false);
    },
    [drag.activeDrag, editMode, overlayActive]
  );
  const renderGhostInner = (item, ghostWidth, ghostHeight) => {
    if (item.kind === "app") {
      const app = appsById.get(item.itemId);
      if (!app) return null;
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides);
      return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-lp-tile", style: { width: ghostWidth }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          AppIconVisual,
          {
            app,
            overrides: state.iconOverrides,
            renderFactorySlot,
            variant: "full",
            compact: gridDims.cols <= 3
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-tile-label", children: displayTitle })
      ] });
    }
    if (item.kind === "folder") {
      const previewApps = item.children.map((cid) => appsById.get(cid)).filter((a) => a !== void 0).slice(0, 4);
      return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-lp-tile", style: { width: ghostWidth }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-folder-squircle", children: previewApps.map((childApp) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          AppIconVisual,
          {
            app: childApp,
            overrides: state.iconOverrides,
            renderFactorySlot,
            variant: "mini"
          },
          childApp.itemId
        )) }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-tile-label", children: item.title })
      ] });
    }
    const summary = resolveWidgetGhostSummary(
      item.widgetId,
      item.size,
      resolveWidgetTitle?.(item.widgetId)
    );
    return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
      "div",
      {
        className: "dsh-lp-widget-drag-ghost",
        style: {
          width: Math.max(164, Math.min(ghostWidth, 340)),
          height: Math.max(112, Math.min(ghostHeight, 224))
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-lp-widget-drag-ghost-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-widget-drag-ghost-dot", "aria-hidden": "true" }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-widget-drag-ghost-title", children: summary.title }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-widget-drag-ghost-badge", children: summary.sizeLabel })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-lp-widget-drag-ghost-preview", "aria-hidden": "true", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-widget-drag-ghost-bar is-wide" }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-widget-drag-ghost-bar is-mid" }),
            summary.rows >= 2 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-lp-widget-drag-ghost-bar is-short" })
          ] })
        ]
      }
    );
  };
  const iconStyle = state.preferences.appearance.iconStyle;
  const iconTintHue = state.preferences.appearance.iconTintHue;
  const iconSize = state.preferences.appearance.iconSize;
  const renderDragGhost = () => {
    if (typeof document === "undefined") return null;
    const active = drag.activeDrag;
    if (active) {
      const inner = renderGhostInner(active.item, active.ghostWidth, active.ghostHeight);
      if (!inner) return null;
      const initialX = active.pointerX - active.offsetX;
      const initialY = active.pointerY - active.offsetY;
      return (0, import_react_dom4.createPortal)(
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          "div",
          {
            ref: drag.ghostRef,
            className: "dsh-lp-drag-ghost",
            "data-color-scheme": colorScheme,
            "data-glass-style": glassStyle,
            "data-icon-style": iconStyle,
            "data-icon-size": iconSize,
            "data-merge-armed": active.armedMerge !== null ? "true" : void 0,
            style: {
              transform: `translate3d(${initialX}px, ${initialY}px, 0) scale(1.06)`,
              "--lp-icon-tint-hue": String(iconTintHue)
            },
            children: inner
          }
        ),
        document.body
      );
    }
    const settling = drag.settlingGhost;
    if (settling) {
      const inner = renderGhostInner(settling.item, settling.ghostWidth, settling.ghostHeight);
      if (!inner) return null;
      return (0, import_react_dom4.createPortal)(
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          "div",
          {
            className: "dsh-lp-drag-ghost is-settling",
            "data-color-scheme": colorScheme,
            "data-glass-style": glassStyle,
            "data-icon-style": iconStyle,
            "data-icon-size": iconSize,
            style: {
              transform: settling.settling ? `translate3d(${settling.toX}px, ${settling.toY}px, 0) scale(1)` : `translate3d(${settling.fromX}px, ${settling.fromY}px, 0) scale(1.06)`,
              transition: settling.settling ? `transform ${GHOST_SETTLE_DURATION_MS}ms ${FLIP_EASING}, filter ${GHOST_SETTLE_DURATION_MS}ms ease` : "none",
              "--lp-icon-tint-hue": String(iconTintHue)
            },
            children: inner
          }
        ),
        document.body
      );
    }
    return null;
  };
  const canShowRightEdgeZone = (() => {
    const active = drag.activeDrag;
    if (!active) return false;
    if (active.hasTempTrailingPage) return false;
    const lastDisplayIndex = baseProjectedPages.length - 1;
    if (active.currentPageIndex < lastDisplayIndex) return true;
    const currentCanonicalPage = state.layout.pages[active.canonicalPageIndex];
    const itemCount = currentCanonicalPage?.items.length ?? 0;
    const draggedIsOnCurrentPage = currentCanonicalPage?.items.some((item) => item.itemId === active.item.itemId) ?? false;
    return draggedIsOnCurrentPage ? itemCount > 1 : itemCount > 0;
  })();
  const showRightNewPageHint = canShowRightEdgeZone && drag.activeDrag !== null && drag.activeDrag.currentPageIndex >= baseProjectedPages.length - 1;
  const isLightPhotoLowScrim = useWallpaperLightText && wallpaperAnalysis?.tone === "light-photo" && effectiveBackground.scrimOpacity < LIGHT_PHOTO_LOW_SCRIM_THRESHOLD;
  const rootAccentStyle = {
    "--lp-icon-tint-hue": String(iconTintHue),
    ...useWallpaperLightText && wallpaperAnalysis?.dominantAccent ? { "--lp-wallpaper-accent": wallpaperAnalysis.dominantAccent } : {}
  };
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
    "div",
    {
      ref: rootRef,
      className: `dsh-lp-root${useWallpaperLightText ? " dsh-lp-on-wallpaper" : ""}`,
      "data-desktop-active": isDesktopActive ? "true" : "false",
      "data-color-scheme": colorScheme,
      "data-glass-style": glassStyle,
      "data-icon-style": iconStyle,
      "data-icon-size": iconSize,
      "data-density": state.maxColumns,
      "data-cols": gridDims.cols,
      "data-compact": gridDims.cols <= 3 ? "true" : void 0,
      "data-wallpaper-tone": useWallpaperLightText ? wallpaperAnalysis?.tone : void 0,
      "data-wallpaper-low-scrim": isLightPhotoLowScrim ? "true" : void 0,
      style: rootAccentStyle,
      role: "region",
      "aria-label": t("desktop.ariaLabel"),
      onDragStart: (event) => {
        event.preventDefault();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          BackgroundLayer,
          {
            config: effectiveBackground,
            colorScheme,
            onWallpaperStateChange: handleWallpaperStateChange,
            onWallpaperAnalysisChange: setWallpaperAnalysis
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("header", { className: "dsh-lp-header", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          "div",
          {
            className: "dsh-lp-toolbar",
            "data-edit-mode": editMode ? "true" : void 0,
            "data-auto-hide": autoHideToolbar ? "true" : void 0,
            "data-toolbar-pinned": galleryOpen || managerOpen || settingsOpen ? "true" : void 0,
            role: "toolbar",
            "aria-label": t("desktop.toolbarAria"),
            children: editMode ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
              "button",
              {
                type: "button",
                className: "dsh-lp-toolbar-done-btn",
                onClick: () => {
                  setEditMode(false);
                },
                children: t("desktop.toolbar.done")
              }
            ) : /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-toolbar-btn",
                  "aria-label": t("desktop.toolbar.edit"),
                  "aria-pressed": editMode,
                  "data-tooltip": t("desktop.toolbar.edit"),
                  onClick: toggleEditMode,
                  children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ToolbarEditIcon, {})
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-toolbar-btn",
                  "aria-label": t("desktop.toolbar.addWidget"),
                  "aria-expanded": galleryOpen,
                  "data-tooltip": t("desktop.toolbar.addWidget"),
                  onClick: toggleGallery,
                  children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ToolbarPlusIcon, {})
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-toolbar-btn",
                  "aria-label": t("desktop.toolbar.manage"),
                  "aria-expanded": managerOpen,
                  "data-tooltip": t("desktop.toolbar.manage"),
                  onClick: toggleManager,
                  children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ToolbarManageIcon, {})
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-toolbar-btn",
                  "aria-label": t("desktop.toolbar.settings"),
                  "aria-expanded": settingsOpen,
                  "data-tooltip": t("desktop.toolbar.settings"),
                  onClick: toggleSettings,
                  children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ToolbarSettingsIcon, {})
                }
              )
            ] })
          }
        ) }),
        state.toast && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
          "div",
          {
            role: "status",
            "aria-live": "polite",
            className: "dsh-lp-toast",
            "data-tone": state.toast.tone ?? "neutral",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: state.toast.text }),
              state.toast.undoLabel && state.toast.onUndo && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-toast-undo",
                  onClick: state.toast.onUndo,
                  children: state.toast.undoLabel
                }
              )
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
          "div",
          {
            ref: stageRef,
            className: "dsh-lp-stage",
            "data-dimmed": spotlightExpanded ? "true" : void 0,
            "data-edit-mode": editMode ? "true" : void 0,
            onPointerDown: handleStagePointerDown,
            onPointerMove: handleStagePointerMove,
            onPointerUp: handleStagePointerEnd,
            onPointerCancel: handleStagePointerEnd,
            onClick: handleStageClick,
            children: [
              drag.activeDrag && safePageIndex > 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "div",
                {
                  className: "dsh-lp-edge-zone dsh-lp-edge-zone-left",
                  "data-visible": "true",
                  "data-armed": drag.activeDrag.armedEdge === "left" ? "true" : void 0,
                  "aria-hidden": "true",
                  children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "dsh-lp-edge-pill", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "\u2039" }),
                    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: t("desktop.edgeHint.prev") })
                  ] })
                }
              ),
              canShowRightEdgeZone && drag.activeDrag && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "div",
                {
                  className: "dsh-lp-edge-zone dsh-lp-edge-zone-right",
                  "data-visible": "true",
                  "data-armed": drag.activeDrag.armedEdge === "right" ? "true" : void 0,
                  "aria-hidden": "true",
                  children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "dsh-lp-edge-pill", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: showRightNewPageHint ? "+" : "\u203A" }),
                    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: showRightNewPageHint ? t("desktop.edgeHint.newPage") : t("desktop.edgeHint.next") })
                  ] })
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-lp-carousel-viewport", onWheel: handleWheel, children: isDesktopEmpty ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-lp-page-slide", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-lp-empty", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h2", { className: "dsh-lp-empty-title", children: t("desktop.empty.title") }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "dsh-lp-empty-desc", children: t("desktop.empty.description") }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary",
                    onClick: toggleManager,
                    children: t("desktop.empty.manageAction")
                  }
                )
              ] }) }) : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "div",
                {
                  className: "dsh-lp-carousel-track",
                  "data-sliding": isCarouselSliding ? "true" : void 0,
                  style: {
                    transform: `translate3d(${-safePageIndex * 100}%, 0, 0)`
                  },
                  onTransitionEnd: handleCarouselTransitionEnd,
                  children: projectedPages.map((projectedPage, displayIdx) => {
                    const sourcePage = drag.displayLayout.pages[projectedPage.sourcePageIndex] ?? {
                      id: projectedPage.pageId,
                      items: []
                    };
                    const pageActiveDrag = drag.activeDrag !== null && (displayIdx === drag.activeDrag.originPageIndex || displayIdx === drag.activeDrag.currentPageIndex) ? drag.activeDrag : null;
                    const pageSettlingItemId = displayIdx === safePageIndex ? drag.settlingGhost?.item.itemId ?? null : null;
                    return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                      "section",
                      {
                        id: `dsh-lp-page-${projectedPage.key}`,
                        className: "dsh-lp-page-slide",
                        role: "tabpanel",
                        "aria-label": t("desktop.page.label", { n: displayIdx + 1 }),
                        "aria-hidden": displayIdx !== safePageIndex,
                        inert: displayIdx !== safePageIndex,
                        children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                          DesktopGrid,
                          {
                            page: sourcePage,
                            projectedPage,
                            pageIndex: displayIdx,
                            cols: projectedPage.cols,
                            rows: projectedPage.rows,
                            colorScheme,
                            appsById,
                            overrides: state.iconOverrides,
                            activeDrag: pageActiveDrag,
                            settlingItemId: pageSettlingItemId,
                            editMode,
                            t,
                            renderFactorySlot,
                            renderWidgetItem,
                            resolveWidgetTitle,
                            setGridElementRef,
                            onActivateApp: handleActivateApp,
                            onOpenFolder: handleOpenFolder,
                            onQuickHideApp: handleQuickHideApp,
                            onAppContextMenu: openAppContextMenu,
                            onFolderContextMenu: openFolderContextMenu,
                            onItemPointerDown: drag.onItemPointerDown,
                            onResizeWidget: handleResizeWidget,
                            onRemoveWidget: handleRemoveWidget
                          }
                        )
                      },
                      projectedPage.key
                    );
                  })
                }
              ) })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          DesktopDock,
          {
            showDock,
            showSpotlight,
            pageCount,
            projectedPages,
            safePageIndex,
            colorScheme,
            glassStyle,
            spotlightExpanded,
            spotlightInitialMode,
            isDesktopActive,
            discoveredApps,
            iconOverrides: state.iconOverrides,
            localeId,
            t,
            goToDisplayPage,
            onSpotlightExpandedChange: handleSpotlightExpandedChange,
            onActivateApp: openAppTarget,
            renderSpotlight
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          FolderModal,
          {
            folder: openFolderLocated?.folder ?? null,
            folderPageIndex: safePageIndex,
            originPoint: openFolderState?.originPoint ?? null,
            autoFocusRename: openFolderState?.autoFocusRename ?? false,
            editMode,
            appsById,
            overrides: state.iconOverrides,
            colorScheme,
            glassStyle,
            iconStyle,
            iconTintHue,
            t,
            renderFactorySlot,
            onClose: () => {
              setOpenFolderState(null);
            },
            onRename: (folderId, nextTitle) => {
              store.updateLayout((cur) => renameFolder(cur, folderId, nextTitle));
            },
            onReorderChildren: (folderId, fromIdx, toIdx) => {
              store.updateLayout((cur) => reorderFolderChildren(cur, folderId, fromIdx, toIdx));
            },
            onActivateApp: openAppTarget,
            onQuickHideApp: handleQuickHideApp,
            onAppContextMenu: (event, app, folderId) => {
              openAppContextMenu(event, app, folderId);
            },
            onHandoffToDesktopDrag: (args) => {
              drag.startExtractedAppDrag(args);
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          IconCustomizeDialog,
          {
            app: customizingApp,
            currentOverride: customizingApp ? state.iconOverrides[customizingApp.itemId] : void 0,
            returnFocusRef: customizeReturnFocusRef,
            colorScheme,
            glassStyle,
            iconStyle,
            iconTintHue,
            isZh,
            t,
            renderFactorySlot,
            onSave: (itemId, override) => {
              store.setIconOverride(itemId, override);
            },
            onClose: () => {
              setCustomizingAppId(null);
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          ContextMenu,
          {
            menu: contextMenu,
            colorScheme,
            glassStyle,
            onClose: closeContextMenu,
            t
          }
        ),
        renderDragGhost(),
        renderWidgetGallery?.({
          open: galleryOpen,
          onClose: () => {
            setGalleryOpen(false);
          },
          currentPageIndex: activeCanonicalPageIndex,
          discoveredApps,
          colorScheme,
          glassStyle
        }),
        renderSettingsDrawer?.({
          open: settingsOpen,
          onClose: () => {
            setSettingsOpen(false);
          },
          colorScheme,
          wallpaperAccent: wallpaperAnalysis?.dominantAccent ?? null,
          onOpenDesktopManager: () => {
            setSettingsOpen(false);
            setManagerOpen(true);
          },
          onResetLayout: () => {
            store.resetLayout(discoveredApps);
            store.showToast({
              text: t("toast.layoutReset"),
              tone: "success"
            });
          }
        }),
        renderDesktopManager?.({
          open: managerOpen,
          onClose: () => {
            setManagerOpen(false);
          },
          discoveredApps,
          colorScheme,
          glassStyle
        })
      ]
    }
  );
}

// src/client/styles/tokens.css
var tokens_default = "/* ==========================================================================\n   @local/dsh-my-desktop \u2014 Phase 1 Single Design Token Source (`tokens.css`)\n   Apple iPadOS 18 / visionOS Liquid Frosted Glass Design System.\n   Strictly scoped under `.dsh-lp-*` roots & portaled overlays (zero host bleed).\n   ========================================================================== */\n\n.dsh-lp-root,\n.dsh-lp-modal-backdrop,\n.dsh-lp-drawer-backdrop,\n.dsh-lp-context-menu-backdrop,\n.dsh-lp-context-menu,\n.dsh-lp-drag-ghost,\n.dsh-lp-spotlight-dock,\n.dsh-lp-spotlight-backdrop,\n.dsh-lp-widget-card,\n.dsh-lp-widget-menu-backdrop,\n.dsh-lp-widget-menu,\n.dsh-lp-settings,\n.dsh-lp-settings-slot-host,\n.dsh-lp-shortcut-card,\n.dsh-lp-wp-controls,\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] {\n  /* ---- Typography ---- */\n  --lp-font: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Inter', 'PingFang SC', 'Segoe UI', system-ui, sans-serif;\n\n  /* ---- Motion & Spring Curves ---- */\n  --lp-ease-spring: cubic-bezier(0.22, 1, 0.36, 1);\n  --lp-ease-snappy: cubic-bezier(0.2, 0.88, 0.32, 1.06);\n  --lp-ease-out: cubic-bezier(0.16, 1, 0.3, 1);\n\n  /* ---- Radii ---- */\n  --lp-radius-xs: 8px;\n  --lp-radius-sm: 10px;\n  --lp-radius-md: 14px;\n  --lp-radius-lg: 20px;\n  --lp-radius-xl: 24px;\n  --lp-radius-pill: 999px;\n\n  /* ---- Widget Card Squircle & Concentric Geometry ---- */\n  --lp-widget-radius: 24px;\n  --lp-widget-radius-squircle: 44px;\n  --lp-widget-padding: 16px;\n  --lp-widget-inner-radius: 12px;\n  --lp-widget-inner-radius-squircle: 20px;\n\n  /* ---- Complete Z-Index Ladder (Single Source of Truth) ---- */\n  --lp-z-bg: 0;\n  --lp-z-stage: 10;\n  --lp-z-header: 20;\n  --lp-z-footer: 25;\n  --lp-z-edge-zone: 30;\n  --lp-z-toast: 60;\n  --lp-z-spotlight: 80;\n  --lp-z-folder: 90;\n  --lp-z-drawer: 100;\n  --lp-z-modal: 110;\n  --lp-z-conflict-modal: 120;\n  --lp-z-context-menu: 130;\n  --lp-z-drag-ghost: 140;\n\n  /* ---- Semantic & Accent Colors (Light) ---- */\n  --lp-accent: var(--dsw-alias-state-business-primary, #2563eb);\n  --lp-accent-soft: rgba(37, 99, 235, 0.12);\n  --lp-accent-ink: #ffffff;\n  --lp-wallpaper-accent: var(--lp-accent);\n  --lp-live: #10b981;\n  --lp-danger: var(--dsw-alias-state-error-primary, #dc2626);\n  --lp-danger-soft: rgba(220, 38, 38, 0.11);\n  --lp-warn: #d97706;\n  --lp-warn-soft: rgba(217, 119, 6, 0.13);\n  --lp-success: var(--dsw-alias-state-success-primary, #059669);\n  --lp-success-soft: rgba(5, 150, 105, 0.12);\n\n  /* ---- Ink Tokens (Light) ---- */\n  --lp-ink-primary: var(--dsw-alias-label-primary, #111827);\n  --lp-ink-secondary: var(--dsw-alias-label-secondary, #4b5563);\n  /* Keep muted/caption copy legible (>= 4.5:1) over translucent glass. */\n  --lp-ink-muted: var(--dsw-alias-label-secondary, #525965);\n  --lp-tile-label-color: var(--lp-ink-primary);\n  --lp-tile-label-shadow: none;\n  --lp-widget-ink-shadow: none;\n\n  /* ---- Surface & Glass Material Tokens (Light Preset \u2014 Clean Elevated Canvas) ---- */\n  --lp-surface-base: var(--dsw-alias-bg-base, #f7f8fa);\n  --lp-glass-bg: rgba(255, 255, 255, 0.86);\n  --lp-glass-bg-strong: rgba(255, 255, 255, 0.94);\n  --lp-glass-bg-subtle: rgba(15, 23, 42, 0.04);\n  --lp-glass-bg-hover: rgba(15, 23, 42, 0.075);\n  --lp-glass-border: rgba(15, 23, 42, 0.075);\n  --lp-glass-border-strong: rgba(15, 23, 42, 0.14);\n  --lp-glass-blur: blur(24px) saturate(175%);\n  --lp-glass-specular:\n    inset 0 1px 0 rgba(255, 255, 255, 0.90),\n    inset 0 -0.5px 0 rgba(15, 23, 42, 0.03);\n\n  /* ---- Shadows (Light) ---- */\n  --lp-shadow-sm: 0 2px 8px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.03);\n  --lp-shadow-md: 0 12px 32px -6px rgba(15, 23, 42, 0.12), 0 4px 12px -2px rgba(15, 23, 42, 0.06);\n  --lp-shadow-lg: 0 24px 64px -12px rgba(15, 23, 42, 0.20), 0 8px 24px -6px rgba(15, 23, 42, 0.09);\n  --lp-shadow-card: 0 6px 22px -8px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(15, 23, 42, 0.04);\n  --lp-shadow-float: 0 24px 64px -10px rgba(15, 23, 42, 0.20), 0 6px 18px rgba(15, 23, 42, 0.08);\n  --lp-icon-shadow: 0 2px 5px rgba(15, 23, 42, 0.10), 0 6px 14px -4px rgba(15, 23, 42, 0.14);\n  --lp-icon-shadow-hover: 0 4px 10px rgba(15, 23, 42, 0.12), 0 12px 24px -6px rgba(15, 23, 42, 0.18);\n  --lp-icon-shadow-drag: 0 28px 50px -10px rgba(15, 23, 42, 0.36), 0 12px 20px -6px rgba(15, 23, 42, 0.22);\n\n  /* ---- Desktop Grid Geometry (5-col iPadOS Standard) ---- */\n  --lp-icon-size: 68px;\n  --lp-cell-width: 100px;\n  --lp-cell-height: 112px;\n  --lp-grid-col-gap: 44px;\n  --lp-grid-row-gap: 22px;\n  --lp-cell-inset-x: calc((var(--lp-cell-width) - var(--lp-icon-size)) / 2);\n  --lp-widget-pad-top: 6px;\n  --lp-widget-pad-bottom: 22px;\n\n  /* ---- Desktop Specifics ---- */\n  --lp-folder-glass: rgba(255, 255, 255, 0.54);\n  --lp-folder-border: rgba(255, 255, 255, 0.68);\n  --lp-dot-inactive: rgba(15, 23, 42, 0.22);\n  --lp-dot-active: rgba(15, 23, 42, 0.78);\n  --lp-dotgrid-color: rgba(15, 23, 42, 0.11);\n  --lp-backdrop: rgba(15, 23, 42, 0.28);\n  --lp-blur-px: 0px;\n}\n\n/* ---- Dark Theme Tokens ---- */\nbody[data-ds-dark-theme] .dsh-lp-root,\nbody[data-ds-dark-theme] .dsh-lp-modal-backdrop,\nbody[data-ds-dark-theme] .dsh-lp-drawer-backdrop,\nbody[data-ds-dark-theme] .dsh-lp-context-menu,\nbody[data-ds-dark-theme] .dsh-lp-drag-ghost,\nbody[data-ds-dark-theme] .dsh-lp-spotlight-dock,\nbody[data-ds-dark-theme] .dsh-lp-spotlight-backdrop,\nbody[data-ds-dark-theme] .dsh-lp-widget-card,\nbody[data-ds-dark-theme] .dsh-lp-widget-menu,\nbody[data-ds-dark-theme] .dsh-lp-settings,\nbody[data-ds-dark-theme] .dsh-lp-settings-slot-host,\nbody[data-ds-dark-theme] .dsh-lp-shortcut-card,\nbody[data-ds-dark-theme] .dsh-lp-wp-controls,\n.dsh-lp-root[data-color-scheme='dark'],\n.dsh-lp-modal-backdrop[data-color-scheme='dark'],\n.dsh-lp-drawer-backdrop[data-color-scheme='dark'],\n.dsh-lp-context-menu[data-color-scheme='dark'],\n.dsh-lp-drag-ghost[data-color-scheme='dark'],\n.dsh-lp-spotlight-dock[data-color-scheme='dark'],\n.dsh-lp-spotlight-backdrop[data-color-scheme='dark'],\n.dsh-lp-widget-card[data-color-scheme='dark'],\n.dsh-lp-widget-menu[data-color-scheme='dark'],\n.dsh-lp-settings[data-color-scheme='dark'],\n.dsh-lp-settings-slot-host[data-color-scheme='dark'],\n.dsh-lp-shortcut-card[data-color-scheme='dark'],\n.dsh-lp-wp-controls[data-color-scheme='dark'],\nhtml:has(body[data-ds-dark-theme] .dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading],\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark']:not([data-desktop-active='false'])) [data-shell-leading] {\n  --lp-accent: var(--dsw-alias-state-business-primary, #5b8cff);\n  --lp-accent-soft: rgba(91, 140, 255, 0.18);\n  --lp-live: #34d399;\n  --lp-danger: #f87171;\n  --lp-danger-soft: rgba(248, 113, 113, 0.15);\n  --lp-warn: #fbbf24;\n  --lp-warn-soft: rgba(251, 191, 36, 0.16);\n  --lp-success: #34d399;\n  --lp-success-soft: rgba(52, 211, 153, 0.16);\n\n  --lp-ink-primary: var(--dsw-alias-label-primary, #f3f4f6);\n  --lp-ink-secondary: var(--dsw-alias-label-secondary, #cbd5e1);\n  --lp-ink-muted: var(--dsw-alias-label-tertiary, #94a3b8);\n  --lp-tile-label-color: var(--lp-ink-primary);\n  --lp-widget-ink-shadow: 0 1px 2px rgba(0, 0, 0, 0.24);\n\n  --lp-surface-base: var(--dsw-alias-bg-base, #151618);\n  --lp-glass-bg: rgba(34, 38, 48, 0.78);\n  --lp-glass-bg-strong: rgba(28, 31, 40, 0.90);\n  --lp-glass-bg-subtle: rgba(255, 255, 255, 0.065);\n  --lp-glass-bg-hover: rgba(255, 255, 255, 0.11);\n  --lp-glass-border: rgba(255, 255, 255, 0.095);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.18);\n  --lp-glass-blur: blur(26px) saturate(180%);\n  --lp-glass-specular:\n    inset 0 1px 0 rgba(255, 255, 255, 0.13),\n    inset 0 -0.5px 0 rgba(0, 0, 0, 0.26);\n\n  --lp-shadow-sm: 0 2px 10px rgba(0, 0, 0, 0.24), 0 1px 2px rgba(0, 0, 0, 0.14);\n  --lp-shadow-md: 0 16px 38px -6px rgba(0, 0, 0, 0.42), 0 4px 14px -2px rgba(0, 0, 0, 0.24);\n  --lp-shadow-lg: 0 28px 72px -12px rgba(0, 0, 0, 0.58), 0 10px 26px -6px rgba(0, 0, 0, 0.32);\n  --lp-shadow-card: 0 10px 28px -8px rgba(0, 0, 0, 0.34), 0 1px 4px rgba(0, 0, 0, 0.18);\n  --lp-shadow-float: 0 28px 72px -10px rgba(0, 0, 0, 0.60), 0 8px 24px rgba(0, 0, 0, 0.34);\n  --lp-icon-shadow: 0 2px 6px rgba(0, 0, 0, 0.28), 0 8px 18px -4px rgba(0, 0, 0, 0.36);\n  --lp-icon-shadow-hover: 0 4px 12px rgba(0, 0, 0, 0.34), 0 14px 26px -6px rgba(0, 0, 0, 0.44);\n  --lp-icon-shadow-drag: 0 30px 58px -10px rgba(0, 0, 0, 0.68), 0 14px 24px -6px rgba(0, 0, 0, 0.42);\n\n  --lp-folder-glass: rgba(255, 255, 255, 0.14);\n  --lp-folder-border: rgba(255, 255, 255, 0.22);\n  --lp-dot-inactive: rgba(255, 255, 255, 0.30);\n  --lp-dot-active: rgba(255, 255, 255, 0.94);\n  --lp-dotgrid-color: rgba(255, 255, 255, 0.11);\n  --lp-backdrop: rgba(0, 0, 0, 0.50);\n}\n\n/* ==========================================================================\n   Wallpaper Mode \u2014 Apple iPadOS 18 / visionOS Liquid Frosted Glass Optics\n   Translucent optical glass (0.56 light / 0.46 dark) + deep blur/saturation\n   refraction + 1px top specular inner rim + airy hairline border.\n   ========================================================================== */\n\n.dsh-lp-root.dsh-lp-on-wallpaper,\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] {\n  --lp-tile-label-color: #ffffff;\n  --lp-tile-label-shadow: 0 1px 2px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.28);\n  --lp-dot-inactive: rgba(15, 23, 42, 0.30);\n  --lp-dot-active: rgba(15, 23, 42, 0.86);\n\n  /* Light Liquid Frosted Glass */\n  --lp-glass-bg: rgba(255, 255, 255, 0.56);\n  --lp-glass-bg-strong: rgba(255, 255, 255, 0.76);\n  --lp-glass-bg-subtle: rgba(15, 23, 42, 0.045);\n  --lp-glass-bg-hover: rgba(15, 23, 42, 0.085);\n  --lp-glass-border: rgba(255, 255, 255, 0.48);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.68);\n  --lp-glass-blur: blur(32px) saturate(190%) brightness(1.04);\n  --lp-glass-specular:\n    inset 0 1px 0 rgba(255, 255, 255, 0.78),\n    inset 0 -0.5px 0 rgba(15, 23, 42, 0.06);\n  --lp-shadow-card:\n    0 14px 36px -10px rgba(15, 23, 42, 0.20),\n    0 2px 8px rgba(15, 23, 42, 0.07);\n  --lp-widget-ink-shadow: 0 1px 0 rgba(255, 255, 255, 0.30);\n\n  --lp-ink-primary: #0f172a;\n  --lp-ink-secondary: rgba(15, 23, 42, 0.74);\n  --lp-ink-muted: rgba(15, 23, 42, 0.58);\n}\n\n.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark'],\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark']:not([data-desktop-active='false'])) [data-shell-leading] {\n  --lp-dot-inactive: rgba(255, 255, 255, 0.38);\n  --lp-dot-active: #ffffff;\n\n  /* Dark Liquid Frosted Glass */\n  --lp-glass-bg: rgba(30, 34, 46, 0.46);\n  --lp-glass-bg-strong: rgba(28, 32, 44, 0.74);\n  --lp-glass-bg-subtle: rgba(255, 255, 255, 0.07);\n  --lp-glass-bg-hover: rgba(255, 255, 255, 0.13);\n  --lp-glass-border: rgba(255, 255, 255, 0.14);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.24);\n  --lp-glass-blur: blur(34px) saturate(195%) brightness(1.08);\n  --lp-glass-specular:\n    inset 0 1px 0 rgba(255, 255, 255, 0.22),\n    inset 0 -0.5px 0 rgba(0, 0, 0, 0.30);\n  --lp-shadow-card:\n    0 18px 42px -10px rgba(0, 0, 0, 0.48),\n    0 2px 10px rgba(0, 0, 0, 0.22);\n  --lp-widget-ink-shadow: 0 1px 3px rgba(0, 0, 0, 0.42);\n\n  --lp-ink-primary: #f8fafc;\n  --lp-ink-secondary: rgba(241, 245, 249, 0.80);\n  --lp-ink-muted: rgba(203, 213, 225, 0.70);\n}\n\n/* Smart Luminance Protection: high-brightness snow/sky photos with low scrim */\n.dsh-lp-root.dsh-lp-on-wallpaper[data-wallpaper-tone='light-photo'][data-wallpaper-low-scrim='true'] {\n  --lp-tile-label-shadow:\n    0 1px 2px rgba(10, 16, 28, 0.54),\n    0 2px 10px rgba(10, 16, 28, 0.34);\n}\n\n.dsh-lp-root[data-density='5'] {\n  --lp-icon-size: 72px;\n  --lp-cell-width: 112px;\n  --lp-cell-height: 122px;\n  --lp-grid-col-gap: 54px;\n  --lp-grid-row-gap: 28px;\n}\n\n.dsh-lp-root[data-cols='8'] {\n  --lp-icon-size: 64px;\n  --lp-cell-width: 94px;\n  --lp-cell-height: 104px;\n  --lp-grid-col-gap: 36px;\n  --lp-grid-row-gap: 20px;\n}\n\n.dsh-lp-root[data-cols='7'] {\n  --lp-icon-size: 64px;\n  --lp-cell-width: 96px;\n  --lp-cell-height: 106px;\n  --lp-grid-col-gap: 38px;\n  --lp-grid-row-gap: 20px;\n}\n\n.dsh-lp-root[data-cols='4'] {\n  --lp-cell-width: 98px;\n  --lp-cell-height: 108px;\n  --lp-grid-col-gap: 36px;\n  --lp-grid-row-gap: 20px;\n}\n\n.dsh-lp-root[data-cols='3'],\n.dsh-lp-root[data-compact='true'] {\n  --lp-icon-size: 58px;\n  --lp-cell-width: 88px;\n  --lp-cell-height: 98px;\n  --lp-grid-col-gap: 30px;\n  --lp-grid-row-gap: 16px;\n}\n\n/* iPadOS 18 Large Icon Minimalist Mode (~80px gallery squircles, labels hidden) */\n.dsh-lp-root[data-icon-size='large'] {\n  --lp-icon-size: 80px;\n  --lp-cell-width: 106px;\n  --lp-cell-height: 102px;\n  --lp-grid-col-gap: 44px;\n  --lp-grid-row-gap: 24px;\n  --lp-widget-pad-bottom: 10px;\n}\n\n.dsh-lp-root[data-icon-size='large'][data-density='5'] {\n  --lp-icon-size: 82px;\n  --lp-cell-width: 116px;\n  --lp-cell-height: 108px;\n  --lp-grid-col-gap: 54px;\n  --lp-grid-row-gap: 28px;\n}\n\n.dsh-lp-root[data-icon-size='large'][data-cols='8'],\n.dsh-lp-root[data-icon-size='large'][data-cols='7'] {\n  --lp-icon-size: 72px;\n  --lp-cell-width: 96px;\n  --lp-cell-height: 92px;\n  --lp-grid-col-gap: 34px;\n  --lp-grid-row-gap: 20px;\n}\n\n.dsh-lp-root[data-icon-size='large'][data-cols='3'],\n.dsh-lp-root[data-icon-size='large'][data-compact='true'] {\n  --lp-icon-size: 68px;\n  --lp-cell-width: 90px;\n  --lp-cell-height: 86px;\n  --lp-grid-col-gap: 28px;\n  --lp-grid-row-gap: 16px;\n}\n\n/* ==========================================================================\n   Phase 3C \u2014 3-Tier Glass Material Presets (`crystal` / `balanced` / `high-contrast`)\n   Applies live to widgets, Dock/page dots, folders, Spotlight, and all overlays.\n   `balanced` is the default token baseline above.\n   ========================================================================== */\n\n/* ---- Crystal: Higher translucency & deeper optical blur ---- */\n.dsh-lp-root[data-glass-style='crystal'],\n.dsh-lp-modal-backdrop[data-glass-style='crystal'],\n.dsh-lp-drawer-backdrop[data-glass-style='crystal'],\n.dsh-lp-context-menu[data-glass-style='crystal'],\n.dsh-lp-drag-ghost[data-glass-style='crystal'],\n.dsh-lp-spotlight-backdrop[data-glass-style='crystal'],\n.dsh-lp-widget-menu[data-glass-style='crystal'] {\n  --lp-glass-bg: rgba(255, 255, 255, 0.54);\n  --lp-glass-bg-strong: rgba(255, 255, 255, 0.72);\n  --lp-glass-border: rgba(255, 255, 255, 0.56);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.76);\n  --lp-glass-blur: blur(40px) saturate(210%) brightness(1.06);\n  --lp-folder-glass: rgba(255, 255, 255, 0.36);\n  --lp-folder-border: rgba(255, 255, 255, 0.58);\n}\n\n.dsh-lp-root[data-color-scheme='dark'][data-glass-style='crystal'],\n.dsh-lp-modal-backdrop[data-color-scheme='dark'][data-glass-style='crystal'],\n.dsh-lp-drawer-backdrop[data-color-scheme='dark'][data-glass-style='crystal'],\n.dsh-lp-context-menu[data-color-scheme='dark'][data-glass-style='crystal'],\n.dsh-lp-drag-ghost[data-color-scheme='dark'][data-glass-style='crystal'],\n.dsh-lp-spotlight-backdrop[data-color-scheme='dark'][data-glass-style='crystal'],\n.dsh-lp-widget-menu[data-color-scheme='dark'][data-glass-style='crystal'] {\n  --lp-glass-bg: rgba(28, 32, 44, 0.44);\n  --lp-glass-bg-strong: rgba(24, 28, 38, 0.68);\n  --lp-glass-border: rgba(255, 255, 255, 0.16);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.28);\n  --lp-glass-blur: blur(42px) saturate(215%) brightness(1.1);\n  --lp-folder-glass: rgba(255, 255, 255, 0.10);\n  --lp-folder-border: rgba(255, 255, 255, 0.24);\n}\n\n.dsh-lp-root.dsh-lp-on-wallpaper[data-glass-style='crystal'],\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-glass-style='crystal']:not([data-desktop-active='false'])) [data-shell-leading] {\n  --lp-glass-bg: rgba(255, 255, 255, 0.34);\n  --lp-glass-bg-strong: rgba(255, 255, 255, 0.58);\n  --lp-glass-border: rgba(255, 255, 255, 0.54);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.74);\n  --lp-glass-blur: blur(42px) saturate(215%) brightness(1.07);\n  --lp-folder-glass: rgba(255, 255, 255, 0.24);\n  --lp-folder-border: rgba(255, 255, 255, 0.52);\n}\n\n.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark'][data-glass-style='crystal'],\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark'][data-glass-style='crystal']:not([data-desktop-active='false'])) [data-shell-leading] {\n  --lp-glass-bg: rgba(24, 28, 40, 0.30);\n  --lp-glass-bg-strong: rgba(22, 26, 38, 0.58);\n  --lp-glass-border: rgba(255, 255, 255, 0.18);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.30);\n  --lp-glass-blur: blur(44px) saturate(220%) brightness(1.12);\n  --lp-folder-glass: rgba(20, 24, 34, 0.28);\n  --lp-folder-border: rgba(255, 255, 255, 0.24);\n}\n\n/* ---- High Contrast: Higher opacity & crisp borders for maximum legibility ---- */\n.dsh-lp-root[data-glass-style='high-contrast'],\n.dsh-lp-modal-backdrop[data-glass-style='high-contrast'],\n.dsh-lp-drawer-backdrop[data-glass-style='high-contrast'],\n.dsh-lp-context-menu[data-glass-style='high-contrast'],\n.dsh-lp-drag-ghost[data-glass-style='high-contrast'],\n.dsh-lp-spotlight-backdrop[data-glass-style='high-contrast'],\n.dsh-lp-widget-menu[data-glass-style='high-contrast'] {\n  --lp-glass-bg: rgba(255, 255, 255, 0.94);\n  --lp-glass-bg-strong: rgba(255, 255, 255, 0.98);\n  --lp-glass-border: rgba(15, 23, 42, 0.16);\n  --lp-glass-border-strong: rgba(15, 23, 42, 0.26);\n  --lp-glass-blur: blur(18px) saturate(145%);\n  --lp-folder-glass: rgba(255, 255, 255, 0.84);\n  --lp-folder-border: rgba(15, 23, 42, 0.18);\n}\n\n.dsh-lp-root[data-color-scheme='dark'][data-glass-style='high-contrast'],\n.dsh-lp-modal-backdrop[data-color-scheme='dark'][data-glass-style='high-contrast'],\n.dsh-lp-drawer-backdrop[data-color-scheme='dark'][data-glass-style='high-contrast'],\n.dsh-lp-context-menu[data-color-scheme='dark'][data-glass-style='high-contrast'],\n.dsh-lp-drag-ghost[data-color-scheme='dark'][data-glass-style='high-contrast'],\n.dsh-lp-spotlight-backdrop[data-color-scheme='dark'][data-glass-style='high-contrast'],\n.dsh-lp-widget-menu[data-color-scheme='dark'][data-glass-style='high-contrast'] {\n  --lp-glass-bg: rgba(26, 30, 40, 0.92);\n  --lp-glass-bg-strong: rgba(22, 25, 34, 0.97);\n  --lp-glass-border: rgba(255, 255, 255, 0.20);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.32);\n  --lp-glass-blur: blur(18px) saturate(150%);\n  --lp-folder-glass: rgba(28, 32, 42, 0.84);\n  --lp-folder-border: rgba(255, 255, 255, 0.28);\n}\n\n.dsh-lp-root.dsh-lp-on-wallpaper[data-glass-style='high-contrast'],\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-glass-style='high-contrast']:not([data-desktop-active='false'])) [data-shell-leading] {\n  --lp-glass-bg: rgba(255, 255, 255, 0.86);\n  --lp-glass-bg-strong: rgba(255, 255, 255, 0.95);\n  --lp-glass-border: rgba(15, 23, 42, 0.16);\n  --lp-glass-border-strong: rgba(15, 23, 42, 0.26);\n  --lp-glass-blur: blur(20px) saturate(155%);\n  --lp-folder-glass: rgba(255, 255, 255, 0.78);\n  --lp-folder-border: rgba(15, 23, 42, 0.20);\n}\n\n.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark'][data-glass-style='high-contrast'],\nhtml:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark'][data-glass-style='high-contrast']:not([data-desktop-active='false'])) [data-shell-leading] {\n  --lp-glass-bg: rgba(22, 26, 36, 0.84);\n  --lp-glass-bg-strong: rgba(18, 22, 32, 0.94);\n  --lp-glass-border: rgba(255, 255, 255, 0.24);\n  --lp-glass-border-strong: rgba(255, 255, 255, 0.36);\n  --lp-glass-blur: blur(20px) saturate(160%);\n  --lp-folder-glass: rgba(22, 26, 36, 0.80);\n  --lp-folder-border: rgba(255, 255, 255, 0.30);\n}\n\n/* Widgets & Spotlight dock inside `.dsh-lp-root` must inherit `.dsh-lp-root`'s\n   live wallpaper & glass-style custom properties rather than shadowing them\n   with the standalone fallback declarations at the top of `tokens.css`. */\nbody .dsh-lp-root .dsh-lp-widget-card,\nbody .dsh-lp-root .dsh-lp-spotlight-dock,\nbody[data-ds-dark-theme] .dsh-lp-root .dsh-lp-widget-card,\nbody[data-ds-dark-theme] .dsh-lp-root .dsh-lp-spotlight-dock {\n  --lp-glass-bg: inherit;\n  --lp-glass-bg-strong: inherit;\n  --lp-glass-bg-subtle: inherit;\n  --lp-glass-bg-hover: inherit;\n  --lp-glass-border: inherit;\n  --lp-glass-border-strong: inherit;\n  --lp-glass-blur: inherit;\n  --lp-glass-specular: inherit;\n  --lp-shadow-card: inherit;\n  --lp-widget-ink-shadow: inherit;\n  --lp-ink-primary: inherit;\n  --lp-ink-secondary: inherit;\n  --lp-ink-muted: inherit;\n  --lp-dot-inactive: inherit;\n  --lp-dot-active: inherit;\n}\n\n.dsh-lp-sr-only {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  padding: 0;\n  margin: -1px;\n  overflow: hidden;\n  clip: rect(0, 0, 0, 0);\n  white-space: nowrap;\n  border: 0;\n}\n";

// src/client/styles/desktop.css
var desktop_default = `/* ==========================================================================
   @local/dsh-my-desktop \u2014 Desktop Canvas, Wallpaper, Grid, Icons & Shared Primitives
   ========================================================================== */

.dsh-lp-root {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background-color: var(--lp-surface-base);
  color: var(--lp-ink-primary);
  user-select: none;
  -webkit-user-select: none;
  -webkit-app-region: drag;
  font-family: var(--lp-font);
  isolation: isolate;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* ==========================================================================
   Background & Local Wallpaper Layer
   ========================================================================== */

.dsh-lp-bg-layer {
  position: absolute;
  inset: 0;
  z-index: var(--lp-z-bg);
  overflow: hidden;
  pointer-events: none;
}

.dsh-lp-preset-minimal {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    var(--lp-surface-base) 0%,
    color-mix(in srgb, var(--lp-surface-base) 96%, var(--lp-ink-primary)) 100%
  );
}

.dsh-lp-preset-glow {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(62% 54% at 18% 16%, rgba(99, 138, 255, 0.16) 0%, transparent 66%),
    radial-gradient(54% 48% at 84% 22%, rgba(167, 139, 250, 0.14) 0%, transparent 64%),
    radial-gradient(60% 56% at 54% 88%, rgba(56, 189, 248, 0.12) 0%, transparent 68%),
    radial-gradient(40% 38% at 78% 76%, rgba(244, 114, 182, 0.08) 0%, transparent 62%),
    var(--lp-surface-base);
}

body[data-ds-dark-theme] .dsh-lp-preset-glow,
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-preset-glow {
  background:
    radial-gradient(62% 54% at 18% 16%, rgba(79, 125, 255, 0.2) 0%, transparent 66%),
    radial-gradient(54% 48% at 84% 22%, rgba(147, 112, 248, 0.17) 0%, transparent 64%),
    radial-gradient(60% 56% at 52% 90%, rgba(34, 184, 207, 0.14) 0%, transparent 68%),
    radial-gradient(40% 36% at 80% 78%, rgba(236, 72, 153, 0.09) 0%, transparent 64%),
    var(--lp-surface-base);
}

.dsh-lp-preset-dotgrid {
  position: absolute;
  inset: 0;
  background-color: var(--lp-surface-base);
  background-image: radial-gradient(circle, var(--lp-dotgrid-color) 1.15px, transparent 1.15px);
  background-size: 24px 24px;
  background-position: center center;
}

/* Aurora Mesh \u2014 Silky northern-light fluid gradient mesh */
.dsh-lp-preset-aurora {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(66% 58% at 14% 18%, rgba(56, 189, 248, 0.30) 0%, transparent 64%),
    radial-gradient(58% 54% at 82% 20%, rgba(129, 140, 248, 0.28) 0%, transparent 62%),
    radial-gradient(68% 52% at 46% 78%, rgba(45, 212, 191, 0.24) 0%, transparent 66%),
    radial-gradient(48% 44% at 88% 82%, rgba(192, 132, 252, 0.20) 0%, transparent 60%),
    linear-gradient(135deg, #eef6fc 0%, #f1f4fc 48%, #edf8f6 100%);
}

body[data-ds-dark-theme] .dsh-lp-preset-aurora,
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-preset-aurora {
  background:
    radial-gradient(66% 56% at 16% 18%, rgba(20, 184, 166, 0.34) 0%, transparent 62%),
    radial-gradient(60% 54% at 82% 22%, rgba(99, 102, 241, 0.32) 0%, transparent 64%),
    radial-gradient(68% 50% at 50% 82%, rgba(14, 165, 233, 0.24) 0%, transparent 66%),
    radial-gradient(46% 42% at 86% 78%, rgba(168, 85, 247, 0.20) 0%, transparent 60%),
    linear-gradient(145deg, #07101c 0%, #0b1526 52%, #0a1721 100%);
}

/* Horizon \u2014 Soft layered alpine ridges & atmospheric mist (pure CSS + SVG) */
.dsh-lp-preset-horizon {
  position: absolute;
  inset: 0;
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 900' preserveAspectRatio='none'%3E%3Cpath d='M0 610 C220 515 410 565 650 500 C890 435 1130 520 1440 460 L1440 900 L0 900 Z' fill='%238ba5c4' fill-opacity='0.22'/%3E%3Cpath d='M0 680 C260 610 520 655 790 585 C1040 520 1240 605 1440 555 L1440 900 L0 900 Z' fill='%23647fa3' fill-opacity='0.24'/%3E%3Cpath d='M0 760 C310 700 580 745 920 685 C1150 645 1320 700 1440 675 L1440 900 L0 900 Z' fill='%234b6587' fill-opacity='0.26'/%3E%3C/svg%3E") center bottom / cover no-repeat,
    radial-gradient(72% 46% at 50% 42%, rgba(255, 237, 213, 0.58) 0%, transparent 72%),
    linear-gradient(180deg, #dbeafe 0%, #e9e7fb 36%, #f8e8ee 66%, #eef2f7 100%);
}

body[data-ds-dark-theme] .dsh-lp-preset-horizon,
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-preset-horizon {
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 900' preserveAspectRatio='none'%3E%3Cpath d='M0 610 C220 515 410 565 650 500 C890 435 1130 520 1440 460 L1440 900 L0 900 Z' fill='%231e2942' fill-opacity='0.58'/%3E%3Cpath d='M0 680 C260 610 520 655 790 585 C1040 520 1240 605 1440 555 L1440 900 L0 900 Z' fill='%23131b2e' fill-opacity='0.72'/%3E%3Cpath d='M0 760 C310 700 580 745 920 685 C1150 645 1320 700 1440 675 L1440 900 L0 900 Z' fill='%230b101d' fill-opacity='0.88'/%3E%3C/svg%3E") center bottom / cover no-repeat,
    radial-gradient(66% 42% at 50% 46%, rgba(129, 140, 248, 0.24) 0%, transparent 72%),
    linear-gradient(180deg, #0a1020 0%, #141d35 38%, #232846 68%, #101624 100%);
}

/* Studio Film \u2014 Warm editorial lighting with whisper-fine SVG film grain */
.dsh-lp-preset-studiofilm {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(68% 58% at 24% 22%, rgba(245, 178, 120, 0.28) 0%, transparent 64%),
    radial-gradient(62% 54% at 80% 76%, rgba(203, 168, 148, 0.24) 0%, transparent 66%),
    radial-gradient(50% 44% at 76% 18%, rgba(148, 163, 184, 0.14) 0%, transparent 60%),
    linear-gradient(160deg, #fbf6ee 0%, #f3e8da 52%, #ebe0d2 100%);
}

.dsh-lp-preset-studiofilm::after {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.065;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 160px 160px;
  pointer-events: none;
}

body[data-ds-dark-theme] .dsh-lp-preset-studiofilm,
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-preset-studiofilm {
  background:
    radial-gradient(64% 54% at 24% 22%, rgba(217, 138, 76, 0.24) 0%, transparent 64%),
    radial-gradient(58% 52% at 80% 78%, rgba(154, 92, 102, 0.20) 0%, transparent 64%),
    radial-gradient(48% 42% at 76% 18%, rgba(92, 108, 136, 0.16) 0%, transparent 60%),
    linear-gradient(160deg, #151210 0%, #1d1815 52%, #171312 100%);
}

body[data-ds-dark-theme] .dsh-lp-preset-studiofilm::after,
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-preset-studiofilm::after {
  opacity: 0.085;
}

.dsh-lp-wallpaper-canvas {
  position: absolute;
  inset: calc(-2.5 * var(--lp-blur-px, 0px));
  transition:
    opacity 380ms var(--lp-ease-out),
    filter 180ms ease;
}

.dsh-lp-wallpaper-canvas[data-blurred='true'],
.dsh-lp-wallpaper-canvas[data-transitioning='true'] {
  will-change: opacity, filter;
}

.dsh-lp-wallpaper-canvas.is-previous {
  z-index: 0;
}

.dsh-lp-wallpaper-canvas.is-current {
  z-index: 1;
}

.dsh-lp-scrim {
  position: absolute;
  inset: 0;
  z-index: 2;
  background-color: #000000;
  transition: opacity 160ms ease;
}

.dsh-lp-wallpaper-user-vignette {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  transition: opacity 120ms ease;
}

/* Subtle atmospheric edge & lower-region vignette activated automatically on
   bright snow/sky photographs when user scrim is low, protecting white desktop
   labels without muddying the photograph. */
.dsh-lp-wallpaper-vignette {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  opacity: 0;
  background:
    linear-gradient(
      180deg,
      rgba(10, 16, 28, 0.14) 0%,
      rgba(10, 16, 28, 0.02) 24%,
      rgba(10, 16, 28, 0.04) 44%,
      rgba(10, 16, 28, 0.18) 68%,
      rgba(10, 16, 28, 0.34) 86%,
      rgba(10, 16, 28, 0.42) 100%
    ),
    radial-gradient(
      120% 95% at 50% 42%,
      transparent 54%,
      rgba(10, 16, 28, 0.22) 100%
    );
  transition: opacity 320ms var(--lp-ease-out);
}

.dsh-lp-wallpaper-vignette[data-active='true'] {
  opacity: 1;
}

/* ==========================================================================
   Top Titlebar-Aligned Toolbar (Frameless on Canvas, Liquid Glass on Wallpaper)
   ========================================================================== */

.dsh-lp-header {
  position: relative;
  z-index: var(--lp-z-header);
  flex: none;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  /* Sit on the exact same top titlebar row (top: 10px) as DSH's [data-shell-leading] controls */
  padding-top: 10px;
  padding-left: calc(var(--dsh-frame-leading-clearance, 0px) + 16px);
  padding-right: 16px;
  padding-bottom: 4px;
  box-sizing: border-box;
  pointer-events: none;
}

.dsh-lp-on-wallpaper .dsh-lp-header {
  padding-top: 10px;
}

/* Default non-wallpaper mode: frameless 28\xD728 native-matched icon row
   mirroring DSH's top-left sidebar toggle & new-chat buttons. */
.dsh-lp-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 1px solid transparent;
  background: transparent;
  box-shadow: none;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  transition:
    opacity 240ms var(--lp-ease-out),
    transform 240ms var(--lp-ease-spring),
    background-color 180ms ease,
    border-color 180ms ease,
    box-shadow 180ms ease,
    padding 180ms ease;
}

.dsh-lp-toolbar[data-auto-hide='true']:not([data-edit-mode='true']):not([data-toolbar-pinned='true']) {
  opacity: 0.14;
}

.dsh-lp-header:hover .dsh-lp-toolbar[data-auto-hide='true'],
.dsh-lp-toolbar[data-auto-hide='true']:hover,
.dsh-lp-toolbar[data-auto-hide='true']:focus-within {
  opacity: 1;
}

.dsh-lp-toolbar-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, var(--lp-ink-secondary));
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease, transform 140ms var(--lp-ease-spring);
}

.dsh-lp-toolbar-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, var(--lp-glass-bg-hover));
  color: var(--dsw-alias-label-primary, var(--lp-ink-primary));
}

.dsh-lp-toolbar-btn[aria-expanded='true'],
.dsh-lp-toolbar-btn[data-active='true'] {
  background: var(--dsw-alias-interactive-bg-hover, var(--lp-accent-soft));
  color: var(--dsw-alias-label-primary, var(--lp-ink-primary));
}

.dsh-lp-toolbar-btn:active {
  transform: scale(0.93);
}

.dsh-lp-toolbar-btn:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: -2px;
}

.dsh-lp-toolbar-btn[data-tooltip]::after {
  content: attr(data-tooltip);
  position: absolute;
  top: calc(100% + 7px);
  right: 0;
  z-index: var(--lp-z-header);
  padding: 4px 9px;
  border-radius: 7px;
  background: rgba(15, 20, 30, 0.86);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.3;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transform: translateY(-2px) scale(0.97);
  pointer-events: none;
  transition:
    opacity 140ms ease,
    transform 160ms var(--lp-ease-spring),
    visibility 140ms ease;
}

@media (hover: hover) {
  .dsh-lp-toolbar-btn[data-tooltip]:hover::after,
  .dsh-lp-toolbar-btn[data-tooltip]:focus-visible::after {
    opacity: 1;
    visibility: visible;
    transform: translateY(0) scale(1);
    transition-delay: 120ms;
  }
}

.dsh-lp-toolbar-btn[aria-expanded='true']::after {
  opacity: 0 !important;
  visibility: hidden !important;
}

/* Wallpaper mode: single shared Apple liquid frosted glass capsule & button
   system governing both top-right .dsh-lp-toolbar and top-left [data-shell-leading].
   Auto-hide remains scoped exclusively to .dsh-lp-toolbar above. */
.dsh-lp-on-wallpaper .dsh-lp-toolbar,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 2px 3px;
  box-sizing: border-box;
  border: 1px solid var(--lp-glass-border);
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-bg);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-sm);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  -webkit-app-region: no-drag;
  transition:
    opacity 240ms var(--lp-ease-out),
    transform 240ms var(--lp-ease-spring),
    background-color 180ms ease,
    border-color 180ms ease,
    box-shadow 180ms ease,
    padding 180ms ease;
}

/* Normalize host ui-sidebar's inner .controls wrapper inside [data-shell-leading]
   so its spacing matches .dsh-lp-toolbar's 4px button gap. */
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] > div {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 0;
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button {
  width: 28px;
  height: 28px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  box-shadow: none;
  color: #1e293b;
  opacity: 1;
  transition:
    background-color 150ms ease,
    color 150ms ease,
    transform 140ms var(--lp-ease-spring);
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn > *,
.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn svg,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button > *,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button svg {
  color: inherit;
  opacity: 1;
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn:hover,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button:hover {
  background: rgba(255, 255, 255, 0.45);
  color: #0f172a;
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn[aria-expanded='true'],
.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn[data-active='true'],
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button[aria-expanded='true'],
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button[data-active='true'] {
  background: rgba(255, 255, 255, 0.62);
  color: #0f172a;
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn:active,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button:active {
  transform: scale(0.93);
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-btn:focus-visible,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active='false'])) [data-shell-leading] button:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: -2px;
}

.dsh-lp-on-wallpaper[data-color-scheme='dark'] .dsh-lp-toolbar-btn,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark']:not([data-desktop-active='false'])) [data-shell-leading] button {
  color: #f1f5f9;
}

.dsh-lp-on-wallpaper[data-color-scheme='dark'] .dsh-lp-toolbar-btn:hover,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark']:not([data-desktop-active='false'])) [data-shell-leading] button:hover {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}

.dsh-lp-on-wallpaper[data-color-scheme='dark'] .dsh-lp-toolbar-btn[aria-expanded='true'],
.dsh-lp-on-wallpaper[data-color-scheme='dark'] .dsh-lp-toolbar-btn[data-active='true'],
html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark']:not([data-desktop-active='false'])) [data-shell-leading] button[aria-expanded='true'],
html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme='dark']:not([data-desktop-active='false'])) [data-shell-leading] button[data-active='true'] {
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
}

/* ==========================================================================
   Main Carousel Stage & Responsive Grid
   ========================================================================== */

.dsh-lp-stage {
  position: relative;
  z-index: var(--lp-z-stage);
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  transition: transform 320ms var(--lp-ease-spring), opacity 240ms ease;
}

.dsh-lp-stage[data-dimmed='true'] {
  transform: scale(0.985);
  opacity: 0.42;
  pointer-events: none;
}

.dsh-lp-carousel-viewport {
  position: relative;
  width: 100%;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
}

.dsh-lp-carousel-track {
  display: flex;
  width: 100%;
  height: 100%;
  transition: transform 400ms var(--lp-ease-spring);
}

.dsh-lp-carousel-track[data-sliding='true'] {
  will-change: transform;
}

.dsh-lp-page-slide {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 44px 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.dsh-lp-carousel-track:not([data-sliding='true']) > .dsh-lp-page-slide[aria-hidden='true'] {
  content-visibility: hidden;
}

.dsh-lp-carousel-track:not([data-sliding='true']) > .dsh-lp-page-slide[aria-hidden='true'] * {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

.dsh-lp-root[data-compact='true'] .dsh-lp-page-slide {
  padding: 8px 20px 14px;
}

.dsh-lp-grid {
  --dsh-lp-cols: 5;
  --dsh-lp-rows: 4;
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--dsh-lp-cols), minmax(0, var(--lp-cell-width)));
  grid-template-rows: repeat(var(--dsh-lp-rows), minmax(0, var(--lp-cell-height)));
  column-gap: var(--lp-grid-col-gap);
  row-gap: var(--lp-grid-row-gap);
  width: fit-content;
  max-width: 100%;
  height: fit-content;
  max-height: 100%;
  box-sizing: border-box;
  align-items: stretch;
  justify-items: stretch;
}

.dsh-lp-grid-cell {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  padding-top: 2px;
  box-sizing: border-box;
  transition: transform 240ms var(--lp-ease-spring), opacity 180ms ease;
}

.dsh-lp-grid-cell-widget {
  align-items: stretch;
  justify-content: stretch;
  /* Horizontal inset matches 1x1 icon squircle edges (\`(cellWidth - iconSize) / 2\`);
     top matches icon squircle top (\`cell 2px + tile 4px = 6px\`) and bottom balances 2x2 to ~1:1. */
  padding: var(--lp-widget-pad-top) var(--lp-cell-inset-x) var(--lp-widget-pad-bottom);
  box-sizing: border-box;
}

.dsh-lp-grid-cell[data-drag-origin='true'] {
  opacity: 0.24;
  transform: scale(0.95);
}

.dsh-lp-grid-cell[data-drag-settling='true'] {
  opacity: 0 !important;
  pointer-events: none;
}

.dsh-lp-placeholder-outline {
  position: absolute;
  inset: 4px 10px 6px;
  border-radius: var(--lp-widget-radius);
  border: 1.5px dashed color-mix(in srgb, var(--lp-accent) 45%, transparent);
  background: color-mix(in srgb, var(--lp-accent) 6%, transparent);
  pointer-events: none;
}

.dsh-lp-grid-cell-widget .dsh-lp-placeholder-outline {
  inset: var(--lp-widget-pad-top) var(--lp-cell-inset-x) var(--lp-widget-pad-bottom);
}

/* ==========================================================================
   App Icon Tile & iPadOS Continuous-Curve Squircle
   ========================================================================== */

.dsh-lp-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 7px;
  width: 100%;
  max-width: var(--lp-cell-width);
  padding: 4px 2px;
  border: none;
  border-radius: 18px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  touch-action: none;
  -webkit-app-region: no-drag;
  outline: none;
  transition: transform 220ms var(--lp-ease-spring);
}

.dsh-lp-root[data-compact='true'] .dsh-lp-tile {
  gap: 5px;
}

.dsh-lp-tile:focus-visible .dsh-lp-squircle,
.dsh-lp-tile:focus-visible .dsh-lp-folder-squircle {
  outline: 2.5px solid var(--lp-accent);
  outline-offset: 3px;
}

.dsh-lp-squircle-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.dsh-lp-squircle {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--lp-icon-size);
  height: var(--lp-icon-size);
  border-radius: 22.37%;
  overflow: hidden;
  color: #ffffff;
  box-shadow:
    inset 0 0.5px 0 rgba(255, 255, 255, 0.38),
    inset 0 0 0 0.5px rgba(255, 255, 255, 0.16),
    var(--lp-icon-shadow);
  transition: transform 240ms var(--lp-ease-spring), box-shadow 240ms var(--lp-ease-out);
}

.dsh-lp-tile:hover .dsh-lp-squircle,
.dsh-lp-tile:active .dsh-lp-squircle {
  will-change: transform;
}

.dsh-lp-squircle::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  corner-shape: inherit;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.14) 0%,
    rgba(255, 255, 255, 0) 42%
  );
  pointer-events: none;
}

.dsh-lp-squircle[data-custom-icon='true'],
.dsh-lp-mini-squircle[data-custom-icon='true'] {
  background: linear-gradient(180deg, #ffffff 0%, #f4f6f9 100%);
  box-shadow:
    inset 0 0 0 0.5px rgba(15, 23, 42, 0.08),
    var(--lp-icon-shadow);
}

body[data-ds-dark-theme] .dsh-lp-squircle[data-custom-icon='true'],
body[data-ds-dark-theme] .dsh-lp-mini-squircle[data-custom-icon='true'],
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-squircle[data-custom-icon='true'],
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-mini-squircle[data-custom-icon='true'],
.dsh-lp-modal-backdrop[data-color-scheme='dark'] .dsh-lp-squircle[data-custom-icon='true'],
.dsh-lp-modal-backdrop[data-color-scheme='dark'] .dsh-lp-mini-squircle[data-custom-icon='true'],
.dsh-lp-drag-ghost[data-color-scheme='dark'] .dsh-lp-squircle[data-custom-icon='true'],
.dsh-lp-drag-ghost[data-color-scheme='dark'] .dsh-lp-mini-squircle[data-custom-icon='true'] {
  background: linear-gradient(180deg, rgba(48, 52, 64, 0.94) 0%, rgba(34, 37, 46, 0.94) 100%);
  box-shadow:
    inset 0 0 0 0.5px rgba(255, 255, 255, 0.14),
    var(--lp-icon-shadow);
}

.dsh-lp-squircle-custom-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  pointer-events: none;
}

.dsh-lp-squircle-custom-img[data-padded='true'] {
  width: 72%;
  height: 72%;
  object-fit: contain;
}

.dsh-lp-squircle-glyph {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  filter: drop-shadow(0 1px 1.5px rgba(0, 0, 0, 0.10));
  pointer-events: none;
}

.dsh-lp-squircle-glyph svg[stroke]:not([stroke='none']),
.dsh-lp-squircle-glyph svg [stroke]:not([stroke='none']) {
  stroke-width: 1.85;
}

.dsh-lp-squircle-monogram {
  position: relative;
  z-index: 1;
  font-family: 'SF Pro Rounded', -apple-system, BlinkMacSystemFont, 'Inter', 'PingFang SC', system-ui, sans-serif;
  font-size: 25px;
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1;
  color: #ffffff;
  pointer-events: none;
}

.dsh-lp-root[data-compact='true'] .dsh-lp-squircle-monogram {
  font-size: 22px;
}

@media (hover: hover) {
  .dsh-lp-tile:hover .dsh-lp-squircle,
  .dsh-lp-tile:hover .dsh-lp-folder-squircle {
    transform: translateY(-1.5px) scale(1.03);
    box-shadow:
      inset 0 0.5px 0 rgba(255, 255, 255, 0.42),
      inset 0 0 0 0.5px rgba(255, 255, 255, 0.2),
      var(--lp-icon-shadow-hover);
  }
}

.dsh-lp-tile:active .dsh-lp-squircle,
.dsh-lp-tile:active .dsh-lp-folder-squircle {
  transform: scale(0.95);
}

.dsh-lp-tile-label {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  padding: 0 2px;
  box-sizing: border-box;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.25;
  letter-spacing: -0.01em;
  text-align: center;
  color: var(--lp-tile-label-color);
  text-shadow: var(--lp-tile-label-shadow);
  word-break: break-word;
  pointer-events: none;
}

.dsh-lp-root[data-compact='true'] .dsh-lp-tile-label {
  font-size: 11.5px;
  line-height: 1.24;
  letter-spacing: -0.01em;
}

/* ==========================================================================
   Folder Tile (Live 2\xD72 Miniature Grid) & Merge Halo
   ========================================================================== */

.dsh-lp-folder-squircle {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 4px;
  padding: 7px;
  box-sizing: border-box;
  width: var(--lp-icon-size);
  height: var(--lp-icon-size);
  border-radius: 22.37%;
  background: var(--lp-folder-glass);
  border: 1px solid var(--lp-folder-border);
  box-shadow:
    inset 0 1px 0.75px rgba(255, 255, 255, 0.44),
    var(--lp-icon-shadow);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  transition: transform 240ms var(--lp-ease-spring), box-shadow 240ms var(--lp-ease-out), border-color 180ms ease;
}

.dsh-lp-on-wallpaper[data-glass-style='balanced'] .dsh-lp-folder-squircle {
  background: rgba(255, 255, 255, 0.34);
  border-color: rgba(255, 255, 255, 0.48);
}

.dsh-lp-on-wallpaper[data-color-scheme='dark'][data-glass-style='balanced'] .dsh-lp-folder-squircle {
  background: rgba(26, 29, 38, 0.44);
  border-color: rgba(255, 255, 255, 0.22);
}

.dsh-lp-mini-squircle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-radius: 24%;
  overflow: hidden;
  color: #ffffff;
  font-size: 9px;
  font-weight: 700;
  box-shadow: inset 0 0.5px 0.5px rgba(255, 255, 255, 0.35), 0 1px 2px rgba(0, 0, 0, 0.16);
}

.dsh-lp-mini-squircle img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.dsh-lp-merge-ring {
  position: absolute;
  inset: -9px;
  border-radius: 26%;
  background: rgba(255, 255, 255, 0.26);
  border: 2px solid color-mix(in srgb, var(--lp-accent) 76%, #ffffff);
  box-shadow:
    0 0 0 6px color-mix(in srgb, var(--lp-accent) 18%, transparent),
    inset 0 1px 1px rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(14px) saturate(170%);
  -webkit-backdrop-filter: blur(14px) saturate(170%);
  pointer-events: none;
  animation: dsh-lp-merge-pop 220ms var(--lp-ease-spring) forwards;
}

/* CSS Borders Level 4: corner-shape: squircle pulls curvature inward, requiring
   ~1.841x border-radius compensation to match iOS continuous-corner fullness. */
@supports (corner-shape: squircle) {
  .dsh-lp-squircle,
  .dsh-lp-folder-squircle {
    corner-shape: squircle;
    border-radius: 41.2%; /* 22.37% * 1.841 \u2248 41.2% */
  }

  .dsh-lp-mini-squircle {
    corner-shape: squircle;
    border-radius: 44%; /* 24% * 1.841 \u2248 44.2% */
  }

  .dsh-lp-merge-ring {
    corner-shape: squircle;
    border-radius: 47.9%; /* 26% * 1.841 \u2248 47.9% */
  }
}

.dsh-lp-merge-badge {
  position: absolute;
  top: -32px;
  left: 50%;
  transform: translateX(-50%);
  padding: 3px 10px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  white-space: nowrap;
  font-size: 11px;
  font-weight: 600;
  color: #ffffff;
  background: rgba(20, 24, 34, 0.86);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.24);
  pointer-events: none;
  z-index: 5;
  animation: dsh-lp-fade-in 140ms ease;
}

.dsh-lp-tile[data-merge-target='true'] .dsh-lp-squircle,
.dsh-lp-tile[data-merge-target='true'] .dsh-lp-folder-squircle {
  transform: scale(0.9);
}

/* ==========================================================================
   Edge-Drag Page Flip Hotzones & Drag Ghost
   ========================================================================== */

.dsh-lp-edge-zone {
  position: absolute;
  top: 72px;
  bottom: 108px;
  width: 48px;
  z-index: var(--lp-z-edge-zone);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity 180ms ease, background-color 180ms ease;
}

.dsh-lp-edge-zone-left {
  left: 0;
  border-radius: 0 20px 20px 0;
}

.dsh-lp-edge-zone-right {
  right: 0;
  border-radius: 20px 0 0 20px;
}

.dsh-lp-edge-zone[data-visible='true'] {
  opacity: 0.65;
}

.dsh-lp-edge-zone[data-armed='true'] {
  opacity: 1;
  background: color-mix(in srgb, var(--lp-accent) 16%, var(--lp-glass-bg));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: var(--lp-shadow-sm);
}

.dsh-lp-edge-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: var(--lp-ink-primary);
  font-size: 10px;
  font-weight: 600;
}

.dsh-lp-on-wallpaper .dsh-lp-edge-pill {
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.55);
}

.dsh-lp-drag-ghost {
  position: fixed;
  top: 0;
  left: 0;
  z-index: var(--lp-z-drag-ghost);
  pointer-events: none;
  will-change: transform;
  filter: drop-shadow(0 24px 36px rgba(0, 0, 0, 0.28));
}

.dsh-lp-drag-ghost .dsh-lp-squircle,
.dsh-lp-drag-ghost .dsh-lp-folder-squircle {
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.5),
    var(--lp-icon-shadow-drag);
}

.dsh-lp-drag-ghost[data-merge-armed='true'] .dsh-lp-tile-label {
  opacity: 0;
}

/* ==========================================================================
   Bottom Fixed Dock: Page Dots + Spotlight Slot
   ========================================================================== */

.dsh-lp-footer {
  position: relative;
  z-index: var(--lp-z-footer);
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 10px 20px 24px;
  box-sizing: border-box;
  pointer-events: none;
}

.dsh-lp-footer[data-empty='true'] {
  padding: 0 20px 12px;
  gap: 0;
}

.dsh-lp-page-dots-slot {
  height: 32px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.dsh-lp-page-dots {
  display: inline-flex;
  align-items: center;
  gap: 0;
  height: 32px;
  padding: 3px 8px;
  box-sizing: border-box;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-bg);
  border: 1px solid var(--lp-glass-border);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-sm);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  pointer-events: auto;
  -webkit-app-region: no-drag;
}

.dsh-lp-page-dot {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: transparent;
  cursor: pointer;
}

.dsh-lp-page-dot::before {
  content: '';
  display: block;
  width: 7px;
  height: 7px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-dot-inactive);
  transition: width 240ms var(--lp-ease-spring), background-color 180ms ease, transform 140ms ease;
}

.dsh-lp-page-dot:hover::before {
  transform: scale(1.22);
}

.dsh-lp-page-dot[aria-selected='true']::before {
  width: 20px;
  background: var(--lp-dot-active);
}

.dsh-lp-page-dot:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: -2px;
}

.dsh-lp-spotlight-slot {
  width: 100%;
  display: flex;
  justify-content: center;
  pointer-events: auto;
}

/* ==========================================================================
   Empty State & Shared Widget Surface Fallback
   ========================================================================== */

.dsh-lp-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 28px 32px;
  max-width: 380px;
  text-align: center;
  border-radius: var(--lp-radius-xl);
  background: var(--lp-glass-bg);
  border: 1px solid var(--lp-glass-border);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-md);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  -webkit-app-region: no-drag;
}

.dsh-lp-empty-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-empty-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--lp-ink-secondary);
}

.dsh-lp-widget-surface {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: var(--lp-widget-radius);
  overflow: hidden;
  background: var(--lp-glass-bg);
  border: 1px solid var(--lp-glass-border);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-card);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  color: var(--lp-ink-primary);
  box-sizing: border-box;
  -webkit-app-region: no-drag;
  transition: transform 220ms var(--lp-ease-spring), box-shadow 220ms ease, border-color 180ms ease;
}

@supports (corner-shape: squircle) {
  .dsh-lp-placeholder-outline,
  .dsh-lp-widget-surface {
    corner-shape: squircle;
    border-radius: var(--lp-widget-radius-squircle);
  }
}

/* ==========================================================================
   Unified Interactive Primitives (Buttons, Close, Switches, Segmented, Toast)
   ========================================================================== */

.dsh-lp-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  border: 1px solid transparent;
  font: inherit;
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background 150ms ease, border-color 150ms ease, transform 120ms ease, opacity 150ms ease;
}

.dsh-lp-pill-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.dsh-lp-pill-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.dsh-lp-pill-btn:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-pill-btn--xs {
  padding: 4px 10px;
  font-size: 11.5px;
  line-height: 16px;
}

.dsh-lp-pill-btn--primary {
  background: var(--lp-accent);
  color: var(--lp-accent-ink);
  box-shadow: 0 2px 10px rgba(37, 99, 235, 0.26);
}

.dsh-lp-pill-btn--primary:hover:not(:disabled) {
  filter: brightness(1.07);
}

.dsh-lp-pill-btn--subtle {
  background: var(--lp-glass-bg-subtle);
  border-color: var(--lp-glass-border);
  color: var(--lp-ink-primary);
}

.dsh-lp-pill-btn--subtle:hover:not(:disabled) {
  background: var(--lp-glass-bg-hover);
  border-color: var(--lp-glass-border-strong);
}

.dsh-lp-pill-btn--subtle.is-recording {
  background: var(--lp-accent-soft);
  border-color: var(--lp-accent);
  color: var(--lp-accent);
}

.dsh-lp-pill-btn--ghost {
  background: transparent;
  border-color: transparent;
  color: var(--lp-ink-secondary);
}

.dsh-lp-pill-btn--ghost:hover:not(:disabled) {
  background: var(--lp-glass-bg-hover);
  color: var(--lp-ink-primary);
}

.dsh-lp-pill-btn--danger {
  background: var(--lp-danger-soft);
  border-color: transparent;
  color: var(--lp-danger);
}

.dsh-lp-pill-btn--danger:hover:not(:disabled) {
  background: rgba(220, 38, 38, 0.2);
}

.dsh-lp-pill-btn--danger-solid {
  background: var(--lp-danger);
  color: #ffffff;
}

.dsh-lp-pill-btn--danger-solid:hover:not(:disabled) {
  filter: brightness(1.06);
}

.dsh-lp-icon-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  border: 1px solid var(--lp-glass-border);
  background: var(--lp-glass-bg-subtle);
  color: var(--lp-ink-secondary);
  cursor: pointer;
  flex: none;
  transition: background 140ms ease, color 140ms ease, transform 120ms ease;
}

.dsh-lp-icon-close-btn:hover {
  background: var(--lp-glass-bg-hover);
  color: var(--lp-ink-primary);
}

.dsh-lp-icon-close-btn:active {
  transform: scale(0.94);
}

.dsh-lp-icon-close-btn:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 42px;
  height: 24px;
  padding: 2px;
  border: none;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-border-strong);
  cursor: pointer;
  flex: none;
  transition: background 180ms ease;
}

.dsh-lp-switch.is-on {
  background: var(--lp-accent);
}

.dsh-lp-switch.is-disabled {
  opacity: 0.6;
}

.dsh-lp-switch:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-switch-thumb {
  width: 20px;
  height: 20px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.24);
  transform: translateX(0);
  transition: transform 200ms var(--lp-ease-spring);
}

.dsh-lp-switch.is-on .dsh-lp-switch-thumb {
  transform: translateX(18px);
}

.dsh-lp-segmented {
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 3px;
  padding: 3px;
  border-radius: 12px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
  width: 100%;
  box-sizing: border-box;
}

.dsh-lp-segmented-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 12px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--lp-ink-secondary);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease;
}

.dsh-lp-segmented-btn:hover:not(.is-active) {
  color: var(--lp-ink-primary);
}

.dsh-lp-segmented-btn.is-active {
  background: var(--lp-glass-bg-strong);
  color: var(--lp-ink-primary);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
}

.dsh-lp-inline-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 12px;
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 500;
}

.dsh-lp-inline-notice.is-error {
  background: var(--lp-danger-soft);
  color: var(--lp-danger);
  border: 1px solid rgba(220, 38, 38, 0.22);
}

.dsh-lp-inline-notice.is-warn {
  background: var(--lp-warn-soft);
  color: var(--lp-warn);
  border: 1px solid rgba(217, 119, 6, 0.25);
}

.dsh-lp-inline-notice.is-success {
  background: var(--lp-success-soft);
  color: var(--lp-success);
  border: 1px solid rgba(5, 150, 105, 0.24);
}

.dsh-lp-inline-notice.is-info {
  background: var(--lp-accent-soft);
  color: var(--lp-accent);
  border: 1px solid rgba(37, 99, 235, 0.24);
}

/* In-Desktop Floating Toast / Undo Banner */
.dsh-lp-toast {
  position: absolute;
  top: calc(var(--dsh-frame-top-clearance, 0px) + 16px);
  left: 50%;
  transform: translateX(-50%);
  z-index: var(--lp-z-toast);
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: min(460px, 88vw);
  padding: 8px 14px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-bg-strong);
  border: 1px solid var(--lp-glass-border);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-md);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  color: var(--lp-ink-primary);
  font-size: 13px;
  font-weight: 500;
  -webkit-app-region: no-drag;
  animation: dsh-lp-toast-in 220ms var(--lp-ease-spring);
}

.dsh-lp-settings-slot-host {
  position: relative;
  color: var(--lp-ink-primary);
}

.dsh-lp-toast[data-tone='danger'],
.dsh-lp-toast.is-danger {
  border-color: color-mix(in srgb, var(--lp-danger) 36%, transparent);
}

.dsh-lp-toast[data-tone='success'],
.dsh-lp-toast.is-success {
  border-color: color-mix(in srgb, var(--lp-success) 36%, transparent);
}

.dsh-lp-toast-text {
  min-width: 0;
  line-height: 1.35;
}

.dsh-lp-toast-undo {
  padding: 3px 10px;
  border: none;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-accent-soft);
  color: var(--lp-accent);
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
}

.dsh-lp-toast-undo:hover {
  background: color-mix(in srgb, var(--lp-accent) 24%, transparent);
}

.dsh-lp-toast-dismiss {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  color: var(--lp-ink-secondary);
  font: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.dsh-lp-toast-dismiss:hover {
  background: var(--lp-glass-bg-hover);
  color: var(--lp-ink-primary);
}

.dsh-lp-toast-dismiss:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

/* ==========================================================================
   Shared Keyframes
   ========================================================================== */

@keyframes dsh-lp-merge-pop {
  from { opacity: 0; transform: scale(0.84); }
  to { opacity: 1; transform: scale(1); }
}

@keyframes dsh-lp-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes dsh-lp-spring-in {
  from { opacity: 0; transform: scale(0.88) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

@keyframes dsh-lp-toast-in {
  from { opacity: 0; transform: translate(-50%, -10px) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, 0) scale(1); }
}

@keyframes dsh-lp-pulse-ring {
  0%, 100% { box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.28); }
  50% { box-shadow: 0 0 0 5px rgba(16, 185, 129, 0.08); }
}

@keyframes dsh-lp-drawer-in {
  from { transform: translate3d(28px, 0, 0); opacity: 0; }
  to { transform: translate3d(0, 0, 0); opacity: 1; }
}

@keyframes dsh-lp-modal-in {
  from { transform: scale(0.95) translateY(8px); opacity: 0; }
  to { transform: scale(1) translateY(0); opacity: 1; }
}

/* ==========================================================================
   iPadOS Jiggle Edit Mode, Done Capsule & Upgraded Widget Drag Ghost
   ========================================================================== */

.dsh-lp-toolbar[data-edit-mode='true'] {
  padding: 0;
  background: transparent;
  border-color: transparent;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.dsh-lp-toolbar-done-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 15px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  border: 1px solid var(--lp-glass-border-strong);
  background: var(--lp-glass-bg-strong);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-sm);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  color: var(--lp-ink-primary);
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  cursor: pointer;
  animation: dsh-lp-done-in 210ms var(--lp-ease-spring) both;
  transition: background-color 150ms ease, transform 140ms var(--lp-ease-spring), box-shadow 150ms ease;
}

.dsh-lp-toolbar-done-btn:hover {
  background: var(--lp-glass-bg-hover);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-md);
}

.dsh-lp-toolbar-done-btn:active {
  transform: scale(0.95);
}

.dsh-lp-toolbar-done-btn:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-done-btn {
  background: rgba(255, 255, 255, 0.78);
  border-color: rgba(255, 255, 255, 0.85);
  color: #0f172a;
}

.dsh-lp-on-wallpaper .dsh-lp-toolbar-done-btn:hover {
  background: rgba(255, 255, 255, 0.92);
}

.dsh-lp-on-wallpaper[data-color-scheme='dark'] .dsh-lp-toolbar-done-btn {
  background: rgba(30, 34, 46, 0.76);
  border-color: rgba(255, 255, 255, 0.24);
  color: #f8fafc;
}

.dsh-lp-on-wallpaper[data-color-scheme='dark'] .dsh-lp-toolbar-done-btn:hover {
  background: rgba(42, 47, 62, 0.88);
}

.dsh-lp-tile-shell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: var(--lp-cell-width);
}

.dsh-lp-widget-jiggle-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.dsh-lp-tile[data-edit-mode='true']:hover .dsh-lp-squircle,
.dsh-lp-tile[data-edit-mode='true']:hover .dsh-lp-folder-squircle,
.dsh-lp-grid-cell[data-edit-mode='true'] .dsh-lp-tile:hover .dsh-lp-folder-squircle {
  transform: none;
}

/* iOS / iPadOS SpringBoard dual-axis asynchronous jiggle (rotation + independent 2D micro-drift).
   Per-item CSS variables (--lp-jiggle-*) are injected deterministically from each item's ID
   and footprint; :nth-child fallbacks match specificity cleanly if variables are absent. */
.dsh-lp-grid-cell[data-edit-mode='true']:not([data-drag-origin='true']):not([data-drag-settling='true']) .dsh-lp-tile-shell,
.dsh-lp-grid-cell[data-edit-mode='true']:not([data-drag-origin='true']):not([data-drag-settling='true']) > .dsh-lp-tile,
.dsh-lp-folder-cell[data-edit-mode='true']:not([data-drag-origin='true']):not([data-drag-settling='true']) .dsh-lp-tile-shell {
  animation-name: dsh-lp-jiggle, dsh-lp-jiggle-drift;
  animation-duration: var(--lp-jiggle-rot-dur, 134ms), var(--lp-jiggle-pos-dur, 172ms);
  animation-timing-function: ease-in-out, ease-in-out;
  animation-iteration-count: infinite, infinite;
  animation-direction: var(--lp-jiggle-rot-dir, alternate), var(--lp-jiggle-pos-dir, alternate-reverse);
  animation-delay: var(--lp-jiggle-rot-delay, 0ms), var(--lp-jiggle-pos-delay, -45ms);
  transform-origin: var(--lp-jiggle-origin, 50% 40%);
  will-change: transform, rotate, translate;
}

.dsh-lp-grid-cell-widget[data-edit-mode='true']:not([data-drag-origin='true']):not([data-drag-settling='true']) .dsh-lp-widget-jiggle-wrap {
  animation-name: dsh-lp-jiggle-widget, dsh-lp-jiggle-drift;
  animation-duration: var(--lp-jiggle-rot-dur, 152ms), var(--lp-jiggle-pos-dur, 192ms);
  animation-timing-function: ease-in-out, ease-in-out;
  animation-iteration-count: infinite, infinite;
  animation-direction: var(--lp-jiggle-rot-dir, alternate), var(--lp-jiggle-pos-dir, alternate-reverse);
  animation-delay: var(--lp-jiggle-rot-delay, -35ms), var(--lp-jiggle-pos-delay, -95ms);
  transform-origin: var(--lp-jiggle-origin, 50% 50%);
  will-change: transform, rotate, translate;
}

/* Apple-style translucent circular '-' corner badge */
.dsh-lp-jiggle-remove-btn {
  position: absolute;
  top: -3px;
  left: calc(50% - var(--lp-icon-size) / 2 - 7px);
  z-index: 6;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: 50%;
  corner-shape: round;
  border: 0.5px solid rgba(15, 23, 42, 0.14);
  background: rgba(236, 239, 245, 0.92);
  color: #334155;
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.18),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(12px) saturate(160%);
  -webkit-backdrop-filter: blur(12px) saturate(160%);
  cursor: pointer;
  -webkit-app-region: no-drag;
  animation: dsh-lp-badge-in 180ms var(--lp-ease-spring) both;
  transition: transform 140ms var(--lp-ease-spring), background-color 140ms ease, color 140ms ease;
}

.dsh-lp-jiggle-remove-btn.is-widget {
  top: -7px;
  left: -7px;
}

.dsh-lp-jiggle-remove-btn:hover {
  transform: scale(1.12);
  background: rgba(255, 255, 255, 0.98);
  color: #0f172a;
}

.dsh-lp-jiggle-remove-btn:active {
  transform: scale(0.92);
}

.dsh-lp-jiggle-remove-btn:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

body[data-ds-dark-theme] .dsh-lp-jiggle-remove-btn,
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-jiggle-remove-btn,
.dsh-lp-modal-backdrop[data-color-scheme='dark'] .dsh-lp-jiggle-remove-btn {
  background: rgba(66, 70, 82, 0.9);
  border-color: rgba(255, 255, 255, 0.2);
  color: #f8fafc;
  box-shadow:
    0 2px 7px rgba(0, 0, 0, 0.36),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.24);
}

body[data-ds-dark-theme] .dsh-lp-jiggle-remove-btn:hover,
.dsh-lp-root[data-color-scheme='dark'] .dsh-lp-jiggle-remove-btn:hover,
.dsh-lp-modal-backdrop[data-color-scheme='dark'] .dsh-lp-jiggle-remove-btn:hover {
  background: rgba(88, 94, 110, 0.96);
}

.dsh-lp-jiggle-remove-minus {
  display: block;
  width: 10px;
  height: 1.85px;
  border-radius: 2px;
  background: currentColor;
}

/* Upgraded Frosted Glass Widget Drag Ghost */
.dsh-lp-drag-ghost.is-settling {
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.14));
}

.dsh-lp-widget-drag-ghost {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 16px;
  box-sizing: border-box;
  border-radius: var(--lp-widget-radius);
  background: var(--lp-glass-bg-strong);
  border: 1px solid var(--lp-glass-border-strong);
  box-shadow:
    var(--lp-glass-specular),
    0 20px 44px rgba(15, 23, 42, 0.22);
  backdrop-filter: blur(28px) saturate(190%);
  -webkit-backdrop-filter: blur(28px) saturate(190%);
  color: var(--lp-ink-primary);
  overflow: hidden;
}

@supports (corner-shape: squircle) {
  .dsh-lp-widget-drag-ghost {
    corner-shape: squircle;
    border-radius: var(--lp-widget-radius-squircle);
  }
}

.dsh-lp-widget-drag-ghost-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dsh-lp-widget-drag-ghost-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--lp-accent);
  box-shadow: 0 0 0 3px var(--lp-accent-soft);
  flex: none;
}

.dsh-lp-widget-drag-ghost-title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--lp-ink-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-lp-widget-drag-ghost-badge {
  flex: none;
  padding: 2px 8px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
  color: var(--lp-ink-secondary);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.dsh-lp-widget-drag-ghost-preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
  opacity: 0.72;
}

.dsh-lp-widget-drag-ghost-bar {
  display: block;
  height: 9px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: color-mix(in srgb, var(--lp-ink-secondary) 16%, transparent);
}

.dsh-lp-widget-drag-ghost-bar.is-wide {
  width: 78%;
}

.dsh-lp-widget-drag-ghost-bar.is-mid {
  width: 56%;
}

.dsh-lp-widget-drag-ghost-bar.is-short {
  width: 38%;
}

@keyframes dsh-lp-jiggle {
  0% { rotate: calc(var(--lp-jiggle-deg, 2deg) * -1); }
  100% { rotate: var(--lp-jiggle-deg, 2deg); }
}

@keyframes dsh-lp-jiggle-widget {
  0% { rotate: calc(var(--lp-jiggle-deg, 0.85deg) * -1); }
  100% { rotate: var(--lp-jiggle-deg, 0.85deg); }
}

@keyframes dsh-lp-jiggle-drift {
  0% { translate: calc(var(--lp-jiggle-tx, 0.65px) * -1) var(--lp-jiggle-ty, 0.55px) 0; }
  100% { translate: var(--lp-jiggle-tx, 0.65px) calc(var(--lp-jiggle-ty, 0.55px) * -1) 0; }
}

@keyframes dsh-lp-badge-in {
  from { opacity: 0; transform: scale(0.55); }
  to { opacity: 1; transform: scale(1); }
}

@keyframes dsh-lp-done-in {
  from { opacity: 0; transform: scale(0.9) translateY(-2px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .dsh-lp-grid-cell[data-edit-mode='true'] .dsh-lp-tile-shell,
  .dsh-lp-grid-cell[data-edit-mode='true'] > .dsh-lp-tile,
  .dsh-lp-folder-cell[data-edit-mode='true'] .dsh-lp-tile-shell,
  .dsh-lp-grid-cell-widget[data-edit-mode='true'] .dsh-lp-widget-jiggle-wrap {
    animation: none !important;
    transform: none !important;
    rotate: none !important;
    translate: none !important;
  }
}

/* ==========================================================================
   Phase 3B \u2014 Custom Emoji Symbols, Large Minimalist Mode & iPadOS 18 Icon Styles
   ========================================================================== */

.dsh-lp-squircle-emoji {
  position: relative;
  z-index: 1;
  font-size: 30px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.18));
  pointer-events: none;
}

.dsh-lp-mini-squircle .dsh-lp-squircle-emoji {
  font-size: 11px;
  filter: none;
}

/* Subtle hover tooltip used only in Large Icon Minimalist (label-free) Mode */
.dsh-lp-tile-hover-tip {
  position: absolute;
  left: 50%;
  bottom: -24px;
  transform: translate(-50%, 4px) scale(0.96);
  z-index: 12;
  max-width: 156px;
  padding: 3px 10px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: rgba(15, 20, 30, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.26);
  backdrop-filter: blur(18px) saturate(165%);
  -webkit-backdrop-filter: blur(18px) saturate(165%);
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.3;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 160ms ease,
    transform 200ms var(--lp-ease-spring),
    visibility 160ms ease;
}

/* Large Icon Minimalist Mode: hide labels, enlarge inner glyphs, reveal hover tip */
.dsh-lp-root[data-icon-size='large'] .dsh-lp-tile {
  gap: 0;
  padding: 6px 2px;
}

.dsh-lp-root[data-icon-size='large'] .dsh-lp-tile-label {
  display: none;
}

.dsh-lp-root[data-icon-size='large'] .dsh-lp-squircle-glyph svg {
  transform: scale(1.16);
}

.dsh-lp-root[data-icon-size='large'] .dsh-lp-squircle-monogram {
  font-size: 30px;
}

.dsh-lp-root[data-icon-size='large'] .dsh-lp-squircle-emoji {
  font-size: 36px;
}

.dsh-lp-root[data-icon-size='large'] .dsh-lp-folder-squircle {
  gap: 5px;
  padding: 8px;
}

@media (hover: hover) {
  .dsh-lp-root[data-icon-size='large'] .dsh-lp-tile:hover .dsh-lp-tile-hover-tip,
  .dsh-lp-root[data-icon-size='large'] .dsh-lp-tile:focus-visible .dsh-lp-tile-hover-tip {
    opacity: 1;
    visibility: visible;
    transform: translate(-50%, 0) scale(1);
  }
}

.dsh-lp-root[data-icon-size='large'] .dsh-lp-tile[data-edit-mode='true'] .dsh-lp-tile-hover-tip {
  opacity: 0 !important;
  visibility: hidden !important;
}

/* ---- iPadOS 18 Dark Icons Style (Deep Charcoal Brushed Metal + Soft Neon Inner Accent) ---- */
.dsh-lp-root[data-icon-style='dark'] .dsh-lp-squircle,
.dsh-lp-modal-backdrop[data-icon-style='dark'] .dsh-lp-squircle,
.dsh-lp-drag-ghost[data-icon-style='dark'] .dsh-lp-squircle {
  background: linear-gradient(175deg, #2e323d 0%, #1d2028 52%, #14171e 100%) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    inset 0 -0.5px 0 rgba(0, 0, 0, 0.55),
    inset 0 0 0 0.75px rgba(255, 255, 255, 0.10),
    0 4px 12px rgba(0, 0, 0, 0.36),
    0 10px 24px -6px rgba(0, 0, 0, 0.44);
}

.dsh-lp-root[data-icon-style='dark'] .dsh-lp-squircle::after,
.dsh-lp-modal-backdrop[data-icon-style='dark'] .dsh-lp-squircle::after,
.dsh-lp-drag-ghost[data-icon-style='dark'] .dsh-lp-squircle::after {
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.13) 0%,
    rgba(255, 255, 255, 0.02) 38%,
    rgba(0, 0, 0, 0.14) 100%
  );
}

.dsh-lp-root[data-icon-style='dark'] .dsh-lp-squircle-glyph,
.dsh-lp-root[data-icon-style='dark'] .dsh-lp-squircle-monogram,
.dsh-lp-modal-backdrop[data-icon-style='dark'] .dsh-lp-squircle-glyph,
.dsh-lp-modal-backdrop[data-icon-style='dark'] .dsh-lp-squircle-monogram,
.dsh-lp-drag-ghost[data-icon-style='dark'] .dsh-lp-squircle-glyph,
.dsh-lp-drag-ghost[data-icon-style='dark'] .dsh-lp-squircle-monogram {
  color: var(--lp-swatch-dark-accent, #7cb4ff);
  filter: drop-shadow(0 0 8px color-mix(in srgb, var(--lp-swatch-dark-accent, #7cb4ff) 42%, transparent));
}

.dsh-lp-root[data-icon-style='dark'] .dsh-lp-squircle-custom-img,
.dsh-lp-modal-backdrop[data-icon-style='dark'] .dsh-lp-squircle-custom-img,
.dsh-lp-drag-ghost[data-icon-style='dark'] .dsh-lp-squircle-custom-img {
  filter: brightness(0.92) contrast(1.06) saturate(1.1);
}

.dsh-lp-root[data-icon-style='dark'] .dsh-lp-folder-squircle,
.dsh-lp-drag-ghost[data-icon-style='dark'] .dsh-lp-folder-squircle {
  background: linear-gradient(175deg, rgba(36, 40, 50, 0.78) 0%, rgba(20, 23, 30, 0.84) 100%);
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 6px 18px rgba(0, 0, 0, 0.40);
}

.dsh-lp-root[data-icon-style='dark'] .dsh-lp-mini-squircle,
.dsh-lp-drag-ghost[data-icon-style='dark'] .dsh-lp-mini-squircle {
  background: linear-gradient(175deg, #2d313c 0%, #161920 100%) !important;
  color: var(--lp-swatch-dark-accent, #7cb4ff);
  box-shadow:
    inset 0 0.5px 0 rgba(255, 255, 255, 0.20),
    0 1px 3px rgba(0, 0, 0, 0.36);
}

.dsh-lp-root[data-icon-style='dark'] .dsh-lp-mini-squircle .dsh-lp-squircle-glyph {
  color: var(--lp-swatch-dark-accent, #7cb4ff);
  filter: none;
}

/* ---- iPadOS 18 Tinted Liquid Glass Style (Monochrome Translucent Glass + Hue Slider) ---- */
.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-squircle,
.dsh-lp-modal-backdrop[data-icon-style='tinted'] .dsh-lp-squircle,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-squircle {
  background: linear-gradient(
    160deg,
    hsl(var(--lp-icon-tint-hue, 216) 42% 28% / 0.62) 0%,
    hsl(var(--lp-icon-tint-hue, 216) 36% 15% / 0.78) 100%
  ) !important;
  backdrop-filter: blur(22px) saturate(165%);
  -webkit-backdrop-filter: blur(22px) saturate(165%);
  box-shadow:
    inset 0 1px 0 hsl(var(--lp-icon-tint-hue, 216) 95% 88% / 0.44),
    inset 0 -0.5px 0 hsl(var(--lp-icon-tint-hue, 216) 50% 8% / 0.45),
    inset 0 0 0 0.75px hsl(var(--lp-icon-tint-hue, 216) 90% 80% / 0.30),
    0 4px 14px hsl(var(--lp-icon-tint-hue, 216) 45% 8% / 0.34),
    0 10px 24px -6px hsl(var(--lp-icon-tint-hue, 216) 50% 10% / 0.38);
}

.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-squircle::after,
.dsh-lp-modal-backdrop[data-icon-style='tinted'] .dsh-lp-squircle::after,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-squircle::after {
  background: linear-gradient(
    180deg,
    hsl(var(--lp-icon-tint-hue, 216) 95% 92% / 0.24) 0%,
    hsl(var(--lp-icon-tint-hue, 216) 85% 78% / 0.04) 44%,
    transparent 100%
  );
}

.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-squircle-glyph,
.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-squircle-monogram,
.dsh-lp-modal-backdrop[data-icon-style='tinted'] .dsh-lp-squircle-glyph,
.dsh-lp-modal-backdrop[data-icon-style='tinted'] .dsh-lp-squircle-monogram,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-squircle-glyph,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-squircle-monogram {
  color: hsl(var(--lp-icon-tint-hue, 216) 92% 84%);
  filter: drop-shadow(0 1px 6px hsl(var(--lp-icon-tint-hue, 216) 90% 62% / 0.38));
}

.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-squircle-emoji,
.dsh-lp-modal-backdrop[data-icon-style='tinted'] .dsh-lp-squircle-emoji,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-squircle-emoji {
  filter: grayscale(0.85) sepia(0.32) saturate(1.9) hue-rotate(calc(var(--lp-icon-tint-hue, 216) * 1deg - 38deg)) brightness(1.08);
}

.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-squircle-custom-img,
.dsh-lp-modal-backdrop[data-icon-style='tinted'] .dsh-lp-squircle-custom-img,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-squircle-custom-img {
  filter: grayscale(1) sepia(0.36) saturate(2.1) hue-rotate(calc(var(--lp-icon-tint-hue, 216) * 1deg - 38deg)) brightness(1.06) contrast(1.04);
}

.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-folder-squircle,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-folder-squircle {
  background: linear-gradient(
    160deg,
    hsl(var(--lp-icon-tint-hue, 216) 36% 24% / 0.56) 0%,
    hsl(var(--lp-icon-tint-hue, 216) 32% 14% / 0.70) 100%
  );
  border-color: hsl(var(--lp-icon-tint-hue, 216) 86% 80% / 0.30);
  box-shadow:
    inset 0 1px 0 hsl(var(--lp-icon-tint-hue, 216) 95% 88% / 0.36),
    0 6px 18px hsl(var(--lp-icon-tint-hue, 216) 45% 8% / 0.34);
}

.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-mini-squircle,
.dsh-lp-drag-ghost[data-icon-style='tinted'] .dsh-lp-mini-squircle {
  background: hsl(var(--lp-icon-tint-hue, 216) 40% 22% / 0.72) !important;
  color: hsl(var(--lp-icon-tint-hue, 216) 92% 84%);
  box-shadow:
    inset 0 0.5px 0 hsl(var(--lp-icon-tint-hue, 216) 95% 86% / 0.36),
    0 1px 3px rgba(0, 0, 0, 0.28);
}

.dsh-lp-root[data-icon-style='tinted'] .dsh-lp-mini-squircle .dsh-lp-squircle-glyph {
  color: hsl(var(--lp-icon-tint-hue, 216) 92% 84%);
  filter: none;
}

`;

// src/client/styles/widgets.css
var widgets_default = "/* ==========================================================================\n   @local/dsh-my-desktop \u2014 Open Widget Ecosystem & Built-in Boutique Widgets\n   True Apple iPadOS 18 / visionOS Liquid Frosted Glass surfaces.\n   ========================================================================== */\n\n.dsh-lp-widget-card {\n  position: relative;\n  width: 100%;\n  height: 100%;\n  min-width: 0;\n  min-height: 0;\n  box-sizing: border-box;\n  border-radius: var(--lp-widget-radius);\n  background: var(--lp-glass-bg);\n  border: 1px solid var(--lp-glass-border);\n  box-shadow: var(--lp-shadow-card), var(--lp-glass-specular);\n  backdrop-filter: var(--lp-glass-blur);\n  -webkit-backdrop-filter: var(--lp-glass-blur);\n  color: var(--lp-ink-primary);\n  text-shadow: var(--lp-widget-ink-shadow);\n  overflow: hidden;\n  touch-action: none;\n  -webkit-app-region: no-drag;\n  transition:\n    transform 200ms var(--lp-ease-spring),\n    box-shadow 200ms ease,\n    border-color 180ms ease,\n    background-color 200ms ease;\n}\n\n@supports (corner-shape: squircle) {\n  .dsh-lp-widget-card {\n    corner-shape: squircle;\n    border-radius: var(--lp-widget-radius-squircle);\n  }\n}\n\n.dsh-lp-widget-card:hover {\n  border-color: var(--lp-glass-border-strong);\n}\n\n.dsh-lp-widget-card button,\n.dsh-lp-widget-card a,\n.dsh-lp-widget-card input,\n.dsh-lp-widget-card textarea,\n.dsh-lp-widget-card select,\n.dsh-lp-widget-card [data-no-drag='true'],\n.dsh-lp-widget-card [data-lp-widget-scroll='true'] {\n  touch-action: manipulation;\n}\n\n.dsh-lp-widget-inner {\n  width: 100%;\n  height: 100%;\n  min-width: 0;\n  min-height: 0;\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n}\n\n.dsh-lp-widget-more-btn {\n  position: absolute;\n  top: 0;\n  right: 0;\n  z-index: 4;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 44px;\n  height: 44px;\n  padding: 0;\n  border: 0;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: transparent;\n  color: var(--lp-ink-secondary);\n  opacity: 0;\n  pointer-events: auto;\n  cursor: pointer;\n  transition: opacity 180ms ease, color 140ms ease;\n}\n\n.dsh-lp-widget-more-btn::before {\n  content: '';\n  position: absolute;\n  top: 10px;\n  right: 10px;\n  width: 24px;\n  height: 24px;\n  box-sizing: border-box;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  z-index: 0;\n  border: 1px solid var(--lp-glass-border);\n  background: var(--lp-glass-bg-subtle);\n  transition: background 140ms ease, border-color 140ms ease;\n}\n\n.dsh-lp-widget-more-btn > svg {\n  position: relative;\n  z-index: 1;\n}\n\n.dsh-lp-widget-card:hover .dsh-lp-widget-more-btn,\n.dsh-lp-widget-card:focus-within .dsh-lp-widget-more-btn,\n.dsh-lp-widget-more-btn[aria-expanded='true'],\n.dsh-lp-widget-more-btn:hover,\n.dsh-lp-widget-more-btn:focus-visible {\n  opacity: 0.9;\n}\n\n@media (hover: none) {\n  .dsh-lp-widget-more-btn {\n    opacity: 0.45;\n  }\n}\n\n.dsh-lp-widget-more-btn:hover {\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-widget-more-btn:hover::before {\n  border-color: var(--lp-glass-border-strong);\n  background: var(--lp-glass-bg-hover);\n}\n\n.dsh-lp-widget-more-btn:focus-visible {\n  outline: none;\n}\n\n.dsh-lp-widget-more-btn:focus-visible::before {\n  outline: 2px solid var(--lp-accent);\n  outline-offset: 2px;\n}\n\n/* ErrorBoundary Crash Fallback */\n.dsh-lp-widget-fallback {\n  width: 100%;\n  height: 100%;\n  padding: 14px;\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 8px;\n  text-align: center;\n}\n\n.dsh-lp-widget-fallback-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 32px;\n  height: 32px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-warn-soft);\n  color: var(--lp-warn);\n}\n\n.dsh-lp-widget-fallback-copy {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 0;\n  max-width: 100%;\n}\n\n.dsh-lp-widget-fallback-title {\n  font-size: 13px;\n  font-weight: 600;\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-widget-fallback-sub {\n  font-size: 11.5px;\n  color: var(--lp-ink-muted);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  max-width: 220px;\n}\n\n.dsh-lp-widget-fallback-actions {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex-wrap: wrap;\n  gap: 6px;\n  margin-top: 2px;\n}\n\n/* Widget Context Menu */\n.dsh-lp-widget-menu-backdrop {\n  position: fixed;\n  inset: 0;\n  z-index: calc(var(--lp-z-context-menu, 130) - 1);\n  background: transparent;\n  -webkit-app-region: no-drag;\n}\n\n.dsh-lp-widget-menu {\n  position: fixed;\n  z-index: var(--lp-z-context-menu);\n  width: 216px;\n  max-height: calc(100vh - 24px);\n  overflow-y: auto;\n  padding: 8px;\n  box-sizing: border-box;\n  border-radius: 16px;\n  background: var(--lp-glass-bg-strong);\n  border: 1px solid var(--lp-glass-border-strong);\n  box-shadow: var(--lp-shadow-float), var(--lp-glass-specular);\n  backdrop-filter: blur(28px) saturate(185%);\n  -webkit-backdrop-filter: blur(28px) saturate(185%);\n  -webkit-app-region: no-drag;\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n}\n\n.dsh-lp-widget-menu.has-settings {\n  width: 244px;\n}\n\n.dsh-lp-widget-menu-section-title {\n  padding: 2px 8px 4px;\n  font-size: 11px;\n  font-weight: 600;\n  letter-spacing: 0.03em;\n  color: var(--lp-ink-muted);\n}\n\n.dsh-lp-widget-menu-sizes {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 5px;\n  padding: 0 4px 4px;\n}\n\n.dsh-lp-widget-size-chip {\n  padding: 4px 9px;\n  border-radius: 8px;\n  border: 1px solid var(--lp-glass-border);\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-secondary);\n  font: inherit;\n  font-size: 11.5px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  cursor: pointer;\n  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;\n}\n\n.dsh-lp-widget-size-chip:hover {\n  background: var(--lp-glass-bg-hover);\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-widget-size-chip:focus-visible,\n.dsh-lp-widget-menu-item:focus-visible {\n  outline: 2px solid var(--lp-accent);\n  outline-offset: 2px;\n}\n\n.dsh-lp-widget-size-chip.is-active {\n  background: var(--lp-accent);\n  border-color: var(--lp-accent);\n  color: var(--lp-accent-ink);\n}\n\n.dsh-lp-widget-menu-divider {\n  height: 1px;\n  margin: 2px 4px;\n  background: var(--lp-glass-border);\n}\n\n/* Protocol v2 Declarative Widget Settings inside \u22EF Menu */\n.dsh-lp-widget-menu-settings {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 2px 2px 4px;\n}\n\n.dsh-lp-widget-menu-setting-block {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n}\n\n.dsh-lp-widget-menu-setting-block.is-text {\n  padding: 0 4px;\n}\n\n.dsh-lp-widget-menu-setting-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 2px 6px;\n  min-width: 0;\n}\n\n.dsh-lp-widget-menu-setting-label {\n  font-size: 11.5px;\n  font-weight: 550;\n  color: var(--lp-ink-secondary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-widget-menu-select,\n.dsh-lp-widget-menu-input {\n  box-sizing: border-box;\n  padding: 4px 8px;\n  border-radius: 8px;\n  border: 1px solid var(--lp-glass-border);\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-primary);\n  font: inherit;\n  font-size: 11.5px;\n  outline: none;\n  user-select: text;\n  -webkit-user-select: text;\n  transition: border-color 140ms ease, box-shadow 140ms ease;\n}\n\n.dsh-lp-widget-menu-select {\n  max-width: 124px;\n  cursor: pointer;\n}\n\n.dsh-lp-widget-menu-input {\n  width: 100%;\n}\n\n.dsh-lp-widget-menu-input.is-number {\n  width: 64px;\n  text-align: right;\n  font-variant-numeric: tabular-nums;\n}\n\n.dsh-lp-widget-menu-select:focus-visible,\n.dsh-lp-widget-menu-input:focus-visible {\n  border-color: var(--lp-accent);\n  box-shadow: 0 0 0 2px var(--lp-accent-soft);\n}\n\n.dsh-lp-widget-menu-number-wrap {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  flex: none;\n}\n\n.dsh-lp-widget-menu-unit {\n  font-size: 11px;\n  color: var(--lp-ink-muted);\n}\n\n.dsh-lp-widget-menu-switch {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  width: 32px;\n  height: 19px;\n  padding: 2px;\n  border: none;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-glass-border-strong);\n  cursor: pointer;\n  flex: none;\n  transition: background-color 160ms ease;\n}\n\n.dsh-lp-widget-menu-switch.is-checked {\n  background: var(--lp-accent);\n}\n\n.dsh-lp-widget-menu-switch:focus-visible {\n  outline: 2px solid var(--lp-accent);\n  outline-offset: 2px;\n}\n\n.dsh-lp-widget-menu-switch-thumb {\n  width: 15px;\n  height: 15px;\n  border-radius: 50%;\n  corner-shape: round;\n  background: #ffffff;\n  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);\n  transform: translateX(0);\n  transition: transform 180ms var(--lp-ease-spring);\n}\n\n.dsh-lp-widget-menu-switch.is-checked .dsh-lp-widget-menu-switch-thumb {\n  transform: translateX(13px);\n}\n\n.dsh-lp-widget-menu-item {\n  display: flex;\n  align-items: center;\n  width: 100%;\n  padding: 7px 10px;\n  border: none;\n  border-radius: 10px;\n  background: transparent;\n  color: var(--lp-ink-primary);\n  font: inherit;\n  font-size: 12.5px;\n  font-weight: 500;\n  text-align: left;\n  cursor: pointer;\n  transition: background 120ms ease;\n}\n\n.dsh-lp-widget-menu-item:hover,\n.dsh-lp-widget-menu-item:focus-visible {\n  background: var(--lp-glass-bg-hover);\n}\n\n.dsh-lp-widget-menu-item.is-danger {\n  color: var(--lp-danger);\n}\n\n.dsh-lp-widget-menu-item.is-danger:hover {\n  background: var(--lp-danger-soft);\n}\n\n/* ==========================================================================\n   Built-in Widget 1: Clock & Date (`my-desktop:clock`)\n   ========================================================================== */\n\n.dsh-lp-clock {\n  width: 100%;\n  height: 100%;\n  padding: var(--lp-widget-padding);\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  font-variant-numeric: tabular-nums;\n  position: relative;\n  overflow: hidden;\n}\n\n.dsh-lp-clock::before {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  opacity: 0.30;\n  background: radial-gradient(circle at 86% 14%, rgba(99, 102, 241, 0.22), transparent 62%);\n}\n\n.dsh-lp-clock.is-morning::before {\n  background: radial-gradient(circle at 86% 14%, rgba(251, 191, 36, 0.22), transparent 64%);\n}\n\n.dsh-lp-clock.is-afternoon::before {\n  background: radial-gradient(circle at 86% 14%, rgba(56, 189, 248, 0.20), transparent 64%);\n}\n\n.dsh-lp-clock.is-evening::before {\n  background: radial-gradient(circle at 86% 14%, rgba(244, 114, 182, 0.20), transparent 64%);\n}\n\n.dsh-lp-clock.is-night::before {\n  background: radial-gradient(circle at 86% 14%, rgba(129, 140, 248, 0.24), transparent 64%);\n}\n\n.dsh-lp-clock > * {\n  position: relative;\n  z-index: 1;\n}\n\n.dsh-lp-clock-header {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  flex-wrap: nowrap;\n}\n\n.dsh-lp-clock-greeting {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  min-width: 0;\n  overflow: hidden;\n  font-size: 12px;\n  font-weight: 500;\n  color: var(--lp-ink-secondary);\n  white-space: nowrap;\n}\n\n.dsh-lp-clock-seconds {\n  flex: none;\n  font-size: 11.5px;\n  font-weight: 500;\n  color: var(--lp-ink-muted);\n  white-space: nowrap;\n  transition: opacity 160ms ease;\n}\n\n.dsh-lp-widget-card:hover .dsh-lp-clock-seconds,\n.dsh-lp-widget-card:focus-within .dsh-lp-clock-seconds,\n.dsh-lp-widget-card:has(.dsh-lp-widget-more-btn[aria-expanded='true']) .dsh-lp-clock-seconds {\n  opacity: 0;\n}\n\n@media (hover: none) {\n  .dsh-lp-clock-header {\n    padding-right: 28px;\n  }\n}\n\n.dsh-lp-clock-hero {\n  display: flex;\n  align-items: baseline;\n  justify-content: center;\n  font-size: clamp(38px, 4.4vw, 50px);\n  line-height: 1;\n  font-weight: 500;\n  letter-spacing: -0.045em;\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-clock-colon {\n  opacity: 0.42;\n  margin: 0 2px;\n}\n\n.dsh-lp-clock-footer {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n}\n\n.dsh-lp-clock-date-line {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  font-size: 12px;\n  color: var(--lp-ink-secondary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.dsh-lp-clock-dot {\n  opacity: 0.45;\n}\n\n.dsh-lp-clock-progress {\n  width: calc(100% - 12px);\n  margin: 0 auto;\n  height: 2.5px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-glass-bg-subtle);\n  overflow: hidden;\n}\n\n.dsh-lp-clock-progress-fill {\n  height: 100%;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-accent);\n  opacity: 0.68;\n}\n\n.dsh-lp-clock--1x2 {\n  align-items: center;\n  text-align: center;\n  padding: 14px 10px;\n}\n\n.dsh-lp-clock-badge {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-secondary);\n}\n\n.dsh-lp-clock-stack-time {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 2px;\n  line-height: 0.94;\n}\n\n.dsh-lp-clock-hour,\n.dsh-lp-clock-minute {\n  font-size: 36px;\n  font-weight: 600;\n  letter-spacing: -0.04em;\n}\n\n.dsh-lp-clock-minute {\n  color: var(--lp-accent);\n}\n\n.dsh-lp-clock-stack-date {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  font-size: 11px;\n  color: var(--lp-ink-secondary);\n}\n\n.dsh-lp-clock--2x1 {\n  flex-direction: row;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 12px 18px;\n  transition: padding-right 180ms var(--lp-ease-out);\n}\n\n.dsh-lp-widget-card:hover .dsh-lp-clock--2x1,\n.dsh-lp-widget-card:focus-within .dsh-lp-clock--2x1,\n.dsh-lp-widget-card:has(.dsh-lp-widget-more-btn[aria-expanded='true']) .dsh-lp-clock--2x1 {\n  padding-right: 42px;\n}\n\n@media (hover: none) {\n  .dsh-lp-clock--2x1 {\n    padding-right: 42px;\n  }\n}\n\n.dsh-lp-clock-time-row {\n  display: flex;\n  align-items: baseline;\n  font-size: 34px;\n  line-height: 1;\n  font-weight: 500;\n  letter-spacing: -0.045em;\n}\n\n.dsh-lp-clock-right {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-end;\n  gap: 4px;\n  min-width: 0;\n  max-width: 100%;\n  text-align: right;\n}\n\n.dsh-lp-clock--2x1 .dsh-lp-clock-date-line {\n  justify-content: flex-end;\n  gap: 4px;\n  min-width: 0;\n  max-width: 100%;\n}\n\n.dsh-lp-clock-greeting-row {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 12px;\n  font-weight: 600;\n  color: var(--lp-ink-primary);\n  white-space: nowrap;\n}\n\n.dsh-lp-clock-date,\n.dsh-lp-clock-weekday {\n  font-size: 11.5px;\n  color: var(--lp-ink-secondary);\n}\n\n.dsh-lp-root[data-compact='true'] .dsh-lp-clock--2x1 {\n  padding: 10px 34px 10px 12px;\n  gap: 6px;\n}\n\n.dsh-lp-root[data-compact='true'] .dsh-lp-clock--2x1 .dsh-lp-clock-time-row {\n  font-size: 22px;\n}\n\n.dsh-lp-root[data-compact='true'] .dsh-lp-clock--2x1 .dsh-lp-clock-greeting-row {\n  font-size: 11px;\n}\n\n.dsh-lp-root[data-compact='true'] .dsh-lp-clock--2x1 .dsh-lp-clock-date,\n.dsh-lp-root[data-compact='true'] .dsh-lp-clock--2x1 .dsh-lp-clock-weekday {\n  font-size: 10.5px;\n}\n\n/* Apple Classic Analog Clock Dial (`clockStyle: 'analog'`) */\n.dsh-lp-clock--analog {\n  align-items: center;\n  justify-content: center;\n}\n\n.dsh-lp-clock--analog-2x2 {\n  padding: 10px;\n}\n\n.dsh-lp-clock--analog-1x2 {\n  justify-content: space-between;\n  padding: 12px 10px 13px;\n  gap: 8px;\n}\n\n.dsh-lp-clock--analog-2x1 {\n  flex-direction: row;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 10px 18px 10px 12px;\n}\n\n.dsh-lp-analog-frame {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex: none;\n}\n\n.dsh-lp-analog-frame.is-hero {\n  width: min(100%, 192px);\n  height: min(100%, 192px);\n  aspect-ratio: 1 / 1;\n}\n\n.dsh-lp-analog-frame.is-compact {\n  width: 88px;\n  height: 88px;\n}\n\n.dsh-lp-analog-frame.is-strip {\n  width: 76px;\n  height: 76px;\n}\n\n.dsh-lp-analog-svg {\n  width: 100%;\n  height: 100%;\n  display: block;\n  overflow: visible;\n  filter: drop-shadow(0 6px 14px rgba(15, 23, 42, 0.14));\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-svg {\n  filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.42));\n}\n\n.dsh-lp-analog-dial-bg {\n  fill: rgba(255, 255, 255, 0.92);\n}\n\n.dsh-lp-analog-dial-ring {\n  fill: none;\n  stroke: rgba(15, 23, 42, 0.08);\n  stroke-width: 1;\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-dial-bg {\n  fill: rgba(24, 26, 33, 0.94);\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-dial-ring {\n  stroke: rgba(255, 255, 255, 0.12);\n}\n\n.dsh-lp-analog-tick {\n  stroke: rgba(15, 23, 42, 0.24);\n  stroke-width: 1.15;\n  stroke-linecap: round;\n}\n\n.dsh-lp-analog-tick.is-hour {\n  stroke: rgba(15, 23, 42, 0.78);\n  stroke-width: 2.1;\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-tick {\n  stroke: rgba(255, 255, 255, 0.24);\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-tick.is-hour {\n  stroke: rgba(255, 255, 255, 0.84);\n}\n\n.dsh-lp-analog-numeral {\n  fill: #111318;\n  font-size: 13.5px;\n  font-weight: 600;\n  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Rounded', 'SF Pro Display', system-ui, sans-serif;\n  letter-spacing: -0.02em;\n  user-select: none;\n}\n\n.dsh-lp-analog-svg.is-compact .dsh-lp-analog-numeral {\n  font-size: 16px;\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-numeral {\n  fill: #f4f6fb;\n}\n\n.dsh-lp-analog-hand {\n  stroke-linecap: round;\n}\n\n.dsh-lp-analog-hand.is-hour {\n  stroke: #111318;\n  stroke-width: 4.4;\n}\n\n.dsh-lp-analog-hand.is-minute {\n  stroke: #1c1f26;\n  stroke-width: 3.1;\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-hand.is-hour {\n  stroke: #f8fafc;\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-hand.is-minute {\n  stroke: #e2e8f0;\n}\n\n.dsh-lp-analog-hand.is-second {\n  stroke: #ff6b2c;\n  stroke-width: 1.5;\n}\n\n.dsh-lp-analog-second-tail {\n  fill: #ff6b2c;\n}\n\n.dsh-lp-analog-pinion-outer {\n  fill: #ff6b2c;\n}\n\n.dsh-lp-analog-pinion-inner {\n  fill: #ffffff;\n}\n\n.dsh-lp-clock[data-color-scheme='dark'] .dsh-lp-analog-pinion-inner {\n  fill: #181a21;\n}\n\n/* ==========================================================================\n   Shared Widget Header & Built-in Widget 2: Recent Sessions\n   ========================================================================== */\n\n.dsh-lp-widget-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  flex: none;\n  transition: padding-right 180ms var(--lp-ease-out);\n}\n\n.dsh-lp-widget-card:hover .dsh-lp-widget-head,\n.dsh-lp-widget-card:focus-within .dsh-lp-widget-head,\n.dsh-lp-widget-card:has(.dsh-lp-widget-more-btn[aria-expanded='true']) .dsh-lp-widget-head {\n  padding-right: 28px;\n}\n\n@media (hover: none) {\n  .dsh-lp-widget-head {\n    padding-right: 28px;\n  }\n}\n\n.dsh-lp-widget-head-left {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  min-width: 0;\n}\n\n.dsh-lp-widget-head-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  flex: none;\n}\n\n.dsh-lp-widget-head-dot--indigo {\n  background: #6366f1;\n}\n\n.dsh-lp-widget-head-dot--teal {\n  background: #14b8a6;\n}\n\n.dsh-lp-widget-head-dot--live {\n  background: var(--lp-live);\n  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.22);\n}\n\n.dsh-lp-widget-head-title {\n  font-size: 12.5px;\n  font-weight: 600;\n  color: var(--lp-ink-primary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-widget-mini-action {\n  padding: 3px 9px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  border: none;\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-secondary);\n  font: inherit;\n  font-size: 11px;\n  font-weight: 500;\n  cursor: pointer;\n  flex: none;\n  transition: background 140ms ease, color 140ms ease;\n}\n\n.dsh-lp-widget-mini-action:hover {\n  background: var(--lp-glass-bg-hover);\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-recent {\n  width: 100%;\n  height: 100%;\n  padding: 15px var(--lp-widget-padding);\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-height: 0;\n}\n\n.dsh-lp-recent.is-compact {\n  padding: 10px 14px;\n  gap: 6px;\n}\n\n.dsh-lp-recent-list {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-height: 0;\n  flex: 1;\n  overflow: hidden;\n}\n\n.dsh-lp-recent-list.is-two-col {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  align-content: start;\n  gap: 4px 8px;\n}\n\n.dsh-lp-recent-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n  min-width: 0;\n  padding: 7px 10px;\n  border: none;\n  border-radius: var(--lp-widget-inner-radius);\n  background: transparent;\n  color: var(--lp-ink-primary);\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n  transition: background 140ms ease, transform 120ms ease;\n}\n\n.dsh-lp-recent.is-compact .dsh-lp-recent-row {\n  padding: 4px 8px;\n  border-radius: 9px;\n}\n\n.dsh-lp-recent-row:hover {\n  background: var(--lp-glass-bg-hover);\n}\n\n.dsh-lp-recent-row:active {\n  transform: scale(0.99);\n}\n\n.dsh-lp-recent-status {\n  width: 7px;\n  height: 7px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  flex: none;\n  background: var(--lp-glass-border-strong);\n}\n\n.dsh-lp-recent-status.is-running {\n  background: var(--lp-live);\n  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.24);\n  animation: dsh-lp-pulse-ring 1.8s ease-in-out infinite;\n}\n\n.dsh-lp-recent-main {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n  flex: 1;\n}\n\n.dsh-lp-recent-title {\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--lp-ink-primary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-recent-ws {\n  font-size: 11px;\n  color: var(--lp-ink-muted);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-recent-time {\n  font-size: 11px;\n  color: var(--lp-ink-muted);\n  font-variant-numeric: tabular-nums;\n  flex: none;\n}\n\n.dsh-lp-recent-empty {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 8px;\n  padding: 4px 8px;\n  text-align: center;\n}\n\n.dsh-lp-recent-empty-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 34px;\n  height: 34px;\n  border-radius: var(--lp-widget-inner-radius);\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-secondary);\n  flex: none;\n}\n\n.dsh-lp-recent-empty-copy {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 0;\n}\n\n.dsh-lp-recent-empty-title {\n  font-size: 12.5px;\n  font-weight: 550;\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-recent-empty-desc {\n  font-size: 11px;\n  line-height: 1.35;\n  color: var(--lp-ink-muted);\n  max-width: 210px;\n}\n\n.dsh-lp-recent-empty-cta {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  padding: 5px 13px;\n  margin-top: 2px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  border: 1px solid var(--lp-glass-border);\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-primary);\n  font: inherit;\n  font-size: 11.5px;\n  font-weight: 550;\n  cursor: pointer;\n  transition: background 140ms ease, border-color 140ms ease, transform 120ms ease;\n}\n\n.dsh-lp-recent-empty-cta:hover {\n  background: var(--lp-glass-bg-hover);\n  border-color: var(--lp-glass-border-strong);\n}\n\n.dsh-lp-recent-empty-cta:active {\n  transform: scale(0.97);\n}\n\n.dsh-lp-recent-empty-cta:focus-visible {\n  outline: 2px solid var(--lp-accent);\n  outline-offset: 2px;\n}\n\n.dsh-lp-recent.is-compact .dsh-lp-recent-empty {\n  flex-direction: row;\n  justify-content: space-between;\n  text-align: left;\n  gap: 10px;\n  padding: 0 2px;\n}\n\n.dsh-lp-recent.is-compact .dsh-lp-recent-empty-icon {\n  width: 28px;\n  height: 28px;\n  border-radius: 9px;\n}\n\n.dsh-lp-recent.is-compact .dsh-lp-recent-empty-copy {\n  flex: 1;\n}\n\n.dsh-lp-recent.is-compact .dsh-lp-recent-empty-cta {\n  margin-top: 0;\n  padding: 4px 10px;\n  flex: none;\n}\n\n.dsh-lp-recent-skeleton {\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n}\n\n.dsh-lp-skeleton-bar {\n  height: 28px;\n  border-radius: var(--lp-widget-inner-radius);\n  background: var(--lp-glass-bg-subtle);\n}\n\n/* ==========================================================================\n   Built-in Widget 3: Workspace Pulse Dashboard (`my-desktop:workspace-pulse`)\n   ========================================================================== */\n\n.dsh-lp-pulse {\n  width: 100%;\n  height: 100%;\n  padding: 16px var(--lp-widget-padding);\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  gap: 13px;\n  min-height: 0;\n}\n\n.dsh-lp-pulse--2x1 {\n  flex-direction: row;\n  align-items: center;\n  justify-content: space-between;\n  padding: 12px 48px 12px 16px;\n  gap: 10px;\n}\n\n.dsh-lp-pulse--2x1 .dsh-lp-pulse-kpi-val {\n  font-size: 18px;\n}\n\n.dsh-lp-pulse-strip-metrics {\n  display: flex;\n  align-items: center;\n  gap: 14px;\n  min-width: 0;\n}\n\n.dsh-lp-pulse-mini-kpi {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n}\n\n.dsh-lp-pulse-kpis {\n  display: grid;\n  gap: 8px;\n  flex: none;\n}\n\n.dsh-lp-pulse-kpis.is-2col {\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n}\n\n.dsh-lp-pulse-kpis.is-4col {\n  grid-template-columns: repeat(4, minmax(0, 1fr));\n}\n\n.dsh-lp-pulse-kpi {\n  padding: 11px 12px;\n  border-radius: var(--lp-widget-inner-radius);\n  background: var(--lp-glass-bg-subtle);\n  border: none;\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n}\n\n.dsh-lp-pulse-kpi-val {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 22px;\n  line-height: 1.1;\n  font-weight: 650;\n  letter-spacing: -0.03em;\n  font-variant-numeric: tabular-nums;\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-pulse-kpi-val.is-live {\n  color: var(--lp-live);\n}\n\n.dsh-lp-pulse-live-dot {\n  width: 7px;\n  height: 7px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-live);\n  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.24);\n  animation: dsh-lp-pulse-ring 1.8s ease-in-out infinite;\n}\n\n.dsh-lp-pulse-kpi-lbl {\n  font-size: 11px;\n  font-weight: 500;\n  color: var(--lp-ink-muted);\n  opacity: 0.86;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-pulse-section {\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n  min-height: 0;\n}\n\n.dsh-lp-pulse-section-label {\n  font-size: 11px;\n  font-weight: 600;\n  letter-spacing: 0.02em;\n  color: var(--lp-ink-muted);\n  opacity: 0.88;\n}\n\n.dsh-lp-pulse-pills {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n\n.dsh-lp-pulse-ws-pill {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  max-width: 100%;\n  padding: 5px 11px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  border: none;\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-primary);\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  cursor: pointer;\n  transition: background 140ms ease;\n}\n\n.dsh-lp-pulse-ws-pill:hover {\n  background: var(--lp-glass-bg-hover);\n}\n\n.dsh-lp-pulse-ws-dot {\n  width: 6px;\n  height: 6px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-accent);\n  flex: none;\n}\n\n.dsh-lp-pulse-ws-dot.is-running {\n  background: var(--lp-live);\n}\n\n.dsh-lp-pulse-ws-name {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  max-width: 140px;\n}\n\n.dsh-lp-pulse-ws-count {\n  font-size: 10.5px;\n  color: var(--lp-ink-muted);\n  font-variant-numeric: tabular-nums;\n}\n\n.dsh-lp-pulse-empty {\n  font-size: 12px;\n  color: var(--lp-ink-muted);\n}\n\n.dsh-lp-pulse-activity {\n  flex: 1;\n}\n\n.dsh-lp-pulse-activity-grid {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 4px 8px;\n}\n\n.dsh-lp-pulse-activity-row {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  padding: 7px 10px;\n  border-radius: var(--lp-widget-inner-radius);\n  border: none;\n  background: transparent;\n  color: var(--lp-ink-primary);\n  font: inherit;\n  font-size: 12px;\n  text-align: left;\n  cursor: pointer;\n  min-width: 0;\n  transition: background 140ms ease;\n}\n\n.dsh-lp-pulse-activity-row:hover {\n  background: var(--lp-glass-bg-hover);\n}\n\n.dsh-lp-pulse-activity-title {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n@supports (corner-shape: squircle) {\n  .dsh-lp-recent-row,\n  .dsh-lp-recent-empty-icon,\n  .dsh-lp-skeleton-bar,\n  .dsh-lp-pulse-kpi,\n  .dsh-lp-pulse-activity-row,\n  .dsh-lp-approval-row,\n  .dsh-lp-approvals-empty-icon {\n    corner-shape: squircle;\n    border-radius: var(--lp-widget-inner-radius-squircle);\n  }\n\n  .dsh-lp-recent.is-compact .dsh-lp-recent-row,\n  .dsh-lp-approvals.is-compact .dsh-lp-approval-row {\n    corner-shape: squircle;\n    border-radius: 16px;\n  }\n}\n\n/* ==========================================================================\n   Built-in Widget 4: Pending Approvals (`my-desktop:pending-approvals`)\n   Warm frosted attention card surfacing sessions awaiting user approval.\n   ========================================================================== */\n\n.dsh-lp-widget-head-dot--amber {\n  background: linear-gradient(135deg, #f59e0b, #d97706);\n  box-shadow: 0 0 0 2.5px rgba(245, 158, 11, 0.24);\n}\n\n.dsh-lp-widget-head-dot--approval-live {\n  background: #f59e0b;\n  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.28);\n  animation: dsh-lp-approval-pulse 1.9s ease-in-out infinite;\n}\n\n@keyframes dsh-lp-approval-pulse {\n  0%,\n  100% {\n    box-shadow: 0 0 0 2.5px rgba(245, 158, 11, 0.26);\n  }\n  50% {\n    box-shadow: 0 0 0 5px rgba(245, 158, 11, 0.1);\n  }\n}\n\n.dsh-lp-approvals {\n  width: 100%;\n  height: 100%;\n  padding: 15px var(--lp-widget-padding);\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-height: 0;\n  position: relative;\n  overflow: hidden;\n}\n\n.dsh-lp-approvals.has-pending {\n  background: linear-gradient(\n    180deg,\n    rgba(254, 243, 199, 0.22) 0%,\n    rgba(255, 251, 235, 0.06) 42%,\n    transparent 100%\n  );\n}\n\n.dsh-lp-approvals.has-pending[data-color-scheme='dark'] {\n  background: linear-gradient(\n    180deg,\n    rgba(245, 158, 11, 0.14) 0%,\n    rgba(217, 119, 6, 0.04) 44%,\n    transparent 100%\n  );\n}\n\n.dsh-lp-approvals.is-compact {\n  padding: 10px 14px;\n  gap: 6px;\n}\n\n.dsh-lp-approvals-count {\n  flex: none;\n  font-size: 11px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  color: #b45309;\n  padding: 2px 8px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: rgba(245, 158, 11, 0.16);\n  border: 1px solid rgba(217, 119, 6, 0.22);\n}\n\n.dsh-lp-approvals[data-color-scheme='dark'] .dsh-lp-approvals-count {\n  color: #fbbf24;\n  background: rgba(245, 158, 11, 0.2);\n  border-color: rgba(251, 191, 36, 0.28);\n}\n\n.dsh-lp-approvals-list {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-height: 0;\n  flex: 1;\n  overflow: hidden;\n}\n\n.dsh-lp-approvals-list.is-two-col {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  align-content: start;\n  gap: 5px 8px;\n}\n\n.dsh-lp-approval-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n  min-width: 0;\n  padding: 7px 10px;\n  box-sizing: border-box;\n  border: 1px solid transparent;\n  border-radius: var(--lp-widget-inner-radius);\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-primary);\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n  transition:\n    background 140ms ease,\n    border-color 140ms ease,\n    transform 120ms ease;\n}\n\n.dsh-lp-approvals.is-compact .dsh-lp-approval-row {\n  padding: 4px 8px;\n  border-radius: 9px;\n}\n\n.dsh-lp-approval-row:hover {\n  background: var(--lp-glass-bg-hover);\n  border-color: rgba(245, 158, 11, 0.34);\n}\n\n.dsh-lp-approval-row:active {\n  transform: scale(0.99);\n}\n\n.dsh-lp-approval-row:focus-visible {\n  outline: 2px solid var(--lp-accent);\n  outline-offset: 2px;\n}\n\n.dsh-lp-approval-indicator {\n  width: 7px;\n  height: 7px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  flex: none;\n  background: #f59e0b;\n  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.24);\n  animation: dsh-lp-approval-pulse 1.9s ease-in-out infinite;\n}\n\n.dsh-lp-approval-main {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n  flex: 1;\n}\n\n.dsh-lp-approval-title {\n  font-size: 12.5px;\n  font-weight: 550;\n  color: var(--lp-ink-primary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-approval-sub {\n  font-size: 11px;\n  color: var(--lp-ink-muted);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-approval-badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 3px;\n  flex: none;\n  padding: 2px 7px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  font-size: 10.5px;\n  font-weight: 600;\n  line-height: 1.25;\n  white-space: nowrap;\n  color: #b45309;\n  background: rgba(245, 158, 11, 0.16);\n  border: 1px solid rgba(217, 119, 6, 0.26);\n}\n\n.dsh-lp-approvals[data-color-scheme='dark'] .dsh-lp-approval-badge {\n  color: #fbbf24;\n  background: rgba(245, 158, 11, 0.2);\n  border-color: rgba(251, 191, 36, 0.3);\n}\n\n.dsh-lp-approval-badge-icon {\n  flex: none;\n}\n\n.dsh-lp-approvals-empty {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 8px;\n  padding: 4px 8px;\n  text-align: center;\n}\n\n.dsh-lp-approvals-empty-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 34px;\n  height: 34px;\n  border-radius: var(--lp-widget-inner-radius);\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-live);\n  flex: none;\n}\n\n.dsh-lp-approvals-empty-copy {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 0;\n}\n\n.dsh-lp-approvals-empty-title {\n  font-size: 12.5px;\n  font-weight: 550;\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-approvals-empty-desc {\n  font-size: 11px;\n  line-height: 1.35;\n  color: var(--lp-ink-muted);\n  max-width: 210px;\n}\n\n.dsh-lp-approvals.is-compact .dsh-lp-approvals-empty {\n  flex-direction: row;\n  justify-content: flex-start;\n  text-align: left;\n  gap: 10px;\n  padding: 0 2px;\n}\n\n.dsh-lp-approvals.is-compact .dsh-lp-approvals-empty-icon {\n  width: 28px;\n  height: 28px;\n  border-radius: 9px;\n}\n";

// src/client/styles/spotlight.css
var spotlight_default = "/* ==========================================================================\n   @local/dsh-my-desktop \u2014 Spotlight Pill & Borderless Liquid Glass Sheet\n   ========================================================================== */\n\n.dsh-lp-spotlight-dock {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  width: 100%;\n  padding: 0 16px;\n  box-sizing: border-box;\n  pointer-events: auto;\n  transition: opacity 220ms ease, transform 280ms var(--lp-ease-spring);\n}\n\n.dsh-lp-spotlight-dock.is-expanded {\n  opacity: 0;\n  transform: translateY(10px) scale(0.96);\n  pointer-events: none;\n}\n\n.dsh-lp-spotlight-pill {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  width: min(420px, 100%);\n  height: 44px;\n  flex: none;\n  padding: 0 14px 0 16px;\n  box-sizing: border-box;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  border: 1px solid var(--lp-glass-border-strong);\n  background: var(--lp-glass-bg);\n  box-shadow: var(--lp-shadow-card), var(--lp-glass-specular);\n  backdrop-filter: var(--lp-glass-blur);\n  -webkit-backdrop-filter: var(--lp-glass-blur);\n  color: var(--lp-ink-secondary);\n  font: inherit;\n  font-size: 13.5px;\n  cursor: pointer;\n  -webkit-app-region: no-drag;\n  transition:\n    transform 220ms var(--lp-ease-spring),\n    background 180ms ease,\n    border-color 180ms ease,\n    box-shadow 200ms ease;\n}\n\n.dsh-lp-spotlight-pill:hover {\n  transform: translateY(-1.5px);\n  background: var(--lp-glass-bg-strong);\n  color: var(--lp-ink-primary);\n  box-shadow: var(--lp-shadow-float), var(--lp-glass-specular);\n}\n\n.dsh-lp-spotlight-pill:active {\n  transform: scale(0.985);\n}\n\n.dsh-lp-spotlight-pill:focus-visible {\n  outline: 2px solid var(--lp-accent);\n  outline-offset: 3px;\n}\n\n.dsh-lp-spotlight-pill.has-draft {\n  color: var(--lp-ink-primary);\n  border-color: var(--lp-accent);\n}\n\n.dsh-lp-spotlight-pill-leading {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 18px;\n  height: 18px;\n  flex: none;\n  color: var(--lp-ink-muted);\n}\n\n.dsh-lp-spotlight-draft-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-accent);\n  box-shadow: 0 0 0 3px var(--lp-accent-soft);\n}\n\n.dsh-lp-spotlight-pill-text {\n  flex: 1;\n  min-width: 0;\n  text-align: left;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-spotlight-attach-badge {\n  padding: 1px 6px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-accent-soft);\n  color: var(--lp-accent);\n  font-size: 11px;\n  font-weight: 600;\n  flex: none;\n}\n\n.dsh-lp-spotlight-kbd {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-width: 20px;\n  height: 20px;\n  padding: 0 6px;\n  border-radius: 6px;\n  background: var(--lp-glass-bg-subtle);\n  border: 1px solid var(--lp-glass-border);\n  font-family: inherit;\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--lp-ink-muted);\n  flex: none;\n}\n\n/* Spotlight expanded morph overlay (borderless \u2014 no nested outer title bar) */\n.dsh-lp-spotlight-backdrop {\n  position: fixed;\n  inset: 0;\n  z-index: var(--lp-z-spotlight);\n  display: flex;\n  align-items: flex-end;\n  justify-content: center;\n  padding: 24px 16px min(10vh, 72px);\n  box-sizing: border-box;\n  background: color-mix(in srgb, var(--lp-backdrop) 100%, rgba(8, 12, 22, 0.18));\n  opacity: 0;\n  visibility: hidden;\n  pointer-events: none;\n  -webkit-app-region: no-drag;\n  transition: opacity 220ms ease, visibility 220ms ease;\n}\n\n.dsh-lp-spotlight-backdrop.is-open {\n  opacity: 1;\n  visibility: visible;\n  pointer-events: auto;\n}\n\n.dsh-lp-spotlight-sheet {\n  position: relative;\n  width: min(760px, 92vw);\n  max-height: min(76vh, 620px);\n  display: flex;\n  flex-direction: column;\n  border-radius: var(--lp-widget-radius);\n  background: var(--lp-glass-bg-strong);\n  border: 1px solid var(--lp-glass-border-strong);\n  box-shadow: var(--lp-shadow-float), var(--lp-glass-specular);\n  backdrop-filter: var(--lp-glass-blur);\n  -webkit-backdrop-filter: var(--lp-glass-blur);\n  overflow: visible;\n  transform: translate3d(0, 34px, 0) scale(0.92);\n  opacity: 0;\n  transition:\n    transform 320ms var(--lp-ease-spring),\n    opacity 220ms ease,\n    border-radius 320ms var(--lp-ease-spring);\n}\n\n@supports (corner-shape: squircle) {\n  .dsh-lp-spotlight-sheet {\n    corner-shape: squircle;\n    border-radius: var(--lp-widget-radius-squircle);\n  }\n}\n\n.dsh-lp-spotlight-sheet.is-open {\n  transform: translate3d(0, 0, 0) scale(1);\n  opacity: 1;\n}\n\n/* Sleek top segmented switcher (AI Chat <-> Quick Search) + Close */\n.dsh-lp-spotlight-topbar {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 12px 14px 4px;\n  flex: none;\n}\n\n.dsh-lp-spotlight-tabs {\n  display: inline-flex;\n  align-items: center;\n  gap: 3px;\n  padding: 3px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-glass-bg-subtle);\n  border: 1px solid var(--lp-glass-border);\n}\n\n.dsh-lp-spotlight-tab {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 28px;\n  padding: 0 12px;\n  border: none;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: transparent;\n  color: var(--lp-ink-secondary);\n  font: inherit;\n  font-size: 12px;\n  font-weight: 550;\n  cursor: pointer;\n  transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease;\n}\n\n.dsh-lp-spotlight-tab:hover {\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-spotlight-tab.is-active {\n  background: var(--lp-glass-bg-strong);\n  color: var(--lp-ink-primary);\n  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.12), var(--lp-glass-specular);\n}\n\n.dsh-lp-spotlight-tab:focus-visible {\n  outline: 2px solid var(--lp-accent);\n  outline-offset: 2px;\n}\n\n.dsh-lp-spotlight-close-btn {\n  flex: none;\n}\n\n.dsh-lp-spotlight-sheet-body {\n  padding: 10px 14px 16px;\n  min-height: 156px;\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n  overflow: hidden;\n}\n\n/* Quick Search surface */\n.dsh-lp-spotlight-search {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-height: 220px;\n  max-height: min(56vh, 420px);\n}\n\n.dsh-lp-spotlight-search-bar {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  height: 44px;\n  padding: 0 14px;\n  border-radius: 14px;\n  background: var(--lp-glass-bg-subtle);\n  border: 1px solid var(--lp-glass-border-strong);\n  transition: border-color 160ms ease, box-shadow 160ms ease, background 160ms ease;\n}\n\n.dsh-lp-spotlight-search-bar:focus-within {\n  border-color: var(--lp-accent);\n  box-shadow: 0 0 0 3px var(--lp-accent-soft);\n  background: var(--lp-glass-bg);\n}\n\n.dsh-lp-spotlight-search-glyph {\n  flex: none;\n  color: var(--lp-ink-muted);\n}\n\n.dsh-lp-spotlight-search-input {\n  flex: 1;\n  min-width: 0;\n  border: none;\n  background: transparent;\n  color: var(--lp-ink-primary);\n  font: inherit;\n  font-size: 14px;\n  outline: none;\n}\n\n.dsh-lp-spotlight-search-input::placeholder {\n  color: var(--lp-ink-muted);\n}\n\n.dsh-lp-spotlight-search-clear {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 22px;\n  height: 22px;\n  border: none;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-glass-bg-hover);\n  color: var(--lp-ink-secondary);\n  font: inherit;\n  font-size: 14px;\n  line-height: 1;\n  cursor: pointer;\n}\n\n.dsh-lp-spotlight-search-clear:hover {\n  color: var(--lp-ink-primary);\n}\n\n.dsh-lp-spotlight-search-meta {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 0 4px;\n  font-size: 11px;\n  font-weight: 500;\n  color: var(--lp-ink-muted);\n}\n\n.dsh-lp-spotlight-search-hint {\n  opacity: 0.86;\n}\n\n.dsh-lp-spotlight-results {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  overflow-y: auto;\n  padding-right: 2px;\n  min-height: 0;\n  flex: 1;\n}\n\n.dsh-lp-spotlight-result-row {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  width: 100%;\n  min-width: 0;\n  padding: 9px 11px;\n  border: 1px solid transparent;\n  border-radius: 12px;\n  background: transparent;\n  color: var(--lp-ink-primary);\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n  transition: background 120ms ease, border-color 120ms ease, transform 100ms ease;\n}\n\n.dsh-lp-spotlight-result-row.is-active,\n.dsh-lp-spotlight-result-row:hover {\n  background: var(--lp-glass-bg-hover);\n  border-color: var(--lp-glass-border);\n}\n\n.dsh-lp-spotlight-result-row.is-active {\n  background: var(--lp-accent-soft);\n  border-color: color-mix(in srgb, var(--lp-accent) 34%, transparent);\n}\n\n.dsh-lp-spotlight-result-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  border-radius: 9px;\n  flex: none;\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-secondary);\n}\n\n.dsh-lp-spotlight-result-icon.is-app {\n  color: var(--lp-accent);\n}\n\n.dsh-lp-spotlight-result-icon.is-workspace {\n  color: #0ea5e9;\n}\n\n.dsh-lp-spotlight-session-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-ink-muted);\n}\n\n.dsh-lp-spotlight-session-dot.is-running {\n  background: var(--lp-live);\n  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.24);\n}\n\n.dsh-lp-spotlight-result-main {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n  flex: 1;\n}\n\n.dsh-lp-spotlight-result-title {\n  font-size: 13px;\n  font-weight: 550;\n  color: var(--lp-ink-primary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-spotlight-result-sub {\n  font-size: 11px;\n  color: var(--lp-ink-muted);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsh-lp-spotlight-result-kind {\n  padding: 2px 8px;\n  border-radius: var(--lp-radius-pill);\n  corner-shape: round;\n  background: var(--lp-glass-bg-subtle);\n  color: var(--lp-ink-secondary);\n  font-size: 10.5px;\n  font-weight: 550;\n  flex: none;\n}\n\n.dsh-lp-spotlight-result-enter {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-width: 20px;\n  height: 20px;\n  padding: 0 5px;\n  border-radius: 6px;\n  background: var(--lp-accent);\n  color: var(--lp-accent-ink);\n  font-family: inherit;\n  font-size: 11px;\n  font-weight: 600;\n  flex: none;\n}\n\n.dsh-lp-spotlight-search-empty {\n  flex: 1;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 28px 14px;\n  font-size: 13px;\n  color: var(--lp-ink-muted);\n  text-align: center;\n}\n\n.dsh-lp-spotlight-status {\n  padding: 12px 14px;\n  font-size: 12.5px;\n  color: var(--lp-ink-muted);\n  text-align: center;\n}\n\n.dsh-lp-spotlight-status.is-error {\n  color: var(--lp-danger);\n}\n\n/* Harmonize DSH's native embedded conversation.content Hero inside Spotlight */\n.dsh-lp-spotlight-composer-host {\n  width: 100%;\n  min-width: 0;\n}\n\n.dsh-lp-spotlight-composer-host [data-conversation-content] {\n  background: transparent !important;\n  overflow: visible !important;\n}\n\n.dsh-lp-spotlight-composer-host [data-conversation-scroll] {\n  overflow: visible !important;\n  scrollbar-gutter: auto !important;\n  margin-right: 0 !important;\n}\n";

// src/client/styles/overlays.css
var overlays_default = `/* ==========================================================================
   @local/dsh-my-desktop \u2014 Modals, Folder Modal, Context Menu, Drawers,
   Widget Gallery, Settings Section, Wallpaper Controls, Shortcut Recorder &
   Desktop Manager Modal
   ========================================================================== */

/* ==========================================================================
   Shared Backdrops, Unified Modal & Drawer Shells
   ========================================================================== */

.dsh-lp-drawer-backdrop,
.dsh-lp-modal-backdrop {
  position: fixed;
  inset: 0;
  background: color-mix(in srgb, var(--lp-backdrop) 100%, rgba(8, 12, 22, 0.14));
  display: flex;
  -webkit-app-region: no-drag;
  animation: dsh-lp-fade-in 160ms ease;
}

.dsh-lp-drawer-backdrop {
  z-index: var(--lp-z-drawer);
  justify-content: flex-end;
}

.dsh-lp-modal-backdrop {
  z-index: var(--lp-z-modal);
  align-items: center;
  justify-content: center;
  padding: 20px;
  box-sizing: border-box;
}

.dsh-lp-modal-backdrop.is-folder {
  z-index: var(--lp-z-folder);
  background: color-mix(in srgb, var(--lp-backdrop) 100%, rgba(10, 14, 24, 0.28));
}

.dsh-lp-modal-backdrop.is-folder[data-closing='true'] {
  animation: dsh-lp-fade-out 190ms ease forwards;
}

.dsh-lp-modal-backdrop.is-conflict {
  z-index: var(--lp-z-conflict-modal);
}

.dsh-lp-drawer {
  width: min(440px, 94vw);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--lp-glass-bg-strong);
  border-left: 1px solid var(--lp-glass-border-strong);
  box-shadow: var(--lp-shadow-float);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  color: var(--lp-ink-primary);
  animation: dsh-lp-drawer-in 260ms var(--lp-ease-spring);
}

.dsh-lp-drawer-header,
.dsh-lp-modal > .dsh-lp-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--lp-glass-border);
  flex: none;
}

.dsh-lp-drawer-title-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.dsh-lp-drawer-title {
  margin: 0;
  font-size: 16px;
  line-height: 22px;
  font-weight: 650;
  color: var(--lp-ink-primary);
}

.dsh-lp-drawer-subtitle {
  margin: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--lp-ink-muted);
}

.dsh-lp-drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.dsh-lp-modal {
  position: relative;
  width: min(520px, 94vw);
  max-height: min(84vh, 680px);
  display: flex;
  flex-direction: column;
  border-radius: var(--lp-widget-radius);
  background: var(--lp-glass-bg-strong);
  border: 1px solid var(--lp-glass-border-strong);
  box-shadow: var(--lp-shadow-float), var(--lp-glass-specular);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  color: var(--lp-ink-primary);
  overflow: hidden;
  animation: dsh-lp-modal-in 240ms var(--lp-ease-spring);
}

.dsh-lp-modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--lp-ink-primary);
}

/* ==========================================================================
   iPadOS Frosted Glass Folder Modal
   ========================================================================== */

.dsh-lp-folder-shell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  max-width: min(440px, 92vw);
  outline: none;
  animation: dsh-lp-folder-open 280ms var(--lp-ease-spring) both;
  will-change: transform, opacity;
}

.dsh-lp-folder-shell[data-closing='true'] {
  animation: dsh-lp-folder-close 190ms cubic-bezier(0.32, 0, 0.67, 0) forwards;
}

.dsh-lp-folder-title-area {
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(416px, 90vw);
  min-height: 44px;
}

.dsh-lp-folder-title-btn {
  max-width: 100%;
  padding: 6px 18px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: transparent;
  color: #ffffff;
  text-shadow: 0 2px 14px rgba(15, 23, 42, 0.34);
  font: inherit;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.2;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: text;
  transition: background-color 150ms ease, border-color 150ms ease;
}

.dsh-lp-folder-title-btn:hover {
  background: rgba(255, 255, 255, 0.14);
}

.dsh-lp-folder-title-input {
  width: min(320px, 84vw);
  padding: 6px 16px;
  border: 1.5px solid rgba(255, 255, 255, 0.55);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(20px) saturate(170%);
  -webkit-backdrop-filter: blur(20px) saturate(170%);
  color: #ffffff;
  text-shadow: 0 1px 8px rgba(15, 23, 42, 0.26);
  font: inherit;
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.02em;
  text-align: center;
  outline: none;
  user-select: text;
  -webkit-user-select: text;
}

.dsh-lp-folder-modal {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: min(416px, 92vw);
  max-height: min(456px, 74vh);
  padding: 26px 22px 22px;
  box-sizing: border-box;
  border-radius: 34px;
  background: color-mix(in srgb, var(--lp-glass-bg) 88%, transparent);
  border: 1px solid var(--lp-glass-border-strong);
  box-shadow:
    var(--lp-glass-specular),
    0 24px 60px rgba(15, 23, 42, 0.28);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  color: var(--lp-ink-primary);
  transition: transform 220ms var(--lp-ease-spring), border-color 180ms ease;
}

.dsh-lp-folder-modal[data-drag-leaving='true'] {
  transform: scale(0.95);
  border-color: color-mix(in srgb, var(--lp-accent) 62%, transparent);
}

.dsh-lp-folder-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid var(--lp-glass-border);
  border-radius: 50%;
  corner-shape: round;
  background: var(--lp-glass-bg-subtle);
  color: var(--lp-ink-secondary);
  line-height: 1;
  opacity: 0.72;
  cursor: pointer;
  transition: opacity 140ms ease, background-color 120ms ease, color 120ms ease, transform 120ms ease;
}

.dsh-lp-folder-close:hover {
  opacity: 1;
  background: var(--lp-glass-bg-hover);
  color: var(--lp-ink-primary);
}

.dsh-lp-folder-close:active {
  transform: scale(0.93);
}

.dsh-lp-folder-close:focus-visible {
  opacity: 1;
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-folder-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 12px;
  width: 100%;
  padding: 6px 4px 2px;
  overflow-y: auto;
  max-height: 368px;
  box-sizing: border-box;
  justify-items: center;
}

.dsh-lp-folder-cell {
  width: 100%;
  display: flex;
  justify-content: center;
  transition: opacity 140ms ease, transform 180ms var(--lp-ease-spring);
}

.dsh-lp-folder-cell[data-drag-origin='true'] {
  opacity: 0.24;
  transform: scale(0.94);
}

.dsh-lp-folder-cell[data-drag-settling='true'] {
  opacity: 0 !important;
  pointer-events: none;
}

.dsh-lp-folder-hint {
  margin: 0;
  font-size: 12px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.78);
  text-shadow: 0 1px 6px rgba(15, 23, 42, 0.34);
}

@keyframes dsh-lp-folder-open {
  from {
    opacity: 0;
    transform: scale(0.32);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes dsh-lp-folder-close {
  from {
    opacity: 1;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(0.36);
  }
}

@keyframes dsh-lp-fade-out {
  from { opacity: 1; }
  to { opacity: 0; }
}

/* ==========================================================================
   Boutique Frosted Context Menu
   ========================================================================== */

.dsh-lp-context-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: calc(var(--lp-z-context-menu, 130) - 1);
  background: transparent;
  -webkit-app-region: no-drag;
}

.dsh-lp-context-menu {
  position: fixed;
  z-index: var(--lp-z-context-menu);
  min-width: 208px;
  max-width: 272px;
  padding: 6px;
  box-sizing: border-box;
  border-radius: 16px;
  background: var(--lp-glass-bg-strong);
  border: 1px solid var(--lp-glass-border-strong);
  box-shadow: var(--lp-glass-specular), var(--lp-shadow-lg);
  backdrop-filter: var(--lp-glass-blur);
  -webkit-backdrop-filter: var(--lp-glass-blur);
  -webkit-app-region: no-drag;
  animation: dsh-lp-menu-in 150ms var(--lp-ease-spring);
  transform-origin: top left;
}

@keyframes dsh-lp-menu-in {
  from { opacity: 0; transform: scale(0.94); }
  to { opacity: 1; transform: scale(1); }
}

.dsh-lp-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--lp-ink-primary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background-color 110ms ease, color 110ms ease;
}

.dsh-lp-menu-item:hover:not(:disabled),
.dsh-lp-menu-item:focus-visible:not(:disabled) {
  background: var(--lp-glass-bg-hover);
}

.dsh-lp-menu-item:focus-visible:not(:disabled) {
  outline: 2px solid var(--lp-accent);
  outline-offset: -2px;
}

.dsh-lp-menu-item[data-danger='true'] {
  color: var(--lp-danger);
}

.dsh-lp-menu-item[data-danger='true']:hover:not(:disabled) {
  background: var(--lp-danger-soft);
}

.dsh-lp-menu-item:disabled {
  opacity: 0.44;
  cursor: not-allowed;
}

.dsh-lp-menu-sep {
  height: 1px;
  margin: 5px 6px;
  background: var(--lp-glass-border);
}

.dsh-lp-menu-section-label {
  padding: 5px 10px 3px;
  font-size: 11px;
  font-weight: 600;
  color: var(--lp-ink-muted);
  letter-spacing: 0.02em;
}

.dsh-lp-menu-size-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding: 4px 8px 6px;
}

.dsh-lp-menu-size-chip {
  padding: 4px 9px;
  border: 1px solid var(--lp-glass-border);
  border-radius: 8px;
  background: var(--lp-glass-bg-subtle);
  color: var(--lp-ink-secondary);
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}

.dsh-lp-menu-size-chip:hover {
  border-color: var(--lp-accent);
  color: var(--lp-ink-primary);
}

.dsh-lp-menu-size-chip[data-active='true'] {
  background: var(--lp-accent);
  border-color: var(--lp-accent);
  color: var(--lp-accent-ink);
}

/* ==========================================================================
   Icon Customize Dialog (uses unified \`.dsh-lp-modal\`)
   ========================================================================== */

.dsh-lp-customize-modal {
  width: min(440px, 92vw);
  padding: 22px 24px;
  gap: 18px;
  overflow-y: auto;
  box-sizing: border-box;
}

.dsh-lp-customize-modal > .dsh-lp-modal-header {
  padding: 0;
  border-bottom: none;
  align-items: center;
}

.dsh-lp-customize-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 18px;
  border-radius: 18px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
}

.dsh-lp-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.dsh-lp-field-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.dsh-lp-field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--lp-ink-secondary);
}

.dsh-lp-input {
  width: 100%;
  padding: 9px 12px;
  box-sizing: border-box;
  border-radius: 11px;
  border: 1px solid var(--lp-glass-border);
  background: var(--lp-glass-bg);
  color: var(--lp-ink-primary);
  font: inherit;
  font-size: 13.5px;
  outline: none;
  user-select: text;
  -webkit-user-select: text;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.dsh-lp-input:focus {
  border-color: var(--lp-accent);
  box-shadow: 0 0 0 3px var(--lp-accent-soft);
}

.dsh-lp-palette-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}

.dsh-lp-palette-swatch {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  corner-shape: round;
  cursor: pointer;
  transition: transform 160ms var(--lp-ease-spring), border-color 140ms ease, box-shadow 140ms ease;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.4), 0 2px 6px rgba(0, 0, 0, 0.14);
}

.dsh-lp-palette-swatch:hover {
  transform: scale(1.1);
}

.dsh-lp-palette-swatch[aria-pressed='true'] {
  border-color: var(--lp-ink-primary);
  box-shadow: 0 0 0 2px var(--lp-glass-bg-strong), 0 0 0 4px var(--lp-accent);
}

.dsh-lp-palette-auto {
  background: conic-gradient(from 30deg, #5b6cf9, #f59e0b, #10b981, #ef4444, #8b5cf6, #5b6cf9);
  font-size: 10px;
  font-weight: 700;
  color: #ffffff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.dsh-lp-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--lp-ink-muted);
}

.dsh-lp-modal-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 4px;
}

.dsh-lp-modal-actions-end {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

/* ==========================================================================
   Widget Gallery Drawer
   ========================================================================== */

.dsh-lp-gallery-empty {
  padding: 40px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--lp-ink-muted);
}

.dsh-lp-gallery-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dsh-lp-gallery-group-title {
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lp-ink-muted);
}

.dsh-lp-gallery-group-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dsh-lp-gallery-group-icon {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  object-fit: cover;
  flex: none;
}

.dsh-lp-gallery-group-count {
  padding: 1px 6px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-bg-subtle);
  font-size: 10.5px;
}

.dsh-lp-widget-gallery {
  width: min(468px, 94vw);
}

.dsh-lp-gallery-cards {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dsh-lp-gallery-card {
  padding: 14px;
  border-radius: 18px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dsh-lp-gallery-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.dsh-lp-gallery-card-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.dsh-lp-gallery-card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-gallery-card-desc {
  margin: 0;
  font-size: 12px;
  line-height: 17px;
  color: var(--lp-ink-muted);
}

/* Live Proportional Visual Preview Stage */
.dsh-lp-gallery-preview-stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 128px;
  padding: 14px 12px;
  box-sizing: border-box;
  border-radius: 15px;
  border: 1px solid var(--lp-glass-border);
  background:
    radial-gradient(circle at 18% 20%, rgba(99, 102, 241, 0.14), transparent 56%),
    radial-gradient(circle at 84% 82%, rgba(20, 184, 166, 0.12), transparent 56%),
    rgba(15, 23, 42, 0.045);
  overflow: hidden;
}

.dsh-lp-gallery-preview-stage[data-color-scheme='dark'] {
  background:
    radial-gradient(circle at 18% 20%, rgba(99, 102, 241, 0.22), transparent 58%),
    radial-gradient(circle at 84% 82%, rgba(45, 212, 191, 0.16), transparent 58%),
    rgba(6, 10, 18, 0.44);
}

.dsh-lp-gallery-preview-viewport {
  position: relative;
  flex: none;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  transition:
    width 240ms var(--lp-ease-spring),
    height 240ms var(--lp-ease-spring);
}

.dsh-lp-gallery-preview-scaler {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
  transition: transform 240ms var(--lp-ease-spring);
}

.dsh-lp-gallery-preview-card {
  width: 100%;
  height: 100%;
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.16), var(--lp-glass-specular);
}

.dsh-lp-gallery-preview-stage[data-color-scheme='dark'] .dsh-lp-gallery-preview-card {
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.44), var(--lp-glass-specular);
}

.dsh-lp-gallery-preview-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  box-sizing: border-box;
  text-align: center;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--lp-ink-muted);
}

.dsh-lp-gallery-style-row {
  display: inline-flex;
  align-self: flex-start;
  padding: 3px;
  border-radius: 11px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
  gap: 3px;
}

.dsh-lp-gallery-style-pill {
  padding: 4px 11px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--lp-ink-secondary);
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
}

.dsh-lp-gallery-style-pill:hover {
  color: var(--lp-ink-primary);
}

.dsh-lp-gallery-style-pill.is-selected {
  background: var(--lp-glass-bg-strong);
  color: var(--lp-ink-primary);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.14);
}

.dsh-lp-gallery-style-pill:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

/* Protocol v2 Declarative Widget Settings in Gallery */
.dsh-lp-gallery-settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 11px;
  border-radius: 13px;
  background: var(--lp-glass-bg);
  border: 1px solid var(--lp-glass-border);
}

.dsh-lp-gallery-setting-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dsh-lp-gallery-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}

.dsh-lp-gallery-setting-row.is-text {
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
}

.dsh-lp-gallery-setting-label {
  font-size: 12px;
  font-weight: 550;
  color: var(--lp-ink-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-lp-gallery-select,
.dsh-lp-gallery-input {
  box-sizing: border-box;
  padding: 5px 9px;
  border-radius: 9px;
  border: 1px solid var(--lp-glass-border);
  background: var(--lp-glass-bg-subtle);
  color: var(--lp-ink-primary);
  font: inherit;
  font-size: 12px;
  outline: none;
  user-select: text;
  -webkit-user-select: text;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.dsh-lp-gallery-select {
  max-width: 190px;
  cursor: pointer;
}

.dsh-lp-gallery-input {
  width: 100%;
}

.dsh-lp-gallery-input.is-number {
  width: 76px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.dsh-lp-gallery-select:focus-visible,
.dsh-lp-gallery-input:focus-visible {
  border-color: var(--lp-accent);
  box-shadow: 0 0 0 2px var(--lp-accent-soft);
}

.dsh-lp-gallery-number-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.dsh-lp-gallery-input-unit {
  font-size: 11.5px;
  color: var(--lp-ink-muted);
}

.dsh-lp-gallery-switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 36px;
  height: 21px;
  padding: 2px;
  border: none;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-border-strong);
  cursor: pointer;
  flex: none;
  transition: background-color 160ms ease;
}

.dsh-lp-gallery-switch.is-checked {
  background: var(--lp-accent);
}

.dsh-lp-gallery-switch:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-gallery-switch-thumb {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  corner-shape: round;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);
  transform: translateX(0);
  transition: transform 180ms var(--lp-ease-spring);
}

.dsh-lp-gallery-switch.is-checked .dsh-lp-gallery-switch-thumb {
  transform: translateX(15px);
}

.dsh-lp-gallery-sizes {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.dsh-lp-gallery-size-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px;
  border-radius: 10px;
  border: 1px solid var(--lp-glass-border);
  background: transparent;
  color: var(--lp-ink-secondary);
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

.dsh-lp-gallery-size-chip:hover {
  background: var(--lp-glass-bg-hover);
  color: var(--lp-ink-primary);
}

.dsh-lp-gallery-size-chip.is-selected {
  background: var(--lp-accent-soft);
  border-color: var(--lp-accent);
  color: var(--lp-accent);
}

.dsh-lp-size-grid-badge {
  display: inline-grid;
  grid-template-columns: repeat(4, 4px);
  grid-template-rows: repeat(3, 4px);
  gap: 1.5px;
}

.dsh-lp-size-grid-cell {
  width: 4px;
  height: 4px;
  border-radius: 1px;
  background: currentColor;
  opacity: 0.18;
}

.dsh-lp-size-grid-cell.is-filled {
  opacity: 0.92;
}

/* ==========================================================================
   Settings Section, Wallpaper Controls & Shortcut Recorder
   ========================================================================== */

.dsh-lp-settings {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  color: var(--lp-ink-primary);
}

.dsh-lp-settings.is-page {
  max-width: 680px;
  padding: 4px 0 28px;
  gap: 20px;
}

.dsh-lp-settings.is-drawer {
  height: 100%;
  min-height: 0;
}

.dsh-lp-settings-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.dsh-lp-settings.is-drawer .dsh-lp-settings-header {
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--lp-glass-border);
  flex: none;
}

.dsh-lp-settings-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.dsh-lp-settings-title {
  margin: 0;
  font-size: 16px;
  line-height: 22px;
  font-weight: 650;
  color: var(--lp-ink-primary);
}

.dsh-lp-settings-subtitle {
  margin: 3px 0 0;
  font-size: 13px;
  line-height: 19px;
  color: var(--lp-ink-muted);
}

.dsh-lp-settings-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.dsh-lp-settings.is-drawer .dsh-lp-settings-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 26px;
}

.dsh-lp-settings-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dsh-lp-settings-group-title {
  margin: 0;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lp-ink-muted);
}

.dsh-lp-settings-card {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
}

.dsh-lp-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.dsh-lp-toggle-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.dsh-lp-toggle-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-toggle-desc {
  font-size: 12px;
  line-height: 17px;
  color: var(--lp-ink-muted);
}

.dsh-lp-wp-controls {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dsh-lp-preset-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.dsh-lp-preset-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 7px;
  border-radius: 14px;
  border: 1.5px solid var(--lp-glass-border);
  background: transparent;
  color: var(--lp-ink-secondary);
  font: inherit;
  cursor: pointer;
  transition: border-color 150ms ease, background 150ms ease, color 150ms ease;
}

.dsh-lp-preset-card:hover {
  border-color: var(--lp-glass-border-strong);
  color: var(--lp-ink-primary);
}

.dsh-lp-preset-card.is-active {
  border-color: var(--lp-accent);
  background: var(--lp-accent-soft);
  color: var(--lp-ink-primary);
}

.dsh-lp-preset-thumb {
  position: relative;
  width: 100%;
  height: 58px;
  border-radius: 9px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 9px 10px 7px;
  box-sizing: border-box;
  border: 1px solid rgba(128, 128, 128, 0.16);
}

.dsh-lp-preset-thumb--minimal {
  background: #f5f7fb;
}

.dsh-lp-preset-thumb--minimal[data-color-scheme='dark'] {
  background: #14171f;
}

.dsh-lp-preset-thumb--glow {
  background:
    radial-gradient(circle at 22% 24%, rgba(99, 102, 241, 0.28), transparent 58%),
    radial-gradient(circle at 80% 78%, rgba(20, 184, 166, 0.22), transparent 56%),
    #f6f8fc;
}

.dsh-lp-preset-thumb--glow[data-color-scheme='dark'] {
  background:
    radial-gradient(circle at 22% 24%, rgba(99, 102, 241, 0.34), transparent 58%),
    radial-gradient(circle at 80% 78%, rgba(45, 212, 191, 0.24), transparent 56%),
    #11141c;
}

.dsh-lp-preset-thumb--dotgrid {
  background-color: #f6f8fc;
  background-image: radial-gradient(rgba(15, 23, 42, 0.18) 1px, transparent 1px);
  background-size: 8px 8px;
}

.dsh-lp-preset-thumb--dotgrid[data-color-scheme='dark'] {
  background-color: #13161e;
  background-image: radial-gradient(rgba(255, 255, 255, 0.2) 1px, transparent 1px);
  background-size: 8px 8px;
}

.dsh-lp-preset-thumb--aurora {
  background:
    radial-gradient(circle at 18% 22%, rgba(56, 189, 248, 0.42), transparent 56%),
    radial-gradient(circle at 82% 24%, rgba(129, 140, 248, 0.36), transparent 56%),
    radial-gradient(circle at 48% 82%, rgba(45, 212, 191, 0.36), transparent 58%),
    #edf5fc;
}

.dsh-lp-preset-thumb--aurora[data-color-scheme='dark'] {
  background:
    radial-gradient(circle at 18% 22%, rgba(20, 184, 166, 0.48), transparent 56%),
    radial-gradient(circle at 82% 24%, rgba(99, 102, 241, 0.44), transparent 56%),
    radial-gradient(circle at 48% 84%, rgba(14, 165, 233, 0.34), transparent 58%),
    #08101c;
}

.dsh-lp-preset-thumb--horizon {
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90' preserveAspectRatio='none'%3E%3Cpath d='M0 62 C35 46 65 56 100 44 C128 34 146 48 160 42 L160 90 L0 90 Z' fill='%23647fa3' fill-opacity='0.34'/%3E%3Cpath d='M0 72 C42 60 84 68 122 58 C142 52 152 60 160 58 L160 90 L0 90 Z' fill='%234b6587' fill-opacity='0.38'/%3E%3C/svg%3E") center bottom / cover no-repeat,
    linear-gradient(180deg, #dbeafe 0%, #ede9fe 48%, #fce7f3 100%);
}

.dsh-lp-preset-thumb--horizon[data-color-scheme='dark'] {
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90' preserveAspectRatio='none'%3E%3Cpath d='M0 62 C35 46 65 56 100 44 C128 34 146 48 160 42 L160 90 L0 90 Z' fill='%231e2942' fill-opacity='0.78'/%3E%3Cpath d='M0 72 C42 60 84 68 122 58 C142 52 152 60 160 58 L160 90 L0 90 Z' fill='%230b101d' fill-opacity='0.92'/%3E%3C/svg%3E") center bottom / cover no-repeat,
    linear-gradient(180deg, #0b1224 0%, #1d2644 52%, #2c2a4a 100%);
}

.dsh-lp-preset-thumb--studiofilm {
  background:
    radial-gradient(circle at 24% 24%, rgba(245, 178, 120, 0.42), transparent 58%),
    radial-gradient(circle at 80% 78%, rgba(203, 168, 148, 0.36), transparent 58%),
    linear-gradient(155deg, #fbf6ee 0%, #efe2d1 100%);
}

.dsh-lp-preset-thumb--studiofilm[data-color-scheme='dark'] {
  background:
    radial-gradient(circle at 24% 24%, rgba(217, 138, 76, 0.36), transparent 58%),
    radial-gradient(circle at 80% 78%, rgba(154, 92, 102, 0.30), transparent 58%),
    linear-gradient(155deg, #161311 0%, #241d19 100%);
}

.dsh-lp-preset-thumb-grid {
  display: grid;
  grid-template-columns: repeat(3, 10px);
  gap: 5px;
}

.dsh-lp-preset-thumb-grid > span {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: rgba(99, 102, 241, 0.45);
}

.dsh-lp-preset-thumb-grid > span:nth-child(2) { background: rgba(245, 158, 11, 0.55); }
.dsh-lp-preset-thumb-grid > span:nth-child(3) { background: rgba(16, 185, 129, 0.55); }
.dsh-lp-preset-thumb-grid > span:nth-child(4) { background: rgba(244, 63, 94, 0.52); }
.dsh-lp-preset-thumb-grid > span:nth-child(5) { background: rgba(14, 165, 233, 0.52); }
.dsh-lp-preset-thumb-grid > span:nth-child(6) { background: rgba(168, 85, 247, 0.52); }

.dsh-lp-preset-thumb-pill {
  width: 34px;
  height: 5px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: rgba(128, 128, 128, 0.35);
}

.dsh-lp-preset-name {
  font-size: 12px;
  font-weight: 500;
  text-align: center;
}

/* Light / Dark Pair bar */
.dsh-lp-wp-pair-bar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--lp-glass-border);
}

.dsh-lp-wp-scheme-tabs {
  margin-top: 2px;
}

.dsh-lp-wp-scheme-badge,
.dsh-lp-wp-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 6px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  font-size: 10.5px;
  font-weight: 600;
  background: var(--lp-accent-soft);
  color: var(--lp-accent);
}

.dsh-lp-wp-tab-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Featured Photography Card (FiatCar) */
.dsh-lp-featured-wp-card {
  position: relative;
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 108px;
  padding: 12px 14px;
  box-sizing: border-box;
  border-radius: 14px;
  border: 1.5px solid var(--lp-glass-border);
  background: #10141c;
  overflow: hidden;
  text-align: left;
  cursor: pointer;
  font: inherit;
  transition: border-color 160ms ease, transform 160ms var(--lp-ease-spring), box-shadow 160ms ease;
}

.dsh-lp-featured-wp-card:hover {
  border-color: var(--lp-glass-border-strong);
  transform: translateY(-1px);
}

.dsh-lp-featured-wp-card.is-active {
  border-color: var(--lp-accent);
  box-shadow: 0 0 0 2px var(--lp-accent-soft);
}

.dsh-lp-featured-wp-card:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-featured-wp-thumb {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  transition: transform 260ms var(--lp-ease-out);
}

.dsh-lp-featured-wp-card:hover .dsh-lp-featured-wp-thumb {
  transform: scale(1.03);
}

.dsh-lp-featured-wp-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(10, 14, 24, 0.08) 0%, rgba(10, 14, 24, 0.72) 100%);
}

.dsh-lp-featured-wp-meta {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dsh-lp-featured-wp-badge {
  align-self: flex-start;
  padding: 1.5px 7px;
  margin-bottom: 3px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #ffffff;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.dsh-lp-featured-wp-title {
  font-size: 13.5px;
  font-weight: 650;
  color: #ffffff;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}

.dsh-lp-featured-wp-desc {
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.82);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
}

.dsh-lp-wp-active-check {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--lp-accent);
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
}

/* Multi-Wallpaper Local Library */
.dsh-lp-wp-lib-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dsh-lp-wp-lib-quota {
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--lp-ink-muted);
}

.dsh-lp-wp-lib-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.dsh-lp-wp-lib-card {
  position: relative;
  border-radius: 12px;
  border: 1.5px solid var(--lp-glass-border);
  background: var(--lp-glass-bg-subtle);
  overflow: hidden;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.dsh-lp-wp-lib-card:hover {
  border-color: var(--lp-glass-border-strong);
}

.dsh-lp-wp-lib-card.is-active {
  border-color: var(--lp-accent);
  box-shadow: 0 0 0 2px var(--lp-accent-soft);
}

.dsh-lp-wp-lib-select {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--lp-ink-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.dsh-lp-wp-lib-select:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: -2px;
}

.dsh-lp-wp-lib-thumb {
  width: 100%;
  height: 76px;
  background-size: cover;
  background-position: center;
  background-color: #121620;
}

.dsh-lp-wp-lib-name {
  padding: 6px 8px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--lp-ink-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-lp-wp-lib-card.is-active .dsh-lp-wp-lib-name {
  color: var(--lp-ink-primary);
  font-weight: 600;
}

.dsh-lp-wp-lib-delete {
  position: absolute;
  top: 6px;
  left: 6px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: 50%;
  corner-shape: round;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(15, 23, 42, 0.66);
  color: #ffffff;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  cursor: pointer;
  opacity: 0.78;
  transition: opacity 140ms ease, background 140ms ease, transform 120ms ease;
}

.dsh-lp-wp-lib-card:hover .dsh-lp-wp-lib-delete,
.dsh-lp-wp-lib-delete:focus-visible {
  opacity: 1;
}

.dsh-lp-wp-lib-delete:hover:not(:disabled) {
  background: var(--lp-danger);
  transform: scale(1.08);
}

.dsh-lp-wp-lib-delete:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.dsh-lp-wp-lib-empty {
  padding: 18px 14px;
  border-radius: 12px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
  text-align: center;
  font-size: 12px;
  line-height: 18px;
  color: var(--lp-ink-muted);
}

.dsh-lp-wp-upload-block,
.dsh-lp-wp-remove-confirm {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dsh-lp-wp-dropzone {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1.5px dashed var(--lp-glass-border-strong);
  background: transparent;
  transition: border-color 150ms ease, background 150ms ease, opacity 150ms ease;
}

.dsh-lp-wp-dropzone.is-drag-over {
  border-color: var(--lp-accent);
  background: var(--lp-accent-soft);
}

.dsh-lp-wp-dropzone.is-disabled {
  opacity: 0.65;
}

.dsh-lp-wp-thumb {
  width: 82px;
  height: 54px;
  border-radius: 10px;
  border: 1px solid var(--lp-glass-border-strong);
  flex: none;
  overflow: hidden;
}

.dsh-lp-wp-dropzone-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.dsh-lp-wp-dropzone-hint {
  font-size: 12px;
  line-height: 17px;
  color: var(--lp-ink-muted);
}

.dsh-lp-wp-dropzone-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-lp-wp-tuning {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding-top: 4px;
  border-top: 1px solid var(--lp-glass-border);
}

.dsh-lp-fit-modes {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}

.dsh-lp-fit-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 4px;
  border-radius: 11px;
  border: 1px solid var(--lp-glass-border);
  background: transparent;
  color: var(--lp-ink-secondary);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

.dsh-lp-fit-btn:hover {
  background: var(--lp-glass-bg-hover);
  color: var(--lp-ink-primary);
}

.dsh-lp-fit-btn.is-active {
  background: var(--lp-accent-soft);
  border-color: var(--lp-accent);
  color: var(--lp-accent);
}

.dsh-lp-edge-colors {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-lp-color-swatch {
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  border: 2px solid var(--lp-glass-border-strong);
  cursor: pointer;
  transition: transform 120ms ease, border-color 140ms ease;
}

.dsh-lp-color-swatch:hover {
  transform: scale(1.08);
}

.dsh-lp-color-swatch.is-active {
  border-color: var(--lp-accent);
  box-shadow: 0 0 0 2px var(--lp-accent-soft);
}

.dsh-lp-color-picker-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px 3px 5px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  border: 1px solid var(--lp-glass-border);
  background: var(--lp-glass-bg-subtle);
  cursor: pointer;
}

.dsh-lp-color-input {
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.dsh-lp-color-hex {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  color: var(--lp-ink-secondary);
}

.dsh-lp-slider-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dsh-lp-slider-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dsh-lp-slider-val {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--lp-ink-primary);
}

.dsh-lp-range {
  width: 100%;
  accent-color: var(--lp-accent);
  cursor: pointer;
}

/* Shortcut Recorder */
.dsh-lp-shortcut-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dsh-lp-shortcut-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.dsh-lp-shortcut-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.dsh-lp-shortcut-label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-shortcut-desc {
  font-size: 12px;
  color: var(--lp-ink-muted);
}

.dsh-lp-shortcut-keycaps {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
}

.dsh-lp-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 7px;
  border-radius: 7px;
  border: 1px solid var(--lp-glass-border-strong);
  background: var(--lp-glass-bg-strong);
  box-shadow: 0 1px 0 var(--lp-glass-border-strong);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-kbd-sep {
  font-size: 11px;
  color: var(--lp-ink-muted);
  border: none;
  background: transparent;
  padding: 0 1px;
}

.dsh-lp-shortcut-recording-pill {
  padding: 5px 12px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-accent-soft);
  border: 1px solid var(--lp-accent);
  color: var(--lp-accent);
  font-size: 12px;
  font-weight: 600;
}

.dsh-lp-shortcut-unassigned {
  font-size: 12px;
  color: var(--lp-ink-muted);
}

.dsh-lp-shortcut-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-lp-shortcut-displaced-note {
  font-size: 11.5px;
  color: var(--lp-ink-muted);
}

.dsh-lp-conflict-modal {
  width: min(420px, 92vw);
  padding: 20px 22px;
  gap: 12px;
}

.dsh-lp-conflict-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 650;
  color: var(--lp-ink-primary);
}

.dsh-lp-conflict-body {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--lp-ink-secondary);
}

.dsh-lp-conflict-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

/* ==========================================================================
   Desktop Manager Modal
   ========================================================================== */

.dsh-lp-manager-body {
  padding: 16px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
  flex: 1;
}

.dsh-lp-manager-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  flex: 1;
}

.dsh-lp-manager-show-all {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 12px;
  flex: none;
}

.dsh-lp-manager-show-all-copy {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.dsh-lp-manager-show-all-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-manager-show-all-meta {
  font-size: 11.5px;
  color: var(--lp-ink-muted);
  font-variant-numeric: tabular-nums;
}

.dsh-lp-manager-divider {
  height: 1px;
  width: 100%;
  background: var(--lp-glass-border);
  flex: none;
}

.dsh-lp-manager-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  max-height: 280px;
  min-height: 96px;
  padding-right: 2px;
}

.dsh-lp-manager-empty {
  padding: 34px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--lp-ink-muted);
}

.dsh-lp-manager-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 9px 12px;
  border-radius: 13px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
}

.dsh-lp-manager-row.is-disabled {
  opacity: 0.56;
}

.dsh-lp-manager-row.is-disabled .dsh-lp-manager-avatar {
  filter: grayscale(1);
  background: var(--lp-glass-bg-hover);
  color: var(--lp-ink-muted);
}

.dsh-lp-manager-row.is-disabled .dsh-lp-manager-row-title {
  color: var(--lp-ink-muted);
}

.dsh-lp-manager-toast {
  position: fixed;
  top: calc(var(--dsh-frame-top-clearance, 0px) + 20px);
  left: 50%;
  transform: translateX(-50%);
  z-index: var(--lp-z-conflict-modal);
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: min(440px, 88vw);
  padding: 9px 14px 9px 16px;
  border-radius: var(--lp-radius-pill);
  corner-shape: round;
  background: var(--lp-glass-bg-strong);
  border: 1px solid var(--lp-warn);
  box-shadow: var(--lp-shadow-float), var(--lp-glass-specular);
  backdrop-filter: blur(24px) saturate(175%);
  -webkit-backdrop-filter: blur(24px) saturate(175%);
  color: var(--lp-ink-primary);
  font-size: 13px;
  font-weight: 500;
  -webkit-app-region: no-drag;
  animation: dsh-lp-modal-in 180ms var(--lp-ease-spring);
}

.dsh-lp-manager-toast-text {
  line-height: 1.35;
}

.dsh-lp-manager-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 22.37%;
  background: var(--lp-accent-soft);
  color: var(--lp-accent);
  font-size: 14px;
  font-weight: 700;
  overflow: hidden;
  flex: none;
}

@supports (corner-shape: squircle) {
  .dsh-lp-modal {
    corner-shape: squircle;
    border-radius: var(--lp-widget-radius-squircle);
  }

  .dsh-lp-manager-avatar {
    corner-shape: squircle;
    border-radius: 41.2%;
  }
}

.dsh-lp-manager-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.dsh-lp-manager-row-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.dsh-lp-manager-row-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--lp-ink-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-lp-manager-row-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--lp-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-lp-cat-badge {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--lp-glass-bg-hover);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--lp-ink-secondary);
  flex: none;
}

.dsh-lp-cat-badge.is-disabled {
  background: var(--lp-glass-bg-subtle);
  color: var(--lp-ink-muted);
}

.dsh-lp-manager-reset {
  padding-top: 12px;
  border-top: 1px solid var(--lp-glass-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dsh-lp-manager-reset-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.dsh-lp-manager-reset-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dsh-lp-manager-reset-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-manager-reset-desc {
  font-size: 12px;
  line-height: 17px;
  color: var(--lp-ink-muted);
}

.dsh-lp-manager-confirm {
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--lp-danger-soft);
  border: 1px solid rgba(220, 38, 38, 0.25);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dsh-lp-manager-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* ==========================================================================
   Focus Visibility & Reduced Motion Compliance
   ========================================================================== */

.dsh-lp-segmented-btn:focus-visible,
.dsh-lp-preset-card:focus-visible,
.dsh-lp-fit-btn:focus-visible,
.dsh-lp-color-swatch:focus-visible,
.dsh-lp-gallery-size-chip:focus-visible,
.dsh-lp-gallery-card .dsh-lp-pill-btn:focus-visible,
.dsh-lp-shortcut-actions .dsh-lp-pill-btn:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .dsh-lp-root *,
  .dsh-lp-modal-backdrop,
  .dsh-lp-folder-shell,
  .dsh-lp-folder-modal,
  .dsh-lp-modal,
  .dsh-lp-drawer-backdrop,
  .dsh-lp-drawer,
  .dsh-lp-context-menu,
  .dsh-lp-toast,
  .dsh-lp-spotlight-dock,
  .dsh-lp-spotlight-pill,
  .dsh-lp-spotlight-backdrop,
  .dsh-lp-spotlight-sheet,
  .dsh-lp-widget-card,
  .dsh-lp-switch,
  .dsh-lp-switch-thumb,
  .dsh-lp-pill-btn {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }

  .dsh-lp-spotlight-sheet {
    transform: none !important;
  }
}

/* ==========================================================================
   Phase 3B \u2014 Settings Icon Style Visual Selector, Tint Hue & Symbol Picker
   ========================================================================== */

.dsh-lp-appearance-card {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.dsh-lp-appearance-divider {
  height: 1px;
  background: var(--lp-glass-border);
  margin: 2px 0;
}

.dsh-lp-appearance-subblock {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dsh-lp-icon-style-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.dsh-lp-icon-style-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 10px 8px 9px;
  border-radius: 14px;
  border: 1.5px solid var(--lp-glass-border);
  background: var(--lp-glass-bg-subtle);
  color: var(--lp-ink-primary);
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background 150ms ease,
    transform 160ms var(--lp-ease-spring),
    box-shadow 150ms ease;
}

.dsh-lp-icon-style-card:hover {
  border-color: var(--lp-glass-border-strong);
  background: var(--lp-glass-bg-hover);
  transform: translateY(-1px);
}

.dsh-lp-icon-style-card.is-active {
  border-color: var(--lp-accent);
  background: var(--lp-accent-soft);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--lp-accent) 22%, transparent);
}

.dsh-lp-icon-style-card:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

.dsh-lp-style-preview {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  margin-bottom: 2px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.06);
  border: 1px solid rgba(128, 128, 128, 0.14);
}

body[data-ds-dark-theme] .dsh-lp-style-preview,
.dsh-lp-settings[data-color-scheme='dark'] .dsh-lp-style-preview {
  background: rgba(8, 12, 20, 0.42);
  border-color: rgba(255, 255, 255, 0.08);
}

.dsh-lp-style-preview-tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  color: #ffffff;
  box-shadow:
    inset 0 0.5px 0 rgba(255, 255, 255, 0.36),
    0 2px 5px rgba(0, 0, 0, 0.22);
}

.dsh-lp-style-preview.is-default .dsh-lp-style-preview-tile.is-a {
  background: linear-gradient(155deg, #5ea9ff 0%, #3178f6 52%, #1d57d6 100%);
}

.dsh-lp-style-preview.is-default .dsh-lp-style-preview-tile.is-b {
  background: linear-gradient(155deg, #ff7092 0%, #ec436a 52%, #c9254c 100%);
}

.dsh-lp-style-preview.is-dark .dsh-lp-style-preview-tile {
  background: linear-gradient(175deg, #2e323d 0%, #151820 100%);
  box-shadow:
    inset 0 0.75px 0 rgba(255, 255, 255, 0.22),
    0 2px 6px rgba(0, 0, 0, 0.36);
}

.dsh-lp-style-preview.is-dark .dsh-lp-style-preview-tile.is-a {
  color: #78b7ff;
}

.dsh-lp-style-preview.is-dark .dsh-lp-style-preview-tile.is-b {
  color: #ff8aa6;
}

.dsh-lp-style-preview.is-tinted .dsh-lp-style-preview-tile {
  background: linear-gradient(
    160deg,
    hsl(var(--lp-preview-hue, 216) 44% 30% / 0.72) 0%,
    hsl(var(--lp-preview-hue, 216) 38% 16% / 0.86) 100%
  );
  color: hsl(var(--lp-preview-hue, 216) 92% 84%);
  box-shadow:
    inset 0 0.75px 0 hsl(var(--lp-preview-hue, 216) 95% 88% / 0.44),
    0 2px 6px hsl(var(--lp-preview-hue, 216) 50% 10% / 0.36);
}

.dsh-lp-icon-style-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--lp-ink-primary);
  line-height: 1.25;
}

.dsh-lp-icon-style-sub {
  font-size: 10.5px;
  line-height: 1.25;
  color: var(--lp-ink-muted);
}

/* Tinted Glass Hue Slider & Wallpaper Sampler Panel */
.dsh-lp-tint-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
  animation: dsh-lp-fade-in 160ms ease;
}

.dsh-lp-tint-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.dsh-lp-tint-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: var(--lp-ink-primary);
}

.dsh-lp-tint-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  corner-shape: round;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.35), 0 1px 4px rgba(0, 0, 0, 0.25);
}

.dsh-lp-tint-deg {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--lp-ink-muted);
}

.dsh-lp-sample-accent-btn {
  padding: 4px 10px;
  font-size: 11.5px;
  gap: 6px;
}

.dsh-lp-sample-accent-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  corner-shape: round;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.45);
  flex: none;
}

.dsh-lp-hue-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 10px;
  border-radius: var(--lp-radius-pill);
  background: linear-gradient(
    90deg,
    hsl(0 85% 60%) 0%,
    hsl(60 85% 58%) 17%,
    hsl(120 75% 52%) 33%,
    hsl(180 82% 54%) 50%,
    hsl(240 85% 64%) 67%,
    hsl(300 82% 62%) 83%,
    hsl(360 85% 60%) 100%
  );
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.14);
  outline: none;
  cursor: pointer;
}

.dsh-lp-hue-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid rgba(15, 23, 42, 0.25);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  transition: transform 120ms ease;
}

.dsh-lp-hue-slider::-webkit-slider-thumb:hover {
  transform: scale(1.1);
}

.dsh-lp-hue-slider:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 3px;
}

/* Single Icon Customize Dialog \u2014 Vector Symbol & Emoji Quick Picker */
.dsh-lp-field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dsh-lp-inline-clear-btn {
  padding: 2px 8px;
  border: none;
  border-radius: var(--lp-radius-pill);
  background: var(--lp-glass-bg-subtle);
  color: var(--lp-accent);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.dsh-lp-inline-clear-btn:hover {
  background: var(--lp-accent-soft);
}

.dsh-lp-symbol-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 13px;
  background: var(--lp-glass-bg-subtle);
  border: 1px solid var(--lp-glass-border);
}

.dsh-lp-symbol-sublabel {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--lp-ink-muted);
}

.dsh-lp-symbol-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.dsh-lp-symbol-grid--emoji {
  grid-template-columns: repeat(6, minmax(0, 1fr));
}

.dsh-lp-symbol-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  padding: 0;
  border-radius: 10px;
  border: 1px solid var(--lp-glass-border);
  background: var(--lp-glass-bg);
  color: var(--lp-ink-primary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition:
    background 130ms ease,
    border-color 130ms ease,
    transform 140ms var(--lp-ease-spring);
}

.dsh-lp-symbol-btn:hover {
  background: var(--lp-glass-bg-hover);
  border-color: var(--lp-glass-border-strong);
  transform: translateY(-1px);
}

.dsh-lp-symbol-btn[aria-pressed='true'] {
  background: var(--lp-accent-soft);
  border-color: var(--lp-accent);
  color: var(--lp-accent);
  box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--lp-accent) 26%, transparent);
}

.dsh-lp-symbol-btn--auto {
  font-size: 11px;
  font-weight: 600;
  color: var(--lp-ink-secondary);
}

.dsh-lp-symbol-btn--emoji {
  font-size: 17px;
  line-height: 1;
}

.dsh-lp-symbol-btn:focus-visible {
  outline: 2px solid var(--lp-accent);
  outline-offset: 2px;
}

/* ==========================================================================
   Phase 3C \u2014 Glass Material Selector, Toggle Stacks, Unified Actions & Backup
   ========================================================================== */

.dsh-lp-toggle-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dsh-lp-toggle-stack-divider {
  height: 1px;
  background: var(--lp-glass-border);
}

.dsh-lp-segmented-btn--stacked {
  flex-direction: column;
  gap: 2px;
  padding: 8px 8px;
}

.dsh-lp-segmented-main {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.25;
}

.dsh-lp-segmented-sub {
  font-size: 10.5px;
  font-weight: 450;
  line-height: 1.2;
  color: var(--lp-ink-muted);
}

.dsh-lp-segmented-btn.is-active .dsh-lp-segmented-sub {
  color: var(--lp-ink-secondary);
}

.dsh-lp-settings-actions-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-lp-settings-reset-confirm {
  padding: 12px 14px;
  border-radius: 13px;
  background: var(--lp-danger-soft);
  border: 1px solid rgba(220, 38, 38, 0.25);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dsh-lp-settings-reset-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

`;

// src/client/styles/index.ts
var DESKTOP_STYLE_MARKER = "desktop";
var MY_DESKTOP_STYLE_MODULES = {
  tokens: tokens_default,
  desktop: desktop_default,
  widgets: widgets_default,
  spotlight: spotlight_default,
  overlays: overlays_default
};
var MY_DESKTOP_CSS = [
  tokens_default,
  desktop_default,
  widgets_default,
  spotlight_default,
  overlays_default
].join("\n\n");
function installMyDesktopViewStyle(extraCss = [], doc = document) {
  const combined = [MY_DESKTOP_CSS, ...extraCss].filter(Boolean).join("\n\n");
  return installScopedStyle(DESKTOP_STYLE_MARKER, combined, doc);
}

// src/client/widgets/index.ts
var import_react21 = __toESM(require("react"), 1);

// src/client/widgets/ClockWidget.tsx
var import_react14 = require("react");

// src/shared/workspace-name.ts
var DEFAULT_WORKSPACE_DIRECTORY = "default-workspace";
var DEFAULT_WORKSPACE_NAMES = {
  de: "Standardarbeitsbereich",
  en: "Default workspace",
  es: "Espacio de trabajo predeterminado",
  fr: "Espace de travail par d\xE9faut",
  ja: "\u30C7\u30D5\u30A9\u30EB\u30C8\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9",
  pt: "Espa\xE7o de trabalho padr\xE3o",
  ru: "\u0420\u0430\u0431\u043E\u0447\u0430\u044F \u043E\u0431\u043B\u0430\u0441\u0442\u044C \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E",
  zh: "\u9ED8\u8BA4\u5DE5\u4F5C\u533A"
};
function defaultWorkspaceName(localeId) {
  const primary = (localeId ?? "en").toLowerCase().split(/[-_]/u)[0] ?? "en";
  return DEFAULT_WORKSPACE_NAMES[primary] ?? DEFAULT_WORKSPACE_NAMES.en ?? "Default workspace";
}
function resolveWorkspaceDisplayTitle(title, fallbackLabel, localeId, localizedDefault) {
  const defaultName = localizedDefault?.trim() || defaultWorkspaceName(localeId);
  const trimmedTitle = title?.trim() ?? "";
  const candidate = trimmedTitle.length > 0 ? trimmedTitle : fallbackLabel.trim();
  return candidate === DEFAULT_WORKSPACE_DIRECTORY ? defaultName : candidate;
}

// src/client/widgets/widget-helpers.ts
var WIDGET_PREVIEW_NATURAL_DIMENSIONS = {
  "1x2": { width: 114, height: 218 },
  "2x1": { width: 244, height: 102 },
  "2x2": { width: 218, height: 218 },
  "3x2": { width: 356, height: 218 },
  "4x2": { width: 500, height: 218 },
  "4x3": { width: 500, height: 352 }
};
function computeWidgetPreviewGeometry(size, maxWidth = 368, maxHeight = 176) {
  const span = WIDGET_SIZE_SPANS[size];
  const natural = WIDGET_PREVIEW_NATURAL_DIMENSIONS[size];
  const safeMaxW = Math.max(64, Number.isFinite(maxWidth) ? maxWidth : 368);
  const safeMaxH = Math.max(64, Number.isFinite(maxHeight) ? maxHeight : 176);
  const scale = Math.min(1, safeMaxW / natural.width, safeMaxH / natural.height);
  return {
    cols: span.cols,
    rows: span.rows,
    naturalWidth: natural.width,
    naturalHeight: natural.height,
    scale,
    scaledWidth: Math.round(natural.width * scale),
    scaledHeight: Math.round(natural.height * scale)
  };
}
function resolveClockStyle(config) {
  return config?.clockStyle === "analog" ? "analog" : "digital";
}
function resolveClockLayoutVariant(size, cols, rows) {
  if (cols === 1 && rows >= 2) return "1x2";
  if (rows === 1) return "2x1";
  if (size === "1x2") return "1x2";
  if (size === "2x1") return "2x1";
  return "2x2";
}
function shouldClockTickEverySecond(style, layoutVariant) {
  if (style === "analog") return true;
  return layoutVariant === "2x2";
}
function computeMsUntilNextMinute(date) {
  const elapsedInMinuteMs = date.getSeconds() * 1e3 + date.getMilliseconds();
  const remaining = 6e4 - elapsedInMinuteMs;
  if (!Number.isFinite(remaining)) return 6e4;
  return Math.max(50, Math.min(6e4, remaining));
}
function computeAnalogHandAngles(date) {
  const hours = date.getHours() % 12;
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  return {
    hourDeg: hours * 30 + minutes * 0.5 + seconds / 120,
    minuteDeg: minutes * 6 + seconds * 0.1,
    secondDeg: seconds * 6
  };
}
function formatRelativeSessionTime(updatedAt, nowMs, t) {
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAt) / 1e3));
  if (diffSec < 60) return t("widget.recent.justNow");
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t("widget.recent.minutesAgo", { n: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return t("widget.recent.hoursAgo", { n: diffHr });
  const diffDay = Math.floor(diffHr / 24);
  return t("widget.recent.daysAgo", { n: diffDay });
}
function defaultScheduleFrame3(callback) {
  if (typeof requestAnimationFrame === "function") {
    const id = requestAnimationFrame(callback);
    return () => {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
    };
  }
  const timer = setTimeout(callback, 0);
  return () => {
    clearTimeout(timer);
  };
}
function isHostSidebarCollapsed(doc = typeof document === "undefined" ? void 0 : document) {
  if (!doc) return false;
  const host = doc.querySelector("[data-sidebar-collapsed]");
  if (host === null) return false;
  return host.getAttribute("data-sidebar-collapsed") !== "false";
}
function expandSidebarIfCollapsed(getLayout, doc = typeof document === "undefined" ? void 0 : document, scheduleFrame = defaultScheduleFrame3) {
  if (!getLayout) return;
  scheduleFrame(() => {
    if (!isHostSidebarCollapsed(doc)) return;
    getLayout()?.toggleSidebar();
  });
}
async function enterWorkspaceBlankSession({
  workspaceId,
  uiWorkspace,
  getLayout,
  doc = typeof document === "undefined" ? void 0 : document,
  scheduleFrame = defaultScheduleFrame3
}) {
  if (!uiWorkspace) return;
  const leaveDesktopAndExpandSidebar = () => {
    getLayout?.()?.selectPanel(null);
    expandSidebarIfCollapsed(getLayout, doc, scheduleFrame);
  };
  if (typeof uiWorkspace.connectWorkspace === "function") {
    try {
      const blankSessionId = await uiWorkspace.connectWorkspace(workspaceId);
      if (blankSessionId) {
        uiWorkspace.openSession(blankSessionId);
      }
      leaveDesktopAndExpandSidebar();
      return;
    } catch {
    }
  }
  if (typeof uiWorkspace.openWorkspace === "function") {
    try {
      let left = false;
      await uiWorkspace.openWorkspace(workspaceId, () => {
        if (left) return;
        left = true;
        leaveDesktopAndExpandSidebar();
      });
      if (!left) {
        left = true;
        leaveDesktopAndExpandSidebar();
      }
      return;
    } catch {
      return;
    }
  }
  uiWorkspace.startSession(workspaceId);
  leaveDesktopAndExpandSidebar();
}
function enterSessionWithSidebar({
  sessionId,
  uiWorkspace,
  getLayout,
  doc = typeof document === "undefined" ? void 0 : document,
  scheduleFrame = defaultScheduleFrame3
}) {
  if (!uiWorkspace) return;
  uiWorkspace.openSession(sessionId);
  getLayout?.()?.selectPanel(null);
  expandSidebarIfCollapsed(getLayout, doc, scheduleFrame);
}
function isPreviewWidgetInstance(itemId) {
  return typeof itemId === "string" && itemId.startsWith("preview:");
}
function basenameOfPath(path) {
  if (!path) return void 0;
  const trimmed = path.replace(/[/\\]+$/u, "");
  if (trimmed.length === 0) return path;
  const parts = trimmed.split(/[/\\]/u);
  const last = parts[parts.length - 1];
  return last && last.length > 0 ? last : trimmed;
}
function isApprovalPendingInteraction(pending) {
  if (!pending) return false;
  if (pending.kind === "approval" || pending.kind === "plan-review") return true;
  if (pending.kind === "question" && Array.isArray(pending.questions)) {
    return pending.questions.some((q) => q?.intent?.kind === "approval");
  }
  return false;
}
function selectPendingApprovalSessions({
  sessionsState,
  sessionStatus,
  workspacesState,
  localeId,
  untitledLabel,
  localizedDefaultWorkspaceName,
  limit
}) {
  if (!sessionStatus || typeof sessionStatus.entries !== "function") {
    return { totalCount: 0, items: [] };
  }
  const archivedSet = new Set(workspacesState?.archivedSessionIds ?? []);
  const workspaceBySessionId = /* @__PURE__ */ new Map();
  for (const ws of workspacesState?.items ?? []) {
    const fallbackName = basenameOfPath(ws.path) ?? ws.path;
    const label = resolveWorkspaceDisplayTitle(
      ws.title,
      fallbackName,
      localeId,
      localizedDefaultWorkspaceName
    );
    for (const sid of ws.sessionIds ?? []) {
      workspaceBySessionId.set(sid, label);
    }
  }
  const byId = sessionsState?.byId ?? {};
  const rows = [];
  for (const [sessionId, status] of sessionStatus.entries()) {
    const pending = status?.pendingInteraction;
    if (!isApprovalPendingInteraction(pending)) continue;
    if (archivedSet.has(sessionId)) continue;
    const summary = byId[sessionId];
    const cwdBase = basenameOfPath(summary?.cwd);
    const fallbackWorkspaceLabel = cwdBase ? resolveWorkspaceDisplayTitle(void 0, cwdBase, localeId, localizedDefaultWorkspaceName) : void 0;
    rows.push({
      id: sessionId,
      title: summary?.title?.trim() || summary?.displayTitle?.trim() || untitledLabel,
      workspaceLabel: workspaceBySessionId.get(sessionId) ?? fallbackWorkspaceLabel,
      updatedAt: summary?.updatedAt ?? 0,
      toolName: typeof pending?.toolName === "string" && pending.toolName.trim().length > 0 ? pending.toolName.trim() : void 0
    });
  }
  rows.sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return a.id.localeCompare(b.id);
  });
  const safeLimit = Math.max(1, limit);
  return {
    totalCount: rows.length,
    items: rows.slice(0, safeLimit)
  };
}

// src/client/widgets/ClockWidget.tsx
var import_jsx_runtime10 = require("react/jsx-runtime");
var CLOCK_WIDGET_ID = "my-desktop:clock";
function resolveGreetingPeriod(hour) {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 23) return "evening";
  return "night";
}
function greetingLabel(period, t) {
  switch (period) {
    case "morning":
      return t("widget.clock.greetingMorning");
    case "afternoon":
      return t("widget.clock.greetingAfternoon");
    case "evening":
      return t("widget.clock.greetingEvening");
    case "night":
      return t("widget.clock.greetingNight");
  }
}
function PeriodGlyph({ period }) {
  if (period === "night") {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
      "path",
      {
        d: "M12.6 9.8A5.2 5.2 0 0 1 6.2 3.4a5.4 5.4 0 1 0 6.4 6.4Z",
        stroke: "currentColor",
        strokeWidth: "1.4",
        strokeLinejoin: "round"
      }
    ) });
  }
  if (period === "evening") {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
      "path",
      {
        d: "M3 11.5h10M4.5 9a3.5 3.5 0 0 1 7 0M8 3.2v1.6M4.2 5.2l1.1 1.1M11.8 5.2l-1.1 1.1",
        stroke: "currentColor",
        strokeWidth: "1.4",
        strokeLinecap: "round"
      }
    ) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "8", cy: "8", r: "2.8", stroke: "currentColor", strokeWidth: "1.4" }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
      "path",
      {
        d: "M8 2.2v1.4M8 12.4v1.4M2.2 8h1.4M12.4 8h1.4M3.9 3.9l1 1M11.1 11.1l1 1M12.1 3.9l-1 1M4.9 11.1l-1 1",
        stroke: "currentColor",
        strokeWidth: "1.35",
        strokeLinecap: "round"
      }
    )
  ] });
}
function pad2(value) {
  return String(value).padStart(2, "0");
}
var DIAL_TICKS = Array.from({ length: 60 }, (_, index) => {
  const isHour = index % 5 === 0;
  const angleRad = (index * 6 - 90) * Math.PI / 180;
  const outerR = 72;
  const innerR = isHour ? 64 : 68.2;
  return {
    index,
    isHour,
    x1: 80 + Math.cos(angleRad) * innerR,
    y1: 80 + Math.sin(angleRad) * innerR,
    x2: 80 + Math.cos(angleRad) * outerR,
    y2: 80 + Math.sin(angleRad) * outerR
  };
});
var DIAL_NUMERALS_FULL = Array.from({ length: 12 }, (_, idx) => {
  const num = idx === 0 ? 12 : idx;
  const angleRad = (idx * 30 - 90) * Math.PI / 180;
  const r = 52.5;
  return {
    num,
    x: 80 + Math.cos(angleRad) * r,
    y: 80 + Math.sin(angleRad) * r
  };
});
var DIAL_NUMERALS_CARDINAL = DIAL_NUMERALS_FULL.filter((entry) => entry.num % 3 === 0);
function AnalogClockFace({
  now,
  compact = false,
  ariaLabel
}) {
  const { hourDeg, minuteDeg, secondDeg } = computeAnalogHandAngles(now);
  const numerals = compact ? DIAL_NUMERALS_CARDINAL : DIAL_NUMERALS_FULL;
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
    "svg",
    {
      className: `dsh-lp-analog-svg${compact ? " is-compact" : ""}`,
      viewBox: "0 0 160 160",
      role: "img",
      "aria-label": ariaLabel,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "80", cy: "80", r: "76", className: "dsh-lp-analog-dial-bg" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "80", cy: "80", r: "75.5", className: "dsh-lp-analog-dial-ring" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("g", { className: "dsh-lp-analog-ticks", "aria-hidden": "true", children: DIAL_TICKS.map((tick) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
          "line",
          {
            x1: tick.x1,
            y1: tick.y1,
            x2: tick.x2,
            y2: tick.y2,
            className: tick.isHour ? "dsh-lp-analog-tick is-hour" : "dsh-lp-analog-tick"
          },
          tick.index
        )) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("g", { className: "dsh-lp-analog-numerals", "aria-hidden": "true", children: numerals.map((item) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
          "text",
          {
            x: item.x,
            y: item.y,
            textAnchor: "middle",
            dominantBaseline: "central",
            className: "dsh-lp-analog-numeral",
            children: item.num
          },
          item.num
        )) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("g", { transform: `rotate(${hourDeg} 80 80)`, className: "dsh-lp-analog-hand-group", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("line", { x1: "80", y1: "86", x2: "80", y2: "44", className: "dsh-lp-analog-hand is-hour" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("g", { transform: `rotate(${minuteDeg} 80 80)`, className: "dsh-lp-analog-hand-group", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("line", { x1: "80", y1: "88", x2: "80", y2: "26", className: "dsh-lp-analog-hand is-minute" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("g", { transform: `rotate(${secondDeg} 80 80)`, className: "dsh-lp-analog-hand-group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("line", { x1: "80", y1: "96", x2: "80", y2: "21", className: "dsh-lp-analog-hand is-second" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "80", cy: "95", r: "2.2", className: "dsh-lp-analog-second-tail" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "80", cy: "80", r: "4.2", className: "dsh-lp-analog-pinion-outer" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "80", cy: "80", r: "2.1", className: "dsh-lp-analog-pinion-inner" })
      ]
    }
  );
}
function createClockWidgetMeta(t) {
  return {
    id: CLOCK_WIDGET_ID,
    pluginName: "@local/dsh-my-desktop",
    title: () => t("widget.clock.title"),
    description: () => t("widget.clock.description"),
    sizes: ["1x2", "2x1", "2x2"],
    defaultSize: "2x2",
    settings: [
      {
        key: "clockStyle",
        type: "segmented",
        label: () => t("widget.clock.styleLabel"),
        defaultValue: "digital",
        options: [
          { value: "digital", label: () => t("widget.clock.styleDigital") },
          { value: "analog", label: () => t("widget.clock.styleAnalog") }
        ]
      }
    ]
  };
}
var FALLBACK_PANEL_INFO = { activePanelId: MY_DESKTOP_PANEL_ID };
function useFallbackPanelInfo(selector) {
  return selector(FALLBACK_PANEL_INFO);
}
function ClockWidget({
  size,
  cols,
  rows,
  colorScheme,
  isPreview = false,
  config,
  usePanelInfo,
  t: slotT,
  localeService
}) {
  const { localeId, isZh, t } = useMyDesktopLocale(localeService, slotT);
  const usePanelInfoHook = usePanelInfo ?? useFallbackPanelInfo;
  const isDesktopActive = usePanelInfoHook((info) => info.activePanelId === MY_DESKTOP_PANEL_ID);
  const clockStyle = resolveClockStyle(config);
  const layoutVariant = resolveClockLayoutVariant(size, cols, rows);
  const tickEverySecond = shouldClockTickEverySecond(clockStyle, layoutVariant);
  const [now, setNow] = (0, import_react14.useState)(() => /* @__PURE__ */ new Date());
  const [docVisible, setDocVisible] = (0, import_react14.useState)(
    () => typeof document === "undefined" ? true : !document.hidden
  );
  (0, import_react14.useEffect)(() => {
    if (typeof document === "undefined") return void 0;
    const onVisibility = () => {
      const visible = !document.hidden;
      setDocVisible(visible);
      if (visible) {
        setNow(/* @__PURE__ */ new Date());
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  const timerActive = !isPreview && isDesktopActive && docVisible;
  (0, import_react14.useEffect)(() => {
    if (!timerActive) return void 0;
    const current = /* @__PURE__ */ new Date();
    setNow(current);
    if (tickEverySecond) {
      const intervalId = window.setInterval(() => {
        setNow(/* @__PURE__ */ new Date());
      }, 1e3);
      return () => {
        window.clearInterval(intervalId);
      };
    }
    let timeoutId = null;
    const scheduleNextMinute = (reference) => {
      const delay = computeMsUntilNextMinute(reference);
      timeoutId = window.setTimeout(() => {
        const next = /* @__PURE__ */ new Date();
        setNow(next);
        scheduleNextMinute(next);
      }, delay);
    };
    scheduleNextMinute(current);
    return () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [timerActive, tickEverySecond]);
  const hours = pad2(now.getHours());
  const minutes = pad2(now.getMinutes());
  const seconds = pad2(now.getSeconds());
  const period = resolveGreetingPeriod(now.getHours());
  const greeting = greetingLabel(period, t);
  const dayProgress = (now.getHours() * 60 + now.getMinutes()) / 1440 * 100;
  const { weekdayText, dateText } = (0, import_react14.useMemo)(() => {
    const tag = isZh ? "zh-CN" : localeId || "en-US";
    try {
      return {
        weekdayText: new Intl.DateTimeFormat(tag, { weekday: "long" }).format(now),
        dateText: new Intl.DateTimeFormat(tag, { month: "long", day: "numeric" }).format(now)
      };
    } catch {
      return {
        weekdayText: now.toDateString().slice(0, 3),
        dateText: `${now.getMonth() + 1}/${now.getDate()}`
      };
    }
  }, [now.getFullYear(), now.getMonth(), now.getDate(), isZh, localeId]);
  if (clockStyle === "analog") {
    const timeAria = `${hours}:${minutes}:${seconds}`;
    if (layoutVariant === "1x2") {
      return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
        "div",
        {
          className: `dsh-lp-clock dsh-lp-clock--analog dsh-lp-clock--analog-1x2 is-${period}`,
          "data-color-scheme": colorScheme,
          "data-clock-style": "analog",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-analog-frame is-compact", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AnalogClockFace, { now, compact: true, ariaLabel: timeAria }) }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-stack-date", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-clock-weekday", children: weekdayText }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-clock-date", children: dateText })
            ] })
          ]
        }
      );
    }
    if (layoutVariant === "2x1") {
      return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
        "div",
        {
          className: `dsh-lp-clock dsh-lp-clock--analog dsh-lp-clock--analog-2x1 is-${period}`,
          "data-color-scheme": colorScheme,
          "data-clock-style": "analog",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-analog-frame is-strip", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AnalogClockFace, { now, compact: true, ariaLabel: timeAria }) }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-right", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-greeting-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(PeriodGlyph, { period }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: greeting })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-date-line", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-date", children: dateText }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-dot", "aria-hidden": "true", children: "\xB7" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-weekday", children: weekdayText })
              ] })
            ] })
          ]
        }
      );
    }
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
      "div",
      {
        className: `dsh-lp-clock dsh-lp-clock--analog dsh-lp-clock--analog-2x2 is-${period}`,
        "data-color-scheme": colorScheme,
        "data-clock-style": "analog",
        children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-analog-frame is-hero", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AnalogClockFace, { now, ariaLabel: timeAria }) })
      }
    );
  }
  if (layoutVariant === "1x2") {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
      "div",
      {
        className: `dsh-lp-clock dsh-lp-clock--1x2 is-${period}`,
        "data-color-scheme": colorScheme,
        "data-clock-style": "digital",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-clock-badge", title: greeting, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(PeriodGlyph, { period }) }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-stack-time", "aria-label": `${hours}:${minutes}`, children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-hour", children: hours }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-minute", children: minutes })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-stack-date", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-clock-weekday", children: weekdayText }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-clock-date", children: dateText })
          ] })
        ]
      }
    );
  }
  if (layoutVariant === "2x1") {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
      "div",
      {
        className: `dsh-lp-clock dsh-lp-clock--2x1 is-${period}`,
        "data-color-scheme": colorScheme,
        "data-clock-style": "digital",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-clock-left", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-time-row", "aria-label": `${hours}:${minutes}`, children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: hours }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-colon", "aria-hidden": "true", children: ":" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: minutes })
          ] }) }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-right", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-greeting-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(PeriodGlyph, { period }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: greeting })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-date-line", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-date", children: dateText }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-dot", "aria-hidden": "true", children: "\xB7" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-weekday", children: weekdayText })
            ] })
          ] })
        ]
      }
    );
  }
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
    "div",
    {
      className: `dsh-lp-clock dsh-lp-clock--2x2 is-${period}`,
      "data-color-scheme": colorScheme,
      "data-clock-style": "digital",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-header", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "dsh-lp-clock-greeting", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(PeriodGlyph, { period }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: greeting })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "dsh-lp-clock-seconds", "aria-hidden": "true", children: [
            ":",
            seconds
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-hero", "aria-label": `${hours}:${minutes}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: hours }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-colon", "aria-hidden": "true", children: ":" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: minutes })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-footer", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-lp-clock-date-line", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-date", children: dateText }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-dot", "aria-hidden": "true", children: "\xB7" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-lp-clock-weekday", children: weekdayText })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-lp-clock-progress", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "div",
            {
              className: "dsh-lp-clock-progress-fill",
              style: { width: `${Math.min(100, Math.max(2, dayProgress))}%` }
            }
          ) })
        ] })
      ]
    }
  );
}

// src/client/widgets/PendingApprovalsWidget.tsx
var import_react15 = require("react");
var import_jsx_runtime11 = require("react/jsx-runtime");
var PENDING_APPROVALS_WIDGET_ID = "my-desktop:pending-approvals";
var EMPTY_SESSIONS = { ids: [], byId: {}, phase: "pending" };
var EMPTY_SESSION_STATUS = /* @__PURE__ */ new Map();
var EMPTY_WORKSPACES = {
  items: [],
  archivedSessionIds: [],
  pinnedSessionIds: [],
  state: "idle",
  phase: "pending"
};
function useFallbackSessions(selector) {
  return selector(EMPTY_SESSIONS);
}
function useFallbackSessionStatus(selector) {
  return selector(EMPTY_SESSION_STATUS);
}
function useFallbackWorkspaces(selector) {
  return selector(EMPTY_WORKSPACES);
}
function maxItemsForSpan(cols, rows) {
  if (rows <= 1) return 2;
  if (cols >= 4) return 6;
  if (cols >= 3) return 5;
  return 4;
}
function createPendingApprovalsWidgetMeta(t) {
  return {
    id: PENDING_APPROVALS_WIDGET_ID,
    pluginName: "@local/dsh-my-desktop",
    title: () => t("widget.approvals.title"),
    description: () => t("widget.approvals.description"),
    sizes: ["2x1", "2x2", "3x2", "4x2"],
    defaultSize: "2x2"
  };
}
function PendingApprovalsWidget({
  itemId,
  cols,
  rows,
  colorScheme,
  useSessions,
  useSessionStatus,
  useWorkspaces,
  t: slotT,
  localeService,
  getUiWorkspace,
  getLayout
}) {
  const { t, localeId } = useMyDesktopLocale(localeService, slotT);
  const isPreview = isPreviewWidgetInstance(itemId);
  const useSessionsHook = useSessions ?? useFallbackSessions;
  const useWorkspacesHook = useWorkspaces ?? useFallbackWorkspaces;
  const useSessionStatusHook = useSessionStatus ?? useFallbackSessionStatus;
  const sessionsState = useSessionsHook((s) => s);
  const workspacesState = useWorkspacesHook((s) => s);
  const sessionStatus = useSessionStatusHook((s) => s);
  const localizedDefaultWorkspaceName = (0, import_react15.useMemo)(() => {
    if (!slotT) return void 0;
    try {
      const value = slotT("workspace.defaultName");
      return value && value !== "workspace.defaultName" ? value : void 0;
    } catch (_err) {
      return void 0;
    }
  }, [slotT, localeId]);
  const limit = maxItemsForSpan(cols, rows);
  const isCompact = rows <= 1;
  const isTwoColumn = cols >= 4 && rows >= 2;
  const liveSelection = (0, import_react15.useMemo)(
    () => selectPendingApprovalSessions({
      sessionsState,
      sessionStatus,
      workspacesState,
      localeId,
      untitledLabel: t("widget.recent.untitled"),
      ...localizedDefaultWorkspaceName ? { localizedDefaultWorkspaceName } : {},
      limit
    }),
    [sessionsState, sessionStatus, workspacesState, localeId, t, localizedDefaultWorkspaceName, limit]
  );
  const previewRows = (0, import_react15.useMemo)(() => {
    if (!isPreview) return [];
    const sample = [
      {
        id: "preview-approval-1",
        title: t("widget.approvals.previewTitle1"),
        workspaceLabel: "dsh-my-desktop",
        updatedAt: 3,
        toolName: void 0
      },
      {
        id: "preview-approval-2",
        title: t("widget.approvals.previewTitle2"),
        workspaceLabel: "deepseek-harness",
        updatedAt: 2,
        toolName: void 0
      },
      {
        id: "preview-approval-3",
        title: t("widget.approvals.previewTitle3"),
        workspaceLabel: "backend-api",
        updatedAt: 1,
        toolName: void 0
      }
    ];
    return sample.slice(0, limit);
  }, [isPreview, t, limit]);
  const showPreviewSamples = isPreview && liveSelection.totalCount === 0;
  const displayedRows = showPreviewSamples ? previewRows : liveSelection.items;
  const displayedCount = showPreviewSamples ? previewRows.length : liveSelection.totalCount;
  const hasPending = displayedCount > 0;
  const handleOpenSession = (sessionId) => {
    if (isPreview) return;
    enterSessionWithSidebar({
      sessionId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
    "div",
    {
      className: `dsh-lp-approvals${isCompact ? " is-compact" : ""}${isTwoColumn ? " is-wide" : ""}${hasPending ? " has-pending" : ""}`,
      "data-color-scheme": colorScheme,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "dsh-lp-widget-head dsh-lp-approvals-header", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "dsh-lp-widget-head-left", children: [
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
              "span",
              {
                className: `dsh-lp-widget-head-dot ${hasPending ? "dsh-lp-widget-head-dot--approval-live" : "dsh-lp-widget-head-dot--amber"}`,
                "aria-hidden": "true"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dsh-lp-widget-head-title", children: t("widget.approvals.title") })
          ] }),
          hasPending && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dsh-lp-approvals-count", children: isCompact ? String(displayedCount) : t("widget.approvals.countBadge", { count: displayedCount }) })
        ] }),
        displayedRows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "dsh-lp-approvals-empty", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dsh-lp-approvals-empty-icon", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("svg", { viewBox: "0 0 20 20", width: "18", height: "18", fill: "none", children: [
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("circle", { cx: "10", cy: "10", r: "7.25", stroke: "currentColor", strokeWidth: "1.45" }),
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
              "path",
              {
                d: "M7 10.2l2.05 2.05L13.4 7.9",
                stroke: "currentColor",
                strokeWidth: "1.5",
                strokeLinecap: "round",
                strokeLinejoin: "round"
              }
            )
          ] }) }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "dsh-lp-approvals-empty-copy", children: [
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "dsh-lp-approvals-empty-title", children: t("widget.approvals.emptyTitle") }),
            !isCompact && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "dsh-lp-approvals-empty-desc", children: t("widget.approvals.emptyDesc") })
          ] })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: `dsh-lp-approvals-list${isTwoColumn ? " is-two-col" : ""}`, role: "list", children: displayedRows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
          "button",
          {
            type: "button",
            role: "listitem",
            className: "dsh-lp-approval-row",
            "data-no-drag": "true",
            "aria-label": t("widget.approvals.openAria", { title: row.title }),
            onClick: () => {
              handleOpenSession(row.id);
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dsh-lp-approval-indicator", "aria-hidden": "true" }),
              /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("span", { className: "dsh-lp-approval-main", children: [
                /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dsh-lp-approval-title", children: row.title }),
                !isCompact && row.workspaceLabel && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dsh-lp-approval-sub", children: row.workspaceLabel })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("span", { className: "dsh-lp-approval-badge", children: [
                /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
                  "svg",
                  {
                    className: "dsh-lp-approval-badge-icon",
                    viewBox: "0 0 14 14",
                    width: "11",
                    height: "11",
                    fill: "none",
                    "aria-hidden": "true",
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("circle", { cx: "7", cy: "7", r: "5.6", stroke: "currentColor", strokeWidth: "1.35" }),
                      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
                        "path",
                        {
                          d: "M7 4.2v3.1",
                          stroke: "currentColor",
                          strokeWidth: "1.4",
                          strokeLinecap: "round"
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("circle", { cx: "7", cy: "9.7", r: "0.75", fill: "currentColor" })
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { children: t("widget.approvals.badge") })
              ] })
            ]
          },
          row.id
        )) })
      ]
    }
  );
}

// src/client/widgets/RecentSessionsWidget.tsx
var import_react16 = require("react");
var import_jsx_runtime12 = require("react/jsx-runtime");
var RECENT_SESSIONS_WIDGET_ID = "my-desktop:recent-sessions";
var RELATIVE_TIME_REFRESH_MS = 6e4;
var EMPTY_SESSIONS2 = { ids: [], byId: {}, phase: "pending" };
var EMPTY_WORKSPACES2 = {
  items: [],
  archivedSessionIds: [],
  pinnedSessionIds: [],
  state: "idle",
  phase: "pending"
};
var FALLBACK_PANEL_INFO2 = { activePanelId: MY_DESKTOP_PANEL_ID };
function basenameOfPath2(path) {
  if (!path) return void 0;
  const trimmed = path.replace(/[/\\]+$/u, "");
  if (trimmed.length === 0) return path;
  const parts = trimmed.split(/[/\\]/u);
  const last = parts[parts.length - 1];
  return last && last.length > 0 ? last : trimmed;
}
function maxItemsForSpan2(cols, rows) {
  if (rows <= 1) return 2;
  if (cols >= 4) return 6;
  if (cols >= 3) return 5;
  return 4;
}
function createRecentSessionsWidgetMeta(t) {
  return {
    id: RECENT_SESSIONS_WIDGET_ID,
    pluginName: "@local/dsh-my-desktop",
    title: () => t("widget.recent.title"),
    description: () => t("widget.recent.description"),
    sizes: ["2x1", "2x2", "3x2", "4x2"],
    defaultSize: "2x2"
  };
}
function useFallbackSessions2(selector) {
  return selector(EMPTY_SESSIONS2);
}
function useFallbackWorkspaces2(selector) {
  return selector(EMPTY_WORKSPACES2);
}
function useFallbackPanelInfo2(selector) {
  return selector(FALLBACK_PANEL_INFO2);
}
function RecentSessionsWidget({
  cols,
  rows,
  colorScheme,
  useSessions,
  useWorkspaces,
  usePanelInfo,
  t: slotT,
  localeService,
  getUiWorkspace,
  getLayout,
  onStartNewChat
}) {
  const { t, localeId } = useMyDesktopLocale(localeService, slotT);
  const useSessionsHook = useSessions ?? useFallbackSessions2;
  const useWorkspacesHook = useWorkspaces ?? useFallbackWorkspaces2;
  const usePanelInfoHook = usePanelInfo ?? useFallbackPanelInfo2;
  const sessionsState = useSessionsHook((s) => s);
  const workspacesState = useWorkspacesHook((s) => s);
  const isDesktopActive = usePanelInfoHook((info) => info.activePanelId === MY_DESKTOP_PANEL_ID);
  const [nowMs, setNowMs] = (0, import_react16.useState)(() => Date.now());
  const [docVisible, setDocVisible] = (0, import_react16.useState)(
    () => typeof document === "undefined" ? true : !document.hidden
  );
  (0, import_react16.useEffect)(() => {
    if (typeof document === "undefined") return void 0;
    const onVisibility = () => {
      const visible = !document.hidden;
      setDocVisible(visible);
      if (visible) {
        setNowMs(Date.now());
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  const timerActive = isDesktopActive && docVisible;
  (0, import_react16.useEffect)(() => {
    if (!timerActive) return void 0;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, RELATIVE_TIME_REFRESH_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [timerActive]);
  const localizedDefaultWorkspaceName = (0, import_react16.useMemo)(() => {
    if (!slotT) return void 0;
    try {
      const value = slotT("workspace.defaultName");
      return value && value !== "workspace.defaultName" ? value : void 0;
    } catch (_err) {
      return void 0;
    }
  }, [slotT, localeId]);
  const limit = maxItemsForSpan2(cols, rows);
  const isCompact = rows <= 1;
  const isTwoColumn = cols >= 4 && rows >= 2;
  const recentRows = (0, import_react16.useMemo)(() => {
    const archivedSet = new Set(workspacesState.archivedSessionIds);
    const workspaceBySessionId = /* @__PURE__ */ new Map();
    for (const ws of workspacesState.items) {
      const fallbackName = basenameOfPath2(ws.path) ?? ws.path;
      const label = resolveWorkspaceDisplayTitle(
        ws.title,
        fallbackName,
        localeId,
        localizedDefaultWorkspaceName
      );
      for (const sid of ws.sessionIds) {
        workspaceBySessionId.set(sid, label);
      }
    }
    const candidates = [];
    for (const id of sessionsState.ids) {
      if (archivedSet.has(id)) continue;
      const summary = sessionsState.byId[id];
      if (summary === void 0) continue;
      if (summary.blank) continue;
      if (summary.parentId !== void 0) continue;
      candidates.push(summary);
    }
    candidates.sort((a, b) => b.updatedAt - a.updatedAt);
    return candidates.slice(0, limit).map((summary) => {
      const cwdBase = basenameOfPath2(summary.cwd);
      const fallbackWorkspaceLabel = cwdBase ? resolveWorkspaceDisplayTitle(void 0, cwdBase, localeId, localizedDefaultWorkspaceName) : void 0;
      return {
        id: summary.id,
        title: summary.title?.trim() || summary.displayTitle?.trim() || t("widget.recent.untitled"),
        workspaceLabel: workspaceBySessionId.get(summary.id) ?? fallbackWorkspaceLabel,
        updatedAt: summary.updatedAt,
        running: summary.running
      };
    });
  }, [sessionsState, workspacesState, limit, t, localeId, localizedDefaultWorkspaceName]);
  const handleOpenSession = (sessionId) => {
    enterSessionWithSidebar({
      sessionId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout
    });
  };
  const handleStartChat = () => {
    if (onStartNewChat) {
      onStartNewChat();
      return;
    }
    const uiWorkspace = getUiWorkspace?.();
    if (uiWorkspace) {
      uiWorkspace.startSession();
      getLayout?.()?.selectPanel(null);
    }
  };
  const loading = sessionsState.phase === "pending" && recentRows.length === 0;
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
    "div",
    {
      className: `dsh-lp-recent${isCompact ? " is-compact" : ""}${isTwoColumn ? " is-wide" : ""}`,
      "data-color-scheme": colorScheme,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "dsh-lp-widget-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "dsh-lp-widget-head-left", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dsh-lp-widget-head-dot dsh-lp-widget-head-dot--indigo", "aria-hidden": "true" }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dsh-lp-widget-head-title", children: t("widget.recent.title") })
          ] }),
          !isCompact && recentRows.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-lp-widget-mini-action",
              "data-no-drag": "true",
              onClick: handleStartChat,
              children: t("widget.pulse.newChat")
            }
          )
        ] }),
        loading ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "dsh-lp-recent-skeleton", "aria-hidden": "true", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "dsh-lp-skeleton-bar" }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "dsh-lp-skeleton-bar" }),
          !isCompact && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "dsh-lp-skeleton-bar" })
        ] }) : recentRows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "dsh-lp-recent-empty", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dsh-lp-recent-empty-icon", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("svg", { viewBox: "0 0 20 20", width: "18", height: "18", fill: "none", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
              "path",
              {
                d: "M4.25 6.5A2.75 2.75 0 0 1 7 3.75h6A2.75 2.75 0 0 1 15.75 6.5v4.5A2.75 2.75 0 0 1 13 13.75H8.6l-2.95 2.35a.5.5 0 0 1-.8-.4v-2.1A2.75 2.75 0 0 1 4.25 11V6.5Z",
                stroke: "currentColor",
                strokeWidth: "1.45",
                strokeLinejoin: "round"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
              "path",
              {
                d: "M7.5 8.5h5M7.5 10.75h3.2",
                stroke: "currentColor",
                strokeWidth: "1.35",
                strokeLinecap: "round"
              }
            )
          ] }) }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "dsh-lp-recent-empty-copy", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "dsh-lp-recent-empty-title", children: t("widget.recent.empty") }),
            !isCompact && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "dsh-lp-recent-empty-desc", children: t("widget.recent.description") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-lp-recent-empty-cta",
              "data-no-drag": "true",
              onClick: handleStartChat,
              children: t("widget.recent.startChat")
            }
          )
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: `dsh-lp-recent-list${isTwoColumn ? " is-two-col" : ""}`, role: "list", children: recentRows.map((row) => {
          const rel = formatRelativeSessionTime(row.updatedAt, nowMs, t);
          return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
            "button",
            {
              type: "button",
              role: "listitem",
              className: "dsh-lp-recent-row",
              "data-no-drag": "true",
              onClick: () => {
                handleOpenSession(row.id);
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                  "span",
                  {
                    className: `dsh-lp-recent-status${row.running ? " is-running" : ""}`,
                    "aria-label": row.running ? t("widget.recent.running") : void 0
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: "dsh-lp-recent-main", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dsh-lp-recent-title", children: row.title }),
                  !isCompact && row.workspaceLabel && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dsh-lp-recent-ws", children: row.workspaceLabel })
                ] }),
                rel && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dsh-lp-recent-time", children: rel })
              ]
            },
            row.id
          );
        }) })
      ]
    }
  );
}

// src/client/widgets/WorkspacePulseWidget.tsx
var import_react17 = require("react");
var import_jsx_runtime13 = require("react/jsx-runtime");
var WORKSPACE_PULSE_WIDGET_ID = "my-desktop:workspace-pulse";
var EMPTY_SESSIONS3 = { ids: [], byId: {}, phase: "pending" };
var EMPTY_WORKSPACES3 = {
  items: [],
  archivedSessionIds: [],
  pinnedSessionIds: [],
  state: "idle",
  phase: "pending"
};
var NOOP_SUBSCRIBE2 = () => () => {
};
var ZERO_APP_COUNT = () => 0;
function basenameOfPath3(path) {
  const trimmed = path.replace(/[/\\]+$/u, "");
  if (trimmed.length === 0) return path;
  const parts = trimmed.split(/[/\\]/u);
  return parts[parts.length - 1] || trimmed;
}
function createWorkspacePulseWidgetMeta(t) {
  return {
    id: WORKSPACE_PULSE_WIDGET_ID,
    pluginName: "@local/dsh-my-desktop",
    title: () => t("widget.pulse.title"),
    description: () => t("widget.pulse.description"),
    sizes: ["2x1", "2x2", "3x2", "4x2", "4x3"],
    defaultSize: "4x2"
  };
}
function useFallbackSessions3(selector) {
  return selector(EMPTY_SESSIONS3);
}
function useFallbackWorkspaces3(selector) {
  return selector(EMPTY_WORKSPACES3);
}
function WorkspacePulseWidget({
  cols,
  rows,
  colorScheme,
  useSessions,
  useWorkspaces,
  t: slotT,
  localeService,
  getUiWorkspace,
  getLayout,
  getInstalledAppCount,
  subscribeInstalledAppCount,
  onStartNewChat
}) {
  const { t, localeId } = useMyDesktopLocale(localeService, slotT);
  const useSessionsHook = useSessions ?? useFallbackSessions3;
  const useWorkspacesHook = useWorkspaces ?? useFallbackWorkspaces3;
  const sessionsState = useSessionsHook((s) => s);
  const workspacesState = useWorkspacesHook((s) => s);
  const installedAppCount = (0, import_react17.useSyncExternalStore)(
    subscribeInstalledAppCount ?? NOOP_SUBSCRIBE2,
    getInstalledAppCount ?? ZERO_APP_COUNT,
    getInstalledAppCount ?? ZERO_APP_COUNT
  );
  const localizedDefaultWorkspaceName = (0, import_react17.useMemo)(() => {
    if (!slotT) return void 0;
    try {
      const value = slotT("workspace.defaultName");
      return value && value !== "workspace.defaultName" ? value : void 0;
    } catch (_err) {
      return void 0;
    }
  }, [slotT, localeId]);
  const metrics = (0, import_react17.useMemo)(() => {
    const archivedSet = new Set(workspacesState.archivedSessionIds);
    let activeSessions = 0;
    let runningSessions = 0;
    const liveActivity = [];
    for (const id of sessionsState.ids) {
      if (archivedSet.has(id)) continue;
      const summary = sessionsState.byId[id];
      if (summary === void 0 || summary.blank || summary.parentId !== void 0) continue;
      activeSessions += 1;
      if (summary.running) runningSessions += 1;
      liveActivity.push({
        id: summary.id,
        title: summary.title?.trim() || summary.displayTitle?.trim() || t("widget.recent.untitled"),
        running: summary.running,
        updatedAt: summary.updatedAt
      });
    }
    liveActivity.sort((a, b) => {
      if (a.running !== b.running) return a.running ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
    const workspaceItems = workspacesState.items.map((ws) => {
      let count = 0;
      let running = 0;
      let latest = Date.parse(ws.updatedAt || ws.createdAt) || 0;
      for (const sid of ws.sessionIds) {
        if (archivedSet.has(sid)) continue;
        const summary = sessionsState.byId[sid];
        if (summary === void 0 || summary.blank) continue;
        count += 1;
        if (summary.running) running += 1;
        if (summary.updatedAt > latest) latest = summary.updatedAt;
      }
      return {
        workspaceId: ws.workspaceId,
        title: resolveWorkspaceDisplayTitle(
          ws.title,
          basenameOfPath3(ws.path),
          localeId,
          localizedDefaultWorkspaceName
        ),
        sessionCount: count,
        runningCount: running,
        latestUpdatedAt: latest
      };
    });
    workspaceItems.sort((a, b) => b.latestUpdatedAt - a.latestUpdatedAt);
    return {
      workspaceCount: workspacesState.items.length,
      activeSessions,
      runningSessions,
      workspaceItems,
      liveActivity: liveActivity.slice(0, 4)
    };
  }, [sessionsState, workspacesState, t, localeId, localizedDefaultWorkspaceName]);
  const handleOpenWorkspace = (workspaceId) => {
    void enterWorkspaceBlankSession({
      workspaceId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout
    });
  };
  const handleOpenSession = (sessionId) => {
    enterSessionWithSidebar({
      sessionId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout
    });
  };
  const handleNewChat = () => {
    if (onStartNewChat) {
      onStartNewChat();
      return;
    }
    const uiWorkspace = getUiWorkspace?.();
    if (uiWorkspace) {
      uiWorkspace.startSession();
      getLayout?.()?.selectPanel(null);
    }
  };
  const isCompactStrip = rows <= 1;
  const isSquare = cols <= 2 && rows >= 2;
  const isLargeDashboard = cols >= 4 && rows >= 3;
  const maxWorkspaces = isLargeDashboard ? 6 : cols >= 3 ? 4 : 2;
  if (isCompactStrip) {
    return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse dsh-lp-pulse--2x1", "data-color-scheme": colorScheme, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-strip-metrics", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-mini-kpi", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-val", children: metrics.workspaceCount }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-lbl", children: t("widget.pulse.workspaces") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-mini-kpi", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: `dsh-lp-pulse-kpi-val${metrics.runningSessions > 0 ? " is-live" : ""}`, children: metrics.runningSessions }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-lbl", children: t("widget.pulse.running") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-mini-kpi", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-val", children: installedAppCount }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-lbl", children: t("widget.pulse.apps") })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
        "button",
        {
          type: "button",
          className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary",
          "data-no-drag": "true",
          onClick: handleNewChat,
          children: t("widget.pulse.newChat")
        }
      )
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
    "div",
    {
      className: `dsh-lp-pulse${isSquare ? " dsh-lp-pulse--square" : ""}${isLargeDashboard ? " dsh-lp-pulse--dashboard" : ""}`,
      "data-color-scheme": colorScheme,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-widget-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-widget-head-left", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "span",
              {
                className: `dsh-lp-widget-head-dot${metrics.runningSessions > 0 ? " dsh-lp-widget-head-dot--live" : " dsh-lp-widget-head-dot--teal"}`,
                "aria-hidden": "true"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-widget-head-title", children: t("widget.pulse.title") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary dsh-lp-pill-btn--xs",
              "data-no-drag": "true",
              onClick: handleNewChat,
              children: t("widget.pulse.newChat")
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: `dsh-lp-pulse-kpis${isSquare ? " is-2col" : " is-4col"}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-kpi", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-val", children: metrics.workspaceCount }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-lbl", children: t("widget.pulse.workspaces") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-kpi", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: `dsh-lp-pulse-kpi-val${metrics.runningSessions > 0 ? " is-live" : ""}`, children: [
              metrics.runningSessions > 0 && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-live-dot", "aria-hidden": "true" }),
              metrics.runningSessions
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-lbl", children: t("widget.pulse.running") })
          ] }),
          !isSquare && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-kpi", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-val", children: metrics.activeSessions }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-lbl", children: t("widget.pulse.sessions") })
          ] }),
          !isSquare && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-kpi", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-val", children: installedAppCount }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-kpi-lbl", children: t("widget.pulse.apps") })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-section", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "dsh-lp-pulse-section-label", children: t("widget.pulse.quickLaunch") }),
          metrics.workspaceItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "dsh-lp-pulse-empty", children: t("widget.pulse.noWorkspaces") }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "dsh-lp-pulse-pills", children: metrics.workspaceItems.slice(0, maxWorkspaces).map((ws) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: "dsh-lp-pulse-ws-pill",
              "data-no-drag": "true",
              onClick: () => {
                handleOpenWorkspace(ws.workspaceId);
              },
              title: ws.title,
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: `dsh-lp-pulse-ws-dot${ws.runningCount > 0 ? " is-running" : ""}`, "aria-hidden": "true" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-ws-name", children: ws.title }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-ws-count", children: ws.sessionCount })
              ]
            },
            ws.workspaceId
          )) })
        ] }),
        isLargeDashboard && metrics.liveActivity.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dsh-lp-pulse-section dsh-lp-pulse-activity", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "dsh-lp-pulse-section-label", children: t("widget.recent.title") }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "dsh-lp-pulse-activity-grid", children: metrics.liveActivity.map((item) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: "dsh-lp-pulse-activity-row",
              "data-no-drag": "true",
              onClick: () => {
                handleOpenSession(item.id);
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: `dsh-lp-recent-status${item.running ? " is-running" : ""}`, "aria-hidden": "true" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dsh-lp-pulse-activity-title", children: item.title })
              ]
            },
            item.id
          )) })
        ] })
      ]
    }
  );
}

// src/client/widgets/widget-registry.ts
var VALID_SIZE_SET = new Set(WIDGET_SIZES);
var SETTING_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/u;
var MAX_WIDGET_SETTINGS_FIELDS = 6;
var MAX_WIDGET_TEXT_LENGTH = 80;
function sanitizeSizes(sizes) {
  if (!Array.isArray(sizes) || sizes.length === 0) return ["2x2"];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const size of sizes) {
    if (VALID_SIZE_SET.has(size) && !seen.has(size)) {
      seen.add(size);
      result.push(size);
    }
  }
  return result.length > 0 ? result : ["2x2"];
}
function resolveDynamicText(value, fallback) {
  if (typeof value === "function") {
    try {
      const resolved = value();
      return typeof resolved === "string" && resolved.trim().length > 0 ? resolved : fallback;
    } catch {
      return fallback;
    }
  }
  return typeof value === "string" && value.trim().length > 0 ? value : fallback;
}
function resolveOptionalText(value) {
  if (value === void 0) return void 0;
  if (typeof value === "function") {
    try {
      const resolved = value();
      return typeof resolved === "string" && resolved.trim().length > 0 ? resolved : void 0;
    } catch {
      return void 0;
    }
  }
  return typeof value === "string" && value.trim().length > 0 ? value : void 0;
}
function isValidConfigValue(value) {
  if (typeof value === "string" || typeof value === "boolean") return true;
  return typeof value === "number" && Number.isFinite(value);
}
function clampNumber2(value, min, max) {
  let next = value;
  if (min !== void 0 && next < min) next = min;
  if (max !== void 0 && next > max) next = max;
  return next;
}
function resolveSettingOptions(rawOptions) {
  let list;
  if (typeof rawOptions === "function") {
    try {
      const evaluated = rawOptions();
      if (!Array.isArray(evaluated)) return [];
      list = evaluated;
    } catch {
      return [];
    }
  } else if (Array.isArray(rawOptions)) {
    list = rawOptions;
  } else {
    return [];
  }
  const seenValues = /* @__PURE__ */ new Set();
  const resolved = [];
  for (const option of list) {
    if (typeof option !== "object" || option === null) continue;
    if (typeof option.value !== "string" || option.value.length === 0) continue;
    if (seenValues.has(option.value)) continue;
    seenValues.add(option.value);
    resolved.push({
      value: option.value,
      label: resolveDynamicText(option.label, option.value)
    });
  }
  return resolved;
}
function sanitizeWidgetSettings(fields) {
  if (!Array.isArray(fields) || fields.length === 0) return [];
  const seenKeys = /* @__PURE__ */ new Set();
  const result = [];
  for (const field of fields) {
    if (result.length >= MAX_WIDGET_SETTINGS_FIELDS) break;
    if (typeof field !== "object" || field === null) continue;
    if (typeof field.key !== "string" || !SETTING_KEY_PATTERN.test(field.key)) continue;
    if (seenKeys.has(field.key)) continue;
    const label = resolveDynamicText(field.label, field.key);
    switch (field.type) {
      case "segmented": {
        const options = resolveSettingOptions(field.options);
        if (options.length === 0) continue;
        const validDefault = typeof field.defaultValue === "string" && options.some((o) => o.value === field.defaultValue) ? field.defaultValue : options[0].value;
        seenKeys.add(field.key);
        result.push({
          key: field.key,
          type: "segmented",
          label,
          defaultValue: validDefault,
          options
        });
        break;
      }
      case "select": {
        const options = resolveSettingOptions(field.options);
        if (options.length === 0) continue;
        const validDefault = typeof field.defaultValue === "string" && options.some((o) => o.value === field.defaultValue) ? field.defaultValue : options[0].value;
        seenKeys.add(field.key);
        result.push({
          key: field.key,
          type: "select",
          label,
          defaultValue: validDefault,
          options
        });
        break;
      }
      case "toggle": {
        seenKeys.add(field.key);
        result.push({
          key: field.key,
          type: "toggle",
          label,
          defaultValue: typeof field.defaultValue === "boolean" ? field.defaultValue : false
        });
        break;
      }
      case "number": {
        let min = typeof field.min === "number" && Number.isFinite(field.min) ? field.min : void 0;
        let max = typeof field.max === "number" && Number.isFinite(field.max) ? field.max : void 0;
        if (min !== void 0 && max !== void 0 && min > max) {
          const tmp = min;
          min = max;
          max = tmp;
        }
        const step = typeof field.step === "number" && Number.isFinite(field.step) && field.step > 0 ? field.step : void 0;
        const unit = typeof field.unit === "string" && field.unit.trim().length > 0 ? field.unit.trim() : void 0;
        const rawDefault = typeof field.defaultValue === "number" && Number.isFinite(field.defaultValue) ? field.defaultValue : min ?? 0;
        const defaultValue = clampNumber2(rawDefault, min, max);
        seenKeys.add(field.key);
        result.push({
          key: field.key,
          type: "number",
          label,
          defaultValue,
          ...min !== void 0 ? { min } : {},
          ...max !== void 0 ? { max } : {},
          ...step !== void 0 ? { step } : {},
          ...unit !== void 0 ? { unit } : {}
        });
        break;
      }
      case "text": {
        const rawMaxLen = typeof field.maxLength === "number" && Number.isFinite(field.maxLength) && field.maxLength >= 1 ? Math.floor(field.maxLength) : MAX_WIDGET_TEXT_LENGTH;
        const maxLength = Math.min(rawMaxLen, MAX_WIDGET_TEXT_LENGTH);
        const placeholder = resolveOptionalText(field.placeholder);
        const rawDefault = typeof field.defaultValue === "string" ? field.defaultValue : "";
        seenKeys.add(field.key);
        result.push({
          key: field.key,
          type: "text",
          label,
          defaultValue: rawDefault.slice(0, maxLength),
          ...placeholder !== void 0 ? { placeholder } : {},
          maxLength
        });
        break;
      }
      default:
        break;
    }
  }
  return result;
}
function coerceFieldValue(field, candidate) {
  switch (field.type) {
    case "segmented":
    case "select":
      return typeof candidate === "string" && field.options.some((o) => o.value === candidate) ? candidate : field.defaultValue;
    case "toggle":
      return typeof candidate === "boolean" ? candidate : field.defaultValue;
    case "number":
      return typeof candidate === "number" && Number.isFinite(candidate) ? clampNumber2(candidate, field.min, field.max) : field.defaultValue;
    case "text":
      return typeof candidate === "string" ? candidate.slice(0, field.maxLength) : field.defaultValue;
  }
}
function buildDefaultConfig(rawDefaultConfig, settings) {
  const out = {};
  if (rawDefaultConfig) {
    for (const [key, value] of Object.entries(rawDefaultConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = value;
      }
    }
  }
  for (const field of settings) {
    out[field.key] = rawDefaultConfig !== void 0 && Object.prototype.hasOwnProperty.call(rawDefaultConfig, field.key) ? coerceFieldValue(field, rawDefaultConfig[field.key]) : field.defaultValue;
  }
  return out;
}
function resolveWidgetConfig(meta, rawConfig) {
  const out = {};
  if (meta?.defaultConfig) {
    for (const [key, value] of Object.entries(meta.defaultConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = value;
      }
    }
  }
  if (rawConfig) {
    for (const [key, value] of Object.entries(rawConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = value;
      }
    }
  }
  if (meta?.settings) {
    for (const field of meta.settings) {
      const hasRaw = rawConfig !== void 0 && Object.prototype.hasOwnProperty.call(rawConfig, field.key);
      const candidate = hasRaw ? rawConfig[field.key] : out[field.key];
      out[field.key] = coerceFieldValue(field, candidate);
    }
  }
  return out;
}
function formatErrorMessage(error) {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  if (typeof error === "string" && error.trim().length > 0) return error;
  return "Unexpected widget error";
}
function isStoredEntry(registration) {
  return "options" in registration && typeof registration.options === "object" && registration.options !== null;
}
function createMyDesktopWidgetRegistry(ctx) {
  const metaById = /* @__PURE__ */ new Map();
  const crashesById = /* @__PURE__ */ new Map();
  const slotCrashSeqById = /* @__PURE__ */ new Map();
  const crashesByInstance = /* @__PURE__ */ new Map();
  const clearedSlotCrashSeqByInstance = /* @__PURE__ */ new Map();
  const listeners = /* @__PURE__ */ new Set();
  let snapshot = [];
  let crashSeq = 0;
  let disposed = false;
  const resolveFromMeta = (id, meta, slotEntry) => {
    const sizes = sanitizeSizes(meta.sizes);
    const defaultSize = meta.defaultSize !== void 0 && sizes.includes(meta.defaultSize) ? meta.defaultSize : sizes[0] ?? "2x2";
    const pluginName = meta.pluginName ?? slotEntry?.module;
    const description = resolveOptionalText(meta.description);
    const settings = sanitizeWidgetSettings(meta.settings);
    const defaultConfig = buildDefaultConfig(meta.defaultConfig, settings);
    return {
      id,
      ...pluginName !== void 0 ? { pluginName } : {},
      ...meta.panelId !== void 0 ? { panelId: meta.panelId } : {},
      title: resolveDynamicText(meta.title, id),
      ...description !== void 0 ? { description } : {},
      sizes,
      defaultSize,
      settings,
      defaultConfig,
      fromSlotFallback: false
    };
  };
  const resolveFromSlotFallback = (id, slotEntry) => {
    const pluginName = slotEntry.module;
    return {
      id,
      ...pluginName !== void 0 ? { pluginName } : {},
      title: resolveDynamicText(slotEntry.options.label, id),
      sizes: ["2x2"],
      defaultSize: "2x2",
      settings: [],
      defaultConfig: {},
      fromSlotFallback: true
    };
  };
  const pruneUnregisteredCrashes = (liveWidgetIds) => {
    for (const widgetId of [...crashesById.keys()]) {
      if (!liveWidgetIds.has(widgetId)) {
        crashesById.delete(widgetId);
        slotCrashSeqById.delete(widgetId);
      }
    }
    for (const [instanceId, record] of [...crashesByInstance.entries()]) {
      if (!liveWidgetIds.has(record.widgetId)) {
        crashesByInstance.delete(instanceId);
        clearedSlotCrashSeqByInstance.delete(instanceId);
      }
    }
  };
  const rebuildSnapshot = () => {
    const slotEntries = ctx.slots.entries(MY_DESKTOP_WIDGET_SLOT);
    const seenIds = /* @__PURE__ */ new Set();
    const next = [];
    for (const entry of slotEntries) {
      const id = entry.options.id;
      if (typeof id !== "string" || id.trim().length === 0 || seenIds.has(id)) continue;
      seenIds.add(id);
      const explicit = metaById.get(id);
      if (explicit !== void 0) {
        next.push(resolveFromMeta(id, explicit, entry));
      } else {
        next.push(resolveFromSlotFallback(id, entry));
      }
    }
    pruneUnregisteredCrashes(seenIds);
    snapshot = next;
  };
  const notify = () => {
    if (disposed) return;
    rebuildSnapshot();
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        console.error("[dsh-my-desktop] widget registry listener failed:", error);
      }
    }
  };
  const disposeSlotSub = ctx.slots.subscribe(MY_DESKTOP_WIDGET_SLOT, notify);
  const disposeLocaleSub = ctx.locale.subscribe(notify);
  const disposeErrorSub = ctx.slots.onEntryError((key, registration, error, info) => {
    if (key !== MY_DESKTOP_WIDGET_SLOT || !isStoredEntry(registration)) return;
    const widgetId = registration.options.id;
    if (typeof widgetId !== "string" || widgetId.length === 0) return;
    crashSeq += 1;
    slotCrashSeqById.set(widgetId, crashSeq);
    crashesById.set(widgetId, {
      widgetId,
      message: formatErrorMessage(error),
      abdicated: info.abdicated,
      timestamp: Date.now()
    });
    notify();
  });
  rebuildSnapshot();
  return {
    registerMeta(meta) {
      if (disposed) return () => {
      };
      const id = meta.id.trim();
      if (id.length === 0) return () => {
      };
      const normalized = { ...meta, id };
      metaById.set(id, normalized);
      notify();
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        if (metaById.get(id) === normalized) {
          metaById.delete(id);
          notify();
        }
      };
    },
    listWidgets() {
      return snapshot;
    },
    getSnapshot() {
      return snapshot;
    },
    getMeta(id) {
      const fromList = snapshot.find((item) => item.id === id);
      if (fromList !== void 0) return fromList;
      const explicit = metaById.get(id);
      if (explicit !== void 0) {
        return resolveFromMeta(id, explicit);
      }
      return void 0;
    },
    subscribe(listener) {
      if (disposed) return () => {
      };
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSlotEntry(id) {
      const winners = ctx.slots.entriesOfSlot(MY_DESKTOP_WIDGET_SLOT);
      const winner = winners.find((entry) => entry.options.id === id);
      if (winner !== void 0) return winner;
      return ctx.slots.entries(MY_DESKTOP_WIDGET_SLOT).find((entry) => entry.options.id === id);
    },
    isSlotLive(id) {
      return ctx.slots.entriesOfSlot(MY_DESKTOP_WIDGET_SLOT).some((entry) => entry.options.id === id);
    },
    isSlotAbdicated(id) {
      const hasAny = ctx.slots.entries(MY_DESKTOP_WIDGET_SLOT).some((entry) => entry.options.id === id);
      if (!hasAny) return false;
      return !ctx.slots.entriesOfSlot(MY_DESKTOP_WIDGET_SLOT).some((entry) => entry.options.id === id);
    },
    getSlotCrash(id, itemId) {
      if (itemId !== void 0) {
        const instanceCrash = crashesByInstance.get(itemId);
        if (instanceCrash !== void 0 && instanceCrash.widgetId === id) {
          return instanceCrash;
        }
        const slotCrash = crashesById.get(id);
        if (slotCrash === void 0) return void 0;
        const currentSeq = slotCrashSeqById.get(id) ?? 0;
        const clearedSeq = clearedSlotCrashSeqByInstance.get(itemId);
        if (clearedSeq !== void 0 && clearedSeq >= currentSeq) {
          return void 0;
        }
        return slotCrash;
      }
      return crashesById.get(id);
    },
    recordInstanceCrash(widgetId, itemId, message) {
      if (disposed || widgetId.length === 0 || itemId.length === 0) return;
      crashesByInstance.set(itemId, {
        widgetId,
        itemId,
        message: message.trim() || "Unexpected widget error",
        abdicated: false,
        timestamp: Date.now()
      });
      notify();
    },
    clearSlotCrash(id, itemId) {
      if (itemId !== void 0) {
        const removedInstance = crashesByInstance.delete(itemId);
        const currentSeq = slotCrashSeqById.get(id);
        if (currentSeq !== void 0) {
          const prevCleared = clearedSlotCrashSeqByInstance.get(itemId);
          clearedSlotCrashSeqByInstance.set(itemId, currentSeq);
          if (prevCleared !== currentSeq || removedInstance) {
            notify();
          }
          return;
        }
        if (removedInstance) {
          notify();
        }
        return;
      }
      const removedSlot = crashesById.delete(id);
      slotCrashSeqById.delete(id);
      if (removedSlot) {
        notify();
      }
    },
    clearInstanceState(itemId) {
      if (itemId.length === 0) return;
      const removedCrash = crashesByInstance.delete(itemId);
      const removedCleared = clearedSlotCrashSeqByInstance.delete(itemId);
      if (removedCrash || removedCleared) {
        notify();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      disposeSlotSub();
      disposeLocaleSub();
      disposeErrorSub();
      metaById.clear();
      crashesById.clear();
      slotCrashSeqById.clear();
      crashesByInstance.clear();
      clearedSlotCrashSeqByInstance.clear();
      listeners.clear();
      snapshot = [];
    }
  };
}

// src/client/widgets/WidgetErrorBoundary.tsx
var import_react18 = __toESM(require("react"), 1);
var import_jsx_runtime14 = require("react/jsx-runtime");
function WidgetCrashFallback({
  widgetTitle,
  errorMessage,
  onRetry,
  onRemove,
  t
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(
    "div",
    {
      className: "dsh-lp-widget-fallback",
      role: "alert",
      "data-my-desktop-widget-error": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "dsh-lp-widget-fallback-icon", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("svg", { viewBox: "0 0 20 20", width: "18", height: "18", fill: "none", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
            "path",
            {
              d: "M10 2.75L17.6 16a1 1 0 0 1-.86 1.5H3.26A1 1 0 0 1 2.4 16L10 2.75Z",
              stroke: "currentColor",
              strokeWidth: "1.5",
              strokeLinejoin: "round"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("path", { d: "M10 7.5v4", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round" }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("circle", { cx: "10", cy: "14", r: "0.9", fill: "currentColor" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "dsh-lp-widget-fallback-copy", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "dsh-lp-widget-fallback-title", children: t("widget.error.title") }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "dsh-lp-widget-fallback-sub", title: errorMessage ?? widgetTitle, children: widgetTitle })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "dsh-lp-widget-fallback-actions", "data-no-drag": "true", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
              onClick: onRetry,
              children: t("widget.error.retry")
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-lp-pill-btn dsh-lp-pill-btn--danger",
              onClick: onRemove,
              children: t("widget.error.remove")
            }
          )
        ] })
      ]
    }
  );
}
var WidgetErrorBoundary = class extends import_react18.default.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }
  static getDerivedStateFromError(error) {
    const message = error instanceof Error && error.message.trim().length > 0 ? error.message : typeof error === "string" && error.trim().length > 0 ? error : "Widget render failed";
    return { hasError: true, errorMessage: message };
  }
  componentDidCatch(error) {
    console.error(`[dsh-my-desktop] widget "${this.props.widgetId}" crashed:`, error);
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }
  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onRetry();
  };
  render() {
    const activeError = this.state.hasError ? this.state.errorMessage : this.props.externalError ?? null;
    if (this.state.hasError || activeError !== null) {
      return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
        WidgetCrashFallback,
        {
          widgetTitle: this.props.widgetTitle,
          errorMessage: activeError,
          onRetry: this.handleRetry,
          onRemove: this.props.onRemove,
          t: this.props.t
        }
      );
    }
    return this.props.children;
  }
};

// src/client/widgets/WidgetCard.tsx
var import_react19 = __toESM(require("react"), 1);
var import_react_dom5 = require("react-dom");
var import_jsx_runtime15 = require("react/jsx-runtime");
function formatSizeLabel(size) {
  const span = WIDGET_SIZE_SPANS[size];
  return `${span.cols}\xD7${span.rows}`;
}
function clampMenuCoords(x, y, width, height) {
  if (typeof window === "undefined") return { x, y };
  const pad = 12;
  return {
    x: Math.max(pad, Math.min(x, window.innerWidth - width - pad)),
    y: Math.max(pad, Math.min(y, window.innerHeight - height - pad))
  };
}
function isReactComponentFn(value) {
  return typeof value === "function";
}
function MissingWidgetCard({
  widgetId,
  onRemove,
  t
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "dsh-lp-widget-fallback is-missing", children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "dsh-lp-widget-fallback-copy", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-fallback-title", children: t("widget.missing.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-fallback-sub", title: widgetId, children: t("widget.missing.description") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-fallback-actions", "data-no-drag": "true", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
      "button",
      {
        type: "button",
        className: "dsh-lp-pill-btn dsh-lp-pill-btn--danger",
        onClick: onRemove,
        children: t("widget.error.remove")
      }
    ) })
  ] });
}
function WidgetMenuSettingField({
  field,
  value,
  onChange
}) {
  switch (field.type) {
    case "segmented": {
      const current = typeof value === "string" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "dsh-lp-widget-menu-setting-block", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-menu-section-title", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-menu-sizes", role: "group", "aria-label": field.label, children: field.options.map((opt) => {
          const active = opt.value === current;
          return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
            "button",
            {
              type: "button",
              role: "menuitemradio",
              "aria-checked": active,
              className: `dsh-lp-widget-size-chip${active ? " is-active" : ""}`,
              onClick: () => {
                if (!active) {
                  onChange(opt.value);
                }
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: opt.label })
            },
            opt.value
          );
        }) })
      ] });
    }
    case "select": {
      const current = typeof value === "string" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("label", { className: "dsh-lp-widget-menu-setting-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dsh-lp-widget-menu-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          "select",
          {
            className: "dsh-lp-widget-menu-select",
            value: current,
            "aria-label": field.label,
            onChange: (event) => {
              onChange(event.target.value);
            },
            children: field.options.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("option", { value: opt.value, children: opt.label }, opt.value))
          }
        )
      ] });
    }
    case "toggle": {
      const checked = typeof value === "boolean" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "dsh-lp-widget-menu-setting-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dsh-lp-widget-menu-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          "button",
          {
            type: "button",
            role: "switch",
            "aria-checked": checked,
            "aria-label": field.label,
            className: `dsh-lp-widget-menu-switch${checked ? " is-checked" : ""}`,
            onClick: () => {
              onChange(!checked);
            },
            children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dsh-lp-widget-menu-switch-thumb", "aria-hidden": "true" })
          }
        )
      ] });
    }
    case "number": {
      const current = typeof value === "number" && Number.isFinite(value) ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("label", { className: "dsh-lp-widget-menu-setting-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dsh-lp-widget-menu-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { className: "dsh-lp-widget-menu-number-wrap", children: [
          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
            "input",
            {
              type: "number",
              className: "dsh-lp-widget-menu-input is-number",
              "aria-label": field.label,
              value: current,
              min: field.min,
              max: field.max,
              step: field.step,
              onChange: (event) => {
                const parsed = Number(event.target.value);
                if (Number.isFinite(parsed)) {
                  onChange(parsed);
                }
              }
            }
          ),
          field.unit && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dsh-lp-widget-menu-unit", children: field.unit })
        ] })
      ] });
    }
    case "text": {
      const current = typeof value === "string" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("label", { className: "dsh-lp-widget-menu-setting-block is-text", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dsh-lp-widget-menu-section-title", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          "input",
          {
            type: "text",
            className: "dsh-lp-widget-menu-input",
            "aria-label": field.label,
            value: current,
            maxLength: field.maxLength,
            placeholder: field.placeholder,
            onChange: (event) => {
              onChange(event.target.value.slice(0, field.maxLength));
            }
          }
        )
      ] });
    }
  }
}
function WidgetCardInner({
  item,
  cols,
  rows,
  colorScheme,
  registry,
  renderSlot,
  standardProps,
  slotT,
  getLayout,
  getPluginNavigation,
  onResize,
  onUpdateConfig,
  onRemove,
  onPointerDown,
  isDragging = false,
  t
}) {
  const subscribeRegistry = (0, import_react19.useCallback)(
    (listener) => registry.subscribe(listener),
    [registry]
  );
  const getRegistrySnapshot = (0, import_react19.useCallback)(() => registry.getSnapshot(), [registry]);
  const widgets = (0, import_react19.useSyncExternalStore)(
    subscribeRegistry,
    getRegistrySnapshot,
    getRegistrySnapshot
  );
  const meta = (0, import_react19.useMemo)(
    () => widgets.find((w) => w.id === item.widgetId) ?? registry.getMeta(item.widgetId),
    [widgets, registry, item.widgetId]
  );
  const [retryKey, setRetryKey] = (0, import_react19.useState)(0);
  const [directRetryMode, setDirectRetryMode] = (0, import_react19.useState)(false);
  const [menuPos, setMenuPos] = (0, import_react19.useState)(null);
  const menuRef = (0, import_react19.useRef)(null);
  const menuReturnFocusRef = (0, import_react19.useRef)(null);
  (0, import_react19.useEffect)(() => {
    setRetryKey(0);
    setDirectRetryMode(false);
    return () => {
      registry.clearInstanceState(item.itemId);
    };
  }, [registry, item.itemId]);
  const slotCrash = registry.getSlotCrash(item.widgetId, item.itemId);
  const slotAbdicated = registry.isSlotAbdicated(item.widgetId);
  const slotEntry = registry.getSlotEntry(item.widgetId);
  const openApp = (0, import_react19.useCallback)(() => {
    if (meta?.panelId) {
      getLayout?.()?.selectPanel(meta.panelId);
      return;
    }
    if (meta?.pluginName) {
      getPluginNavigation?.()?.openBundle(meta.pluginName);
    }
  }, [meta?.panelId, meta?.pluginName, getLayout, getPluginNavigation]);
  const canOpenOwningPlugin = Boolean(
    meta?.panelId || meta?.pluginName && meta.pluginName !== "@local/dsh-my-desktop"
  );
  const effectiveConfig = (0, import_react19.useMemo)(
    () => resolveWidgetConfig(meta, item.config),
    [meta, item.config]
  );
  const hasEffectiveConfig = Object.keys(effectiveConfig).length > 0;
  const handleUpdateConfig = (0, import_react19.useCallback)(
    (patch) => {
      onUpdateConfig?.(item.itemId, patch);
    },
    [onUpdateConfig, item.itemId]
  );
  const ownerProps = (0, import_react19.useMemo)(
    () => ({
      itemId: item.itemId,
      size: item.size,
      cols,
      rows,
      colorScheme,
      isPreview: false,
      ...hasEffectiveConfig ? { config: effectiveConfig } : {},
      ...onUpdateConfig ? { updateConfig: handleUpdateConfig } : {},
      openApp
    }),
    [
      item.itemId,
      item.size,
      cols,
      rows,
      colorScheme,
      hasEffectiveConfig,
      effectiveConfig,
      onUpdateConfig,
      handleUpdateConfig,
      openApp
    ]
  );
  const handleRetry = (0, import_react19.useCallback)(() => {
    registry.clearSlotCrash(item.widgetId, item.itemId);
    if (registry.isSlotAbdicated(item.widgetId)) {
      setDirectRetryMode(true);
    }
    setRetryKey((k) => k + 1);
  }, [registry, item.widgetId, item.itemId]);
  const handleRemove = (0, import_react19.useCallback)(() => {
    setMenuPos(null);
    onRemove(item.itemId);
  }, [onRemove, item.itemId]);
  const settingFields = meta?.settings ?? [];
  const hasDeclarativeSettings = settingFields.length > 0 && onUpdateConfig !== void 0;
  const openMenuAt = (0, import_react19.useCallback)(
    (clientX, clientY) => {
      if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
        menuReturnFocusRef.current = document.activeElement;
      }
      const menuWidth = hasDeclarativeSettings ? 248 : 224;
      const estimatedHeight = Math.min(480, 232 + settingFields.length * 56);
      setMenuPos(clampMenuCoords(clientX, clientY, menuWidth, estimatedHeight));
    },
    [hasDeclarativeSettings, settingFields.length]
  );
  const handleContextMenu = (0, import_react19.useCallback)(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      openMenuAt(event.clientX, event.clientY);
    },
    [openMenuAt]
  );
  const handleMoreButtonClick = (0, import_react19.useCallback)(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      const rect = event.currentTarget.getBoundingClientRect();
      const menuWidth = hasDeclarativeSettings ? 240 : 216;
      openMenuAt(rect.right - menuWidth, rect.bottom + 6);
    },
    [openMenuAt, hasDeclarativeSettings]
  );
  (0, import_react19.useEffect)(() => {
    if (menuPos === null) return void 0;
    const focusTimer = window.setTimeout(() => {
      const first = menuRef.current?.querySelector("button:not(:disabled)");
      first?.focus({ preventScroll: true });
    }, 0);
    const onPointerDownDoc = (event) => {
      const target = event.target;
      if (menuRef.current && target && menuRef.current.contains(target)) return;
      setMenuPos(null);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setMenuPos(null);
      }
    };
    const onScroll = () => {
      setMenuPos(null);
    };
    document.addEventListener("pointerdown", onPointerDownDoc, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onScroll);
    window.addEventListener("blur", onScroll);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("pointerdown", onPointerDownDoc, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("blur", onScroll);
    };
  }, [menuPos]);
  (0, import_react19.useEffect)(() => {
    if (menuPos !== null) return void 0;
    const target = menuReturnFocusRef.current;
    menuReturnFocusRef.current = null;
    const activeEl = document.activeElement;
    if (target && target.isConnected && (!activeEl || activeEl === document.body || menuRef.current?.contains(activeEl))) {
      target.focus({ preventScroll: true });
    }
    return void 0;
  }, [menuPos]);
  const widgetTitle = meta?.title ?? item.widgetId;
  const allowedSizes = meta?.sizes ?? ["2x2"];
  const externalError = !directRetryMode && (slotCrash !== void 0 || slotAbdicated) ? slotCrash?.message ?? t("widget.error.title") : null;
  const forwardedTranslate = slotT ?? ((key, params) => t(key, params));
  const renderWidgetBody = () => {
    if (directRetryMode && slotEntry && isReactComponentFn(slotEntry.component)) {
      const DirectWidget = slotEntry.component;
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
        DirectWidget,
        {
          ...standardProps,
          ...ownerProps,
          t: forwardedTranslate
        },
        `${item.itemId}:${retryKey}`
      );
    }
    if (renderSlot) {
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(import_react19.default.Fragment, { children: renderSlot(
        MY_DESKTOP_WIDGET_SLOT,
        {
          itemId: ownerProps.itemId,
          size: ownerProps.size,
          cols: ownerProps.cols,
          rows: ownerProps.rows,
          colorScheme: ownerProps.colorScheme,
          isPreview: false,
          ...ownerProps.config ? { config: ownerProps.config } : {},
          ...ownerProps.updateConfig ? { updateConfig: ownerProps.updateConfig } : {},
          openApp: ownerProps.openApp
        },
        {
          only: item.widgetId,
          fallback: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
            MissingWidgetCard,
            {
              widgetId: item.widgetId,
              onRemove: handleRemove,
              t
            }
          )
        }
      ) }, `${item.itemId}:${retryKey}`);
    }
    if (slotEntry && isReactComponentFn(slotEntry.component)) {
      const FallbackWidget = slotEntry.component;
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
        FallbackWidget,
        {
          ...standardProps,
          ...ownerProps,
          t: forwardedTranslate
        },
        `${item.itemId}:${retryKey}`
      );
    }
    return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(MissingWidgetCard, { widgetId: item.widgetId, onRemove: handleRemove, t });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
    "div",
    {
      className: `dsh-lp-widget-card${isDragging ? " is-dragging" : ""}`,
      "data-widget-card": "true",
      "data-widget-id": item.widgetId,
      "data-widget-item-id": item.itemId,
      "data-widget-size": item.size,
      "data-color-scheme": colorScheme,
      onContextMenu: handleContextMenu,
      onPointerDown,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          "button",
          {
            type: "button",
            className: "dsh-lp-widget-more-btn",
            "data-no-drag": "true",
            "aria-label": t("widget.menuAria", { title: widgetTitle }),
            title: t("widget.menuAria", { title: widgetTitle }),
            "aria-haspopup": "menu",
            "aria-expanded": menuPos !== null,
            onClick: handleMoreButtonClick,
            children: /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("svg", { viewBox: "0 0 16 16", width: "14", height: "14", fill: "currentColor", "aria-hidden": "true", children: [
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("circle", { cx: "3.2", cy: "8", r: "1.35" }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("circle", { cx: "8", cy: "8", r: "1.35" }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("circle", { cx: "12.8", cy: "8", r: "1.35" })
            ] })
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-inner", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          WidgetErrorBoundary,
          {
            widgetId: item.widgetId,
            widgetTitle,
            resetKey: retryKey,
            externalError,
            onRetry: handleRetry,
            onRemove: handleRemove,
            t,
            children: renderWidgetBody()
          },
          item.itemId
        ) }),
        menuPos !== null && typeof document !== "undefined" && (0, import_react_dom5.createPortal)(
          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(import_jsx_runtime15.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
              "div",
              {
                className: "dsh-lp-widget-menu-backdrop",
                "data-no-drag": "true",
                "aria-hidden": "true",
                onPointerDown: (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setMenuPos(null);
                },
                onContextMenu: (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setMenuPos(null);
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
              "div",
              {
                ref: menuRef,
                className: `dsh-lp-widget-menu${hasDeclarativeSettings ? " has-settings" : ""}`,
                role: "menu",
                "aria-label": widgetTitle,
                "data-color-scheme": colorScheme,
                "data-no-drag": "true",
                style: { left: `${menuPos.x}px`, top: `${menuPos.y}px` },
                onPointerDown: (event) => {
                  event.stopPropagation();
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-menu-section-title", children: t("menu.resizeWidget") }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-menu-sizes", role: "group", "aria-label": t("menu.resizeWidget"), children: allowedSizes.map((candidate) => {
                    const active = candidate === item.size;
                    return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                      "button",
                      {
                        type: "button",
                        role: "menuitemradio",
                        "aria-checked": active,
                        className: `dsh-lp-widget-size-chip${active ? " is-active" : ""}`,
                        onClick: () => {
                          setMenuPos(null);
                          if (!active) {
                            onResize(item.itemId, candidate);
                          }
                        },
                        children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: formatSizeLabel(candidate) })
                      },
                      candidate
                    );
                  }) }),
                  hasDeclarativeSettings && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(import_jsx_runtime15.Fragment, { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-menu-divider", role: "separator" }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-menu-settings", children: settingFields.map((field) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                      WidgetMenuSettingField,
                      {
                        field,
                        value: effectiveConfig[field.key] ?? field.defaultValue,
                        onChange: (nextValue) => {
                          handleUpdateConfig({ [field.key]: nextValue });
                        }
                      },
                      field.key
                    )) })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "dsh-lp-widget-menu-divider", role: "separator" }),
                  canOpenOwningPlugin && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                    "button",
                    {
                      type: "button",
                      role: "menuitem",
                      className: "dsh-lp-widget-menu-item",
                      onClick: () => {
                        setMenuPos(null);
                        openApp();
                      },
                      children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: t("menu.openOwningPlugin") })
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                    "button",
                    {
                      type: "button",
                      role: "menuitem",
                      className: "dsh-lp-widget-menu-item is-danger",
                      onClick: handleRemove,
                      children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: t("menu.removeWidget") })
                    }
                  )
                ]
              }
            )
          ] }),
          document.body
        )
      ]
    }
  );
}
var WidgetCard = import_react19.default.memo(WidgetCardInner);

// src/client/widgets/WidgetGalleryDrawer.tsx
var import_react20 = __toESM(require("react"), 1);
var import_react_dom6 = require("react-dom");
var import_jsx_runtime16 = require("react/jsx-runtime");
function isPreviewComponentFn(value) {
  return typeof value === "function";
}
var NOOP = () => {
};
var PreviewErrorBoundary = class extends import_react20.default.Component {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }
  render() {
    if (this.state.hasError) {
      return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-gallery-preview-fallback", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { children: this.props.fallbackLabel }) });
    }
    return this.props.children;
  }
};
function SizeGridBadge({ size }) {
  const { cols, rows } = WIDGET_SIZE_SPANS[size];
  const totalCols = 4;
  const totalRows = 3;
  const cells = [];
  for (let r = 0; r < totalRows; r += 1) {
    for (let c = 0; c < totalCols; c += 1) {
      const filled = c < cols && r < rows;
      cells.push(
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
          "span",
          {
            className: `dsh-lp-size-grid-cell${filled ? " is-filled" : ""}`
          },
          `${c}-${r}`
        )
      );
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-size-grid-badge", "aria-hidden": "true", children: cells });
}
function formatSizeText(size) {
  const span = WIDGET_SIZE_SPANS[size];
  return `${span.cols}\xD7${span.rows}`;
}
function isBuiltinWidget(widget) {
  return widget.pluginName === "@local/dsh-my-desktop" || widget.id.startsWith("my-desktop:");
}
function formatPluginGroupLabel(pluginName, fallback) {
  if (!pluginName) return fallback;
  const stripped = pluginName.replace(/^@[^/]+\//u, "").replace(/^dsh-/u, "");
  return stripped || pluginName;
}
function serializeConfigKey(config) {
  if (!config) return "";
  const entries = Object.entries(config).sort(([a], [b]) => a.localeCompare(b));
  return entries.map(([k, v]) => `${k}=${String(v)}`).join("&");
}
function GallerySettingFieldRow({
  field,
  value,
  onChange
}) {
  switch (field.type) {
    case "segmented": {
      const current = typeof value === "string" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "dsh-lp-gallery-setting-block", children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-gallery-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
          "div",
          {
            className: "dsh-lp-gallery-style-row",
            role: "radiogroup",
            "aria-label": field.label,
            children: field.options.map((opt) => {
              const active = opt.value === current;
              return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                "button",
                {
                  type: "button",
                  role: "radio",
                  "aria-checked": active,
                  className: `dsh-lp-gallery-style-pill${active ? " is-selected" : ""}`,
                  onClick: () => {
                    onChange(opt.value);
                  },
                  children: opt.label
                },
                opt.value
              );
            })
          }
        )
      ] });
    }
    case "select": {
      const current = typeof value === "string" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("label", { className: "dsh-lp-gallery-setting-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
          "select",
          {
            className: "dsh-lp-gallery-select",
            value: current,
            "aria-label": field.label,
            onChange: (event) => {
              onChange(event.target.value);
            },
            children: field.options.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("option", { value: opt.value, children: opt.label }, opt.value))
          }
        )
      ] });
    }
    case "toggle": {
      const checked = typeof value === "boolean" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "dsh-lp-gallery-setting-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
          "button",
          {
            type: "button",
            role: "switch",
            "aria-checked": checked,
            "aria-label": field.label,
            className: `dsh-lp-gallery-switch${checked ? " is-checked" : ""}`,
            onClick: () => {
              onChange(!checked);
            },
            children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-switch-thumb", "aria-hidden": "true" })
          }
        )
      ] });
    }
    case "number": {
      const current = typeof value === "number" && Number.isFinite(value) ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("label", { className: "dsh-lp-gallery-setting-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("span", { className: "dsh-lp-gallery-number-wrap", children: [
          /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
            "input",
            {
              type: "number",
              className: "dsh-lp-gallery-input is-number",
              "aria-label": field.label,
              value: current,
              min: field.min,
              max: field.max,
              step: field.step,
              onChange: (event) => {
                const parsed = Number(event.target.value);
                if (Number.isFinite(parsed)) {
                  onChange(parsed);
                }
              }
            }
          ),
          field.unit && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-input-unit", children: field.unit })
        ] })
      ] });
    }
    case "text": {
      const current = typeof value === "string" ? value : field.defaultValue;
      return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("label", { className: "dsh-lp-gallery-setting-row is-text", children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-setting-label", children: field.label }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
          "input",
          {
            type: "text",
            className: "dsh-lp-gallery-input",
            "aria-label": field.label,
            value: current,
            maxLength: field.maxLength,
            placeholder: field.placeholder,
            onChange: (event) => {
              onChange(event.target.value.slice(0, field.maxLength));
            }
          }
        )
      ] });
    }
  }
}
function WidgetLivePreviewStage({
  widget,
  size,
  config,
  colorScheme,
  registry,
  standardProps,
  forwardedTranslate,
  t
}) {
  const geom = computeWidgetPreviewGeometry(size, 352, 168);
  const slotEntry = registry.getSlotEntry(widget.id);
  const PreviewComp = slotEntry && isPreviewComponentFn(slotEntry.component) ? slotEntry.component : null;
  const resetKey = `${widget.id}:${size}:${serializeConfigKey(config)}`;
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
    "div",
    {
      className: "dsh-lp-gallery-preview-stage",
      "data-color-scheme": colorScheme,
      "aria-label": t("widget.gallery.previewAria", {
        title: widget.title,
        size: formatSizeText(size)
      }),
      children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
        "div",
        {
          className: "dsh-lp-gallery-preview-viewport",
          style: {
            width: `${geom.scaledWidth}px`,
            height: `${geom.scaledHeight}px`
          },
          "aria-hidden": "true",
          inert: true,
          children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
            "div",
            {
              className: "dsh-lp-gallery-preview-scaler",
              style: {
                width: `${geom.naturalWidth}px`,
                height: `${geom.naturalHeight}px`,
                transform: `scale(${geom.scale})`
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                "div",
                {
                  className: "dsh-lp-widget-card dsh-lp-gallery-preview-card",
                  "data-widget-size": size,
                  "data-color-scheme": colorScheme,
                  children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-widget-inner", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                    PreviewErrorBoundary,
                    {
                      resetKey,
                      fallbackLabel: t("widget.gallery.previewFallback"),
                      children: PreviewComp ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                        PreviewComp,
                        {
                          ...standardProps,
                          itemId: `preview:${widget.id}`,
                          size,
                          cols: geom.cols,
                          rows: geom.rows,
                          colorScheme,
                          isPreview: true,
                          ...config ? { config } : {},
                          openApp: NOOP,
                          t: forwardedTranslate
                        }
                      ) : /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-gallery-preview-fallback", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { children: widget.title }) })
                    }
                  ) })
                }
              )
            }
          )
        }
      )
    }
  );
}
function WidgetGalleryDrawer({
  open,
  onClose,
  registry,
  discoveredApps,
  onAddWidget,
  standardProps,
  slotT,
  colorScheme = "dark",
  glassStyle = "balanced",
  t
}) {
  const subscribeRegistry = (0, import_react20.useCallback)(
    (listener) => registry.subscribe(listener),
    [registry]
  );
  const getRegistrySnapshot = (0, import_react20.useCallback)(() => registry.getSnapshot(), [registry]);
  const widgets = (0, import_react20.useSyncExternalStore)(
    subscribeRegistry,
    getRegistrySnapshot,
    getRegistrySnapshot
  );
  const [selectedSizeByWidget, setSelectedSizeByWidget] = (0, import_react20.useState)({});
  const [draftConfigByWidget, setDraftConfigByWidget] = (0, import_react20.useState)({});
  const drawerRef = (0, import_react20.useRef)(null);
  const sizeChipRefs = (0, import_react20.useRef)(/* @__PURE__ */ new Map());
  useFocusTrap(open, drawerRef);
  (0, import_react20.useEffect)(() => {
    if (!open) return void 0;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, onClose]);
  const appMetaByPackage = (0, import_react20.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    if (!discoveredApps) return map;
    for (const app of discoveredApps) {
      if (app.packageName && !map.has(app.packageName)) {
        map.set(app.packageName, app);
      }
    }
    return map;
  }, [discoveredApps]);
  const groups = (0, import_react20.useMemo)(() => {
    const builtinList = [];
    const byPlugin = /* @__PURE__ */ new Map();
    for (const widget of widgets) {
      if (isBuiltinWidget(widget)) {
        builtinList.push(widget);
      } else {
        const key = widget.pluginName ?? "__third_party__";
        const bucket = byPlugin.get(key);
        if (bucket) {
          bucket.push(widget);
        } else {
          byPlugin.set(key, [widget]);
        }
      }
    }
    const result = [];
    if (builtinList.length > 0) {
      result.push({
        key: "builtin",
        label: t("widget.gallery.builtinGroup"),
        builtin: true,
        widgets: builtinList
      });
    }
    for (const [pluginKey, items] of byPlugin.entries()) {
      const matchedApp = pluginKey !== "__third_party__" ? appMetaByPackage.get(pluginKey) : void 0;
      result.push({
        key: pluginKey,
        label: pluginKey === "__third_party__" ? t("widget.gallery.thirdPartyGroup") : matchedApp?.title ?? formatPluginGroupLabel(pluginKey, t("widget.gallery.thirdPartyGroup")),
        ...matchedApp?.iconUrl ? { iconUrl: matchedApp.iconUrl } : {},
        builtin: false,
        widgets: items
      });
    }
    return result;
  }, [widgets, appMetaByPackage, t]);
  const forwardedTranslate = (0, import_react20.useMemo)(
    () => slotT ?? ((key, params) => t(key, params)),
    [slotT, t]
  );
  const updateDraftField = (0, import_react20.useCallback)(
    (widgetId, key, value) => {
      setDraftConfigByWidget((prev) => ({
        ...prev,
        [widgetId]: {
          ...prev[widgetId],
          [key]: value
        }
      }));
    },
    []
  );
  if (!open) return null;
  const handleSizeRadioKeyDown = (event, widget, currentIndex) => {
    const count = widget.sizes.length;
    if (count <= 1) return;
    let nextIndex = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % count;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + count) % count;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = count - 1;
    }
    if (nextIndex === null) return;
    const nextSize = widget.sizes[nextIndex];
    if (!nextSize) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedSizeByWidget((prev) => ({
      ...prev,
      [widget.id]: nextSize
    }));
    sizeChipRefs.current.get(`${widget.id}:${nextSize}`)?.focus();
  };
  const drawerContent = /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
    "div",
    {
      className: "dsh-lp-drawer-backdrop",
      role: "presentation",
      "data-color-scheme": colorScheme,
      "data-glass-style": glassStyle,
      onPointerDown: (event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(
        "aside",
        {
          ref: drawerRef,
          className: "dsh-lp-drawer dsh-lp-widget-gallery",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": t("widget.gallery.title"),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("header", { className: "dsh-lp-drawer-header", children: [
              /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "dsh-lp-drawer-title-group", children: [
                /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("h2", { className: "dsh-lp-drawer-title", children: t("widget.gallery.title") }),
                /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { className: "dsh-lp-drawer-subtitle", children: t("widget.gallery.subtitle") })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-icon-close-btn",
                  "aria-label": t("settings.close"),
                  onClick: onClose,
                  children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("svg", { viewBox: "0 0 16 16", width: "14", height: "14", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                    "path",
                    {
                      d: "M4 4l8 8M12 4l-8 8",
                      stroke: "currentColor",
                      strokeWidth: "1.6",
                      strokeLinecap: "round"
                    }
                  ) })
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-drawer-body", children: groups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-gallery-empty", children: t("widget.gallery.empty") }) : groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("section", { className: "dsh-lp-gallery-group", children: [
              /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("h3", { className: "dsh-lp-gallery-group-title", children: [
                /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("span", { className: "dsh-lp-gallery-group-name", children: [
                  group.iconUrl && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                    "img",
                    {
                      src: group.iconUrl,
                      alt: "",
                      className: "dsh-lp-gallery-group-icon",
                      "aria-hidden": "true"
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { children: group.label })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-group-count", children: group.widgets.length })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-gallery-cards", children: group.widgets.map((widget) => {
                const chosen = selectedSizeByWidget[widget.id];
                const activeSize = chosen !== void 0 && widget.sizes.includes(chosen) ? chosen : widget.defaultSize;
                const resolvedConfig = resolveWidgetConfig(widget, draftConfigByWidget[widget.id]);
                const previewConfig = Object.keys(resolvedConfig).length > 0 ? resolvedConfig : void 0;
                return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("article", { className: "dsh-lp-gallery-card", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "dsh-lp-gallery-card-head", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "dsh-lp-gallery-card-meta", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-gallery-card-title", children: widget.title }),
                      widget.description && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { className: "dsh-lp-gallery-card-desc", children: widget.description })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(
                      "button",
                      {
                        type: "button",
                        className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary",
                        onClick: () => {
                          onAddWidget(widget.id, activeSize, widget.title, previewConfig);
                        },
                        children: [
                          "+ ",
                          t("widget.gallery.add")
                        ]
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                    WidgetLivePreviewStage,
                    {
                      widget,
                      size: activeSize,
                      config: previewConfig,
                      colorScheme,
                      registry,
                      standardProps,
                      forwardedTranslate,
                      t
                    }
                  ),
                  widget.settings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "dsh-lp-gallery-settings", children: widget.settings.map((field) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                    GallerySettingFieldRow,
                    {
                      field,
                      value: resolvedConfig[field.key] ?? field.defaultValue,
                      onChange: (nextValue) => {
                        updateDraftField(widget.id, field.key, nextValue);
                      }
                    },
                    field.key
                  )) }),
                  /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
                    "div",
                    {
                      className: "dsh-lp-gallery-sizes",
                      role: "radiogroup",
                      "aria-label": t("menu.resizeWidget"),
                      children: widget.sizes.map((size, idx) => {
                        const selected = size === activeSize;
                        return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(
                          "button",
                          {
                            ref: (el) => {
                              sizeChipRefs.current.set(`${widget.id}:${size}`, el);
                            },
                            type: "button",
                            role: "radio",
                            "aria-checked": selected,
                            tabIndex: selected ? 0 : -1,
                            className: `dsh-lp-gallery-size-chip${selected ? " is-selected" : ""}`,
                            onClick: () => {
                              setSelectedSizeByWidget((prev) => ({
                                ...prev,
                                [widget.id]: size
                              }));
                            },
                            onKeyDown: (event) => {
                              handleSizeRadioKeyDown(event, widget, idx);
                            },
                            children: [
                              /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(SizeGridBadge, { size }),
                              /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "dsh-lp-gallery-size-text", children: formatSizeText(size) })
                            ]
                          },
                          size
                        );
                      })
                    }
                  )
                ] }, widget.id);
              }) })
            ] }, group.key)) })
          ]
        }
      )
    }
  );
  return typeof document !== "undefined" ? (0, import_react_dom6.createPortal)(drawerContent, document.body) : drawerContent;
}

// src/client/widgets/index.ts
var ECOSYS_CSS = MY_DESKTOP_STYLE_MODULES.widgets;
function registerBuiltinWidgets(ctx, registry, options = {}) {
  const slotT = ctx.locale.bind(MY_DESKTOP_LOCALE_NS);
  const liveT = (key, params) => createMyDesktopTranslator(slotT, ctx.locale.getSnapshot().active)(key, params);
  const getUiWorkspace = () => ctx.get("uiWorkspace");
  const getLayout = () => ctx.get("layout") ?? ctx.layout;
  const BoundClockWidget = (props) => import_react21.default.createElement(ClockWidget, { ...props, localeService: ctx.locale });
  const BoundRecentSessionsWidget = (props) => import_react21.default.createElement(RecentSessionsWidget, {
    ...props,
    localeService: ctx.locale,
    getUiWorkspace,
    getLayout,
    ...options.onStartNewChat ? { onStartNewChat: options.onStartNewChat } : {}
  });
  const BoundWorkspacePulseWidget = (props) => import_react21.default.createElement(WorkspacePulseWidget, {
    ...props,
    localeService: ctx.locale,
    getUiWorkspace,
    getLayout,
    ...options.getInstalledAppCount ? { getInstalledAppCount: options.getInstalledAppCount } : {},
    ...options.subscribeInstalledAppCount ? { subscribeInstalledAppCount: options.subscribeInstalledAppCount } : {},
    ...options.onStartNewChat ? { onStartNewChat: options.onStartNewChat } : {}
  });
  const BoundPendingApprovalsWidget = (props) => import_react21.default.createElement(PendingApprovalsWidget, {
    ...props,
    localeService: ctx.locale,
    getUiWorkspace,
    getLayout
  });
  const disposeSlotInject = ctx.slots.inject(MY_DESKTOP_WIDGET_SLOT, () => {
    const disposeClockMeta = registry.registerMeta(createClockWidgetMeta(liveT));
    const disposeClockSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: CLOCK_WIDGET_ID,
        order: 10,
        label: () => liveT("widget.clock.title"),
        locale: MY_DESKTOP_LOCALE_NS
      },
      BoundClockWidget
    );
    const disposeRecentMeta = registry.registerMeta(createRecentSessionsWidgetMeta(liveT));
    const disposeRecentSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: RECENT_SESSIONS_WIDGET_ID,
        order: 20,
        label: () => liveT("widget.recent.title"),
        locale: MY_DESKTOP_LOCALE_NS
      },
      BoundRecentSessionsWidget
    );
    const disposePulseMeta = registry.registerMeta(createWorkspacePulseWidgetMeta(liveT));
    const disposePulseSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: WORKSPACE_PULSE_WIDGET_ID,
        order: 30,
        label: () => liveT("widget.pulse.title"),
        locale: MY_DESKTOP_LOCALE_NS
      },
      BoundWorkspacePulseWidget
    );
    const disposeApprovalsMeta = registry.registerMeta(createPendingApprovalsWidgetMeta(liveT));
    const disposeApprovalsSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: PENDING_APPROVALS_WIDGET_ID,
        order: 40,
        label: () => liveT("widget.approvals.title"),
        locale: MY_DESKTOP_LOCALE_NS
      },
      BoundPendingApprovalsWidget
    );
    return () => {
      disposeApprovalsSlot();
      disposeApprovalsMeta();
      disposePulseSlot();
      disposePulseMeta();
      disposeRecentSlot();
      disposeRecentMeta();
      disposeClockSlot();
      disposeClockMeta();
    };
  });
  return () => {
    disposeSlotInject();
  };
}

// src/client/composer/useEmbeddedBlankSession.ts
var import_react22 = require("react");

// src/client/composer/blank-session-logic.ts
var MAX_HANDED_OFF_SESSION_IDS = 128;
function isWorkspaceSnapshotPending(snapshot) {
  if (snapshot === void 0) return false;
  if (snapshot.items.length > 0) return false;
  return snapshot.phase === "pending" || snapshot.state === "loading";
}
function subscribeUntilWorkspacesHydrated(workspacesService, onHydrated) {
  if (!workspacesService || typeof workspacesService.list?.subscribe !== "function") {
    return () => {
    };
  }
  let active = true;
  let unsubscribe = () => {
  };
  const check = () => {
    if (!active) return;
    const snap = workspacesService.list.getSnapshot();
    if (!isWorkspaceSnapshotPending(snap)) {
      active = false;
      unsubscribe();
      onHydrated(snap);
    }
  };
  unsubscribe = workspacesService.list.subscribe(check);
  check();
  return () => {
    if (!active) return;
    active = false;
    unsubscribe();
  };
}
function recordHandedOffSessionId(set, sessionId, maxCapacity = MAX_HANDED_OFF_SESSION_IDS) {
  const safeCap = Math.max(1, Math.floor(maxCapacity));
  if (set.has(sessionId)) {
    set.delete(sessionId);
    set.add(sessionId);
    return;
  }
  while (set.size >= safeCap) {
    const oldest = set.values().next().value;
    if (oldest === void 0) break;
    set.delete(oldest);
  }
  set.add(sessionId);
}
function resolveBlankSessionError(code, t, params) {
  switch (code) {
    case "sessionsUnavailable":
      return t("spotlight.error.sessionsUnavailable");
    case "invalidSessionRef":
      return t("spotlight.error.invalidSessionRef", params);
    case "uiWorkspaceUnavailable":
      return t("spotlight.error.uiWorkspaceUnavailable");
  }
}

// src/client/composer/useEmbeddedBlankSession.ts
var MY_DESKTOP_SPOTLIGHT_RETAIN_SOURCE = "my-desktop-spotlight";
function isValidReference(value) {
  return typeof value === "object" && value !== null && typeof value.release === "function" && typeof value.sessionId === "string";
}
function pickRecentWorkspaceId(workspaces, sessionsById) {
  let selected;
  let selectedTime = Number.NEGATIVE_INFINITY;
  for (const workspace of workspaces) {
    let latest = Number.NEGATIVE_INFINITY;
    for (const sid of workspace.sessionIds) {
      const summary = sessionsById[sid];
      if (summary !== void 0 && Number.isFinite(summary.updatedAt)) {
        latest = Math.max(latest, summary.updatedAt);
      }
    }
    if (latest === Number.NEGATIVE_INFINITY) {
      const created = Date.parse(workspace.updatedAt || workspace.createdAt);
      latest = Number.isFinite(created) ? created : 0;
    }
    if (selected === void 0 || latest > selectedTime) {
      selected = workspace.workspaceId;
      selectedTime = latest;
    }
  }
  return selected;
}
function safeRelease(ref) {
  if (ref === null) return;
  try {
    ref.release();
  } catch (error) {
    console.warn("[dsh-my-desktop] failed to release spotlight session reference:", error);
  }
}
var DEFAULT_TRANSLATE = createFallbackTranslate("zh");
function useEmbeddedBlankSession({
  getSessions,
  getWorkspaces,
  getUiWorkspace,
  getLayout,
  onSubmitted,
  t = DEFAULT_TRANSLATE
}) {
  const [sessionRef, setSessionRef] = (0, import_react22.useState)(null);
  const [status, setStatus] = (0, import_react22.useState)("idle");
  const [errorMessage, setErrorMessage] = (0, import_react22.useState)(null);
  const activeRef = (0, import_react22.useRef)(null);
  const mountedRef = (0, import_react22.useRef)(true);
  const opSeqRef = (0, import_react22.useRef)(0);
  const handedOffIdsRef = (0, import_react22.useRef)(/* @__PURE__ */ new Set());
  const inflightEnsureRef = (0, import_react22.useRef)(null);
  const hydrationUnsubRef = (0, import_react22.useRef)(null);
  const onSubmittedRef = (0, import_react22.useRef)(onSubmitted);
  onSubmittedRef.current = onSubmitted;
  const tRef = (0, import_react22.useRef)(t);
  tRef.current = t;
  const clearHydrationWatcher = (0, import_react22.useCallback)(() => {
    const unsub = hydrationUnsubRef.current;
    hydrationUnsubRef.current = null;
    if (unsub) unsub();
  }, []);
  const releaseSession = (0, import_react22.useCallback)(() => {
    clearHydrationWatcher();
    const prev = activeRef.current;
    activeRef.current = null;
    safeRelease(prev);
    if (mountedRef.current) {
      setSessionRef(null);
      setStatus("idle");
    }
  }, [clearHydrationWatcher]);
  (0, import_react22.useEffect)(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      opSeqRef.current += 1;
      clearHydrationWatcher();
      const prev = activeRef.current;
      activeRef.current = null;
      safeRelease(prev);
    };
  }, [clearHydrationWatcher]);
  const retainFresh = (0, import_react22.useCallback)(
    (targetSessionId) => {
      const sessions = getSessions();
      if (!sessions || typeof sessions.retain !== "function") {
        throw new Error(resolveBlankSessionError("sessionsUnavailable", tRef.current));
      }
      const nextRef = sessions.retain(targetSessionId, {
        source: MY_DESKTOP_SPOTLIGHT_RETAIN_SOURCE,
        facets: { conversation: true }
      });
      if (!isValidReference(nextRef)) {
        throw new Error(
          resolveBlankSessionError("invalidSessionRef", tRef.current, { id: targetSessionId })
        );
      }
      return nextRef;
    },
    [getSessions]
  );
  const ensureBlankSession = (0, import_react22.useCallback)(async () => {
    if (activeRef.current !== null) {
      const heldId = activeRef.current.sessionId;
      const summary = getSessions()?.list.getSnapshot().byId[heldId];
      const archived = getWorkspaces()?.list.getSnapshot().archivedSessionIds ?? [];
      if (summary !== void 0 && summary.blank && !archived.includes(heldId)) {
        if (mountedRef.current) setStatus("ready");
        return;
      }
      releaseSession();
    }
    if (inflightEnsureRef.current !== null) {
      return inflightEnsureRef.current;
    }
    const seq = opSeqRef.current += 1;
    const run = async () => {
      const workspacesService = getWorkspaces();
      const sessionsService = getSessions();
      const uiWorkspace = getUiWorkspace();
      const wsSnapshot = workspacesService?.list.getSnapshot();
      const sessionsSnapshot = sessionsService?.list.getSnapshot();
      if (isWorkspaceSnapshotPending(wsSnapshot)) {
        if (mountedRef.current && opSeqRef.current === seq) {
          setErrorMessage(null);
          setStatus("loading");
        }
        clearHydrationWatcher();
        hydrationUnsubRef.current = subscribeUntilWorkspacesHydrated(workspacesService, () => {
          hydrationUnsubRef.current = null;
          if (!mountedRef.current || activeRef.current !== null) return;
          void ensureBlankSession();
        });
        return;
      }
      clearHydrationWatcher();
      if (!wsSnapshot || wsSnapshot.items.length === 0) {
        if (mountedRef.current && opSeqRef.current === seq) {
          setErrorMessage(null);
          setStatus("no-workspace");
        }
        if (workspacesService && typeof workspacesService.list.subscribe === "function") {
          hydrationUnsubRef.current = workspacesService.list.subscribe(() => {
            if (!mountedRef.current || activeRef.current !== null) {
              clearHydrationWatcher();
              return;
            }
            const nextSnap = workspacesService.list.getSnapshot();
            if (nextSnap.items.length > 0) {
              clearHydrationWatcher();
              void ensureBlankSession();
            }
          });
        }
        return;
      }
      if (!uiWorkspace || !sessionsService) {
        if (mountedRef.current && opSeqRef.current === seq) {
          setErrorMessage(null);
          setStatus("no-workspace");
        }
        return;
      }
      const targetWorkspaceId = pickRecentWorkspaceId(
        wsSnapshot.items,
        sessionsSnapshot?.byId ?? {}
      );
      if (targetWorkspaceId === void 0) {
        if (mountedRef.current && opSeqRef.current === seq) {
          setErrorMessage(null);
          setStatus("no-workspace");
        }
        return;
      }
      if (mountedRef.current && opSeqRef.current === seq) {
        setStatus("loading");
        setErrorMessage(null);
      }
      try {
        const blankSessionId = await uiWorkspace.connectWorkspace(targetWorkspaceId);
        if (!mountedRef.current || opSeqRef.current !== seq) return;
        const nextRef = retainFresh(blankSessionId);
        if (!mountedRef.current || opSeqRef.current !== seq) {
          safeRelease(nextRef);
          return;
        }
        const prev = activeRef.current;
        activeRef.current = nextRef;
        setSessionRef(nextRef);
        setStatus("ready");
        setErrorMessage(null);
        safeRelease(prev);
      } catch (error) {
        if (!mountedRef.current || opSeqRef.current !== seq) return;
        setErrorMessage(error instanceof Error ? error.message : String(error));
        setStatus("error");
      }
    };
    const promise = run().finally(() => {
      if (inflightEnsureRef.current === promise) {
        inflightEnsureRef.current = null;
      }
    });
    inflightEnsureRef.current = promise;
    return promise;
  }, [getSessions, getWorkspaces, getUiWorkspace, retainFresh, releaseSession, clearHydrationWatcher]);
  const handleWorkspaceSelected = (0, import_react22.useCallback)(
    async (workspaceId, adopt) => {
      const uiWorkspace = getUiWorkspace();
      if (!uiWorkspace) {
        throw new Error(resolveBlankSessionError("uiWorkspaceUnavailable", tRef.current));
      }
      const seq = opSeqRef.current += 1;
      clearHydrationWatcher();
      setErrorMessage(null);
      const nextSessionId = await uiWorkspace.connectWorkspace(workspaceId);
      if (!mountedRef.current || opSeqRef.current !== seq) return;
      const prevRef = activeRef.current;
      if (prevRef !== null && prevRef.sessionId === nextSessionId) {
        setStatus("ready");
        return;
      }
      const nextRef = retainFresh(nextSessionId);
      if (!mountedRef.current || opSeqRef.current !== seq) {
        safeRelease(nextRef);
        return;
      }
      try {
        adopt(nextSessionId);
      } catch (error) {
        safeRelease(nextRef);
        throw error;
      }
      activeRef.current = nextRef;
      setSessionRef(nextRef);
      setStatus("ready");
      setErrorMessage(null);
      safeRelease(prevRef);
    },
    [getUiWorkspace, retainFresh, clearHydrationWatcher]
  );
  const handleSessionSubmitted = (0, import_react22.useCallback)(
    (submittedSessionId) => {
      if (handedOffIdsRef.current.has(submittedSessionId)) return;
      recordHandedOffSessionId(
        handedOffIdsRef.current,
        submittedSessionId,
        MAX_HANDED_OFF_SESSION_IDS
      );
      opSeqRef.current += 1;
      clearHydrationWatcher();
      getUiWorkspace()?.openSession(submittedSessionId);
      getLayout()?.selectPanel(null);
      const prev = activeRef.current;
      activeRef.current = null;
      if (mountedRef.current) {
        setSessionRef(null);
        setStatus("idle");
      }
      safeRelease(prev);
      onSubmittedRef.current?.(submittedSessionId);
    },
    [getUiWorkspace, getLayout, clearHydrationWatcher]
  );
  return {
    sessionRef,
    sessionId: sessionRef?.sessionId,
    status,
    errorMessage,
    ensureBlankSession,
    handleWorkspaceSelected,
    handleSessionSubmitted,
    releaseSession
  };
}

// src/client/composer/spotlight-search.ts
function basenameOfPath4(path) {
  const trimmed = path.replace(/[/\\]+$/u, "");
  if (trimmed.length === 0) return path;
  const parts = trimmed.split(/[/\\]/u);
  return parts[parts.length - 1] || trimmed;
}
function normalizeForMatch(value) {
  return value.trim().toLowerCase();
}
function scoreFuzzyToken(candidateRaw, tokenRaw) {
  const candidate = normalizeForMatch(candidateRaw);
  const token = normalizeForMatch(tokenRaw);
  if (token.length === 0 || candidate.length === 0) return 0;
  if (candidate === token) return 120;
  if (candidate.startsWith(token)) return 100 - Math.min(18, candidate.length - token.length);
  const idx = candidate.indexOf(token);
  if (idx >= 0) {
    const prevChar = idx > 0 ? candidate[idx - 1] : "";
    const atBoundary = prevChar === " " || prevChar === "-" || prevChar === "_" || prevChar === "/" || prevChar === "." || prevChar === ":";
    return (atBoundary ? 86 : 72) - Math.min(20, idx);
  }
  let ti = 0;
  let consecutive = 0;
  let maxConsecutive = 0;
  let boundaryHits = 0;
  let firstMatchIdx = -1;
  for (let ci = 0; ci < candidate.length && ti < token.length; ci += 1) {
    if (candidate[ci] === token[ti]) {
      if (firstMatchIdx < 0) firstMatchIdx = ci;
      const prevChar = ci > 0 ? candidate[ci - 1] : "";
      if (ci === 0 || prevChar === " " || prevChar === "-" || prevChar === "_" || prevChar === "/" || prevChar === ".") {
        boundaryHits += 1;
      }
      consecutive += 1;
      if (consecutive > maxConsecutive) maxConsecutive = consecutive;
      ti += 1;
    } else {
      consecutive = 0;
    }
  }
  if (ti !== token.length) return 0;
  const compactness = Math.max(0, 18 - Math.floor((candidate.length - token.length) / 3));
  return 34 + boundaryHits * 7 + maxConsecutive * 4 + compactness - Math.min(10, Math.max(0, firstMatchIdx));
}
function scoreFuzzyFields(query, primary, secondaries = []) {
  const tokens = normalizeForMatch(query).split(/\s+/u).filter((token) => token.length > 0);
  if (tokens.length === 0) return 0;
  let total = 0;
  for (const token of tokens) {
    let best = scoreFuzzyToken(primary, token);
    for (const sec of secondaries) {
      if (!sec) continue;
      const secScore = Math.round(scoreFuzzyToken(sec, token) * 0.65);
      if (secScore > best) best = secScore;
    }
    if (best <= 0) return 0;
    total += best;
  }
  return Math.round(total / tokens.length);
}
function searchSpotlightItems({
  query,
  apps,
  iconOverrides = {},
  sessions,
  workspaces,
  localeId,
  untitledSessionLabel = "Untitled session",
  localizedDefaultWorkspaceName,
  maxResults = 12
}) {
  const trimmedQuery = query.trim();
  const archivedSet = new Set(workspaces?.archivedSessionIds ?? []);
  const wsItems = workspaces?.items ?? [];
  const wsTitleById = /* @__PURE__ */ new Map();
  const wsTitleBySessionId = /* @__PURE__ */ new Map();
  for (const ws of wsItems) {
    const title = resolveWorkspaceDisplayTitle(
      ws.title,
      basenameOfPath4(ws.path),
      localeId,
      localizedDefaultWorkspaceName
    );
    wsTitleById.set(ws.workspaceId, title);
    for (const sid of ws.sessionIds) {
      wsTitleBySessionId.set(sid, title);
    }
  }
  if (trimmedQuery.length === 0) {
    const results = [];
    const sortedWorkspaces = [...wsItems].sort((a, b) => {
      const aTime = Date.parse(a.updatedAt || a.createdAt) || 0;
      const bTime = Date.parse(b.updatedAt || b.createdAt) || 0;
      return bTime - aTime;
    });
    for (const ws of sortedWorkspaces.slice(0, 3)) {
      const title = wsTitleById.get(ws.workspaceId) ?? ws.title;
      results.push({
        id: `workspace:${ws.workspaceId}`,
        kind: "workspace",
        title,
        subtitle: ws.path,
        score: 90,
        workspaceId: ws.workspaceId
      });
    }
    const sessionSummaries = (sessions?.ids ?? []).filter((id) => !archivedSet.has(id)).map((id) => sessions?.byId[id]).filter(
      (s) => s !== void 0 && !s.blank && s.parentId === void 0
    ).sort((a, b) => {
      if (a.running !== b.running) return a.running ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
    for (const session of sessionSummaries.slice(0, 4)) {
      const title = session.title?.trim() || session.displayTitle?.trim() || untitledSessionLabel;
      const subtitle = wsTitleBySessionId.get(session.id) ?? session.cwd;
      results.push({
        id: `session:${session.id}`,
        kind: "session",
        title,
        ...subtitle ? { subtitle } : {},
        running: session.running,
        score: session.running ? 95 : 80,
        sessionId: session.id
      });
    }
    const enabledApps = apps.filter((app) => app.enabled).sort((a, b) => {
      if (a.defaultVisible !== b.defaultVisible) return a.defaultVisible ? -1 : 1;
      return a.order - b.order;
    });
    for (const app of enabledApps.slice(0, 5)) {
      const title = resolveIconDisplayTitle(app.itemId, app.title, iconOverrides);
      const subtitle = app.description || app.packageName;
      results.push({
        id: app.itemId.startsWith("app:") ? app.itemId : `app:${app.itemId}`,
        kind: "app",
        title,
        ...subtitle ? { subtitle } : {},
        score: 70,
        app
      });
    }
    return results.slice(0, maxResults);
  }
  const scored = [];
  for (const app of apps) {
    if (!app.enabled) continue;
    const title = resolveIconDisplayTitle(app.itemId, app.title, iconOverrides);
    const baseScore = scoreFuzzyFields(trimmedQuery, title, [
      app.title !== title ? app.title : void 0,
      app.packageName,
      app.panelId,
      app.description
    ]);
    if (baseScore > 0) {
      const boost = app.defaultVisible ? 6 : 0;
      const subtitle = app.description || app.packageName;
      scored.push({
        id: app.itemId.startsWith("app:") ? app.itemId : `app:${app.itemId}`,
        kind: "app",
        title,
        ...subtitle ? { subtitle } : {},
        score: baseScore + boost,
        app
      });
    }
  }
  for (const ws of wsItems) {
    const title = wsTitleById.get(ws.workspaceId) ?? ws.title;
    const baseScore = scoreFuzzyFields(trimmedQuery, title, [ws.title, ws.path, basenameOfPath4(ws.path)]);
    if (baseScore > 0) {
      scored.push({
        id: `workspace:${ws.workspaceId}`,
        kind: "workspace",
        title,
        subtitle: ws.path,
        score: baseScore + 4,
        workspaceId: ws.workspaceId
      });
    }
  }
  for (const id of sessions?.ids ?? []) {
    if (archivedSet.has(id)) continue;
    const summary = sessions?.byId[id];
    if (summary === void 0 || summary.blank || summary.parentId !== void 0) continue;
    const title = summary.title?.trim() || summary.displayTitle?.trim() || untitledSessionLabel;
    const wsTitle = wsTitleBySessionId.get(summary.id);
    const baseScore = scoreFuzzyFields(trimmedQuery, title, [wsTitle, summary.cwd]);
    if (baseScore > 0) {
      const subtitle = wsTitle ?? summary.cwd;
      scored.push({
        id: `session:${summary.id}`,
        kind: "session",
        title,
        ...subtitle ? { subtitle } : {},
        running: summary.running,
        score: baseScore + (summary.running ? 5 : 0),
        sessionId: summary.id
      });
    }
  }
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.kind !== b.kind) {
      const order = { app: 0, workspace: 1, session: 2 };
      return order[a.kind] - order[b.kind];
    }
    return a.title.localeCompare(b.title);
  });
  return scored.slice(0, maxResults);
}

// src/client/composer/SpotlightChatPill.tsx
var import_react23 = require("react");
var import_react_dom7 = require("react-dom");

// src/client/composer/composer-popover.ts
var COMPOSER_POPOVER_SELECTOR = [
  "[data-menu-popup]",
  "[data-model-menu]",
  '[data-dsh-menu="true"]',
  '[data-dsh-popover="true"]',
  '[role="menu"]',
  '[role="listbox"]'
].join(", ");
var COMPOSER_DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
function isVisiblePopoverElement(element, readStyle) {
  if (element.isConnected === false) return false;
  if (element.hidden === true) return false;
  if (element.getAttribute("aria-hidden") === "true") return false;
  if (element.getAttribute("inert") !== null) return false;
  if (element.closest("[hidden], [inert]") !== null) return false;
  if (element.getClientRects().length === 0) return false;
  const style = readStyle(element);
  if (style !== null && (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse")) {
    return false;
  }
  return true;
}
function findVisiblePopover(nodes, readStyle) {
  for (const node of nodes) {
    if (isVisiblePopoverElement(node, readStyle)) return node;
  }
  return null;
}
function readBrowserStyle(element) {
  if (typeof getComputedStyle !== "function") return null;
  const style = getComputedStyle(element);
  return { display: style.display, visibility: style.visibility };
}
function hasOpenComposerPopover(dialogEl, doc = typeof document === "undefined" ? void 0 : document, readStyle = readBrowserStyle) {
  if (dialogEl !== null && dialogEl.querySelector('[aria-expanded="true"][aria-haspopup]') !== null) {
    return true;
  }
  if (doc === void 0) return false;
  const popups = Array.from(doc.querySelectorAll(COMPOSER_POPOVER_SELECTOR)).filter(
    (node) => node.dataset.spotlightSearchResults !== "true"
  );
  if (findVisiblePopover(popups, readStyle) !== null) return true;
  const dialogs = Array.from(doc.querySelectorAll(COMPOSER_DIALOG_SELECTOR)).filter(
    (node) => node !== dialogEl && node.dataset.spotlightDialog !== "true"
  );
  return findVisiblePopover(dialogs, readStyle) !== null;
}
function createEscDoubleCloseGuard() {
  let consumedEvent = null;
  return {
    recordCapture(event, popoverOpenAtCapture) {
      consumedEvent = popoverOpenAtCapture ? event : null;
    },
    shouldIgnoreBubble(event, popoverOpenAtBubble) {
      const matchedCapture = consumedEvent === event;
      if (matchedCapture) {
        consumedEvent = null;
      }
      return matchedCapture || popoverOpenAtBubble;
    },
    reset() {
      consumedEvent = null;
    }
  };
}

// src/client/composer/SpotlightChatPill.tsx
var import_jsx_runtime17 = require("react/jsx-runtime");
function extractDraftText(input) {
  if (input === void 0) return "";
  const rawDraft = input.draft;
  if (typeof rawDraft === "string") return rawDraft;
  if (typeof rawDraft === "object" && rawDraft !== null && "text" in rawDraft) {
    const nested = rawDraft.text;
    if (typeof nested === "string") return nested;
  }
  return typeof input.text === "string" ? input.text : "";
}
function extractAttachmentCount(input) {
  if (input === void 0) return 0;
  if ("attachmentIds" in input) {
    const ids = input.attachmentIds;
    if (Array.isArray(ids)) return ids.length;
  }
  return Array.isArray(input.attachments) ? input.attachments.length : 0;
}
function SpotlightHeroViews({ renderSlot, useSession }) {
  const stillBlank = useSession ? useSession(
    (s) => s.blank && !s.promptAttempted && s.pendingSubmissions.length === 0 && !s.running
  ) ?? true : true;
  if (!stillBlank) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(import_jsx_runtime17.Fragment, { children: renderSlot("conversation.session", { view: "chat" }) });
}
var SPOTLIGHT_FACTORY_SLOTS = { views: SpotlightHeroViews };
function MyDesktopComposerSlot({
  sessionId,
  useSession,
  useInput,
  renderFactorySlot,
  onWorkspaceSelected,
  onDraftChange,
  onDraftInfoChange,
  onSessionSubmitted,
  expanded = true
}) {
  const session = useSession ? useSession((s) => s) : void 0;
  const input = useInput ? useInput((s) => s) : void 0;
  const draftText = extractDraftText(input);
  const attachmentCount = extractAttachmentCount(input);
  (0, import_react23.useEffect)(() => {
    onDraftChange?.(draftText);
    onDraftInfoChange?.({ text: draftText, attachmentCount });
  }, [draftText, attachmentCount, onDraftChange, onDraftInfoChange]);
  const submitted = sessionId !== void 0 && session !== void 0 && (!session.blank || session.promptAttempted || session.pendingSubmissions.length > 0 || session.running);
  (0, import_react23.useEffect)(() => {
    if (submitted && sessionId !== void 0) {
      onSessionSubmitted?.(sessionId);
    }
  }, [submitted, sessionId, onSessionSubmitted]);
  if (!expanded || !renderFactorySlot) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "dsh-lp-spotlight-composer-host", "data-spotlight-composer": "true", children: renderFactorySlot(
    "conversation.content",
    {
      variant: "embedded",
      phase: "hero",
      hero: true,
      onWorkspaceSelected
    },
    {
      slots: SPOTLIGHT_FACTORY_SLOTS
    }
  ) });
}
function truncatePreview(text, maxLength = 42) {
  const singleLine = text.replace(/\s+/gu, " ").trim();
  if (singleLine.length <= maxLength) return singleLine;
  return `${singleLine.slice(0, maxLength - 1)}\u2026`;
}
function prefillComposerEditable(editable, text) {
  if (!editable.isConnected) return false;
  editable.focus({ preventScroll: true });
  if (editable instanceof HTMLTextAreaElement || editable instanceof HTMLInputElement) {
    const proto = editable instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) {
      setter.call(editable, text);
    } else {
      editable.value = text;
    }
    editable.dispatchEvent(new Event("input", { bubbles: true }));
    editable.setSelectionRange(text.length, text.length);
    return true;
  }
  if (editable.isContentEditable) {
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(editable);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const inserted = typeof document.execCommand === "function" && document.execCommand("insertText", false, text);
    if (!inserted) {
      editable.textContent = text;
      editable.dispatchEvent(new Event("input", { bubbles: true }));
    }
    return true;
  }
  return false;
}
function SearchKindGlyph({
  kind,
  running
}) {
  if (kind === "app") {
    return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-result-icon is-app", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("rect", { x: "2.25", y: "2.25", width: "4.75", height: "4.75", rx: "1.4", stroke: "currentColor", strokeWidth: "1.35" }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("rect", { x: "9", y: "2.25", width: "4.75", height: "4.75", rx: "1.4", stroke: "currentColor", strokeWidth: "1.35" }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("rect", { x: "2.25", y: "9", width: "4.75", height: "4.75", rx: "1.4", stroke: "currentColor", strokeWidth: "1.35" }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("rect", { x: "9", y: "9", width: "4.75", height: "4.75", rx: "1.4", stroke: "currentColor", strokeWidth: "1.35" })
    ] }) });
  }
  if (kind === "workspace") {
    return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-result-icon is-workspace", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
      "path",
      {
        d: "M2.25 4.75A1.5 1.5 0 0 1 3.75 3.25h2.7l1.3 1.5h4.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-8.5a1.5 1.5 0 0 1-1.5-1.5v-6.5Z",
        stroke: "currentColor",
        strokeWidth: "1.35",
        strokeLinejoin: "round"
      }
    ) }) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: `dsh-lp-spotlight-result-icon is-session${running ? " is-running" : ""}`, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: `dsh-lp-spotlight-session-dot${running ? " is-running" : ""}` }) });
}
function SpotlightChatPill({
  colorScheme,
  glassStyle = "balanced",
  expanded: controlledExpanded,
  onExpandedChange,
  initialMode = "chat",
  isDesktopActive = true,
  getSessions,
  getWorkspaces,
  getUiWorkspace,
  getLayout,
  renderSlot,
  SessionProvider,
  discoveredApps = [],
  iconOverrides = {},
  onActivateApp,
  localeId,
  pendingPrompt,
  onPendingPromptConsumed,
  shortcutHint = "/",
  t
}) {
  const [internalExpanded, setInternalExpanded] = (0, import_react23.useState)(false);
  const expanded = controlledExpanded ?? internalExpanded;
  const [mode, setMode] = (0, import_react23.useState)(initialMode);
  const [searchQuery, setSearchQuery] = (0, import_react23.useState)("");
  const [activeResultIndex, setActiveResultIndex] = (0, import_react23.useState)(0);
  const [draftInfo, setDraftInfo] = (0, import_react23.useState)({ text: "", attachmentCount: 0 });
  const [wasEverOpened, setWasEverOpened] = (0, import_react23.useState)(false);
  const [liveSessions, setLiveSessions] = (0, import_react23.useState)(
    () => getSessions()?.list.getSnapshot()
  );
  const [liveWorkspaces, setLiveWorkspaces] = (0, import_react23.useState)(
    () => getWorkspaces()?.list.getSnapshot()
  );
  const dialogRef = (0, import_react23.useRef)(null);
  useFocusTrap(expanded, dialogRef, { skipInitialFocus: true, skipRestoreFocus: true });
  const pillRef = (0, import_react23.useRef)(null);
  const searchInputRef = (0, import_react23.useRef)(null);
  const resultRefs = (0, import_react23.useRef)(/* @__PURE__ */ new Map());
  const composingRef = (0, import_react23.useRef)(false);
  const lastCompositionEndRef = (0, import_react23.useRef)(0);
  const escGuardRef = (0, import_react23.useRef)(createEscDoubleCloseGuard());
  const prevExpandedRef = (0, import_react23.useRef)(false);
  const setExpanded = (0, import_react23.useCallback)(
    (next) => {
      if (controlledExpanded === void 0) {
        setInternalExpanded(next);
      }
      onExpandedChange?.(next);
    },
    [controlledExpanded, onExpandedChange]
  );
  const handleSubmittedCallback = (0, import_react23.useCallback)(() => {
    setDraftInfo({ text: "", attachmentCount: 0 });
    setExpanded(false);
  }, [setExpanded]);
  const {
    sessionRef,
    status,
    errorMessage,
    ensureBlankSession,
    handleWorkspaceSelected,
    handleSessionSubmitted
  } = useEmbeddedBlankSession({
    getSessions,
    getWorkspaces,
    getUiWorkspace,
    getLayout,
    onSubmitted: handleSubmittedCallback,
    t
  });
  (0, import_react23.useEffect)(() => {
    const wasOpen = prevExpandedRef.current;
    prevExpandedRef.current = expanded;
    if (expanded && !wasOpen) {
      setMode(pendingPrompt ? "chat" : initialMode);
      setSearchQuery("");
      setActiveResultIndex(0);
      escGuardRef.current.reset();
    }
  }, [expanded, initialMode, pendingPrompt]);
  (0, import_react23.useEffect)(() => {
    if (expanded && pendingPrompt) {
      setMode("chat");
    }
  }, [expanded, pendingPrompt]);
  (0, import_react23.useEffect)(() => {
    if (!expanded) return;
    setWasEverOpened(true);
    void ensureBlankSession();
  }, [expanded, ensureBlankSession]);
  (0, import_react23.useEffect)(() => {
    if (!expanded) return void 0;
    const sessionsSvc = getSessions();
    const workspacesSvc = getWorkspaces();
    setLiveSessions(sessionsSvc?.list.getSnapshot());
    setLiveWorkspaces(workspacesSvc?.list.getSnapshot());
    const unsubSessions = sessionsSvc?.list.subscribe(() => {
      setLiveSessions(sessionsSvc.list.getSnapshot());
    });
    const unsubWorkspaces = workspacesSvc?.list.subscribe(() => {
      setLiveWorkspaces(workspacesSvc.list.getSnapshot());
    });
    return () => {
      unsubSessions?.();
      unsubWorkspaces?.();
    };
  }, [expanded, getSessions, getWorkspaces]);
  (0, import_react23.useEffect)(() => {
    if (!isDesktopActive && expanded) {
      setExpanded(false);
    }
  }, [isDesktopActive, expanded, setExpanded]);
  (0, import_react23.useEffect)(() => {
    if (!expanded || typeof document === "undefined") return void 0;
    const escGuard = escGuardRef.current;
    const onCompStart = () => {
      composingRef.current = true;
    };
    const onCompEnd = () => {
      composingRef.current = false;
      lastCompositionEndRef.current = Date.now();
    };
    const onBlur = () => {
      composingRef.current = false;
    };
    const onKeyDownCapture = (event) => {
      if (event.key !== "Escape") return;
      escGuard.recordCapture(event, hasOpenComposerPopover(dialogRef.current));
    };
    const onKeyDownBubble = (event) => {
      if (event.key !== "Escape") return;
      if (event.defaultPrevented) return;
      if (event.isComposing || event.keyCode === 229 || composingRef.current) return;
      if (Date.now() - lastCompositionEndRef.current < 40) return;
      if (escGuard.shouldIgnoreBubble(event, hasOpenComposerPopover(dialogRef.current))) return;
      event.preventDefault();
      setExpanded(false);
      pillRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("compositionstart", onCompStart, true);
    document.addEventListener("compositionend", onCompEnd, true);
    window.addEventListener("blur", onBlur);
    document.addEventListener("keydown", onKeyDownCapture, true);
    document.addEventListener("keydown", onKeyDownBubble, false);
    return () => {
      composingRef.current = false;
      escGuard.reset();
      document.removeEventListener("compositionstart", onCompStart, true);
      document.removeEventListener("compositionend", onCompEnd, true);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("keydown", onKeyDownCapture, true);
      document.removeEventListener("keydown", onKeyDownBubble, false);
    };
  }, [expanded, setExpanded]);
  (0, import_react23.useEffect)(() => {
    if (!expanded) return void 0;
    const timer = window.setTimeout(() => {
      if (mode === "search") {
        const inputEl = searchInputRef.current;
        if (inputEl && document.activeElement !== inputEl) {
          inputEl.focus({ preventScroll: true });
        }
        return;
      }
      const container = dialogRef.current;
      if (!container) return;
      const editable = container.querySelector(
        '[data-spotlight-composer="true"] [contenteditable="true"], [data-spotlight-composer="true"] textarea, [data-spotlight-composer="true"] input[type="text"]'
      );
      if (editable && document.activeElement !== editable) {
        editable.focus({ preventScroll: true });
      }
    }, 90);
    return () => {
      window.clearTimeout(timer);
    };
  }, [expanded, mode, sessionRef]);
  (0, import_react23.useEffect)(() => {
    if (!expanded || mode !== "chat" || !pendingPrompt) return void 0;
    let attempts = 0;
    let timer = null;
    const tryPrefill = () => {
      const container = dialogRef.current;
      const editable = container?.querySelector(
        '[data-spotlight-composer="true"] [contenteditable="true"], [data-spotlight-composer="true"] textarea, [data-spotlight-composer="true"] input[type="text"]'
      );
      if (editable && prefillComposerEditable(editable, pendingPrompt)) {
        onPendingPromptConsumed?.();
        return;
      }
      attempts += 1;
      if (attempts < 12) {
        timer = window.setTimeout(tryPrefill, 80);
      } else {
        onPendingPromptConsumed?.();
      }
    };
    timer = window.setTimeout(tryPrefill, 100);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [expanded, mode, pendingPrompt, sessionRef, onPendingPromptConsumed]);
  const searchResults = (0, import_react23.useMemo)(
    () => searchSpotlightItems({
      query: searchQuery,
      apps: discoveredApps,
      iconOverrides,
      sessions: liveSessions,
      workspaces: liveWorkspaces,
      localeId,
      untitledSessionLabel: t("widget.recent.untitled"),
      maxResults: 12
    }),
    [searchQuery, discoveredApps, iconOverrides, liveSessions, liveWorkspaces, localeId, t]
  );
  (0, import_react23.useEffect)(() => {
    setActiveResultIndex(0);
  }, [searchQuery]);
  (0, import_react23.useEffect)(() => {
    if (activeResultIndex >= searchResults.length && searchResults.length > 0) {
      setActiveResultIndex(searchResults.length - 1);
    }
  }, [activeResultIndex, searchResults.length]);
  (0, import_react23.useEffect)(() => {
    if (!expanded || mode !== "search") return;
    const activeEl = resultRefs.current.get(activeResultIndex);
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [expanded, mode, activeResultIndex]);
  const handleOpenPill = (0, import_react23.useCallback)(() => {
    setExpanded(true);
  }, [setExpanded]);
  const handleCollapse = (0, import_react23.useCallback)(() => {
    setExpanded(false);
    pillRef.current?.focus({ preventScroll: true });
  }, [setExpanded]);
  const handleLaunchSearchResult = (0, import_react23.useCallback)(
    (item) => {
      setExpanded(false);
      if (item.kind === "app" && item.app) {
        onActivateApp?.(item.app);
        return;
      }
      if (item.kind === "session" && item.sessionId) {
        enterSessionWithSidebar({
          sessionId: item.sessionId,
          uiWorkspace: getUiWorkspace(),
          getLayout
        });
        return;
      }
      if (item.kind === "workspace" && item.workspaceId) {
        void enterWorkspaceBlankSession({
          workspaceId: item.workspaceId,
          uiWorkspace: getUiWorkspace(),
          getLayout
        });
      }
    },
    [setExpanded, onActivateApp, getUiWorkspace, getLayout]
  );
  const handleSearchInputKeyDown = (0, import_react23.useCallback)(
    (event) => {
      if (event.nativeEvent.isComposing || event.keyCode === 229 || composingRef.current) return;
      if (event.key === "ArrowDown") {
        if (searchResults.length === 0) return;
        event.preventDefault();
        setActiveResultIndex((prev) => (prev + 1) % searchResults.length);
        return;
      }
      if (event.key === "ArrowUp") {
        if (searchResults.length === 0) return;
        event.preventDefault();
        setActiveResultIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
        return;
      }
      if (event.key === "Enter") {
        const target = searchResults[activeResultIndex];
        if (!target) return;
        event.preventDefault();
        handleLaunchSearchResult(target);
        return;
      }
      if (event.key === "Escape" && searchQuery.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        setSearchQuery("");
      }
    },
    [searchResults, activeResultIndex, handleLaunchSearchResult, searchQuery]
  );
  const handleDraftInfoChange = (0, import_react23.useCallback)((info) => {
    setDraftInfo(
      (prev) => prev.text === info.text && prev.attachmentCount === info.attachmentCount ? prev : info
    );
  }, []);
  const trimmedDraft = draftInfo.text.trim();
  const hasDraft = trimmedDraft.length > 0 || draftInfo.attachmentCount > 0;
  const pillPreviewLabel = (0, import_react23.useMemo)(() => {
    if (trimmedDraft.length > 0) {
      return `${t("spotlight.draftPrefix")}${truncatePreview(trimmedDraft)}`;
    }
    if (draftInfo.attachmentCount > 0) {
      return `${t("spotlight.draftPrefix")}[${draftInfo.attachmentCount}]`;
    }
    return t("spotlight.placeholder");
  }, [trimmedDraft, draftInfo.attachmentCount, t]);
  const canMountComposer = Boolean(SessionProvider && renderSlot);
  const composerExpanded = expanded && mode === "chat";
  const shouldKeepSessionTreeMounted = canMountComposer && (expanded || wasEverOpened && sessionRef !== null);
  const composerOwnerProps = (0, import_react23.useMemo)(
    () => ({
      onWorkspaceSelected: handleWorkspaceSelected,
      onDraftInfoChange: handleDraftInfoChange,
      onSessionSubmitted: handleSessionSubmitted,
      expanded: composerExpanded
    }),
    [handleWorkspaceSelected, handleDraftInfoChange, handleSessionSubmitted, composerExpanded]
  );
  const renderComposerTree = () => {
    if (!shouldKeepSessionTreeMounted || !SessionProvider || !renderSlot) return null;
    const slotNode = renderSlot(MY_DESKTOP_COMPOSER_SLOT, composerOwnerProps);
    return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
      SessionProvider,
      {
        session: sessionRef ?? void 0,
        empty: () => renderSlot(MY_DESKTOP_COMPOSER_SLOT, composerOwnerProps),
        children: slotNode
      }
    );
  };
  const kindLabel = (kind) => {
    if (kind === "app") return t("spotlight.search.kind.app");
    if (kind === "workspace") return t("spotlight.search.kind.workspace");
    return t("spotlight.search.kind.session");
  };
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
      "div",
      {
        className: `dsh-lp-spotlight-dock${expanded ? " is-expanded" : ""}`,
        "data-color-scheme": colorScheme,
        "data-glass-style": glassStyle,
        children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
          "button",
          {
            ref: pillRef,
            type: "button",
            className: `dsh-lp-spotlight-pill${hasDraft ? " has-draft" : ""}`,
            "aria-label": t("spotlight.openAria"),
            "aria-expanded": expanded,
            "aria-haspopup": "dialog",
            onClick: handleOpenPill,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-pill-leading", "aria-hidden": "true", children: hasDraft ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-draft-dot" }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("svg", { viewBox: "0 0 18 18", width: "15", height: "15", fill: "none", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                "path",
                {
                  d: "M9 2.25L10.65 6.85L15.25 8.5L10.65 10.15L9 14.75L7.35 10.15L2.75 8.5L7.35 6.85L9 2.25Z",
                  stroke: "currentColor",
                  strokeWidth: "1.45",
                  strokeLinejoin: "round"
                }
              ) }) }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-pill-text", children: pillPreviewLabel }),
              draftInfo.attachmentCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "dsh-lp-spotlight-attach-badge", "aria-hidden": "true", children: [
                "+",
                draftInfo.attachmentCount
              ] }),
              shortcutHint && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("kbd", { className: "dsh-lp-spotlight-kbd", "aria-hidden": "true", children: shortcutHint })
            ]
          }
        )
      }
    ),
    (() => {
      const overlay = /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
        "div",
        {
          className: `dsh-lp-spotlight-backdrop${expanded ? " is-open" : ""}`,
          "data-color-scheme": colorScheme,
          "data-glass-style": glassStyle,
          "aria-hidden": !expanded,
          onPointerDown: (event) => {
            if (event.target === event.currentTarget) {
              if (hasOpenComposerPopover(dialogRef.current)) return;
              handleCollapse();
            }
          },
          children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
            "div",
            {
              ref: dialogRef,
              className: `dsh-lp-spotlight-sheet${expanded ? " is-open" : ""}`,
              role: "dialog",
              "aria-modal": expanded,
              "aria-label": t("spotlight.openAria"),
              "data-spotlight-dialog": "true",
              "data-spotlight-mode": mode,
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "dsh-lp-spotlight-topbar", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "dsh-lp-spotlight-tabs", role: "tablist", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
                      "button",
                      {
                        type: "button",
                        role: "tab",
                        "aria-selected": mode === "chat",
                        className: `dsh-lp-spotlight-tab${mode === "chat" ? " is-active" : ""}`,
                        onClick: () => {
                          setMode("chat");
                        },
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("svg", { viewBox: "0 0 16 16", width: "12.5", height: "12.5", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                            "path",
                            {
                              d: "M8 2L9.45 6.05L13.5 7.5L9.45 8.95L8 13L6.55 8.95L2.5 7.5L6.55 6.05L8 2Z",
                              stroke: "currentColor",
                              strokeWidth: "1.4",
                              strokeLinejoin: "round"
                            }
                          ) }),
                          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: t("spotlight.mode.chat") })
                        ]
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
                      "button",
                      {
                        type: "button",
                        role: "tab",
                        "aria-selected": mode === "search",
                        className: `dsh-lp-spotlight-tab${mode === "search" ? " is-active" : ""}`,
                        onClick: () => {
                          setMode("search");
                        },
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("svg", { viewBox: "0 0 16 16", width: "12.5", height: "12.5", fill: "none", "aria-hidden": "true", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("circle", { cx: "7.2", cy: "7.2", r: "4.5", stroke: "currentColor", strokeWidth: "1.45" }),
                            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("path", { d: "M10.6 10.6L13.6 13.6", stroke: "currentColor", strokeWidth: "1.45", strokeLinecap: "round" })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: t("spotlight.mode.search") })
                        ]
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-icon-close-btn dsh-lp-spotlight-close-btn",
                      "aria-label": t("spotlight.closeAria"),
                      title: `${t("spotlight.closeAria")} (${t("spotlight.escHint")})`,
                      onClick: handleCollapse,
                      children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                        "path",
                        {
                          d: "M4 4l8 8M12 4l-8 8",
                          stroke: "currentColor",
                          strokeWidth: "1.6",
                          strokeLinecap: "round"
                        }
                      ) })
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "dsh-lp-spotlight-sheet-body", children: [
                  mode === "search" && expanded && /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "dsh-lp-spotlight-search", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "dsh-lp-spotlight-search-bar", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
                        "svg",
                        {
                          className: "dsh-lp-spotlight-search-glyph",
                          viewBox: "0 0 18 18",
                          width: "16",
                          height: "16",
                          fill: "none",
                          "aria-hidden": "true",
                          children: [
                            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("circle", { cx: "8", cy: "8", r: "5.2", stroke: "currentColor", strokeWidth: "1.5" }),
                            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                              "path",
                              {
                                d: "M12 12l3.4 3.4",
                                stroke: "currentColor",
                                strokeWidth: "1.5",
                                strokeLinecap: "round"
                              }
                            )
                          ]
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                        "input",
                        {
                          ref: searchInputRef,
                          type: "text",
                          className: "dsh-lp-spotlight-search-input",
                          value: searchQuery,
                          onChange: (event) => {
                            setSearchQuery(event.target.value);
                          },
                          onKeyDown: handleSearchInputKeyDown,
                          placeholder: t("spotlight.search.placeholder"),
                          "aria-label": t("spotlight.search.placeholder"),
                          autoComplete: "off",
                          spellCheck: false
                        }
                      ),
                      searchQuery.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "dsh-lp-spotlight-search-clear",
                          "aria-label": t("spotlight.search.clearAria"),
                          onClick: () => {
                            setSearchQuery("");
                            searchInputRef.current?.focus({ preventScroll: true });
                          },
                          children: "\xD7"
                        }
                      )
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "dsh-lp-spotlight-search-meta", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: searchQuery.trim().length === 0 ? t("spotlight.search.quickJump") : t("spotlight.search.resultsCount", { count: searchResults.length }) }),
                      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-search-hint", children: t("spotlight.search.navHint") })
                    ] }),
                    searchResults.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "dsh-lp-spotlight-search-empty", children: t("spotlight.search.empty") }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                      "div",
                      {
                        className: "dsh-lp-spotlight-results",
                        role: "listbox",
                        "data-spotlight-search-results": "true",
                        "aria-label": t("spotlight.mode.search"),
                        children: searchResults.map((item, idx) => {
                          const active = idx === activeResultIndex;
                          return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
                            "button",
                            {
                              ref: (el) => {
                                resultRefs.current.set(idx, el);
                              },
                              type: "button",
                              role: "option",
                              "aria-selected": active,
                              className: `dsh-lp-spotlight-result-row${active ? " is-active" : ""}`,
                              onMouseEnter: () => {
                                setActiveResultIndex(idx);
                              },
                              onClick: () => {
                                handleLaunchSearchResult(item);
                              },
                              children: [
                                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(SearchKindGlyph, { kind: item.kind, running: item.running }),
                                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "dsh-lp-spotlight-result-main", children: [
                                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-result-title", children: item.title }),
                                  item.subtitle && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-result-sub", children: item.subtitle })
                                ] }),
                                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dsh-lp-spotlight-result-kind", children: kindLabel(item.kind) }),
                                active && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("kbd", { className: "dsh-lp-spotlight-result-enter", "aria-hidden": "true", children: "\u21B5" })
                              ]
                            },
                            item.id
                          );
                        })
                      }
                    )
                  ] }),
                  composerExpanded && status === "loading" && sessionRef === null && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "dsh-lp-spotlight-status", children: t("spotlight.loading") }),
                  composerExpanded && status === "error" && errorMessage && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "dsh-lp-spotlight-status is-error", role: "alert", children: errorMessage }),
                  canMountComposer ? renderComposerTree() : composerExpanded && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "dsh-lp-spotlight-status", children: t("spotlight.noWorkspaceHint") })
                ] })
              ]
            }
          )
        }
      );
      return typeof document !== "undefined" ? (0, import_react_dom7.createPortal)(overlay, document.body) : overlay;
    })()
  ] });
}

// src/client/shortcuts/ShortcutRecorder.tsx
var import_react24 = require("react");
var import_react_dom8 = require("react-dom");

// src/client/shortcuts/shortcut-transaction.ts
function cloneNormalizedBinding2(binding) {
  if (binding === null) return null;
  return {
    code: binding.code,
    ...binding.secondCode !== void 0 ? { secondCode: binding.secondCode } : {},
    modifiers: [...binding.modifiers]
  };
}
async function applyEditWithStaleRetry(shortcuts, operation, revision) {
  let currentRevision = revision;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let result;
    try {
      result = await shortcuts.edit(operation, currentRevision);
    } catch {
      return { ok: false, status: "exception", revision: currentRevision };
    }
    if (result.status === "saved") {
      return { ok: true, status: "saved", revision: result.snapshot.revision };
    }
    if (result.status === "stale" && attempt === 0) {
      currentRevision = result.snapshot.revision;
      continue;
    }
    return { ok: false, status: result.status, revision: result.snapshot.revision };
  }
  return { ok: false, status: "stale", revision: currentRevision };
}
function capturePreviousBinding(catalog, operation) {
  if (operation.type === "reset-all") return null;
  const entry = catalog.find((row) => row.id === operation.id);
  return cloneNormalizedBinding2(entry?.binding ?? null);
}
async function rollbackAppliedEdits(shortcuts, applied, revision) {
  let currentRevision = revision;
  const failures = [];
  for (const appliedEdit of [...applied].reverse()) {
    const operation = appliedEdit.operation;
    if (operation.type === "reset-all") {
      failures.push({ commandId: "*", status: "not-reversible" });
      continue;
    }
    const rollbackOperation = {
      type: "set",
      id: operation.id,
      binding: cloneNormalizedBinding2(appliedEdit.previousBinding)
    };
    const attempt = await applyEditWithStaleRetry(shortcuts, rollbackOperation, currentRevision);
    currentRevision = attempt.revision;
    if (!attempt.ok) {
      failures.push({ commandId: operation.id, status: attempt.status });
    }
  }
  return { revision: currentRevision, failures };
}
async function runShortcutEditTransaction(shortcuts, operations) {
  let revision = shortcuts.config.getSnapshot().revision;
  const applied = [];
  for (let index = 0; index < operations.length; index += 1) {
    const operation = operations[index];
    if (operation === void 0) continue;
    const previousBinding = capturePreviousBinding(shortcuts.catalog.getSnapshot(), operation);
    const attempt = await applyEditWithStaleRetry(shortcuts, operation, revision);
    revision = attempt.revision;
    if (!attempt.ok) {
      const rollback = await rollbackAppliedEdits(shortcuts, applied, revision);
      return {
        ok: false,
        failure: { index, operation, status: attempt.status },
        rollbackFailures: rollback.failures
      };
    }
    applied.push({ operation, previousBinding });
  }
  return { ok: true, failure: null, rollbackFailures: [] };
}
async function commitShortcutBindingTransaction(input) {
  const selfCommandId = input.selfCommandId ?? MY_DESKTOP_SHORTCUT_ID;
  const operations = planShortcutOverwrite(input.candidate, input.conflicts, selfCommandId);
  const nextDisplaced = recordDisplacedShortcuts(input.displaced, input.conflicts, selfCommandId);
  try {
    input.onSaveDisplacedShortcuts(nextDisplaced);
  } catch {
    try {
      input.onSaveDisplacedShortcuts(input.displaced);
    } catch {
    }
    return {
      ok: false,
      failure: { index: -1, operation: null, status: "ledger-save-failed" },
      rollbackFailures: [],
      operations,
      nextDisplaced,
      ledgerStatus: "save-failed"
    };
  }
  const outcome = await runShortcutEditTransaction(input.shortcuts, operations);
  if (outcome.ok) {
    return { ...outcome, operations, nextDisplaced, ledgerStatus: "saved" };
  }
  const failedRollbackIds = new Set(outcome.rollbackFailures.map((f) => f.commandId));
  let ledgerToRestore = input.displaced;
  if (failedRollbackIds.size > 0) {
    const liveBindings = /* @__PURE__ */ new Map();
    for (const entry of input.shortcuts.catalog.getSnapshot()) {
      liveBindings.set(entry.id, entry.binding);
    }
    const existingIds = new Set(input.displaced.map((record) => record.commandId));
    const retainedFromNext = nextDisplaced.filter((record) => {
      if (existingIds.has(record.commandId)) return false;
      if (!failedRollbackIds.has(record.commandId)) return false;
      const liveBinding = liveBindings.get(record.commandId);
      return liveBinding === void 0 || liveBinding === null;
    });
    if (retainedFromNext.length > 0) {
      ledgerToRestore = [...input.displaced, ...retainedFromNext];
    }
  }
  let ledgerStatus = "restored";
  try {
    input.onSaveDisplacedShortcuts(ledgerToRestore);
  } catch {
    ledgerStatus = "restore-failed";
  }
  return { ...outcome, operations, nextDisplaced, ledgerStatus };
}
function computeRemainingDisplacedAfterFailure(displaced, restoredCommandIds, catalog) {
  const restored = new Set(restoredCommandIds);
  const bindings = /* @__PURE__ */ new Map();
  for (const entry of catalog) {
    bindings.set(entry.id, entry.binding);
  }
  return displaced.filter((record) => {
    if (!restored.has(record.commandId)) return true;
    const binding = bindings.get(record.commandId);
    return binding === void 0 || binding === null;
  });
}
async function restoreShortcutDefaultsTransaction(input) {
  const selfCommandId = input.selfCommandId ?? MY_DESKTOP_SHORTCUT_ID;
  const plan = planRestoreDefaults(input.displaced, input.shortcuts.catalog.getSnapshot(), selfCommandId);
  const outcome = await runShortcutEditTransaction(input.shortcuts, plan.operations);
  if (!outcome.ok) {
    const remainingDisplaced = computeRemainingDisplacedAfterFailure(
      input.displaced,
      plan.restoredCommandIds,
      input.shortcuts.catalog.getSnapshot()
    );
    let ledgerStatus2 = "retained";
    try {
      input.onSaveDisplacedShortcuts(remainingDisplaced);
    } catch {
      ledgerStatus2 = "failed";
    }
    return {
      ...outcome,
      operations: plan.operations,
      restoredCommandIds: plan.restoredCommandIds,
      skippedCommandIds: plan.skippedCommandIds,
      remainingDisplaced,
      ledgerStatus: ledgerStatus2
    };
  }
  let ledgerStatus = "cleared";
  try {
    input.onSaveDisplacedShortcuts([]);
  } catch {
    ledgerStatus = "failed";
  }
  return {
    ...outcome,
    operations: plan.operations,
    restoredCommandIds: plan.restoredCommandIds,
    skippedCommandIds: plan.skippedCommandIds,
    remainingDisplaced: [],
    ledgerStatus
  };
}
async function restoreDisplacedShortcutsOnDispose(shortcuts, displaced, onSaveDisplacedShortcuts) {
  const restoredCommandIds = [];
  const skippedCommandIds = [];
  const failedCommandIds = [];
  const remaining = [];
  let revision = shortcuts.config.getSnapshot().revision;
  for (const record of displaced) {
    const previousBinding = record.previousBinding;
    if (previousBinding === null) {
      skippedCommandIds.push(record.commandId);
      continue;
    }
    let entry;
    try {
      entry = shortcuts.catalog.getSnapshot().find((row) => row.id === record.commandId);
    } catch {
      entry = void 0;
    }
    const hasKeycaps = entry?.keys !== void 0 && entry.keys.length > 0;
    const isRebound = entry !== void 0 && (entry.binding !== null || hasKeycaps);
    if (entry === void 0 || isRebound) {
      skippedCommandIds.push(record.commandId);
      remaining.push(record);
      continue;
    }
    const restoreOperation = record.wasModified ? { type: "set", id: record.commandId, binding: cloneNormalizedBinding2(previousBinding) } : { type: "reset", id: record.commandId };
    const attempt = await applyEditWithStaleRetry(
      shortcuts,
      restoreOperation,
      revision
    );
    revision = attempt.revision;
    if (attempt.ok) {
      restoredCommandIds.push(record.commandId);
    } else {
      failedCommandIds.push(record.commandId);
      remaining.push(record);
    }
  }
  let ledgerUpdated = false;
  if (remaining.length !== displaced.length) {
    try {
      onSaveDisplacedShortcuts(remaining);
      ledgerUpdated = true;
    } catch {
      ledgerUpdated = false;
    }
  }
  return {
    restoredCommandIds,
    skippedCommandIds,
    failedCommandIds,
    remainingDisplaced: remaining,
    ledgerUpdated
  };
}

// src/client/shortcuts/ShortcutRecorder.tsx
var import_jsx_runtime18 = require("react/jsx-runtime");
var EMPTY_CATALOG = [];
var FALLBACK_CONFIG = {
  revision: "",
  sequence: 0,
  status: "loading",
  error: null,
  usingDefaults: true
};
var MODIFIER_CODE_RE = /^(Control|Alt|Shift|Meta)(Left|Right)$/u;
function issueMessage(issue, t) {
  switch (issue) {
    case "reserved":
      return t("shortcut.invalidReserved");
    case "unsupported-browser":
      return t("shortcut.invalidBrowser");
    case "modifier-required":
      return t("shortcut.invalidModifier");
    case "unsupported-key":
      return t("shortcut.invalidKey");
  }
}
var NOOP_SHORTCUT_UNSUBSCRIBE = () => {
};
var getEmptyCatalog = () => EMPTY_CATALOG;
var getFallbackConfig = () => FALLBACK_CONFIG;
function ShortcutRecorder({
  shortcuts,
  displacedShortcuts,
  onSaveDisplacedShortcuts,
  onNotify,
  colorScheme = "dark",
  t
}) {
  const subscribeCatalog = (0, import_react24.useCallback)(
    (listener) => shortcuts ? shortcuts.catalog.subscribe(listener) : NOOP_SHORTCUT_UNSUBSCRIBE,
    [shortcuts]
  );
  const getCatalogSnapshot = (0, import_react24.useCallback)(
    () => shortcuts ? shortcuts.catalog.getSnapshot() : EMPTY_CATALOG,
    [shortcuts]
  );
  const subscribeConfig = (0, import_react24.useCallback)(
    (listener) => shortcuts ? shortcuts.config.subscribe(listener) : NOOP_SHORTCUT_UNSUBSCRIBE,
    [shortcuts]
  );
  const getConfigSnapshot = (0, import_react24.useCallback)(
    () => shortcuts ? shortcuts.config.getSnapshot() : FALLBACK_CONFIG,
    [shortcuts]
  );
  const catalog = (0, import_react24.useSyncExternalStore)(subscribeCatalog, getCatalogSnapshot, getEmptyCatalog);
  const config = (0, import_react24.useSyncExternalStore)(subscribeConfig, getConfigSnapshot, getFallbackConfig);
  const [isRecording, setIsRecording] = (0, import_react24.useState)(false);
  const [busy, setBusy] = (0, import_react24.useState)(false);
  const [livePreviewKeys, setLivePreviewKeys] = (0, import_react24.useState)([]);
  const [feedback, setFeedback] = (0, import_react24.useState)(null);
  const [pendingConflict, setPendingConflict] = (0, import_react24.useState)(null);
  const mountedRef = (0, import_react24.useRef)(true);
  const recordingActiveRef = (0, import_react24.useRef)(false);
  const busyRef = (0, import_react24.useRef)(false);
  const toastTimerRef = (0, import_react24.useRef)(null);
  const recorderBtnRef = (0, import_react24.useRef)(null);
  const conflictRef = (0, import_react24.useRef)(null);
  useFocusTrap(pendingConflict !== null, conflictRef);
  const selfEntry = catalog.find((row) => row.id === MY_DESKTOP_SHORTCUT_ID);
  const runtime = shortcuts?.runtime ?? "web";
  const platform = shortcuts?.platform ?? "macos";
  const desktopChords = runtime === "desktop" && (platform === "macos" || platform === "windows");
  const showFeedback = (0, import_react24.useCallback)(
    (text, tone, autoClearMs) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (mountedRef.current) {
        setFeedback({ text, tone });
      }
      if (tone !== "error") {
        onNotify?.(text, tone);
      }
      if (autoClearMs && autoClearMs > 0) {
        toastTimerRef.current = window.setTimeout(() => {
          toastTimerRef.current = null;
          if (mountedRef.current) {
            setFeedback((prev) => prev?.text === text ? null : prev);
          }
        }, autoClearMs);
      }
    },
    [onNotify]
  );
  const stopRecording = (0, import_react24.useCallback)(async () => {
    const wasActive = recordingActiveRef.current;
    recordingActiveRef.current = false;
    if (mountedRef.current) {
      setIsRecording(false);
      setLivePreviewKeys([]);
    }
    if (wasActive && shortcuts) {
      try {
        await shortcuts.recording(false);
      } catch {
      }
    }
  }, [shortcuts]);
  (0, import_react24.useEffect)(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (recordingActiveRef.current && shortcuts) {
        recordingActiveRef.current = false;
        void shortcuts.recording(false).catch(() => {
        });
      }
    };
  }, [shortcuts]);
  const commitBinding = (0, import_react24.useCallback)(
    async (candidate, conflicts) => {
      if (!shortcuts || busyRef.current) return;
      busyRef.current = true;
      if (mountedRef.current) setBusy(true);
      try {
        await stopRecording();
        const outcome = await commitShortcutBindingTransaction({
          shortcuts,
          candidate,
          conflicts,
          displaced: displacedShortcuts,
          onSaveDisplacedShortcuts,
          selfCommandId: MY_DESKTOP_SHORTCUT_ID
        });
        if (!outcome.ok) {
          if (outcome.rollbackFailures.length > 0) {
            console.warn("[dsh-my-desktop] shortcut rollback was incomplete:", outcome.rollbackFailures);
          }
          showFeedback(t("shortcut.saveFailed"), "error");
          return;
        }
        if (mountedRef.current) setPendingConflict(null);
        showFeedback(t("shortcut.saved"), "success", 3600);
      } catch {
        showFeedback(t("shortcut.saveFailed"), "error");
      } finally {
        busyRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [shortcuts, stopRecording, displacedShortcuts, onSaveDisplacedShortcuts, showFeedback, t]
  );
  const handleCapturedCandidate = (0, import_react24.useCallback)(
    (candidate) => {
      if (!shortcuts || busyRef.current) return;
      let described;
      try {
        described = shortcuts.describeBinding(candidate);
      } catch {
        showFeedback(t("shortcut.invalidKey"), "error");
        void stopRecording();
        return;
      }
      const classification = classifyShortcutCandidate(
        described,
        shortcuts.catalog.getSnapshot(),
        shortcuts.fixedCatalog.getSnapshot(),
        MY_DESKTOP_SHORTCUT_ID
      );
      switch (classification.kind) {
        case "invalid":
          showFeedback(issueMessage(classification.issue, t), "error");
          void stopRecording();
          return;
        case "fixed": {
          const names = classification.conflictLabels.join(" / ");
          showFeedback(t("shortcut.fixedError", { names }), "error");
          void stopRecording();
          return;
        }
        case "editable-conflict": {
          const keysLabel = formatShortcutKeys(described.keys, shortcuts.platform);
          void stopRecording();
          if (mountedRef.current) {
            setFeedback(null);
            setPendingConflict({
              candidate,
              keysLabel,
              conflicts: classification.conflicts
            });
          }
          return;
        }
        case "clear": {
          if (shortcuts.config.getSnapshot().status !== "ready") {
            showFeedback(t("shortcut.saveFailed"), "error");
            void stopRecording();
            return;
          }
          void commitBinding(candidate, []);
          return;
        }
      }
    },
    [shortcuts, showFeedback, stopRecording, commitBinding, t]
  );
  const captureHandlerRef = (0, import_react24.useRef)(handleCapturedCandidate);
  captureHandlerRef.current = handleCapturedCandidate;
  (0, import_react24.useEffect)(() => {
    if (!isRecording || !shortcuts || typeof document === "undefined") return void 0;
    let composing = false;
    let dead = false;
    let blocked = false;
    let pending = null;
    const held = /* @__PURE__ */ new Set();
    const resetCapture = () => {
      composing = false;
      pending = null;
      held.clear();
      blocked = false;
      dead = false;
      if (mountedRef.current) setLivePreviewKeys([]);
    };
    const onCompStart = () => {
      composing = true;
      if (desktopChords) resetCapture();
    };
    const onCompEnd = () => {
      composing = false;
    };
    const onKeyDown = (event) => {
      if (composing || event.isComposing || event.keyCode === 229 || event.getModifierState("AltGraph")) {
        if (desktopChords) resetCapture();
        return;
      }
      if (event.key === "Escape" && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat && !busyRef.current) {
          void stopRecording();
        }
        return;
      }
      const commandDeadKey = runtime === "web" && platform === "macos" && event.code === "KeyN" && event.metaKey && event.altKey && !event.ctrlKey && !event.shiftKey;
      if (event.key === "Dead" && !commandDeadKey) {
        if (desktopChords) resetCapture();
        dead = true;
        return;
      }
      if (dead) {
        dead = false;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (busyRef.current || event.repeat) return;
      const modifiers = [];
      if (event.ctrlKey) modifiers.push("control");
      if (event.altKey) modifiers.push("alt");
      if (event.shiftKey) modifiers.push("shift");
      if (event.metaKey) modifiers.push("meta");
      if (MODIFIER_CODE_RE.test(event.code)) {
        if (desktopChords && pending !== null) {
          resetCapture();
        }
        return;
      }
      if (desktopChords) {
        held.add(event.code);
        if (blocked) return;
        if (held.size > 2) {
          blocked = true;
          pending = null;
          showFeedback(t("shortcut.invalidKey"), "error");
          return;
        }
      }
      try {
        const extraCodes = desktopChords ? [...held].filter((code) => code !== event.code) : [];
        const rawCandidate = {
          code: event.code,
          ...extraCodes[0] !== void 0 ? { secondCode: extraCodes[0] } : {},
          modifiers
        };
        const described = shortcuts.describeBinding(rawCandidate);
        if (described.issue !== null || described.binding === null) {
          pending = null;
          blocked = desktopChords;
          if (mountedRef.current) {
            setLivePreviewKeys([]);
          }
          showFeedback(
            described.issue !== null ? issueMessage(described.issue, t) : t("shortcut.invalidKey"),
            "error"
          );
          return;
        }
        pending = described.binding;
        if (mountedRef.current) {
          setLivePreviewKeys(described.keys);
          setFeedback(null);
        }
      } catch {
        blocked = desktopChords;
        pending = null;
        showFeedback(t("shortcut.invalidKey"), "error");
      }
    };
    const onKeyUp = (event) => {
      held.delete(event.code);
      if (desktopChords) {
        event.preventDefault();
        event.stopPropagation();
      }
      const modifierOfCode = event.code.replace(/(Left|Right)$/u, "").toLowerCase();
      const ready = pending !== null && (pending.code === event.code || pending.secondCode === event.code || pending.modifiers.some((mod) => mod === modifierOfCode)) ? pending : null;
      if (ready !== null) {
        pending = null;
        blocked = desktopChords;
      }
      if (desktopChords && (held.size === 0 || platform === "macos" && /^Meta(Left|Right)$/u.test(event.code))) {
        held.clear();
        blocked = false;
      }
      if (ready !== null) {
        captureHandlerRef.current(ready);
      }
    };
    const onBlur = () => {
      resetCapture();
    };
    document.addEventListener("compositionstart", onCompStart, true);
    document.addEventListener("compositionend", onCompEnd, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("compositionstart", onCompStart, true);
      document.removeEventListener("compositionend", onCompEnd, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
    };
  }, [isRecording, shortcuts, runtime, platform, desktopChords, stopRecording, showFeedback, t]);
  (0, import_react24.useEffect)(() => {
    if (pendingConflict === null || typeof document === "undefined") return void 0;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busyRef.current) {
        event.preventDefault();
        event.stopPropagation();
        setPendingConflict(null);
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [pendingConflict]);
  const handleStartRecording = async () => {
    if (!shortcuts || busyRef.current) return;
    setFeedback(null);
    setPendingConflict(null);
    try {
      await shortcuts.recording(true);
      if (!mountedRef.current) {
        void shortcuts.recording(false).catch(() => {
        });
        return;
      }
      recordingActiveRef.current = true;
      setIsRecording(true);
      recorderBtnRef.current?.focus({ preventScroll: true });
    } catch {
      recordingActiveRef.current = false;
      if (mountedRef.current) setIsRecording(false);
      showFeedback(t("shortcut.saveFailed"), "error");
    }
  };
  const handleRestoreDefaults = async () => {
    if (!shortcuts || busyRef.current) return;
    busyRef.current = true;
    if (mountedRef.current) {
      setBusy(true);
      setPendingConflict(null);
    }
    try {
      await stopRecording();
      const currentCatalog = shortcuts.catalog.getSnapshot();
      const outcome = await restoreShortcutDefaultsTransaction({
        shortcuts,
        displaced: displacedShortcuts,
        onSaveDisplacedShortcuts,
        selfCommandId: MY_DESKTOP_SHORTCUT_ID
      });
      if (!outcome.ok || outcome.ledgerStatus === "failed") {
        if (outcome.rollbackFailures.length > 0) {
          console.warn("[dsh-my-desktop] shortcut rollback was incomplete:", outcome.rollbackFailures);
        }
        showFeedback(t("shortcut.saveFailed"), "error");
        return;
      }
      if (outcome.restoredCommandIds.length > 0) {
        const labelById = new Map(currentCatalog.map((row) => [row.id, row.label]));
        const restoredLabels = outcome.restoredCommandIds.map((id) => labelById.get(id) ?? id);
        showFeedback(
          t("shortcut.restoredWithDisplaced", { names: restoredLabels.join(" / ") }),
          "success",
          4800
        );
      } else {
        showFeedback(t("shortcut.restored"), "success", 3600);
      }
    } catch {
      showFeedback(t("shortcut.saveFailed"), "error");
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  };
  const currentKeys = selfEntry?.keys ?? [];
  const canRestore = Boolean(selfEntry?.modified || displacedShortcuts.length > 0);
  const serviceReady = Boolean(shortcuts) && config.status === "ready";
  const conflictLabelSummary = pendingConflict ? pendingConflict.conflicts.map((item) => item.label).join(" / ") : "";
  return /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)(
    "div",
    {
      className: "dsh-lp-shortcut-card",
      "data-color-scheme": colorScheme,
      "data-shortcut-modal": isRecording ? "shortcut-edit" : void 0,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "dsh-lp-shortcut-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "dsh-lp-shortcut-info", children: [
            /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "dsh-lp-shortcut-label", children: t("shortcut.sectionTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "dsh-lp-shortcut-desc", children: t("shortcut.sectionDesc") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "dsh-lp-shortcut-keycaps", "aria-label": t("shortcut.current"), children: isRecording ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { className: "dsh-lp-shortcut-recording-pill", children: livePreviewKeys.length > 0 ? formatShortcutKeys(livePreviewKeys, platform) : t("shortcut.recording") }) : currentKeys.length > 0 ? currentKeys.map((token, index) => /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            "kbd",
            {
              className: token === "+" ? "dsh-lp-kbd-sep" : "dsh-lp-kbd",
              children: token
            },
            `${token}-${index}`
          )) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { className: "dsh-lp-shortcut-unassigned", children: t("shortcut.unassigned") }) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "dsh-lp-shortcut-actions", children: [
          !isRecording ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            "button",
            {
              ref: recorderBtnRef,
              type: "button",
              className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary",
              disabled: !serviceReady || busy,
              onClick: () => {
                void handleStartRecording();
              },
              children: t("shortcut.change")
            }
          ) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            "button",
            {
              ref: recorderBtnRef,
              type: "button",
              className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle is-recording",
              onClick: () => {
                void stopRecording();
              },
              children: t("shortcut.cancelRecording")
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
              disabled: !serviceReady || busy || !canRestore,
              onClick: () => {
                void handleRestoreDefaults();
              },
              children: t("shortcut.restoreDefaults")
            }
          )
        ] }),
        displacedShortcuts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "dsh-lp-shortcut-displaced-note", children: t("shortcut.displacedNote", { count: displacedShortcuts.length }) }),
        feedback !== null && /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
          "div",
          {
            className: `dsh-lp-inline-notice is-${feedback.tone}`,
            role: feedback.tone === "error" ? "alert" : "status",
            children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { children: feedback.text })
          }
        ),
        pendingConflict !== null && typeof document !== "undefined" && (0, import_react_dom8.createPortal)(
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            "div",
            {
              className: "dsh-lp-modal-backdrop is-conflict",
              "data-color-scheme": colorScheme,
              role: "presentation",
              onClick: () => {
                if (!busy) setPendingConflict(null);
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)(
                "div",
                {
                  ref: conflictRef,
                  className: "dsh-lp-modal dsh-lp-conflict-modal",
                  role: "alertdialog",
                  "aria-modal": "true",
                  "aria-label": t("shortcut.conflictTitle"),
                  onClick: (event) => {
                    event.stopPropagation();
                  },
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("h3", { className: "dsh-lp-conflict-title", children: t("shortcut.conflictTitle") }),
                    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "dsh-lp-conflict-body", children: t("shortcut.conflictBody", {
                      keys: pendingConflict.keysLabel,
                      label: conflictLabelSummary
                    }) }),
                    /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "dsh-lp-conflict-actions", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
                          disabled: busy,
                          onClick: () => {
                            setPendingConflict(null);
                          },
                          children: t("shortcut.conflictCancel")
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary",
                          disabled: busy,
                          onClick: () => {
                            void commitBinding(pendingConflict.candidate, pendingConflict.conflicts);
                          },
                          children: t("shortcut.conflictConfirm")
                        }
                      )
                    ] })
                  ]
                }
              )
            }
          ),
          document.body
        )
      ]
    }
  );
}

// src/client/settings/WallpaperControls.tsx
var import_react25 = require("react");
var import_jsx_runtime19 = require("react/jsx-runtime");
var ALLOWED_MIME_SET = new Set(WALLPAPER_ALLOWED_MIMES);
var EXT_TO_MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif"
};
var EDGE_COLOR_SWATCHES = [
  "#10141c",
  "#090b10",
  "#1c202a",
  "#252b3b",
  "#f4f5f7",
  "#e6ebf2"
];
function resolveUploadMime(file) {
  const normalized = file.type.toLowerCase().trim();
  if (ALLOWED_MIME_SET.has(normalized)) {
    return normalized;
  }
  const lowerName = file.name.toLowerCase();
  for (const [ext, mime] of Object.entries(EXT_TO_MIME)) {
    if (lowerName.endsWith(ext)) return mime;
  }
  return null;
}
function presetLabelKey(preset) {
  switch (preset) {
    case "minimal":
      return "settings.preset.minimal";
    case "glow":
      return "settings.preset.glow";
    case "dotgrid":
      return "settings.preset.dotgrid";
    case "aurora":
      return "settings.preset.aurora";
    case "horizon":
      return "settings.preset.horizon";
    case "studiofilm":
      return "settings.preset.studiofilm";
  }
}
function fitModeLabelKey(mode) {
  switch (mode) {
    case "fill":
      return "settings.wallpaper.fit.fill";
    case "fit":
      return "settings.wallpaper.fit.fit";
    case "stretch":
      return "settings.wallpaper.fit.stretch";
    case "tile":
      return "settings.wallpaper.fit.tile";
    case "center":
      return "settings.wallpaper.fit.center";
  }
}
function isLocalWallpaperActive(bg) {
  if (bg.mode !== "image") return false;
  if (bg.wallpaperId === DEFAULT_WALLPAPER_ID) return false;
  return bg.wallpaperId !== null || bg.imageVersion > 0;
}
function isFeaturedFiatActive(bg) {
  if (bg.mode !== "image") return false;
  return bg.wallpaperId === DEFAULT_WALLPAPER_ID || bg.wallpaperId === null && bg.imageVersion === 0;
}
function libraryItemVersion(item) {
  const ms = Date.parse(item.updatedAt);
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 1;
}
function FitModeGlyph({ mode }) {
  switch (mode) {
    case "fill":
      return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("svg", { viewBox: "0 0 24 18", width: "22", height: "16", fill: "none", "aria-hidden": "true", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "1.5", y: "1.5", width: "21", height: "15", rx: "2.5", stroke: "currentColor", strokeWidth: "1.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "3", y: "3", width: "18", height: "12", rx: "1.5", fill: "currentColor", fillOpacity: "0.28" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("path", { d: "M5 13l4.2-4.6 3 3.2 2.4-2.5L19 13H5Z", fill: "currentColor" })
      ] });
    case "fit":
      return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("svg", { viewBox: "0 0 24 18", width: "22", height: "16", fill: "none", "aria-hidden": "true", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "1.5", y: "1.5", width: "21", height: "15", rx: "2.5", stroke: "currentColor", strokeWidth: "1.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "5", y: "3.2", width: "14", height: "11.6", rx: "1.4", fill: "currentColor", fillOpacity: "0.3", stroke: "currentColor", strokeWidth: "1" })
      ] });
    case "stretch":
      return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("svg", { viewBox: "0 0 24 18", width: "22", height: "16", fill: "none", "aria-hidden": "true", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "1.5", y: "1.5", width: "21", height: "15", rx: "2.5", stroke: "currentColor", strokeWidth: "1.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("path", { d: "M5 9h14M5 9l2.5-2.2M5 9l2.5 2.2M19 9l-2.5-2.2M19 9l-2.5 2.2", stroke: "currentColor", strokeWidth: "1.35", strokeLinecap: "round", strokeLinejoin: "round" })
      ] });
    case "tile":
      return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("svg", { viewBox: "0 0 24 18", width: "22", height: "16", fill: "none", "aria-hidden": "true", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "1.5", y: "1.5", width: "21", height: "15", rx: "2.5", stroke: "currentColor", strokeWidth: "1.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "4", y: "4", width: "7", height: "4.2", rx: "1", fill: "currentColor", fillOpacity: "0.45" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "13", y: "4", width: "7", height: "4.2", rx: "1", fill: "currentColor", fillOpacity: "0.45" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "4", y: "9.8", width: "7", height: "4.2", rx: "1", fill: "currentColor", fillOpacity: "0.45" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "13", y: "9.8", width: "7", height: "4.2", rx: "1", fill: "currentColor", fillOpacity: "0.45" })
      ] });
    case "center":
      return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("svg", { viewBox: "0 0 24 18", width: "22", height: "16", fill: "none", "aria-hidden": "true", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "1.5", y: "1.5", width: "21", height: "15", rx: "2.5", stroke: "currentColor", strokeWidth: "1.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("rect", { x: "7.5", y: "5", width: "9", height: "8", rx: "1.5", fill: "currentColor", fillOpacity: "0.45", stroke: "currentColor", strokeWidth: "1" })
      ] });
  }
}
function CheckBadgeIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("svg", { viewBox: "0 0 14 14", width: "11", height: "11", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
    "path",
    {
      d: "M2.8 7.2 5.6 10l5.6-6",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }
  ) });
}
function PresetPreview({
  preset,
  colorScheme
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
    "div",
    {
      className: `dsh-lp-preset-thumb dsh-lp-preset-thumb--${preset}`,
      "data-color-scheme": colorScheme,
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-preset-thumb-grid", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", {}),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", {}),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", {}),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", {}),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", {}),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", {})
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-preset-thumb-pill" })
      ]
    }
  );
}
function parseErrorPayload(text) {
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && parsed.ok === false) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
function parseLibraryResponse(text) {
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && parsed.ok === true && Array.isArray(parsed.items)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
function parseUploadResponse(text) {
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && parsed.ok === true) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
function WallpaperControls({
  background,
  preferences,
  wallpaperMissing = false,
  onUpdateBackground,
  onSetWallpaperPairEnabled,
  onUpdatePairedBackground,
  onWallpaperMissingChange,
  colorScheme = "dark",
  t
}) {
  const pairEnabled = preferences?.wallpaperPair.enabled === true;
  const [editingScheme, setEditingScheme] = (0, import_react25.useState)(colorScheme);
  (0, import_react25.useEffect)(() => {
    if (!pairEnabled) {
      setEditingScheme(colorScheme);
    }
  }, [pairEnabled, colorScheme]);
  const activeBg = pairEnabled && preferences ? preferences.wallpaperPair[editingScheme] : background;
  const previewScheme = pairEnabled ? editingScheme : colorScheme;
  const [activeTab, setActiveTab] = (0, import_react25.useState)(
    () => isLocalWallpaperActive(activeBg) ? "local" : "curated"
  );
  const fileInputRef = (0, import_react25.useRef)(null);
  const [dragOver, setDragOver] = (0, import_react25.useState)(false);
  const [uploading, setUploading] = (0, import_react25.useState)(false);
  const [deletingId, setDeletingId] = (0, import_react25.useState)(null);
  const [errorMessage, setErrorMessage] = (0, import_react25.useState)(null);
  const [localMissing, setLocalMissing] = (0, import_react25.useState)(false);
  const [libraryItems, setLibraryItems] = (0, import_react25.useState)([]);
  const [libraryMaxItems, setLibraryMaxItems] = (0, import_react25.useState)(WALLPAPER_LIBRARY_MAX_ITEMS);
  const [libraryLoaded, setLibraryLoaded] = (0, import_react25.useState)(false);
  const scrimId = (0, import_react25.useId)();
  const vignetteId = (0, import_react25.useId)();
  const blurId = (0, import_react25.useId)();
  const saturationId = (0, import_react25.useId)();
  const colorId = (0, import_react25.useId)();
  const onMissingChangeRef = (0, import_react25.useRef)(onWallpaperMissingChange);
  onMissingChangeRef.current = onWallpaperMissingChange;
  const activeBgRef = (0, import_react25.useRef)(activeBg);
  activeBgRef.current = activeBg;
  const uploadingRef = (0, import_react25.useRef)(false);
  const applyBgPatch = (0, import_react25.useCallback)(
    (patch) => {
      if (pairEnabled && onUpdatePairedBackground) {
        onUpdatePairedBackground(editingScheme, patch);
      } else {
        onUpdateBackground(patch);
      }
    },
    [pairEnabled, editingScheme, onUpdatePairedBackground, onUpdateBackground]
  );
  const refreshLibrary = (0, import_react25.useCallback)(async () => {
    try {
      const res = await fetch(`${WALLPAPER_API_PATH}?list=1`, { method: "GET" });
      const rawText = await res.text().catch(() => "");
      if (!res.ok) return;
      const payload = parseLibraryResponse(rawText);
      if (!payload) return;
      setLibraryItems(payload.items);
      setLibraryMaxItems(payload.maxItems || WALLPAPER_LIBRARY_MAX_ITEMS);
      setLibraryLoaded(true);
    } catch {
    }
  }, []);
  (0, import_react25.useEffect)(() => {
    void refreshLibrary();
  }, [refreshLibrary]);
  (0, import_react25.useEffect)(() => {
    if (activeBg.mode !== "image") {
      setLocalMissing(false);
      return void 0;
    }
    let cancelled = false;
    const url = buildWallpaperUrl(activeBg.imageVersion, WALLPAPER_API_PATH, activeBg.wallpaperId);
    void fetch(url, { method: "HEAD" }).then(async (res) => {
      await res.text().catch(() => "");
      if (cancelled) return;
      const missing = res.status === 404;
      setLocalMissing(missing);
      if (!pairEnabled || editingScheme === colorScheme) {
        onMissingChangeRef.current?.(missing);
      }
    }).catch(() => {
    });
    return () => {
      cancelled = true;
    };
  }, [
    activeBg.mode,
    activeBg.imageVersion,
    activeBg.wallpaperId,
    pairEnabled,
    editingScheme,
    colorScheme
  ]);
  const effectiveMissing = (localMissing || (!pairEnabled || editingScheme === colorScheme) && wallpaperMissing) && activeBg.mode === "image";
  const isLibraryFull = libraryItems.length >= libraryMaxItems;
  const uploadFile = (0, import_react25.useCallback)(
    async (file) => {
      if (uploadingRef.current) return;
      setErrorMessage(null);
      if (libraryItems.length >= libraryMaxItems) {
        setErrorMessage(t("settings.wallpaper.libraryFull", { max: libraryMaxItems }));
        return;
      }
      const mime = resolveUploadMime(file);
      if (mime === null) {
        setErrorMessage(t("settings.wallpaper.invalidType"));
        return;
      }
      if (file.size > WALLPAPER_MAX_BYTES) {
        setErrorMessage(t("settings.wallpaper.tooLarge"));
        return;
      }
      if (file.size === 0) {
        setErrorMessage(t("settings.wallpaper.invalidType"));
        return;
      }
      uploadingRef.current = true;
      setUploading(true);
      try {
        const uploadUrl = `${WALLPAPER_API_PATH}?library=1&name=${encodeURIComponent(file.name)}`;
        const res = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": mime },
          body: file
        });
        const rawText = await res.text().catch(() => "");
        if (!res.ok) {
          const payload = parseErrorPayload(rawText);
          if (res.status === 409 || payload?.error === "library_full") {
            setErrorMessage(t("settings.wallpaper.libraryFull", { max: libraryMaxItems }));
          } else if (res.status === 413 || payload?.error === "file_too_large") {
            setErrorMessage(t("settings.wallpaper.tooLarge"));
          } else if (res.status === 415 || payload?.error === "unsupported_media_type" || payload?.error === "invalid_image") {
            setErrorMessage(t("settings.wallpaper.invalidType"));
          } else {
            setErrorMessage(
              t("settings.wallpaper.uploadFailed", {
                reason: payload?.message ?? `HTTP ${res.status}`
              })
            );
          }
          return;
        }
        const uploaded = parseUploadResponse(rawText);
        const nextVersion = Math.max(activeBgRef.current.imageVersion + 1, Date.now());
        setLocalMissing(false);
        onWallpaperMissingChange?.(false);
        if (uploaded?.id) {
          applyBgPatch({
            mode: "image",
            wallpaperId: uploaded.id,
            imageVersion: nextVersion
          });
        } else {
          applyBgPatch({
            mode: "image",
            wallpaperId: null,
            imageVersion: nextVersion
          });
        }
        await refreshLibrary();
      } catch (error) {
        setErrorMessage(
          t("settings.wallpaper.uploadFailed", {
            reason: error instanceof Error ? error.message : String(error)
          })
        );
      } finally {
        uploadingRef.current = false;
        setUploading(false);
      }
    },
    [
      libraryItems.length,
      libraryMaxItems,
      applyBgPatch,
      onWallpaperMissingChange,
      refreshLibrary,
      t
    ]
  );
  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (uploadingRef.current) return;
    if (file) {
      void uploadFile(file);
    }
  };
  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragOver(false);
    if (uploadingRef.current) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };
  const handleDeleteLibraryItem = async (item) => {
    if (uploadingRef.current || deletingId !== null) return;
    setDeletingId(item.id);
    setErrorMessage(null);
    try {
      const res = await fetch(`${WALLPAPER_API_PATH}?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE"
      });
      const rawText = await res.text().catch(() => "");
      if (!res.ok) {
        const payload = parseErrorPayload(rawText);
        setErrorMessage(
          t("settings.wallpaper.removeFailed", {
            reason: payload?.message ?? `HTTP ${res.status}`
          })
        );
        return;
      }
      const remaining = libraryItems.filter((entry) => entry.id !== item.id);
      setLibraryItems(remaining);
      if (activeBgRef.current.mode === "image" && activeBgRef.current.wallpaperId === item.id) {
        const fallback = remaining[0];
        if (fallback) {
          applyBgPatch({
            mode: "image",
            wallpaperId: fallback.id,
            imageVersion: libraryItemVersion(fallback)
          });
        } else {
          applyBgPatch({
            mode: "image",
            wallpaperId: DEFAULT_WALLPAPER_ID,
            imageVersion: 0
          });
        }
      }
    } catch (error) {
      setErrorMessage(
        t("settings.wallpaper.removeFailed", {
          reason: error instanceof Error ? error.message : String(error)
        })
      );
    } finally {
      setDeletingId(null);
    }
  };
  const scrimPercent = Math.round(Math.min(0.6, Math.max(0, activeBg.scrimOpacity)) * 100);
  const vignettePercent = Math.round(Math.min(0.6, Math.max(0, activeBg.vignetteOpacity)) * 100);
  const blurPx = Math.round(Math.min(16, Math.max(0, activeBg.blurPx)));
  const saturationPercent = Math.round(Math.min(1.3, Math.max(0.8, activeBg.saturation)) * 100);
  const showEdgeColor = activeBg.imageFit === "fit" || activeBg.imageFit === "center";
  const featuredFiatActive = isFeaturedFiatActive(activeBg);
  const featuredFiatUrl = buildWallpaperUrl(0, WALLPAPER_API_PATH, DEFAULT_WALLPAPER_ID);
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-wp-controls", "data-color-scheme": colorScheme, children: [
    onSetWallpaperPairEnabled && /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-wp-pair-bar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-toggle-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.wallpaper.pairTitle") }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.wallpaper.pairDesc") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
          "button",
          {
            type: "button",
            role: "switch",
            "aria-checked": pairEnabled,
            "aria-label": t("settings.wallpaper.pairTitle"),
            className: `dsh-lp-switch${pairEnabled ? " is-on" : ""}`,
            onClick: () => {
              const next = !pairEnabled;
              if (next) setEditingScheme(colorScheme);
              onSetWallpaperPairEnabled(next);
            },
            children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-switch-thumb" })
          }
        )
      ] }),
      pairEnabled && /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
        "div",
        {
          className: "dsh-lp-segmented dsh-lp-wp-scheme-tabs",
          role: "radiogroup",
          "aria-label": t("settings.wallpaper.pairTitle"),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
              "button",
              {
                type: "button",
                role: "radio",
                "aria-checked": editingScheme === "light",
                className: `dsh-lp-segmented-btn${editingScheme === "light" ? " is-active" : ""}`,
                onClick: () => {
                  setEditingScheme("light");
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: t("settings.wallpaper.pairLight") }),
                  colorScheme === "light" && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-wp-scheme-badge", children: t("settings.wallpaper.pairActive") })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
              "button",
              {
                type: "button",
                role: "radio",
                "aria-checked": editingScheme === "dark",
                className: `dsh-lp-segmented-btn${editingScheme === "dark" ? " is-active" : ""}`,
                onClick: () => {
                  setEditingScheme("dark");
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: t("settings.wallpaper.pairDark") }),
                  colorScheme === "dark" && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-wp-scheme-badge", children: t("settings.wallpaper.pairActive") })
                ]
              }
            )
          ]
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-segmented", role: "tablist", "aria-label": t("settings.backgroundTitle"), children: [
      /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": activeTab === "curated",
          className: `dsh-lp-segmented-btn${activeTab === "curated" ? " is-active" : ""}`,
          onClick: () => {
            setActiveTab("curated");
          },
          children: t("settings.tabCurated")
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": activeTab === "local",
          className: `dsh-lp-segmented-btn${activeTab === "local" ? " is-active" : ""}`,
          onClick: () => {
            setActiveTab("local");
            void refreshLibrary();
          },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: t("settings.tabLocal") }),
            libraryItems.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-wp-tab-count", children: libraryItems.length })
          ]
        }
      )
    ] }),
    activeTab === "curated" && /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-wp-tab-panel", role: "tabpanel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
        "button",
        {
          type: "button",
          "aria-pressed": featuredFiatActive,
          className: `dsh-lp-featured-wp-card${featuredFiatActive ? " is-active" : ""}`,
          onClick: () => {
            setLocalMissing(false);
            onWallpaperMissingChange?.(false);
            applyBgPatch({
              mode: "image",
              wallpaperId: DEFAULT_WALLPAPER_ID,
              imageVersion: 0
            });
          },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
              "div",
              {
                className: "dsh-lp-featured-wp-thumb",
                style: { backgroundImage: `url("${featuredFiatUrl}")` },
                "aria-hidden": "true"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-featured-wp-scrim", "aria-hidden": "true" }),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-featured-wp-meta", children: [
              /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-featured-wp-badge", children: t("settings.wallpaper.featuredBadge") }),
              /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-featured-wp-title", children: t("settings.wallpaper.featuredFiatTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-featured-wp-desc", children: t("settings.wallpaper.featuredFiatDesc") })
            ] }),
            featuredFiatActive && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-wp-active-check", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(CheckBadgeIcon, {}) })
          ]
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
        "div",
        {
          className: "dsh-lp-preset-grid",
          role: "radiogroup",
          "aria-label": t("settings.tabCurated"),
          children: BACKGROUND_PRESETS.map((preset) => {
            const active = activeBg.mode === "preset" && activeBg.preset === preset;
            return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
              "button",
              {
                type: "button",
                role: "radio",
                "aria-checked": active,
                className: `dsh-lp-preset-card${active ? " is-active" : ""}`,
                onClick: () => {
                  applyBgPatch({ mode: "preset", preset });
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(PresetPreview, { preset, colorScheme: previewScheme }),
                  /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-preset-name", children: t(presetLabelKey(preset)) })
                ]
              },
              preset
            );
          })
        }
      )
    ] }),
    activeTab === "local" && /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-wp-tab-panel dsh-lp-wp-upload-block", role: "tabpanel", children: [
      effectiveMissing && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-inline-notice is-warn", role: "status", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: t("settings.wallpaper.missingNotice") }) }),
      errorMessage && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-inline-notice is-error", role: "alert", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: errorMessage }) }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-wp-lib-header", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-field-label", children: t("settings.wallpaper.libraryTitle") }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-wp-lib-quota", children: t("settings.wallpaper.libraryCount", {
          count: libraryItems.length,
          max: libraryMaxItems
        }) })
      ] }),
      libraryItems.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
        "div",
        {
          className: "dsh-lp-wp-lib-grid",
          role: "list",
          "aria-label": t("settings.wallpaper.libraryTitle"),
          children: libraryItems.map((item) => {
            const isSelected = activeBg.mode === "image" && activeBg.wallpaperId === item.id;
            const isDeleting = deletingId === item.id;
            const itemVer = libraryItemVersion(item);
            const thumbUrl = buildWallpaperUrl(itemVer, WALLPAPER_API_PATH, item.id);
            return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
              "div",
              {
                role: "listitem",
                className: `dsh-lp-wp-lib-card${isSelected ? " is-active" : ""}`,
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-wp-lib-select",
                      "aria-pressed": isSelected,
                      disabled: isDeleting,
                      onClick: () => {
                        setLocalMissing(false);
                        onWallpaperMissingChange?.(false);
                        applyBgPatch({
                          mode: "image",
                          wallpaperId: item.id,
                          imageVersion: itemVer
                        });
                      },
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
                          "div",
                          {
                            className: "dsh-lp-wp-lib-thumb",
                            style: { backgroundImage: `url("${thumbUrl}")` },
                            "aria-hidden": "true"
                          }
                        ),
                        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-wp-lib-name", title: item.name, children: item.name }),
                        isSelected && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-wp-active-check", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(CheckBadgeIcon, {}) })
                      ]
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-wp-lib-delete",
                      "aria-label": t("settings.wallpaper.deleteItemAria", { name: item.name }),
                      title: t("settings.wallpaper.deleteItemAria", { name: item.name }),
                      disabled: uploading || isDeleting,
                      onClick: (event) => {
                        event.stopPropagation();
                        void handleDeleteLibraryItem(item);
                      },
                      children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("svg", { viewBox: "0 0 14 14", width: "10", height: "10", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
                        "path",
                        {
                          d: "M3.5 3.5l7 7M10.5 3.5l-7 7",
                          stroke: "currentColor",
                          strokeWidth: "1.75",
                          strokeLinecap: "round"
                        }
                      ) })
                    }
                  )
                ]
              },
              item.id
            );
          })
        }
      ) : libraryLoaded && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-wp-lib-empty", children: t("settings.wallpaper.libraryEmpty") }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
        "div",
        {
          className: `dsh-lp-wp-dropzone${dragOver ? " is-drag-over" : ""}${isLibraryFull ? " is-disabled" : ""}`,
          onDragOver: (event) => {
            event.preventDefault();
            if (!isLibraryFull) setDragOver(true);
          },
          onDragLeave: () => {
            setDragOver(false);
          },
          onDrop: handleDrop,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
              "input",
              {
                ref: fileInputRef,
                type: "file",
                accept: WALLPAPER_ALLOWED_MIMES.join(","),
                hidden: true,
                onChange: handleFileChange
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-wp-dropzone-body", children: [
              /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-wp-dropzone-hint", children: uploading ? t("settings.wallpaper.uploading") : isLibraryFull ? t("settings.wallpaper.libraryFull", { max: libraryMaxItems }) : t("settings.wallpaper.dropHint") }),
              /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "dsh-lp-wp-dropzone-actions", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary",
                  disabled: uploading || deletingId !== null || isLibraryFull,
                  onClick: () => {
                    fileInputRef.current?.click();
                  },
                  children: t("settings.wallpaper.addToLibrary")
                }
              ) })
            ] })
          ]
        }
      )
    ] }),
    activeBg.mode === "image" && /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-wp-tuning", children: [
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-field-group", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-field-label", children: t("settings.wallpaper.fitLabel") }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
          "div",
          {
            className: "dsh-lp-fit-modes",
            role: "radiogroup",
            "aria-label": t("settings.wallpaper.fitLabel"),
            children: WALLPAPER_FIT_MODES.map((fit) => {
              const active = activeBg.imageFit === fit;
              return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
                "button",
                {
                  type: "button",
                  role: "radio",
                  "aria-checked": active,
                  className: `dsh-lp-fit-btn${active ? " is-active" : ""}`,
                  onClick: () => {
                    applyBgPatch({ imageFit: fit });
                  },
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(FitModeGlyph, { mode: fit }),
                    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: t(fitModeLabelKey(fit)) })
                  ]
                },
                fit
              );
            })
          }
        )
      ] }),
      showEdgeColor && /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-field-group", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("label", { className: "dsh-lp-field-label", htmlFor: colorId, children: t("settings.wallpaper.edgeColor") }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-edge-colors", children: [
          EDGE_COLOR_SWATCHES.map((hex) => {
            const active = activeBg.imageBgColor.toLowerCase() === hex;
            return /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
              "button",
              {
                type: "button",
                className: `dsh-lp-color-swatch${active ? " is-active" : ""}`,
                style: { backgroundColor: hex },
                "aria-label": hex,
                "aria-pressed": active,
                onClick: () => {
                  applyBgPatch({ imageBgColor: hex });
                }
              },
              hex
            );
          }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("label", { className: "dsh-lp-color-picker-wrap", children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
              "input",
              {
                id: colorId,
                type: "color",
                className: "dsh-lp-color-input",
                value: activeBg.imageBgColor,
                onChange: (event) => {
                  applyBgPatch({ imageBgColor: event.target.value });
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "dsh-lp-color-hex", children: activeBg.imageBgColor })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("label", { className: "dsh-lp-field-label", htmlFor: scrimId, children: t("settings.wallpaper.scrimOpacity") }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { className: "dsh-lp-slider-val", children: [
            scrimPercent,
            "%"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
          "input",
          {
            id: scrimId,
            type: "range",
            className: "dsh-lp-range",
            min: 0,
            max: 60,
            step: 1,
            value: scrimPercent,
            onChange: (event) => {
              const nextPct = Number(event.target.value);
              if (Number.isFinite(nextPct)) {
                applyBgPatch({ scrimOpacity: Math.round(nextPct) / 100 });
              }
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("label", { className: "dsh-lp-field-label", htmlFor: vignetteId, children: t("settings.wallpaper.vignetteOpacity") }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { className: "dsh-lp-slider-val", children: [
            vignettePercent,
            "%"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
          "input",
          {
            id: vignetteId,
            type: "range",
            className: "dsh-lp-range",
            min: 0,
            max: 60,
            step: 1,
            value: vignettePercent,
            onChange: (event) => {
              const nextPct = Number(event.target.value);
              if (Number.isFinite(nextPct)) {
                applyBgPatch({ vignetteOpacity: Math.round(nextPct) / 100 });
              }
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("label", { className: "dsh-lp-field-label", htmlFor: blurId, children: t("settings.wallpaper.blurPx") }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { className: "dsh-lp-slider-val", children: [
            blurPx,
            "px"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
          "input",
          {
            id: blurId,
            type: "range",
            className: "dsh-lp-range",
            min: 0,
            max: 16,
            step: 1,
            value: blurPx,
            onChange: (event) => {
              const nextPx = Number(event.target.value);
              if (Number.isFinite(nextPx)) {
                applyBgPatch({ blurPx: Math.round(nextPx) });
              }
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "dsh-lp-slider-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("label", { className: "dsh-lp-field-label", htmlFor: saturationId, children: t("settings.wallpaper.saturation") }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { className: "dsh-lp-slider-val", children: [
            saturationPercent,
            "%"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
          "input",
          {
            id: saturationId,
            type: "range",
            className: "dsh-lp-range",
            min: 80,
            max: 130,
            step: 1,
            value: saturationPercent,
            onChange: (event) => {
              const nextPct = Number(event.target.value);
              if (Number.isFinite(nextPct)) {
                applyBgPatch({ saturation: Math.round(nextPct) / 100 });
              }
            }
          }
        )
      ] })
    ] })
  ] });
}

// src/client/settings/DesktopManagerModal.tsx
var import_react26 = require("react");
var import_jsx_runtime20 = require("react/jsx-runtime");
var DISABLED_NOTICE_MS = 3200;
function categoryLabelKey(category) {
  switch (category) {
    case "A":
      return "manager.categoryA";
    case "B":
      return "manager.categoryB";
    case "C":
      return "manager.categoryC";
  }
}
function sortEnabledFirst(list) {
  return [...list].sort((a, b) => {
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
    return 0;
  });
}
function monogramOf(title) {
  const clean = title.trim();
  if (clean.length === 0) return "?";
  return Array.from(clean)[0]?.toUpperCase() ?? "?";
}
function AppMiniAvatar({ app }) {
  const [imgFailed, setImgFailed] = (0, import_react26.useState)(false);
  if (app.iconUrl && !imgFailed) {
    return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-manager-avatar", children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
      "img",
      {
        src: app.iconUrl,
        alt: "",
        onError: () => {
          setImgFailed(true);
        }
      }
    ) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-manager-avatar is-monogram", "aria-hidden": "true", children: monogramOf(app.title) });
}
function DesktopManagerModal({
  open,
  onClose,
  apps,
  visibility,
  autoAlign,
  onSetAppsVisible,
  onSetAutoAlign,
  onResetLayout,
  colorScheme = "dark",
  glassStyle = "balanced",
  t
}) {
  const [activeTab, setActiveTab] = (0, import_react26.useState)("system");
  const [confirmingReset, setConfirmingReset] = (0, import_react26.useState)(false);
  const [disabledNotice, setDisabledNotice] = (0, import_react26.useState)(null);
  const noticeTimerRef = (0, import_react26.useRef)(null);
  const modalRef = (0, import_react26.useRef)(null);
  useFocusTrap(open, modalRef);
  const clearDisabledNotice = (0, import_react26.useCallback)(() => {
    if (noticeTimerRef.current !== null) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setDisabledNotice(null);
  }, []);
  const showDisabledPluginNotice = (0, import_react26.useCallback)(() => {
    if (noticeTimerRef.current !== null) {
      clearTimeout(noticeTimerRef.current);
    }
    setDisabledNotice(t("manager.disabledPluginNotice"));
    noticeTimerRef.current = setTimeout(() => {
      noticeTimerRef.current = null;
      setDisabledNotice(null);
    }, DISABLED_NOTICE_MS);
  }, [t]);
  (0, import_react26.useEffect)(() => {
    if (!open) {
      setConfirmingReset(false);
      clearDisabledNotice();
      return void 0;
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (confirmingReset) {
          setConfirmingReset(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, confirmingReset, onClose, clearDisabledNotice]);
  (0, import_react26.useEffect)(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, []);
  const systemApps = (0, import_react26.useMemo)(
    () => sortEnabledFirst(apps.filter((app) => app.source === "system")),
    [apps]
  );
  const marketplaceApps = (0, import_react26.useMemo)(
    () => sortEnabledFirst(apps.filter((app) => app.source === "marketplace")),
    [apps]
  );
  const currentApps = activeTab === "system" ? systemApps : marketplaceApps;
  const enabledApps = (0, import_react26.useMemo)(
    () => currentApps.filter((app) => app.enabled),
    [currentApps]
  );
  const shownCount = (0, import_react26.useMemo)(
    () => enabledApps.reduce((count, app) => count + (isAppVisible(app, visibility) ? 1 : 0), 0),
    [enabledApps, visibility]
  );
  const allShown = enabledApps.length > 0 && shownCount === enabledApps.length;
  if (!open) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(
    "div",
    {
      className: "dsh-lp-modal-backdrop",
      role: "presentation",
      "data-color-scheme": colorScheme,
      "data-glass-style": glassStyle,
      onClick: onClose,
      children: [
        disabledNotice !== null && /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(
          "div",
          {
            className: "dsh-lp-manager-toast",
            role: "status",
            "aria-live": "polite",
            onClick: (event) => {
              event.stopPropagation();
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-manager-toast-text", children: disabledNotice }),
              /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-toast-dismiss",
                  "aria-label": t("toast.dismiss"),
                  onClick: clearDisabledNotice,
                  children: "\xD7"
                }
              )
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(
          "div",
          {
            ref: modalRef,
            className: "dsh-lp-modal dsh-lp-manager-modal",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": t("manager.title"),
            onClick: (event) => {
              event.stopPropagation();
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("header", { className: "dsh-lp-modal-header", children: [
                /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-drawer-title-group", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("h2", { className: "dsh-lp-drawer-title", children: t("manager.title") }),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("p", { className: "dsh-lp-drawer-subtitle", children: t("manager.subtitle") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "dsh-lp-icon-close-btn",
                    "aria-label": t("settings.close"),
                    onClick: onClose,
                    children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("svg", { viewBox: "0 0 16 16", width: "14", height: "14", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                      "path",
                      {
                        d: "M4 4l8 8M12 4l-8 8",
                        stroke: "currentColor",
                        strokeWidth: "1.6",
                        strokeLinecap: "round"
                      }
                    ) })
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-body", children: [
                /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-segmented", role: "tablist", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                    "button",
                    {
                      type: "button",
                      role: "tab",
                      "aria-selected": activeTab === "system",
                      className: `dsh-lp-segmented-btn${activeTab === "system" ? " is-active" : ""}`,
                      onClick: () => {
                        setActiveTab("system");
                      },
                      children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { children: t("manager.systemTab") })
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                    "button",
                    {
                      type: "button",
                      role: "tab",
                      "aria-selected": activeTab === "marketplace",
                      className: `dsh-lp-segmented-btn${activeTab === "marketplace" ? " is-active" : ""}`,
                      onClick: () => {
                        setActiveTab("marketplace");
                      },
                      children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { children: t("manager.marketplaceTab") })
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-panel", role: "tabpanel", children: currentApps.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-empty", children: activeTab === "system" ? t("manager.systemEmpty") : t("manager.marketplaceEmpty") }) : /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(import_jsx_runtime20.Fragment, { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-show-all", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-show-all-copy", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-show-all-title", children: t("manager.showAllOnDesktop") }),
                      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-show-all-meta", children: t("manager.shownCount", {
                        shown: shownCount,
                        total: enabledApps.length
                      }) })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                      "button",
                      {
                        type: "button",
                        role: "switch",
                        "aria-checked": allShown,
                        "aria-label": t("manager.showAllOnDesktop"),
                        className: `dsh-lp-switch${allShown ? " is-on" : ""}${enabledApps.length === 0 ? " is-disabled" : ""}`,
                        onClick: () => {
                          if (enabledApps.length === 0) {
                            showDisabledPluginNotice();
                            return;
                          }
                          onSetAppsVisible(enabledApps, !allShown);
                        },
                        children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-switch-thumb" })
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-divider", role: "separator" }),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-list", children: currentApps.map((app) => {
                    const isDisabled = !app.enabled;
                    const shown = !isDisabled && isAppVisible(app, visibility);
                    return /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(
                      "div",
                      {
                        className: `dsh-lp-manager-row${isDisabled ? " is-disabled" : ""}`,
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(AppMiniAvatar, { app }),
                          /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-row-info", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-row-title", children: app.title }),
                            /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-row-meta", children: [
                              isDisabled && /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-cat-badge is-disabled", children: t("manager.disabledBadge") }),
                              /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-cat-badge", children: t(categoryLabelKey(app.category)) }),
                              /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { children: app.description ?? app.packageName ?? app.itemId })
                            ] })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                            "button",
                            {
                              type: "button",
                              role: "switch",
                              "aria-checked": shown,
                              "aria-disabled": isDisabled || void 0,
                              "aria-label": `${t("manager.showOnDesktop")}: ${app.title}`,
                              className: `dsh-lp-switch${shown ? " is-on" : ""}${isDisabled ? " is-disabled" : ""}`,
                              onClick: () => {
                                if (isDisabled) {
                                  showDisabledPluginNotice();
                                  return;
                                }
                                onSetAppsVisible([app], !shown);
                              },
                              children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-switch-thumb" })
                            }
                          )
                        ]
                      },
                      app.itemId
                    );
                  }) })
                ] }) }),
                /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("section", { className: "dsh-lp-manager-reset", children: !confirmingReset ? /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(import_jsx_runtime20.Fragment, { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-reset-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-reset-copy", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-reset-title", children: t("manager.compactSectionTitle") }),
                      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-reset-desc", children: t("manager.compactSectionDesc") })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                      "button",
                      {
                        type: "button",
                        role: "switch",
                        "aria-checked": autoAlign,
                        "aria-label": t("manager.compactSectionTitle"),
                        className: `dsh-lp-switch${autoAlign ? " is-on" : ""}`,
                        onClick: () => {
                          onSetAutoAlign(!autoAlign);
                        },
                        children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dsh-lp-switch-thumb" })
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-reset-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-reset-copy", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-reset-title", children: t("manager.resetSectionTitle") }),
                      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-reset-desc", children: t("manager.resetSectionDesc") })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "dsh-lp-pill-btn dsh-lp-pill-btn--danger",
                        onClick: () => {
                          setConfirmingReset(true);
                        },
                        children: t("manager.resetButton")
                      }
                    )
                  ] })
                ] }) : /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-confirm", role: "alert", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-reset-title", children: t("manager.resetConfirmTitle") }),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "dsh-lp-manager-reset-desc", children: t("manager.resetConfirmBody") }),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "dsh-lp-manager-confirm-actions", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
                        onClick: () => {
                          setConfirmingReset(false);
                        },
                        children: t("manager.cancel")
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "dsh-lp-pill-btn dsh-lp-pill-btn--danger-solid",
                        onClick: () => {
                          setConfirmingReset(false);
                          onResetLayout();
                          onClose();
                        },
                        children: t("manager.resetConfirmAction")
                      }
                    )
                  ] })
                ] }) })
              ] })
            ]
          }
        )
      ]
    }
  );
}

// src/client/settings/SettingsSection.tsx
var import_react27 = require("react");
var import_jsx_runtime21 = require("react/jsx-runtime");
var SHOW_PROFILE_BACKUP_UI = false;
function readLiveWallpaperAccent(propAccent) {
  if (typeof propAccent === "string" && propAccent.trim().length > 0) {
    return propAccent.trim();
  }
  if (typeof document === "undefined" || typeof window === "undefined") return null;
  const root = document.querySelector(".dsh-lp-root");
  if (!root) return null;
  const cssVal = window.getComputedStyle(root).getPropertyValue("--lp-wallpaper-accent").trim();
  return cssVal.length > 0 ? cssVal : null;
}
function glassStyleLabelKeys(preset) {
  switch (preset) {
    case "crystal":
      return {
        main: "settings.glassStyle.crystal",
        sub: "settings.glassStyle.crystalSub"
      };
    case "high-contrast":
      return {
        main: "settings.glassStyle.highContrast",
        sub: "settings.glassStyle.highContrastSub"
      };
    case "balanced":
    default:
      return {
        main: "settings.glassStyle.balanced",
        sub: "settings.glassStyle.balancedSub"
      };
  }
}
function profileImportErrorKey(code) {
  switch (code) {
    case "empty":
      return "settings.backupImportError.empty";
    case "invalid_json":
      return "settings.backupImportError.invalidJson";
    case "not_object":
      return "settings.backupImportError.notObject";
    case "unsupported_schema":
      return "settings.backupImportError.unsupportedSchema";
    case "unsupported_version":
      return "settings.backupImportError.unsupportedVersion";
    case "missing_sections":
      return "settings.backupImportError.missingSections";
  }
}
function buildExportFilename() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `mydesktop-profile-${y}${m}${d}.json`;
}
function IconStyleMiniPreview({
  stylePreset,
  tintHue
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
    "span",
    {
      className: `dsh-lp-style-preview is-${stylePreset}`,
      style: { "--lp-preview-hue": String(tintHue) },
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-style-preview-tile is-a", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("svg", { viewBox: "0 0 16 16", width: "12", height: "12", fill: "none", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
          "path",
          {
            d: "M8 2.5l1.3 3.5L12.8 7.3 9.3 8.6 8 12.1 6.7 8.6 3.2 7.3l3.5-1.3L8 2.5z",
            stroke: "currentColor",
            strokeWidth: "1.4",
            strokeLinejoin: "round"
          }
        ) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-style-preview-tile is-b", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("svg", { viewBox: "0 0 16 16", width: "12", height: "12", fill: "none", children: [
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "8", cy: "8", r: "4.5", stroke: "currentColor", strokeWidth: "1.4" }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("path", { d: "M8 5.2v2.8l2 1.2", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" })
        ] }) })
      ]
    }
  );
}
function SettingsSection({
  mode = "page",
  openOnStartup,
  onSetOpenOnStartup,
  maxColumns,
  onSetMaxColumns,
  background,
  preferences,
  wallpaperAccent,
  wallpaperMissing = false,
  onUpdateBackground,
  onUpdatePreferences,
  onSetWallpaperPairEnabled,
  onUpdatePairedBackground,
  onWallpaperMissingChange,
  onOpenDesktopManager,
  onResetLayout,
  onExportProfile,
  onImportProfile,
  shortcuts,
  displacedShortcuts,
  onSaveDisplacedShortcuts,
  onNotify,
  getLayout,
  onClose,
  colorScheme = "dark",
  t
}) {
  const isDrawer = mode === "drawer";
  const iconStyle = preferences?.appearance.iconStyle ?? "default";
  const iconTintHue = sanitizeIconTintHue(
    preferences?.appearance.iconTintHue ?? DEFAULT_ICON_TINT_HUE
  );
  const isLargeMode = preferences?.appearance.iconSize === "large";
  const glassStyle = preferences?.appearance.glassStyle ?? "balanced";
  const autoHideToolbar = preferences?.appearance.autoHideToolbar ?? false;
  const showDock = preferences?.dock.showDock ?? true;
  const showSpotlight = preferences?.dock.showSpotlight ?? true;
  const hostIntegration = preferences?.hostIntegration ?? {
    simplifySidebar: true,
    autoCollapseSidebar: true,
    showLeadingHomeButton: true
  };
  const [confirmingReset, setConfirmingReset] = (0, import_react27.useState)(false);
  const [backupNotice, setBackupNotice] = (0, import_react27.useState)(null);
  const importInputRef = (0, import_react27.useRef)(null);
  const handleOpenMyDesktop = () => {
    getLayout?.()?.selectPanel(MY_DESKTOP_PANEL_ID);
    onClose?.();
  };
  const handleSetIconStyle = (nextStyle) => {
    if (!onUpdatePreferences) return;
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        iconStyle: nextStyle
      }
    }));
  };
  const handleSetIconTintHue = (nextHue) => {
    if (!onUpdatePreferences) return;
    const normalized = sanitizeIconTintHue(nextHue);
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        iconStyle: "tinted",
        iconTintHue: normalized
      }
    }));
  };
  const handleSampleWallpaperAccent = () => {
    const accentHex = readLiveWallpaperAccent(wallpaperAccent);
    const sampledHue = hexToHue(accentHex);
    if (sampledHue === null) {
      onNotify?.(t("settings.iconTintSampleUnavailable"), "info");
      return;
    }
    handleSetIconTintHue(sampledHue);
  };
  const handleSetLargeMode = (large) => {
    if (!onUpdatePreferences) return;
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        iconSize: large ? "large" : "standard"
      }
    }));
  };
  const handleSetGlassStyle = (nextGlass) => {
    if (!onUpdatePreferences) return;
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        glassStyle: nextGlass
      }
    }));
  };
  const handleToggleAutoHideToolbar = () => {
    if (!onUpdatePreferences) return;
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        autoHideToolbar: !cur.appearance.autoHideToolbar
      }
    }));
  };
  const handleToggleDock = () => {
    if (!onUpdatePreferences) return;
    onUpdatePreferences((cur) => ({
      ...cur,
      dock: {
        ...cur.dock,
        showDock: !cur.dock.showDock
      }
    }));
  };
  const handleToggleSpotlight = () => {
    if (!onUpdatePreferences) return;
    onUpdatePreferences((cur) => ({
      ...cur,
      dock: {
        ...cur.dock,
        showSpotlight: !cur.dock.showSpotlight
      }
    }));
  };
  const handleToggleHostIntegration = (key) => {
    if (!onUpdatePreferences) return;
    onUpdatePreferences((cur) => ({
      ...cur,
      hostIntegration: {
        ...cur.hostIntegration,
        [key]: !cur.hostIntegration[key]
      }
    }));
  };
  const handleExportProfile = () => {
    if (!onExportProfile) return;
    const json = onExportProfile();
    if (typeof document !== "undefined" && typeof URL !== "undefined") {
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = buildExportFilename();
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1e3);
    }
    const msg = t("settings.backupExportSuccess");
    setBackupNotice({ tone: "success", text: msg });
    onNotify?.(msg, "success");
  };
  const handleImportFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onImportProfile) return;
    void file.text().then((content) => {
      const result = onImportProfile(content);
      if (!result.ok) {
        const errText = t(profileImportErrorKey(result.error));
        setBackupNotice({ tone: "error", text: errText });
        onNotify?.(errText, "error");
        return;
      }
      const okText = t("settings.backupImportSuccess");
      setBackupNotice({ tone: "success", text: okText });
      onNotify?.(okText, "success");
    }).catch(() => {
      const errText = t("settings.backupImportError.readFailed");
      setBackupNotice({ tone: "error", text: errText });
      onNotify?.(errText, "error");
    });
  };
  const densityLabelKey = (colsOption) => {
    if (colsOption === 5) return "settings.maxColumns.5";
    if (colsOption === 8) return "settings.maxColumns.8";
    return "settings.maxColumns.6";
  };
  const liveAccentHex = readLiveWallpaperAccent(wallpaperAccent);
  return /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
    "div",
    {
      className: `dsh-lp-settings${isDrawer ? " is-drawer" : " is-page"}`,
      "data-color-scheme": colorScheme,
      "data-glass-style": glassStyle,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("header", { className: "dsh-lp-settings-header", children: [
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-drawer-title-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h2", { className: "dsh-lp-settings-title", children: isDrawer ? t("settings.drawerTitle") : t("settings.title") }),
            !isDrawer && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { className: "dsh-lp-settings-subtitle", children: t("settings.subtitle") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-header-actions", children: [
            !isDrawer && getLayout && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
              "button",
              {
                type: "button",
                className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
                onClick: handleOpenMyDesktop,
                children: t("shortcut.commandLabel")
              }
            ),
            isDrawer && onClose && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
              "button",
              {
                type: "button",
                className: "dsh-lp-icon-close-btn",
                "aria-label": t("settings.close"),
                onClick: onClose,
                children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("svg", { viewBox: "0 0 16 16", width: "14", height: "14", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "path",
                  {
                    d: "M4 4l8 8M12 4l-8 8",
                    stroke: "currentColor",
                    strokeWidth: "1.6",
                    strokeLinecap: "round"
                  }
                ) })
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-body", children: [
          onUpdatePreferences && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.iconStyleTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-card dsh-lp-appearance-card", children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-copy", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.iconStyleDesc") }) }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                "div",
                {
                  className: "dsh-lp-icon-style-grid",
                  role: "radiogroup",
                  "aria-label": t("settings.iconStyleTitle"),
                  children: ICON_STYLE_PRESETS.map((preset) => {
                    const active = iconStyle === preset;
                    return /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
                      "button",
                      {
                        type: "button",
                        role: "radio",
                        "aria-checked": active,
                        className: `dsh-lp-icon-style-card${active ? " is-active" : ""}`,
                        onClick: () => {
                          handleSetIconStyle(preset);
                        },
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(IconStyleMiniPreview, { stylePreset: preset, tintHue: iconTintHue }),
                          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-icon-style-name", children: t(`settings.iconStyle.${preset}`) }),
                          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-icon-style-sub", children: t(`settings.iconStyle.${preset}Sub`) })
                        ]
                      },
                      preset
                    );
                  })
                }
              ),
              iconStyle === "tinted" && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-tint-panel", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-tint-header", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("span", { className: "dsh-lp-tint-label", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                      "span",
                      {
                        className: "dsh-lp-tint-dot",
                        style: { background: `hsl(${iconTintHue} 82% 62%)` },
                        "aria-hidden": "true"
                      }
                    ),
                    t("settings.iconTintHue"),
                    /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("span", { className: "dsh-lp-tint-deg", children: [
                      iconTintHue,
                      "\xB0"
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle dsh-lp-sample-accent-btn",
                      onClick: handleSampleWallpaperAccent,
                      children: [
                        liveAccentHex && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                          "span",
                          {
                            className: "dsh-lp-sample-accent-dot",
                            style: { background: liveAccentHex },
                            "aria-hidden": "true"
                          }
                        ),
                        t("settings.iconTintSampleWallpaper")
                      ]
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "input",
                  {
                    type: "range",
                    min: 0,
                    max: 360,
                    step: 1,
                    value: iconTintHue,
                    "aria-label": t("settings.iconTintHue"),
                    className: "dsh-lp-hue-slider",
                    onChange: (event) => {
                      handleSetIconTintHue(Number(event.target.value));
                    }
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-appearance-divider" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-appearance-subblock", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.iconModeTitle") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.iconModeDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
                  "div",
                  {
                    className: "dsh-lp-segmented",
                    role: "radiogroup",
                    "aria-label": t("settings.iconModeTitle"),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                        "button",
                        {
                          type: "button",
                          role: "radio",
                          "aria-checked": !isLargeMode,
                          className: `dsh-lp-segmented-btn${!isLargeMode ? " is-active" : ""}`,
                          onClick: () => {
                            handleSetLargeMode(false);
                          },
                          children: t("settings.iconMode.standard")
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                        "button",
                        {
                          type: "button",
                          role: "radio",
                          "aria-checked": isLargeMode,
                          className: `dsh-lp-segmented-btn${isLargeMode ? " is-active" : ""}`,
                          onClick: () => {
                            handleSetLargeMode(true);
                          },
                          children: t("settings.iconMode.large")
                        }
                      )
                    ]
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-appearance-divider" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-appearance-subblock", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.glassStyleTitle") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.glassStyleDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "div",
                  {
                    className: "dsh-lp-segmented",
                    role: "radiogroup",
                    "aria-label": t("settings.glassStyleTitle"),
                    children: GLASS_STYLE_PRESETS.map((preset) => {
                      const active = glassStyle === preset;
                      const keys = glassStyleLabelKeys(preset);
                      return /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
                        "button",
                        {
                          type: "button",
                          role: "radio",
                          "aria-checked": active,
                          className: `dsh-lp-segmented-btn dsh-lp-segmented-btn--stacked${active ? " is-active" : ""}`,
                          onClick: () => {
                            handleSetGlassStyle(preset);
                          },
                          children: [
                            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-segmented-main", children: t(keys.main) }),
                            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-segmented-sub", children: t(keys.sub) })
                          ]
                        },
                        preset
                      );
                    })
                  }
                )
              ] })
            ] })
          ] }),
          onUpdatePreferences && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.elementsTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-card dsh-lp-toggle-stack", children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.showDock") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.showDockDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    role: "switch",
                    "aria-checked": showDock,
                    "aria-label": t("settings.showDock"),
                    className: `dsh-lp-switch${showDock ? " is-on" : ""}`,
                    onClick: handleToggleDock,
                    children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-switch-thumb" })
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-stack-divider" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.showSpotlight") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.showSpotlightDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    role: "switch",
                    "aria-checked": showSpotlight,
                    "aria-label": t("settings.showSpotlight"),
                    className: `dsh-lp-switch${showSpotlight ? " is-on" : ""}`,
                    onClick: handleToggleSpotlight,
                    children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-switch-thumb" })
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-stack-divider" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.autoHideToolbar") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.autoHideToolbarDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    role: "switch",
                    "aria-checked": autoHideToolbar,
                    "aria-label": t("settings.autoHideToolbar"),
                    className: `dsh-lp-switch${autoHideToolbar ? " is-on" : ""}`,
                    onClick: handleToggleAutoHideToolbar,
                    children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-switch-thumb" })
                  }
                )
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.layoutTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-card", style: { display: "flex", flexDirection: "column", gap: 12 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.maxColumns") }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.maxColumnsDesc") })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                "div",
                {
                  className: "dsh-lp-segmented",
                  role: "radiogroup",
                  "aria-label": t("settings.maxColumns"),
                  children: MAX_GRID_COLUMNS_OPTIONS.map((colsOption) => {
                    const active = maxColumns === colsOption;
                    return /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                      "button",
                      {
                        type: "button",
                        role: "radio",
                        "aria-checked": active,
                        className: `dsh-lp-segmented-btn${active ? " is-active" : ""}`,
                        onClick: () => {
                          onSetMaxColumns(colsOption);
                        },
                        children: t(densityLabelKey(colsOption))
                      },
                      colsOption
                    );
                  })
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.backgroundTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-settings-card", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
              WallpaperControls,
              {
                background,
                preferences,
                wallpaperMissing,
                onUpdateBackground,
                onSetWallpaperPairEnabled,
                onUpdatePairedBackground,
                onWallpaperMissingChange,
                colorScheme,
                t
              }
            ) })
          ] }),
          onUpdatePreferences && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.hostTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-card dsh-lp-toggle-stack", children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.hostDesc") }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-stack-divider" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.host.simplifySidebar") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.host.simplifySidebarDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    role: "switch",
                    "aria-checked": hostIntegration.simplifySidebar,
                    "aria-label": t("settings.host.simplifySidebar"),
                    className: `dsh-lp-switch${hostIntegration.simplifySidebar ? " is-on" : ""}`,
                    onClick: () => {
                      handleToggleHostIntegration("simplifySidebar");
                    },
                    children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-switch-thumb" })
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-stack-divider" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.host.autoCollapseSidebar") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.host.autoCollapseSidebarDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    role: "switch",
                    "aria-checked": hostIntegration.autoCollapseSidebar,
                    "aria-label": t("settings.host.autoCollapseSidebar"),
                    className: `dsh-lp-switch${hostIntegration.autoCollapseSidebar ? " is-on" : ""}`,
                    onClick: () => {
                      handleToggleHostIntegration("autoCollapseSidebar");
                    },
                    children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-switch-thumb" })
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-stack-divider" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.host.showLeadingHomeButton") }),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.host.showLeadingHomeButtonDesc") })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    role: "switch",
                    "aria-checked": hostIntegration.showLeadingHomeButton,
                    "aria-label": t("settings.host.showLeadingHomeButton"),
                    className: `dsh-lp-switch${hostIntegration.showLeadingHomeButton ? " is-on" : ""}`,
                    onClick: () => {
                      handleToggleHostIntegration("showLeadingHomeButton");
                    },
                    children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-switch-thumb" })
                  }
                )
              ] })
            ] })
          ] }),
          (onOpenDesktopManager || onResetLayout) && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.manageTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-card dsh-lp-toggle-stack", children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.manageDesc") }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-actions-row", children: [
                onOpenDesktopManager && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
                    onClick: onOpenDesktopManager,
                    children: t("settings.manageAppsButton")
                  }
                ),
                onResetLayout && !confirmingReset && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "dsh-lp-pill-btn dsh-lp-pill-btn--danger",
                    onClick: () => {
                      setConfirmingReset(true);
                    },
                    children: t("settings.resetLayoutButton")
                  }
                )
              ] }),
              onResetLayout && confirmingReset && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-reset-confirm", role: "alert", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("manager.resetConfirmTitle") }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("manager.resetConfirmBody") }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-reset-confirm-actions", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
                      onClick: () => {
                        setConfirmingReset(false);
                      },
                      children: t("manager.cancel")
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-pill-btn dsh-lp-pill-btn--danger-solid",
                      onClick: () => {
                        setConfirmingReset(false);
                        onResetLayout();
                      },
                      children: t("manager.resetConfirmAction")
                    }
                  )
                ] })
              ] })
            ] })
          ] }),
          SHOW_PROFILE_BACKUP_UI && (onExportProfile || onImportProfile) && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.backupTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-card dsh-lp-toggle-stack", children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.backupDesc") }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-actions-row", children: [
                onExportProfile && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "dsh-lp-pill-btn dsh-lp-pill-btn--subtle",
                    onClick: handleExportProfile,
                    children: t("settings.backupExport")
                  }
                ),
                onImportProfile && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(import_jsx_runtime21.Fragment, { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "dsh-lp-pill-btn dsh-lp-pill-btn--primary",
                      onClick: () => {
                        importInputRef.current?.click();
                      },
                      children: t("settings.backupImport")
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                    "input",
                    {
                      ref: importInputRef,
                      type: "file",
                      accept: ".json,application/json",
                      className: "dsh-lp-sr-only",
                      "aria-label": t("settings.backupImport"),
                      onChange: handleImportFileChange
                    }
                  )
                ] })
              ] }),
              backupNotice && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                "div",
                {
                  className: `dsh-lp-inline-notice ${backupNotice.tone === "error" ? "is-error" : "is-success"}`,
                  role: backupNotice.tone === "error" ? "alert" : "status",
                  children: backupNotice.text
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("settings.startupTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-settings-card dsh-lp-toggle-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "dsh-lp-toggle-copy", children: [
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-title", children: t("settings.openOnStartup") }),
                /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-toggle-desc", children: t("settings.openOnStartupDesc") })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
                "button",
                {
                  type: "button",
                  role: "switch",
                  "aria-checked": openOnStartup,
                  "aria-label": t("settings.openOnStartup"),
                  className: `dsh-lp-switch${openOnStartup ? " is-on" : ""}`,
                  onClick: () => {
                    onSetOpenOnStartup(!openOnStartup);
                  },
                  children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dsh-lp-switch-thumb" })
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "dsh-lp-settings-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h3", { className: "dsh-lp-settings-group-title", children: t("shortcut.sectionTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dsh-lp-settings-card", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
              ShortcutRecorder,
              {
                shortcuts,
                displacedShortcuts,
                onSaveDisplacedShortcuts,
                onNotify,
                colorScheme,
                t
              }
            ) })
          ] })
        ] })
      ]
    }
  );
}
function SettingsDrawer({
  open,
  onClose,
  colorScheme = "dark",
  t,
  ...rest
}) {
  const drawerRef = (0, import_react27.useRef)(null);
  const glassStyle = rest.preferences?.appearance.glassStyle ?? "balanced";
  useFocusTrap(open, drawerRef);
  (0, import_react27.useEffect)(() => {
    if (!open) return void 0;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[data-shortcut-modal="shortcut-edit"], .dsh-lp-conflict-modal')) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown, false);
    return () => {
      document.removeEventListener("keydown", onKeyDown, false);
    };
  }, [open, onClose]);
  if (!open) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
    "div",
    {
      className: "dsh-lp-drawer-backdrop",
      role: "presentation",
      "data-color-scheme": colorScheme,
      "data-glass-style": glassStyle,
      onClick: onClose,
      children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
        "aside",
        {
          ref: drawerRef,
          className: "dsh-lp-drawer dsh-lp-settings-drawer",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": t("settings.drawerTitle"),
          onClick: (event) => {
            event.stopPropagation();
          },
          children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
            SettingsSection,
            {
              ...rest,
              mode: "drawer",
              colorScheme,
              onClose,
              t
            }
          )
        }
      )
    }
  );
}

// src/client/index.tsx
var import_jsx_runtime22 = require("react/jsx-runtime");
var STARTUP_GUARD_SESSION_KEY = "dsh.my-desktop.startup.triggered.v1";
var inject = ["slots", "locale", "configForms", "layout", "theme"];
function createReactiveShortcutsHandle(initial) {
  let current = initial;
  const listeners = /* @__PURE__ */ new Set();
  return {
    getSnapshot: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (next) => {
      if (current === next) return;
      current = next;
      for (const listener of [...listeners]) {
        listener();
      }
    }
  };
}
function useReactiveShortcuts(handle) {
  const subscribe = (0, import_react28.useCallback)((listener) => handle.subscribe(listener), [handle]);
  const getSnapshot = (0, import_react28.useCallback)(() => handle.getSnapshot(), [handle]);
  return (0, import_react28.useSyncExternalStore)(subscribe, getSnapshot, getSnapshot);
}
function MyDesktopSettingsNavIcon({
  size = 16,
  active = false
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 20 20",
      fill: "none",
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
          "rect",
          {
            x: "2.25",
            y: "2.25",
            width: "6.5",
            height: "6.5",
            rx: "2",
            fill: active ? "currentColor" : "none",
            stroke: "currentColor",
            strokeWidth: "1.5"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
          "rect",
          {
            x: "11.25",
            y: "2.25",
            width: "6.5",
            height: "6.5",
            rx: "2",
            fill: active ? "currentColor" : "none",
            stroke: "currentColor",
            strokeWidth: "1.5"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
          "rect",
          {
            x: "2.25",
            y: "11.25",
            width: "6.5",
            height: "6.5",
            rx: "2",
            fill: active ? "currentColor" : "none",
            stroke: "currentColor",
            strokeWidth: "1.5"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
          "rect",
          {
            x: "11.25",
            y: "11.25",
            width: "6.5",
            height: "6.5",
            rx: "2",
            fill: active ? "currentColor" : "none",
            stroke: "currentColor",
            strokeWidth: "1.5"
          }
        )
      ]
    }
  );
}
function SettingsDrawerBridge({
  store,
  shortcutsHandle,
  open,
  onClose,
  colorScheme,
  wallpaperAccent,
  onOpenDesktopManager,
  onResetLayout,
  onNotify,
  getLayout,
  t
}) {
  const state = useMyDesktopStore(store);
  const shortcuts = useReactiveShortcuts(shortcutsHandle);
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
    SettingsDrawer,
    {
      open,
      onClose,
      colorScheme,
      openOnStartup: state.openOnStartup,
      onSetOpenOnStartup: (value) => {
        store.setOpenOnStartup(value);
      },
      maxColumns: state.maxColumns,
      onSetMaxColumns: (value) => {
        store.setMaxColumns(value);
      },
      background: state.background,
      preferences: state.preferences,
      wallpaperAccent,
      wallpaperMissing: state.wallpaperMissing,
      onUpdateBackground: (patch) => {
        store.updateBackground(patch);
      },
      onUpdatePreferences: (updater) => {
        store.updatePreferences(updater);
      },
      onSetWallpaperPairEnabled: (enabled) => {
        store.setWallpaperPairEnabled(enabled);
      },
      onUpdatePairedBackground: (scheme, patch) => {
        store.updatePairedBackground(scheme, patch);
      },
      onWallpaperMissingChange: (missing) => {
        store.setWallpaperMissing(missing);
      },
      onOpenDesktopManager,
      onResetLayout,
      onExportProfile: () => store.exportProfileJson(),
      onImportProfile: (rawJson) => store.importProfile(rawJson),
      shortcuts,
      displacedShortcuts: state.displacedShortcuts,
      onSaveDisplacedShortcuts: (records) => {
        store.setDisplacedShortcuts(records);
      },
      onNotify,
      getLayout,
      t
    }
  );
}
function DesktopManagerBridge({
  store,
  open,
  onClose,
  discoveredApps,
  colorScheme,
  glassStyle,
  t
}) {
  const state = useMyDesktopStore(store);
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
    DesktopManagerModal,
    {
      open,
      onClose,
      apps: discoveredApps,
      visibility: state.visibility,
      autoAlign: state.autoAlign,
      onSetAppsVisible: (targetApps, shown) => {
        store.setAppsVisible(targetApps, shown);
      },
      onSetAutoAlign: (enabled) => {
        store.setAutoAlign(enabled);
      },
      onResetLayout: () => {
        store.resetLayout(discoveredApps);
        store.showToast({
          text: t("toast.layoutReset"),
          tone: "success"
        });
        onClose();
      },
      colorScheme,
      glassStyle,
      t
    }
  );
}
function MyDesktopMainBridge({
  ctx,
  store,
  widgetRegistry,
  pluginManagerBridge,
  shortcutsHandle,
  onRegisterSpotlightOpener,
  ...slotProps
}) {
  const { t } = useMyDesktopLocale(ctx.locale, slotProps.t);
  const getSessions = (0, import_react28.useCallback)(() => ctx.get("sessions"), [ctx]);
  const getWorkspaces = (0, import_react28.useCallback)(() => ctx.get("workspaces"), [ctx]);
  const getUiWorkspace = (0, import_react28.useCallback)(() => ctx.get("uiWorkspace"), [ctx]);
  const getLayout = (0, import_react28.useCallback)(() => ctx.get("layout") ?? ctx.layout, [ctx]);
  const getPluginNavigation = (0, import_react28.useCallback)(() => ctx.get("pluginNavigation"), [ctx]);
  const expandSpotlightRef = (0, import_react28.useRef)(null);
  const [pendingPrompt, setPendingPrompt] = (0, import_react28.useState)(null);
  const handlePendingPromptConsumed = (0, import_react28.useCallback)(() => {
    setPendingPrompt(null);
  }, []);
  (0, import_react28.useEffect)(() => {
    onRegisterSpotlightOpener((options) => {
      if (options?.promptText) {
        setPendingPrompt(options.promptText);
      }
      expandSpotlightRef.current?.(true);
    });
    return () => {
      onRegisterSpotlightOpener(null);
    };
  }, [onRegisterSpotlightOpener]);
  const standardProps = (0, import_react28.useMemo)(
    () => ({
      ...slotProps.useTheme ? { useTheme: slotProps.useTheme } : {},
      ...slotProps.useSessions ? { useSessions: slotProps.useSessions } : {},
      ...slotProps.useSessionStatus ? { useSessionStatus: slotProps.useSessionStatus } : {},
      ...slotProps.useWorkspaces ? { useWorkspaces: slotProps.useWorkspaces } : {},
      ...slotProps.usePanelInfo ? { usePanelInfo: slotProps.usePanelInfo } : {},
      ...slotProps.renderFactorySlot ? { renderFactorySlot: slotProps.renderFactorySlot } : {}
    }),
    [
      slotProps.useTheme,
      slotProps.useSessions,
      slotProps.useSessionStatus,
      slotProps.useWorkspaces,
      slotProps.usePanelInfo,
      slotProps.renderFactorySlot
    ]
  );
  const handleSettingsNotify = (0, import_react28.useCallback)(
    (message, tone = "info") => {
      store.showToast({
        text: message,
        tone: tone === "error" ? "danger" : tone === "success" ? "success" : "neutral"
      });
    },
    [store]
  );
  const renderWidgetItem = (0, import_react28.useCallback)(
    ({
      item,
      colSpan,
      rowSpan,
      colorScheme,
      isDragging,
      onResizeWidget,
      onRemoveWidget
    }) => {
      const displayName = widgetRegistry.getMeta(item.widgetId)?.title ?? item.widgetId;
      return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
        WidgetCard,
        {
          item,
          cols: colSpan,
          rows: rowSpan,
          colorScheme,
          registry: widgetRegistry,
          renderSlot: slotProps.renderSlot,
          standardProps,
          slotT: slotProps.t,
          getLayout,
          getPluginNavigation,
          onResize: onResizeWidget,
          onUpdateConfig: (itemId, patch) => {
            store.updateWidgetConfig(itemId, patch);
          },
          onRemove: (itemId) => {
            onRemoveWidget(itemId, displayName);
          },
          isDragging,
          t
        }
      );
    },
    [
      widgetRegistry,
      slotProps.renderSlot,
      slotProps.t,
      standardProps,
      getLayout,
      getPluginNavigation,
      store,
      t
    ]
  );
  const renderSpotlight = (0, import_react28.useCallback)(
    ({
      colorScheme,
      glassStyle,
      expanded,
      initialMode,
      onExpandedChange,
      isDesktopActive,
      discoveredApps,
      iconOverrides,
      onActivateApp,
      localeId
    }) => {
      expandSpotlightRef.current = onExpandedChange;
      return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
        SpotlightChatPill,
        {
          colorScheme,
          glassStyle,
          expanded,
          initialMode,
          onExpandedChange,
          isDesktopActive,
          getSessions,
          getWorkspaces,
          getUiWorkspace,
          getLayout,
          renderSlot: slotProps.renderSlot,
          SessionProvider: slotProps.SessionProvider,
          discoveredApps,
          iconOverrides,
          onActivateApp,
          localeId,
          pendingPrompt,
          onPendingPromptConsumed: handlePendingPromptConsumed,
          t
        }
      );
    },
    [
      getSessions,
      getWorkspaces,
      getUiWorkspace,
      getLayout,
      slotProps.renderSlot,
      slotProps.SessionProvider,
      pendingPrompt,
      handlePendingPromptConsumed,
      t
    ]
  );
  const renderWidgetGallery = (0, import_react28.useCallback)(
    ({
      open,
      onClose,
      currentPageIndex,
      discoveredApps,
      colorScheme,
      glassStyle
    }) => /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
      WidgetGalleryDrawer,
      {
        open,
        onClose,
        registry: widgetRegistry,
        discoveredApps,
        standardProps,
        slotT: slotProps.t,
        colorScheme,
        glassStyle,
        onAddWidget: (widgetId, size, title, config) => {
          store.addWidget(widgetId, size, currentPageIndex, config);
          store.showToast({
            text: t("toast.widgetAdded", { name: title }),
            tone: "success"
          });
          onClose();
        },
        t
      }
    ),
    [widgetRegistry, standardProps, slotProps.t, store, t]
  );
  const renderSettingsDrawer = (0, import_react28.useCallback)(
    ({
      open,
      onClose,
      colorScheme,
      wallpaperAccent,
      onOpenDesktopManager,
      onResetLayout
    }) => {
      if (!open) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
        SettingsDrawerBridge,
        {
          store,
          shortcutsHandle,
          open,
          onClose,
          colorScheme,
          wallpaperAccent,
          onOpenDesktopManager,
          onResetLayout,
          onNotify: handleSettingsNotify,
          getLayout,
          t
        }
      );
    },
    [store, shortcutsHandle, handleSettingsNotify, getLayout, t]
  );
  const renderDesktopManager = (0, import_react28.useCallback)(
    ({
      open,
      onClose,
      discoveredApps,
      colorScheme,
      glassStyle
    }) => {
      if (!open) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
        DesktopManagerBridge,
        {
          store,
          open,
          onClose,
          discoveredApps,
          colorScheme,
          glassStyle,
          t
        }
      );
    },
    [store, t]
  );
  const resolveWidgetTitle = (0, import_react28.useCallback)(
    (widgetId) => widgetRegistry.getMeta(widgetId)?.title,
    [widgetRegistry]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
    MyDesktopView,
    {
      ...slotProps,
      ctx,
      store,
      pluginManagerBridge,
      renderWidgetItem,
      resolveWidgetTitle,
      renderSpotlight,
      renderWidgetGallery,
      renderSettingsDrawer,
      renderDesktopManager
    }
  );
}
function MyDesktopSettingsBridge({
  ctx,
  store,
  pluginManagerBridge,
  shortcutsHandle,
  t: slotT,
  useTheme,
  close
}) {
  const state = useMyDesktopStore(store);
  const { t } = useMyDesktopLocale(ctx.locale, slotT);
  const { apps: discoveredApps } = useDiscoveredApps(ctx, pluginManagerBridge);
  const shortcuts = useReactiveShortcuts(shortcutsHandle);
  const themeColorScheme = useTheme?.((snap) => snap.active.colorScheme);
  const colorScheme = themeColorScheme ?? ctx.theme?.getTheme().active.colorScheme ?? "light";
  const glassStyle = state.preferences.appearance.glassStyle;
  const [managerOpen, setManagerOpen] = (0, import_react28.useState)(false);
  const [notice, setNotice] = (0, import_react28.useState)(null);
  const timerRef = (0, import_react28.useRef)(null);
  (0, import_react28.useEffect)(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);
  const handleNotify = (0, import_react28.useCallback)(
    (message, tone = "info") => {
      setNotice({ text: message, tone });
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setNotice(null);
      }, 4500);
      store.showToast({
        text: message,
        tone: tone === "error" ? "danger" : tone === "success" ? "success" : "neutral"
      });
    },
    [store]
  );
  const getLayout = (0, import_react28.useCallback)(() => ctx.get("layout") ?? ctx.layout, [ctx]);
  const handleResetLayout = (0, import_react28.useCallback)(() => {
    store.resetLayout(discoveredApps);
    handleNotify(t("toast.layoutReset"), "success");
  }, [discoveredApps, handleNotify, store, t]);
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(
    "div",
    {
      className: "dsh-lp-settings-slot-host",
      "data-color-scheme": colorScheme,
      "data-glass-style": glassStyle,
      children: [
        notice !== null && /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(
          "div",
          {
            className: `dsh-lp-toast is-${notice.tone === "error" ? "danger" : notice.tone === "success" ? "success" : "neutral"}`,
            role: "status",
            "aria-live": "polite",
            style: { position: "static", transform: "none", marginBottom: 14, maxWidth: "100%" },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "dsh-lp-toast-text", children: notice.text }),
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-lp-toast-dismiss",
                  "aria-label": t("toast.dismiss"),
                  onClick: () => {
                    setNotice(null);
                  },
                  children: "\xD7"
                }
              )
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
          SettingsSection,
          {
            mode: "page",
            openOnStartup: state.openOnStartup,
            onSetOpenOnStartup: (value) => {
              store.setOpenOnStartup(value);
            },
            maxColumns: state.maxColumns,
            onSetMaxColumns: (value) => {
              store.setMaxColumns(value);
            },
            background: state.background,
            preferences: state.preferences,
            wallpaperMissing: state.wallpaperMissing,
            onUpdateBackground: (patch) => {
              store.updateBackground(patch);
            },
            onUpdatePreferences: (updater) => {
              store.updatePreferences(updater);
            },
            onSetWallpaperPairEnabled: (enabled) => {
              store.setWallpaperPairEnabled(enabled);
            },
            onUpdatePairedBackground: (scheme, patch) => {
              store.updatePairedBackground(scheme, patch);
            },
            onWallpaperMissingChange: (missing) => {
              store.setWallpaperMissing(missing);
            },
            onOpenDesktopManager: () => {
              setManagerOpen(true);
            },
            onResetLayout: handleResetLayout,
            onExportProfile: () => store.exportProfileJson(),
            onImportProfile: (rawJson) => store.importProfile(rawJson),
            shortcuts,
            displacedShortcuts: state.displacedShortcuts,
            onSaveDisplacedShortcuts: (records) => {
              store.setDisplacedShortcuts(records);
            },
            onNotify: handleNotify,
            getLayout,
            onClose: close,
            colorScheme,
            t
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
          DesktopManagerModal,
          {
            open: managerOpen,
            onClose: () => {
              setManagerOpen(false);
            },
            apps: discoveredApps,
            visibility: state.visibility,
            autoAlign: state.autoAlign,
            onSetAppsVisible: (targetApps, shown) => {
              store.setAppsVisible(targetApps, shown);
            },
            onSetAutoAlign: (enabled) => {
              store.setAutoAlign(enabled);
            },
            onResetLayout: () => {
              handleResetLayout();
              setManagerOpen(false);
            },
            colorScheme,
            glassStyle,
            t
          }
        )
      ]
    }
  );
}
function hasStartupTriggeredInSession() {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      return window.sessionStorage.getItem(STARTUP_GUARD_SESSION_KEY) === "1";
    }
  } catch {
  }
  return false;
}
function markStartupTriggeredInSession() {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(STARTUP_GUARD_SESSION_KEY, "1");
    }
  } catch {
  }
}
function apply(ctx) {
  ctx.effect(
    () => ctx.locale.register(MY_DESKTOP_LOCALE_NS, MY_DESKTOP_DICTIONARIES),
    "my-desktop: locale dictionaries"
  );
  const boundT = ctx.locale.bind(MY_DESKTOP_LOCALE_NS);
  const liveT = (key, params) => createMyDesktopTranslator(boundT, ctx.locale.getSnapshot().active)(key, params);
  ctx.effect(
    () => typeof document === "undefined" ? void 0 : installMyDesktopViewStyle(),
    "my-desktop: desktop & ecosystem styles"
  );
  let storeDisposed = false;
  const store = createMyDesktopStore(ctx);
  ctx.effect(() => () => {
    storeDisposed = true;
    store.dispose();
  }, "my-desktop: store");
  const widgetRegistry = createMyDesktopWidgetRegistry(ctx);
  ctx.effect(() => {
    const disposeProvide = ctx.reflect.provide("myDesktopWidgets", widgetRegistry);
    return () => {
      widgetRegistry.dispose();
      void disposeProvide();
    };
  }, "my-desktop: myDesktopWidgets service");
  const pluginManagerBridge = createPluginManagerBridge(ctx);
  ctx.effect(() => () => {
    pluginManagerBridge.dispose();
  }, "my-desktop: plugin-manager bridge");
  let openSpotlightHandler = null;
  const onRegisterSpotlightOpener = (opener) => {
    openSpotlightHandler = opener;
  };
  const getInstalledAppCount = () => {
    const snap = store.getSnapshot();
    let layoutApps = 0;
    for (const page of snap.layout.pages) {
      for (const item of page.items) {
        if (item.kind === "app") layoutApps += 1;
        else if (item.kind === "folder") layoutApps += item.children.length;
      }
    }
    if (layoutApps > 0 || snap.visibility.hiddenIds.length > 0) {
      return layoutApps;
    }
    const sidebarPanels = ctx.slots.entriesOfSlot("sidebar.panellist").filter((entry) => entry.options.id !== void 0 && entry.options.id !== MY_DESKTOP_PANEL_ID);
    return sidebarPanels.length;
  };
  const subscribeInstalledAppCount = (listener) => {
    const unsubStore = store.subscribe(listener);
    const unsubSlots = ctx.slots.subscribe("sidebar.panellist", listener);
    return () => {
      unsubStore();
      unsubSlots();
    };
  };
  const onStartNewChat = () => {
    if (openSpotlightHandler) {
      openSpotlightHandler({ mode: "chat" });
      return;
    }
    ctx.get("uiWorkspace")?.startSession();
  };
  const shortcutsHandle = createReactiveShortcutsHandle(ctx.get("shortcuts"));
  ctx.effect(
    () => typeof document === "undefined" ? void 0 : installHostEnhancementsController({
      getHostIntegration: () => store.getSnapshot().preferences.hostIntegration,
      subscribe: (listener) => store.subscribe(listener),
      autoCollapseOptions: {
        getLayout: () => ctx.get("layout") ?? ctx.layout
      },
      leadingButtonOptions: {
        getLayout: () => ctx.get("layout") ?? ctx.layout,
        getLabel: () => liveT("shortcut.commandLabel"),
        locale: ctx.locale,
        shortcutsSource: shortcutsHandle
      }
    }),
    "my-desktop: host enhancements controller"
  );
  ctx.slots.inject(
    "sidebar.panellist",
    () => ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: MY_DESKTOP_PANEL_ID,
        order: -100,
        label: () => liveT("nav.label"),
        locale: MY_DESKTOP_LOCALE_NS
      },
      MyDesktopSidebarIcon
    )
  );
  ctx.slots.inject(
    "main",
    () => ctx.slots.register(
      {
        name: "main",
        key: MY_DESKTOP_PANEL_ID,
        locale: MY_DESKTOP_LOCALE_NS,
        children: {
          [MY_DESKTOP_WIDGET_SLOT]: { kind: "list", scope: "root" },
          [MY_DESKTOP_COMPOSER_SLOT]: { kind: "single", scope: "session-maybe" }
        }
      },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
        MyDesktopMainBridge,
        {
          ...props,
          ctx,
          store,
          widgetRegistry,
          pluginManagerBridge,
          shortcutsHandle,
          onRegisterSpotlightOpener
        }
      )
    )
  );
  ctx.slots.inject(
    MY_DESKTOP_COMPOSER_SLOT,
    () => ctx.slots.register(
      {
        name: MY_DESKTOP_COMPOSER_SLOT
      },
      MyDesktopComposerSlot
    )
  );
  ctx.effect(
    () => registerBuiltinWidgets(ctx, widgetRegistry, {
      getInstalledAppCount,
      subscribeInstalledAppCount,
      onStartNewChat
    }),
    "my-desktop: built-in widgets"
  );
  ctx.slots.inject(
    "settings.section",
    () => ctx.slots.register(
      {
        name: "settings.section",
        id: MY_DESKTOP_PANEL_ID,
        order: 45,
        label: () => liveT("settings.nav"),
        locale: MY_DESKTOP_LOCALE_NS
      },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
        MyDesktopSettingsBridge,
        {
          ...props,
          ctx,
          store,
          pluginManagerBridge,
          shortcutsHandle
        }
      )
    )
  );
  ctx.slots.inject(
    "settings.section.icon",
    () => ctx.slots.register(
      {
        name: "settings.section.icon",
        id: MY_DESKTOP_PANEL_ID
      },
      MyDesktopSettingsNavIcon
    )
  );
  ctx.inject(["shortcuts"], (shortcutCtx) => {
    shortcutCtx.effect(() => {
      const liveShortcuts = shortcutCtx.get("shortcuts");
      shortcutsHandle.set(liveShortcuts);
      const disposeShortcut = registerMyDesktopShortcut(shortcutCtx, liveT);
      return () => {
        disposeShortcut();
        shortcutsHandle.set(void 0);
        const displaced = store.getSnapshot().displacedShortcuts;
        if (liveShortcuts !== void 0 && displaced.length > 0) {
          void restoreDisplacedShortcutsOnDispose(liveShortcuts, displaced, (remaining) => {
            if (!storeDisposed) {
              store.setDisplacedShortcuts(remaining);
              return;
            }
            const form = ctx.configForms?.get(MY_DESKTOP_NAMESPACE);
            if (!form) return;
            const serialized = JSON.stringify(remaining);
            const persist = typeof form.mutate === "function" ? form.mutate([{ op: "set", path: ["displacedShortcutsJson"], value: serialized }]) : form.set("displacedShortcutsJson", serialized);
            void Promise.resolve(persist).catch((error) => {
              console.warn("[dsh-my-desktop] shortcut ledger write-back failed:", error);
            });
          }).catch((error) => {
            console.warn("[dsh-my-desktop] shortcut cleanup failed:", error);
          });
        }
      };
    }, "my-desktop: global shortcut");
  });
  ctx.effect(() => {
    let settled = hasStartupTriggeredInSession();
    if (settled) return void 0;
    let unsubStore = () => {
    };
    let unsubMain = () => {
    };
    const cleanup = () => {
      unsubStore();
      unsubMain();
      unsubStore = () => {
      };
      unsubMain = () => {
      };
    };
    const tryOpenOnStartup = () => {
      if (settled) return;
      const snap = store.getSnapshot();
      if (!snap.hydrated) return;
      if (!snap.openOnStartup) {
        settled = true;
        cleanup();
        return;
      }
      const mainReady = ctx.slots.entries("main").some((entry) => entry.options.key === MY_DESKTOP_PANEL_ID);
      if (!mainReady) return;
      settled = true;
      markStartupTriggeredInSession();
      cleanup();
      const layout = ctx.get("layout") ?? ctx.layout;
      if (layout.panelInfo.getSnapshot().activePanelId === null) {
        try {
          layout.selectPanel(MY_DESKTOP_PANEL_ID);
        } catch {
        }
      }
    };
    unsubStore = store.subscribe(tryOpenOnStartup);
    unsubMain = ctx.slots.subscribe("main", tryOpenOnStartup);
    tryOpenOnStartup();
    return cleanup;
  }, "my-desktop: openOnStartup observer");
}
return module.exports; } });
//# sourceMappingURL=client.js.map
