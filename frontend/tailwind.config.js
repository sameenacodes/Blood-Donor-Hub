export default { content: ['./index.html', './src/**/*.{ts,tsx}'], theme: { extend: {
  colors: { ua: { red: '#DC202B', navy: '#111827', bg: '#F8FAFC', border: '#E2E8F0' } },
  fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'] },
  keyframes: { float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-22px)' } }, marquee: { to: { transform: 'translateX(-50%)' } }, glow: { '0%,100%': { boxShadow: '0 0 0 0 rgba(220,32,43,.5)' }, '50%': { boxShadow: '0 0 0 14px rgba(220,32,43,0)' } } },
  animation: { float: 'float 7s ease-in-out infinite', marquee: 'marquee 28s linear infinite', glow: 'glow 2s ease-out infinite' } } } };
