/**
 * SkipLazier — Color themes, shared by the popup and the overlays on the video.
 * tests/unit/themes.test.js checks that every theme stays readable.
 */

const theme = (label, bg, surface, raised, line, text, muted, accent, onAccent) => ({
  label, bg, surface, raised, line, text, muted, accent, onAccent,
});

export const THEMES = {
  //                      bg         surface    raised     line       text       muted      accent     onAccent
  dark: theme('Midnight', '#12141c', '#1a1d28', '#262a38', '#2c3142', '#eceef5', '#9ea4b8', '#8b8fe8', '#12141c'),
  light: theme('Daylight', '#f4f5f8', '#ffffff', '#e8eaf0', '#d8dbe5', '#1a1d28', '#5a6072', '#4c51bf', '#ffffff'),
  github: theme('GitHub', '#0d1117', '#161b22', '#262c35', '#30363d', '#e6edf3', '#8b949e', '#3fb950', '#0d1117'),
  gitea: theme('Gitea', '#1d2228', '#262c34', '#343b45', '#444c56', '#d3dde6', '#9aa7b4', '#87ab63', '#1d2228'),
  youtube: theme('YouTube', '#0f0f0f', '#1f1f1f', '#303030', '#3a3a3a', '#f1f1f1', '#aaaaaa', '#e60000', '#ffffff'),
  netflix: theme('Netflix', '#141414', '#1f1f1f', '#303030', '#3a3a3a', '#ffffff', '#b3b3b3', '#e50914', '#ffffff'),
  amazon: theme('Prime Video', '#0f171e', '#1a2530', '#263645', '#334556', '#ffffff', '#9db0c0', '#00a8e1', '#0f171e'),
  disney: theme('Disney+', '#0b1426', '#122140', '#1d3159', '#2a4475', '#f0f4fd', '#9db2d8', '#3f8cff', '#0b1426'),
  starwars: theme('Star Wars', '#050505', '#141414', '#242424', '#3a3a3a', '#ffe81f', '#b5b5b5', '#ffe81f', '#050505'),
  cyberpunk: theme('Cyberpunk', '#0d0221', '#190539', '#2c0a63', '#5b1a7a', '#5ff5ff', '#ff6b9d', '#fcee0a', '#0d0221'),
  dracula: theme('Dracula', '#282a36', '#323544', '#44475a', '#505469', '#f8f8f2', '#b0b8d8', '#bd93f9', '#282a36'),
  nord: theme('Nord', '#2e3440', '#3b4252', '#4c566a', '#56617a', '#eceff4', '#c9d1df', '#88c0d0', '#2e3440'),
  monokai: theme('Monokai', '#272822', '#33342c', '#49483e', '#59584d', '#f8f8f2', '#b9b8a3', '#a6e22e', '#272822'),
  matrix: theme('Matrix', '#000f08', '#001f10', '#003d1f', '#005923', '#4dff94', '#00b84a', '#00ff66', '#000f08'),
  sunset: theme('Sunset', '#1a0c1e', '#2b102f', '#451a4b', '#5e2766', '#ffd3b6', '#dc9ba8', '#ff8b94', '#1a0c1e'),
};

/** The saved theme, or the default when it is unknown. */
export function getTheme(id) {
  return THEMES[id] || THEMES.dark;
}

/** CSS custom properties of a theme, e.g. `--bg:#12141c;…`. */
export function themeVars(id) {
  return Object.entries(getTheme(id))
    .filter(([name]) => name !== 'label')
    .map(([name, value]) => `--${name}:${value}`)
    .join(';');
}
