const validatedColor = (color) => (/^#([0-9A-Fa-f]{3}){1,2}$/.test(color) ? color : null);

export default (server, darkMode) => ({
  mode: darkMode ? 'dark' : 'light',
  background: {
    default: darkMode ? '#121212' : '#f3f3f3',
    paper: darkMode ? '#1b1b1b' : '#ffffff',
  },
  primary: {
    main: validatedColor(server?.attributes?.colorPrimary) || (darkMode ? '#e08328' : '#cc7722'),
    contrastText: '#ffffff',
  },
  secondary: {
    main: validatedColor(server?.attributes?.colorSecondary) || (darkMode ? '#d93636' : '#bb2222'),
    contrastText: '#ffffff',
  },
  success: {
    main: darkMode ? '#22c55e' : '#16a34a',
  },
  warning: {
    main: darkMode ? '#e08328' : '#cc7722',
  },
  error: {
    main: darkMode ? '#e04242' : '#bb2222',
  },
  neutral: {
    main: darkMode ? '#b5b5b5' : '#666666',
  },
  geometry: {
    main: '#e08328',
  },
  alwaysDark: {
    main: '#181818',
  },
  divider: darkMode ? 'rgba(188, 188, 188, 0.14)' : 'rgba(26, 26, 26, 0.1)',
  text: {
    primary: darkMode ? '#f5f5f5' : '#1a1a1a',
    secondary: darkMode ? '#b5b5b5' : '#666666',
  },
});
