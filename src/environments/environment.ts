// URLs de producción (no se usa localhost): backend en Render, frontend en Vercel.
// No expongas credenciales aquí.
export const environment = {
  production: false,
  apiUrl: 'https://pmvbackend.onrender.com/api',
  // Base del propio frontend para construir enlaces públicos de seguimiento.
  frontendUrl: 'https://pmv-frontend.vercel.app',
};
