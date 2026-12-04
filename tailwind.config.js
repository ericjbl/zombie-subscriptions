/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0B0F14',
        crypt: '#151B23',
        fog: '#8A96A3',
        bone: '#E8E2D4',
        rot: '#7BC950',
        blood: '#C8102E',
        // Lighter red for text on night/crypt (~6:1); `blood` itself is fill/border only.
        'blood-text': '#FF6B81',
        candle: '#F2A93B',
        spirit: '#6EC6FF',
      },
      fontFamily: {
        display: ['Creepster', 'cursive'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        rise: 'rise 0.4s ease-out forwards',
        crumble: 'crumble 0.6s ease-in forwards',
        'fog-drift': 'fog-drift 20s ease-in-out infinite',
      },
      keyframes: {
        rise: {
          '0%': { transform: 'translateY(100px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        crumble: {
          '0%': { transform: 'scale(1) rotate(0deg)', opacity: '1' },
          '100%': { transform: 'scale(0.2) rotate(45deg)', opacity: '0' },
        },
        'fog-drift': {
          '0%, 100%': { transform: 'translateX(-10%) translateY(0)' },
          '50%': { transform: 'translateX(10%) translateY(-5%)' },
        },
      },
    },
  },
  plugins: [],
};
