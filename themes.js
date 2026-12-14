// Colour themes: the built-in registry, theme files (import and export),
// the themes a user imported, and the contrast maths. No DOM code except
// applyTheme. Loaded as a plain script in <head>, before the stylesheet, so
// the saved theme (an imported one too) is on the page before anything is
// painted. Extension pages forbid inline scripts, so this has to be its own
// file. app.js and tests.js read everything from globalThis.SpinwheelThemes.
(() => {
  'use strict';

  // The id of the chosen theme, built-in or imported. Per computer, like
  // spinwheel:mode: never synced, never in a backup.
  const THEME_KEY = 'spinwheel:theme';
  const DEFAULT_THEME = 'ticket-booth';

  // Every theme sets every one of these, plus `paints` (the slice colours).
  const TOKENS = [
    'page',        // page background
    'glow',        // soft light at the top of the page
    'panel',       // inputs, pills, wheel frame
    'panelRaised', // hover, Undo notice, empty wheel
    'text',        // text on the page
    'muted',       // secondary text; rules and dashed borders are mixed from it
    'faint',       // placeholder and disabled text: the dimmest text that is still AA
    'accent',      // pointer, bulbs, focus ring, primary buttons, active section
    'card',        // tickets, swipe card, dialogs
    'ink',         // text on card, accent and slices; focus ring on cards
    'field',       // text boxes in dialogs
    'ticketField', // the rename box on a ticket
    'error',       // invalid border on the page
    'cardError',   // error text on a card
    'stampYes',    // swipe stamp "Yes!"
    'stampNo',     // swipe stamp "Nope"
    'shadow',      // drop shadows
    'backdrop',    // behind an open dialog
    'bulbOff',     // unlit bulb on the wheel frame
  ];
  const PAINT_COUNT = 6;

  const HEX = /^#[0-9a-f]{6}$/i;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  // `amount` of `a` mixed into `b` in sRGB, like CSS color-mix(). Dark
  // palettes publish no dark red or green for text on a light ticket, so a
  // few card colours are a palette colour darkened with the theme's ink.
  const mix = (a, b, amount) => {
    const [x, y] = [rgb(a), rgb(b)];
    return '#' + x.map((v, i) => Math.round(v * amount + y[i] * (1 - amount))
      .toString(16).padStart(2, '0')).join('');
  };

  // The same colour with an alpha, in the form canvas and CSS both take.
  const alpha = (hex, a) => `rgb(${rgb(hex).join(' ')} / ${a})`;

  const themes = [
    {
      // The original look. Two values differ from before themes existed, both
      // for AA contrast: `faint` (placeholder was muted at 60%, 3.99:1) and
      // the blue paint (was #4E86E4, 4.40:1 under ink).
      id: 'ticket-booth',
      name: 'Ticket Booth',
      page: '#1F1A3D', glow: '#2A2352', panel: '#2C2557', panelRaised: '#362E68',
      text: '#F3E9D2', muted: '#C9C3EE', faint: mix('#C9C3EE', '#2C2557', 0.68), accent: '#FFD166',
      card: '#F3E9D2', ink: '#231C48', field: '#FFFAF0', ticketField: '#FFFFFF',
      error: '#EF5B3E', cardError: '#B3321C', stampYes: '#1F8A7F', stampNo: '#D9432A',
      shadow: '#0A061E', backdrop: '#120E28', bulbOff: '#5C4C3A',
      paints: ['#EF5B3E', '#F2A541', '#2FA59A', '#5189E5', '#B76AD4', '#7FBF5A'],
    },
    {
      // github.com/catppuccin/palette, palette.json 1.8.0, flavour Mocha.
      id: 'catppuccin-mocha',
      name: 'Catppuccin Mocha',
      page: '#1e1e2e', glow: '#313244', panel: '#313244', panelRaised: '#45475a',
      text: '#cdd6f4', muted: '#a6adc8', faint: '#a6adc8', accent: '#cba6f7',
      card: '#f5e0dc', ink: '#11111b', field: '#f5e0dc', ticketField: '#f5e0dc',
      error: '#f38ba8', cardError: mix('#f38ba8', '#11111b', 0.5),
      stampYes: mix('#a6e3a1', '#11111b', 0.45), stampNo: mix('#f38ba8', '#11111b', 0.5),
      shadow: '#11111b', backdrop: '#11111b', bulbOff: '#585b70',
      paints: ['#f38ba8', '#fab387', '#94e2d5', '#89b4fa', '#f5c2e7', '#a6e3a1'],
    },
    {
      // github.com/tokyo-night/tokyo-night-vscode-theme, README palette (Night).
      id: 'tokyo-night',
      name: 'Tokyo Night',
      page: '#1a1b26', glow: '#24283b', panel: '#24283b', panelRaised: '#414868',
      text: '#c0caf5', muted: '#9aa5ce', faint: '#9aa5ce', accent: '#7aa2f7',
      card: '#c0caf5', ink: '#1a1b26', field: '#c0caf5', ticketField: '#c0caf5',
      error: '#f7768e', cardError: mix('#f7768e', '#1a1b26', 0.4),
      stampYes: mix('#73daca', '#1a1b26', 0.45), stampNo: mix('#f7768e', '#1a1b26', 0.5),
      shadow: '#16161e', backdrop: '#16161e', bulbOff: '#565f89',
      paints: ['#f7768e', '#ff9e64', '#73daca', '#e0af68', '#bb9af7', '#9ece6a'],
    },
    {
      // draculatheme.com/spec, Dracula Classic (standard, ANSI and UI palettes).
      id: 'dracula',
      name: 'Dracula',
      page: '#282a36', glow: '#343746', panel: '#343746', panelRaised: '#424450',
      text: '#f8f8f2', muted: mix('#f8f8f2', '#6272a4', 0.5), faint: mix('#f8f8f2', '#6272a4', 0.4),
      accent: '#bd93f9',
      card: '#f8f8f2', ink: '#21222c', field: '#f8f8f2', ticketField: '#f8f8f2',
      error: '#ff5555', cardError: mix('#ff5555', '#21222c', 0.6),
      stampYes: mix('#50fa7b', '#21222c', 0.45), stampNo: mix('#ff5555', '#21222c', 0.6),
      shadow: '#191a21', backdrop: '#191a21', bulbOff: '#6272a4',
      paints: ['#ff5555', '#ffb86c', '#8be9fd', '#f1fa8c', '#ff79c6', '#50fa7b'],
    },
    {
      // github.com/nordtheme/nord, src/nord.css (nord0 to nord15).
      id: 'nord',
      name: 'Nord',
      page: '#2e3440', glow: '#3b4252', panel: '#3b4252', panelRaised: '#434c5e',
      text: '#eceff4', muted: '#d8dee9', faint: '#d8dee9', accent: '#88c0d0',
      card: '#eceff4', ink: '#2e3440', field: '#eceff4', ticketField: '#eceff4',
      error: '#d08770', cardError: mix('#bf616a', '#2e3440', 0.6),
      stampYes: mix('#a3be8c', '#2e3440', 0.5), stampNo: mix('#bf616a', '#2e3440', 0.6),
      shadow: '#2e3440', backdrop: '#2e3440', bulbOff: '#4c566a',
      paints: ['#ebcb8b', '#88c0d0', '#a3be8c', '#81a1c1', '#d8dee9', '#8fbcbb'],
    },
    {
      // github.com/morhetz/gruvbox, colors/gruvbox.vim (dark, bright accents).
      id: 'gruvbox-dark',
      name: 'Gruvbox Dark',
      page: '#282828', glow: '#32302f', panel: '#3c3836', panelRaised: '#504945',
      text: '#ebdbb2', muted: '#bdae93', faint: '#bdae93', accent: '#fabd2f',
      card: '#ebdbb2', ink: '#1d2021', field: '#fbf1c7', ticketField: '#fbf1c7',
      error: '#fb4934', cardError: '#9d0006', stampYes: '#427b58', stampNo: '#9d0006',
      shadow: '#1d2021', backdrop: '#1d2021', bulbOff: '#665c54',
      paints: ['#fb4934', '#fe8019', '#8ec07c', '#83a598', '#d3869b', '#b8bb26'],
    },
    {
      // github.com/rose-pine/palette, main variant.
      id: 'rose-pine',
      name: 'Rosé Pine',
      page: '#191724', glow: '#1f1d2e', panel: '#26233a', panelRaised: '#403d52',
      text: '#e0def4', muted: '#908caa', faint: '#908caa', accent: '#ebbcba',
      card: '#e0def4', ink: '#191724', field: '#e0def4', ticketField: '#e0def4',
      error: '#eb6f92', cardError: mix('#eb6f92', '#191724', 0.5),
      stampYes: '#31748f', stampNo: mix('#eb6f92', '#191724', 0.5),
      shadow: '#191724', backdrop: '#191724', bulbOff: '#524f67',
      paints: ['#eb6f92', '#f6c177', '#9ccfd8', '#c4a7e7', '#ebbcba', '#908caa'],
    },
  ];
  themes.forEach((t) => { Object.freeze(t.paints); Object.freeze(t); });
  Object.freeze(themes);

  // ---------- Contrast (WCAG 2) ----------

  const luminance = (hex) => {
    const [r, g, b] = rgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  // Contrast ratio of two opaque colours, 1 to 21.
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  // The colour pairs a theme has to keep readable. AA: 4.5:1 for text, 3:1
  // for large bold text (the stamps) and for borders and focus rings. The
  // built-in themes must pass all of them (tests.js); an imported theme is
  // checked against the same list and the user is told what falls short.
  const contrastPairs = (t) => {
    const pairs = [];
    const need = (label, fg, bg, min) => pairs.push({ label, fg, bg, min, ratio: contrast(fg, bg) });
    for (const bg of ['page', 'glow', 'panel', 'panelRaised']) need(`text on ${bg}`, t.text, t[bg], 4.5);
    for (const bg of ['page', 'glow', 'panel']) {
      need(`muted on ${bg}`, t.muted, t[bg], 4.5);
      need(`faint on ${bg}`, t.faint, t[bg], 4.5);
      need(`accent on ${bg}`, t.accent, t[bg], 4.5);
    }
    need('accent on panelRaised (border)', t.accent, t.panelRaised, 3);
    need('ink on accent', t.ink, t.accent, 4.5);
    for (const bg of ['card', 'field', 'ticketField']) need(`ink on ${bg}`, t.ink, t[bg], 4.5);
    // Secondary text on a card is ink at 70% (--ink-soft in style.css).
    need('ink at 70% on card', mix(t.ink, t.card, 0.7), t.card, 4.5);
    t.paints.forEach((p, i) => need(`ink on paint ${i + 1}`, t.ink, p, 4.5));
    for (const bg of ['card', 'field', 'ticketField']) need(`cardError on ${bg}`, t.cardError, t[bg], 4.5);
    need('stampYes on card (large text)', t.stampYes, t.card, 3);
    need('stampNo on card (large text)', t.stampNo, t.card, 3);
    need('error on panel (border)', t.error, t.panel, 3);
    return pairs;
  };

  // The pairs below AA, worst first.
  const contrastProblems = (t) => contrastPairs(t)
    .filter((p) => p.ratio < p.min)
    .sort((a, b) => a.ratio / a.min - b.ratio / b.min);

  // "muted on panel: 3.2:1, needs 4.5:1". Rounded down, so a near miss never reads as a pass.
  const contrastText = (p) => `${p.label}: ${(Math.floor(p.ratio * 100) / 100).toFixed(2)}:1, needs ${p.min}:1`;

  // ---------- Theme files ----------
  // One versioned JSON object, written by Export and read by Import:
  //   { "format": "spinwheel-theme", "version": 1, "name": "…",
  //     "colors": { <every token in TOKENS> }, "paints": [ 6 colours ] }
  // Spec: knowledge/architecture/theme-file-format.md. Schema and example:
  // themes/spinwheel-theme.schema.json, themes/example.json. tests.js fails
  // when those, TOKENS / PAINT_COUNT and this validator drift apart.
  //
  // Versioning: when a token is added, bump FILE_VERSION and derive the new
  // token from existing ones for older files (in readTheme), so a version-1
  // file always imports. Spec, schema, example and validator change together.

  const FILE_FORMAT = 'spinwheel-theme';
  const FILE_VERSION = 1;
  const MAX_FILE_BYTES = 16 * 1024;
  const MAX_THEME_NAME = 40;
  const FILE_KEYS = ['$schema', 'format', 'version', 'name', 'colors', 'paints'];

  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
  // Control characters, line and paragraph separators, and halves of a surrogate pair.
  const UNSHOWABLE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

  // A value as it is shown in a message: short, and never trusted as markup
  // (messages reach the page through textContent only).
  const shown = (v) => {
    if (typeof v === 'string') return `“${v.length > 30 ? v.slice(0, 30) + '…' : v}”`;
    if (Array.isArray(v)) return 'a list';
    if (isObject(v)) return 'an object';
    return String(v);
  };

  const byteLength = (text) => {
    let n = 0;
    for (const ch of text) {
      const c = ch.codePointAt(0);
      n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
    }
    return n;
  };

  // The closest known key to a mistyped one (at most two edits away), or null.
  const closest = (word, known) => {
    const distance = (a, b) => {
      let row = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) {
          next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        row = next;
      }
      return row[b.length];
    };
    const w = String(word).slice(0, 40).toLowerCase();
    let best = null;
    for (const k of known) {
      const d = distance(w, k.toLowerCase());
      if (d <= 2 && (!best || d < best.d)) best = { k, d };
    }
    return best ? best.k : null;
  };

  const unknownKeys = (obj, known, where, notes) => {
    for (const key of Object.keys(obj)) {
      if (known.includes(key)) continue;
      const guess = closest(key, known.filter((k) => !own(obj, k) && k !== '$schema'));
      notes.push(`${shown(key)}${where} is not part of the format and was ignored.${guess ? ` Did you mean “${guess}”?` : ''}`);
    }
  };

  const NOT_HEX = 'is not a 6-digit hex colour like #FFD166';

  // Check name, colors and paints of a parsed object: the part a theme file
  // and a stored theme share. Every problem is collected, in plain words.
  // Only own properties named in TOKENS are read, so keys such as __proto__
  // or constructor are never followed, and only strings that match HEX get
  // into the returned theme. Returns { theme, problems, notes }; theme is
  // null when there are problems.
  const readTheme = (data) => {
    const problems = [];
    const notes = [];
    const theme = {};

    if (!own(data, 'name')) problems.push('name is missing.');
    else if (typeof data.name !== 'string') problems.push(`name must be text in quotes, found ${shown(data.name)}.`);
    else {
      const name = data.name.trim();
      const length = [...name].length;
      if (UNSHOWABLE.test(name)) problems.push('name contains a character that can’t be shown, such as a line break or a tab.');
      else if (!length) problems.push(`name is empty. Give the theme a name of 1 to ${MAX_THEME_NAME} characters.`);
      else if (length > MAX_THEME_NAME) problems.push(`name is ${length} characters long. The most is ${MAX_THEME_NAME}.`);
      else theme.name = name;
    }

    if (!own(data, 'colors')) problems.push(`colors is missing. It must hold the ${TOKENS.length} colours.`);
    else if (!isObject(data.colors)) problems.push('colors must be an object in curly brackets: { "page": "#1F1A3D", … }.');
    else {
      for (const token of TOKENS) {
        if (!own(data.colors, token)) problems.push(`colors.${token} is missing.`);
        else if (typeof data.colors[token] !== 'string' || !HEX.test(data.colors[token])) {
          problems.push(`colors.${token}: ${shown(data.colors[token])} ${NOT_HEX}.`);
        } else theme[token] = data.colors[token];
      }
      unknownKeys(data.colors, TOKENS, ' in colors', notes);
    }

    if (!own(data, 'paints')) problems.push(`paints is missing. It must be a list of ${PAINT_COUNT} colours.`);
    else if (!Array.isArray(data.paints)) problems.push('paints must be a list in square brackets: [ "#EF5B3E", … ].');
    else {
      if (data.paints.length !== PAINT_COUNT) problems.push(`paints needs ${PAINT_COUNT} colours, found ${data.paints.length}.`);
      const paints = [];
      data.paints.slice(0, PAINT_COUNT).forEach((p, i) => {
        if (typeof p !== 'string' || !HEX.test(p)) problems.push(`paints, colour ${i + 1}: ${shown(p)} ${NOT_HEX}.`);
        else paints.push(p);
      });
      theme.paints = paints;
    }

    return { theme: problems.length ? null : theme, problems, notes };
  };

  // The message for a file over the size cap, or null. The app asks with the
  // file's size before it reads the file at all.
  const fileTooBig = (bytes) => (bytes > MAX_FILE_BYTES
    ? `The file is ${Math.ceil(bytes / 1024)} KB. A theme file can be at most ${MAX_FILE_BYTES / 1024} KB.`
    : null);

  // Read the text of a theme file. Never throws. Returns
  //   { ok, theme, problems, notes }
  // `problems` lists everything wrong with the file (empty when ok); `notes`
  // lists keys that were ignored, so a typo gets noticed. `theme` is
  // { name, <tokens>, paints } without an id: the app gives it one.
  const parseThemeFile = (text) => {
    const fail = (...problems) => ({ ok: false, theme: null, problems, notes: [] });
    if (typeof text !== 'string') return fail('The file could not be read as text.');
    // Before parsing: a file over the cap is refused unread. (A string is
    // never longer than its bytes, so a long one needs no counting.)
    const tooBig = fileTooBig(text.length > MAX_FILE_BYTES ? text.length : byteLength(text));
    if (tooBig) return fail(tooBig);
    const body = text.replace(/^\ufeff/, '');
    if (!body.trim()) return fail('The file is empty.');
    let data;
    try {
      data = JSON.parse(body);
    } catch (e) {
      const at = /line (\d+) column (\d+)/.exec(String(e && e.message));
      return fail(`The file is not valid JSON${at ? ` (near line ${at[1]}, column ${at[2]})` : ''}. Look for a missing or extra comma, quote or bracket.`);
    }
    if (!isObject(data)) return fail('A theme file must be one JSON object in curly brackets: { … }.');
    if (!own(data, 'format') && (data.app === 'project-spinwheel' || own(data, 'sections') || own(data, 'wheel'))) {
      return fail('This is a spinwheel backup, not a theme file. Import it with “Import…” under Backup & import.');
    }

    const problems = [];
    if (!own(data, 'format')) problems.push(`format is missing. It must be "${FILE_FORMAT}".`);
    else if (data.format !== FILE_FORMAT) problems.push(`format: ${shown(data.format)} must be "${FILE_FORMAT}".`);

    if (!own(data, 'version')) problems.push(`version is missing. It must be ${FILE_VERSION}.`);
    else if (!Number.isInteger(data.version) || data.version < 1) {
      problems.push(`version: ${shown(data.version)} must be the number ${FILE_VERSION}.`);
    } else if (data.version > FILE_VERSION) {
      // A newer format may differ in ways this app can't judge: say only this.
      return fail(`version: this file is version ${data.version}, but this app reads version ${FILE_VERSION} only. Update the app, or export a theme here to get a file it can read.`);
    }

    const result = readTheme(data);
    problems.push(...result.problems);
    unknownKeys(data, FILE_KEYS, '', result.notes);
    const ok = problems.length === 0;
    return { ok, theme: ok ? result.theme : null, problems, notes: result.notes };
  };

  // The file object for a theme, built-in or imported: keys in a fixed order,
  // colours as plain hex (the mixed ones too), no id.
  const themeFileObject = (theme) => ({
    format: FILE_FORMAT,
    version: FILE_VERSION,
    name: theme.name,
    colors: Object.fromEntries(TOKENS.map((token) => [token, theme[token]])),
    paints: [...theme.paints],
  });

  const exportThemeFile = (theme) => JSON.stringify(themeFileObject(theme), null, 2) + '\n';

  // spinwheel-theme-rose-pine.json
  const themeFileName = (theme) => {
    const slug = theme.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return `spinwheel-theme-${slug || 'theme'}.json`;
  };

  // ---------- Imported themes ----------
  // Kept per computer under their own key: not in the workspace, not in
  // browser sync, not in a backup. Stored as
  //   { "version": 1, "themes": [ { "id": "custom-…", "name", "colors", "paints" } ] }
  // and checked again with readTheme on every load.

  const CUSTOM_KEY = 'spinwheel:custom-themes';
  const MAX_CUSTOM = 20;
  const CUSTOM_ID = /^custom-[a-z0-9]{4,24}$/;
  const MAX_STORED_CHARS = MAX_CUSTOM * MAX_FILE_BYTES;

  const freezeTheme = (id, fields) => {
    const theme = { id, name: fields.name, custom: true };
    for (const token of TOKENS) theme[token] = fields[token];
    theme.paints = Object.freeze([...fields.paints]);
    return Object.freeze(theme);
  };

  // Stored text to a clean list. Anything that isn't a valid theme is
  // dropped, quietly: wrong shape, bad or repeated id, more than the cap.
  const parseCustomThemes = (text) => {
    if (typeof text !== 'string' || text.length > MAX_STORED_CHARS) return [];
    let data;
    try { data = JSON.parse(text); } catch { return []; }
    if (!isObject(data) || !Array.isArray(data.themes)) return [];
    const list = [];
    for (const entry of data.themes) {
      if (list.length >= MAX_CUSTOM) break;
      if (!isObject(entry) || typeof entry.id !== 'string' || !CUSTOM_ID.test(entry.id)) continue;
      if (list.some((t) => t.id === entry.id)) continue;
      const { theme } = readTheme(entry);
      if (theme) list.push(freezeTheme(entry.id, theme));
    }
    return list;
  };

  const loadCustomThemes = (storage) => {
    try { return parseCustomThemes(storage?.getItem(CUSTOM_KEY)); } catch { return []; }
  };

  const customThemesText = (list) => JSON.stringify({
    version: 1,
    themes: list.map((t) => ({ id: t.id, name: t.name, colors: themeFileObject(t).colors, paints: [...t.paints] })),
  });

  // False when the browser blocks saving; the themes still work until the tab closes.
  const saveCustomThemes = (storage, list) => {
    try {
      storage.setItem(CUSTOM_KEY, customThemesText(list));
      return true;
    } catch {
      return false;
    }
  };

  const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const isBuiltInName = (name) => themes.some((t) => sameName(t.name, name));
  const findCustomByName = (list, name) => list.find((t) => sameName(t.name, name)) ?? null;

  // `name` with `suffix` added, cut so the whole stays within the limit.
  const withSuffix = (name, suffix) => {
    const chars = [...name];
    return chars.slice(0, MAX_THEME_NAME - [...suffix].length).join('').trimEnd() + suffix;
  };

  // The name an imported theme goes by. A built-in's name can't be taken
  // over: "Nord" comes in as "Nord copy".
  const importName = (name) => (isBuiltInName(name) ? withSuffix(name, ' copy') : name);

  // A name no theme has yet: "Dusk", then "Dusk 2", "Dusk 3", …
  const freeThemeName = (list, name) => {
    const taken = (n) => isBuiltInName(n) || !!findCustomByName(list, n);
    if (!taken(name)) return name;
    for (let i = 2; ; i++) {
      const candidate = withSuffix(name, ` ${i}`);
      if (!taken(candidate)) return candidate;
    }
  };

  // A fresh id. `random()` gives a number from 0 up to (not including) 1.
  const newCustomId = (list, random = Math.random) => {
    for (;;) {
      let id = 'custom-';
      for (let i = 0; i < 8; i++) id += Math.floor(random() * 36).toString(36);
      if (!list.some((t) => t.id === id)) return id;
    }
  };

  // The three ways the list changes. Each returns a new list and never
  // changes the one passed in. `fields` is a theme from parseThemeFile.
  const addCustomTheme = (list, fields, id) => {
    if (list.length >= MAX_CUSTOM) return { list, theme: null, error: 'full' };
    const theme = freezeTheme(id, fields);
    return { list: [...list, theme], theme, error: null };
  };

  // Same id and place in the list, new name and colours.
  const replaceCustomTheme = (list, id, fields) => {
    const index = list.findIndex((t) => t.id === id);
    if (index < 0) return { list, theme: null, error: 'missing' };
    const theme = freezeTheme(id, fields);
    return { list: list.map((t, i) => (i === index ? theme : t)), theme, error: null };
  };

  const removeCustomTheme = (list, id) => {
    const index = list.findIndex((t) => t.id === id);
    if (index < 0) return { list, removed: null, index: -1 };
    return { list: list.filter((t) => t.id !== id), removed: list[index], index };
  };

  // Undo of a delete: back at its old place if there is room and the id is still free.
  const restoreCustomTheme = (list, theme, index) => {
    if (list.some((t) => t.id === theme.id)) return { list, error: 'there' };
    if (list.length >= MAX_CUSTOM) return { list, error: 'full' };
    const at = Math.min(Math.max(index, 0), list.length);
    return { list: [...list.slice(0, at), theme, ...list.slice(at)], error: null };
  };

  const sameTheme = (a, b) => a === b || (a.id === b.id && a.name === b.name
    && TOKENS.every((t) => a[t] === b[t]) && a.paints.every((p, i) => p === b.paints[i]));

  // The imported themes this page knows, after the built-in ones in every lookup.
  let custom = [];
  const setCustomThemes = (list) => { custom = Object.freeze([...list]); return custom; };

  // An unknown, missing or malformed id is the default theme.
  const resolveTheme = (id) =>
    themes.find((t) => t.id === id) ?? custom.find((t) => t.id === id)
    ?? themes.find((t) => t.id === DEFAULT_THEME);

  const loadTheme = (storage) => {
    try { return resolveTheme(storage?.getItem(THEME_KEY)); } catch { return resolveTheme(); }
  };

  // False when the browser blocks saving; the theme still applies until the tab closes.
  const saveTheme = (storage, id) => {
    try {
      storage.setItem(THEME_KEY, resolveTheme(id).id);
      return true;
    } catch {
      return false;
    }
  };

  const kebab = (token) => token.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

  // Text as a CSS string. A theme's name can come from a file, so nothing in
  // it may end the string: quotes and backslashes are escaped, anything
  // unprintable is written as a code point.
  const cssString = (text) => '"' + String(text).replace(/["\\]|[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g,
    (c) => (c === '"' || c === '\\' ? '\\' + c : '\\' + c.codePointAt(0).toString(16) + ' ')) + '"';

  // The CSS custom properties a theme sets on <html>.
  const cssVars = (theme) => {
    const vars = {};
    for (const token of TOKENS) vars['--' + kebab(token)] = theme[token];
    theme.paints.forEach((paint, i) => { vars[`--paint-${i + 1}`] = paint; });
    vars['--theme-name'] = cssString(theme.name);
    return vars;
  };

  let current = resolveTheme();

  // Put a theme on the page: variables on <html>, and the browser's own
  // toolbar colour. Returns the theme.
  const applyTheme = (id, doc = globalThis.document) => {
    current = resolveTheme(id);
    if (!doc) return current;
    const root = doc.documentElement;
    for (const [name, value] of Object.entries(cssVars(current))) root.style.setProperty(name, value);
    root.dataset.theme = current.id;
    doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', current.page);
    return current;
  };

  globalThis.SpinwheelThemes = Object.freeze({
    THEME_KEY, DEFAULT_THEME, TOKENS, PAINT_COUNT, HEX, themes,
    resolveTheme, loadTheme, saveTheme, cssVars, cssString, applyTheme, mix, alpha,
    contrast, contrastPairs, contrastProblems, contrastText,
    FILE_FORMAT, FILE_VERSION, MAX_FILE_BYTES, MAX_THEME_NAME,
    parseThemeFile, fileTooBig, exportThemeFile, themeFileName,
    CUSTOM_KEY, MAX_CUSTOM, parseCustomThemes, loadCustomThemes, saveCustomThemes, setCustomThemes,
    isBuiltInName, findCustomByName, importName, freeThemeName, newCustomId,
    addCustomTheme, replaceCustomTheme, removeCustomTheme, restoreCustomTheme, sameTheme,
    get current() { return current; },
    get customThemes() { return custom; },
  });

  if (typeof document !== 'undefined') {
    let storage = null;
    try { storage = window.localStorage; } catch { /* blocked: default theme */ }
    setCustomThemes(loadCustomThemes(storage));
    applyTheme(loadTheme(storage).id);
  }
})();
