// Colour themes. Loaded as a plain script in <head>, before the stylesheet,
// so the saved theme is on the page before anything is painted. Extension
// pages forbid inline scripts, so this has to be its own file. app.js and
// tests.js read the registry from globalThis.SpinwheelThemes.
(() => {
  'use strict';

  // Per computer, like spinwheel:mode: never synced, never in a backup.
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

  // An unknown, missing or malformed id is the default theme.
  const resolveTheme = (id) =>
    themes.find((t) => t.id === id) ?? themes.find((t) => t.id === DEFAULT_THEME);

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

  // The CSS custom properties a theme sets on <html>.
  const cssVars = (theme) => {
    const vars = {};
    for (const token of TOKENS) vars['--' + kebab(token)] = theme[token];
    theme.paints.forEach((paint, i) => { vars[`--paint-${i + 1}`] = paint; });
    vars['--theme-name'] = JSON.stringify(theme.name);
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
    resolveTheme, loadTheme, saveTheme, cssVars, applyTheme, mix, alpha,
    get current() { return current; },
  });

  if (typeof document !== 'undefined') {
    let storage = null;
    try { storage = window.localStorage; } catch { /* blocked: default theme */ }
    applyTheme(loadTheme(storage).id);
  }
})();
