/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        vazir: ['Vazir', 'Tahoma', 'Arial', 'sans-serif'],
        iransans: ['IRANSans', 'Tahoma', 'Arial', 'sans-serif'],
        sans: ['Vazir', 'Tahoma', 'Arial', 'sans-serif'], // Default sans-serif
      },
      colors: {
        primary: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
        // Instagram-inspired brand palette
        insta: {
          purple: '#7c3aed',
          violet: '#8b5cf6',
          indigo: '#5b51d8',
          blue: '#405de6',
          pink: '#e1306c',
          rose: '#f43f5e',
          red: '#ed4956',
          orange: '#f77737',
          amber: '#fbad50',
          yellow: '#ffdc80',
        },
        // UI/UX Overhaul Task 1.3 — token-backed color roles. Use these for
        // chrome (bg-surface-1, text-text-dark, border-brand-500, …). Values
        // resolve to the :root CSS custom properties defined in globals.css,
        // sourced 1:1 from design-system/pasaj/MASTER.md.
        surface: {
          0: 'var(--surface-0)',
          1: 'var(--surface-1)',
          2: 'var(--surface-2)',
        },
        brand: {
          500: 'var(--brand-500)',
          600: 'var(--brand-600)',
          700: 'var(--brand-700)',
        },
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
        'text-dark': 'var(--text-on-dark)',
        'muted-dark': 'var(--muted-on-dark)',
        'bg-light': 'var(--bg-light)',
        'text-light': 'var(--text-on-light)',
        'muted-light': 'var(--muted-on-light)',
      },
      // UI/UX Overhaul Task 1.3 — token-backed spacing scale.
      spacing: {
        xs: 'var(--space-xs)',
        sm: 'var(--space-sm)',
        md: 'var(--space-md)',
        lg: 'var(--space-lg)',
        xl: 'var(--space-xl)',
        '2xl': 'var(--space-2xl)',
        '3xl': 'var(--space-3xl)',
      },
      // UI/UX Overhaul Task 1.3 — token-backed radii.
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        pill: 'var(--radius-pill)',
      },
      // UI/UX Overhaul Task 1.3 — token-backed motion durations and easings.
      transitionDuration: {
        fast: 'var(--motion-fast)',
        base: 'var(--motion-base)',
        slow: 'var(--motion-slow)',
      },
      transitionTimingFunction: {
        out: 'var(--ease-out)',
        soft: 'var(--ease-soft)',
      },
      // UI/UX Overhaul Task 1.3 — token-backed fluid type scale.
      fontSize: {
        display: 'var(--fs-display)',
        h1: 'var(--fs-h1)',
        h2: 'var(--fs-h2)',
        h3: 'var(--fs-h3)',
        body: 'var(--fs-body)',
      },
      backgroundImage: {
        // Signature Instagram camera gradient
        'insta-gradient':
          'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
        'insta-gradient-tr':
          'linear-gradient(135deg, #feda75 0%, #fa7e1e 25%, #d62976 50%, #962fbf 75%, #4f5bd5 100%)',
        'insta-story':
          'linear-gradient(45deg, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)',
        'sunset': 'linear-gradient(135deg, #ff6a00 0%, #ee0979 100%)',
        'aurora': 'linear-gradient(135deg, #00c6ff 0%, #0072ff 50%, #7c3aed 100%)',
        'candy': 'linear-gradient(135deg, #a855f7 0%, #ec4899 50%, #f97316 100%)',
        'ocean': 'linear-gradient(135deg, #2af598 0%, #009efd 100%)',
      },
      boxShadow: {
        'glow-pink': '0 0 30px rgba(225, 48, 108, 0.45)',
        'glow-purple': '0 0 30px rgba(124, 58, 237, 0.45)',
        'glow-orange': '0 0 30px rgba(247, 119, 55, 0.45)',
        // UI/UX Overhaul Task 1.3 — token-backed shadow scale.
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        'glow-brand': 'var(--shadow-glow-brand)',
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'float': 'float 6s ease-in-out infinite',
        'glow-pulse': 'glow-pulse 3s ease-in-out infinite',
        'scroll-dot': 'scroll-dot 1.5s ease-in-out infinite',
        'gradient-shift': 'gradient-shift 8s ease infinite',
        'gradient-x': 'gradient-x 6s ease infinite',
        'shimmer': 'shimmer 2.5s linear infinite',
        'blob': 'blob 12s ease-in-out infinite',
        'spin-slow': 'spin 8s linear infinite',
        // Premium kit animations (Aceternity / Magic UI style)
        'aurora': 'aurora 60s linear infinite',
        'meteor': 'meteor 5s linear infinite',
        'shine': 'shine 8s ease-in-out infinite',
        'border-beam': 'border-beam calc(var(--duration,6)*1s) infinite linear',
        'marquee': 'marquee var(--duration,40s) linear infinite',
        'spotlight': 'spotlight 2s ease 0.75s 1 forwards',
        'background-position-spin': 'background-position-spin 3000ms infinite alternate',
      },
      keyframes: {
        'fade-in-up': {
          from: { opacity: '0', transform: 'translateY(30px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px) translateX(0px)', opacity: '0.4' },
          '25%': { transform: 'translateY(-20px) translateX(10px)', opacity: '0.8' },
          '50%': { transform: 'translateY(-40px) translateX(-5px)', opacity: '0.4' },
          '75%': { transform: 'translateY(-20px) translateX(-10px)', opacity: '0.7' },
        },
        'glow-pulse': {
          '0%, 100%': { boxShadow: '0 0 20px rgba(14, 165, 233, 0.3)' },
          '50%': { boxShadow: '0 0 40px rgba(14, 165, 233, 0.6)' },
        },
        'scroll-dot': {
          '0%': { transform: 'translateY(0)', opacity: '1' },
          '100%': { transform: 'translateY(8px)', opacity: '0' },
        },
        'gradient-shift': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        'gradient-x': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        blob: {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
          '33%': { transform: 'translate(30px, -40px) scale(1.1)' },
          '66%': { transform: 'translate(-20px, 20px) scale(0.95)' },
        },
        // Premium kit keyframes
        aurora: {
          from: { backgroundPosition: '50% 50%, 50% 50%' },
          to: { backgroundPosition: '350% 50%, 350% 50%' },
        },
        meteor: {
          '0%': { transform: 'rotate(215deg) translateX(0)', opacity: '1' },
          '70%': { opacity: '1' },
          '100%': { transform: 'rotate(215deg) translateX(-500px)', opacity: '0' },
        },
        shine: {
          '0%': { backgroundPosition: '0% 0%' },
          '50%': { backgroundPosition: '100% 100%' },
          '100%': { backgroundPosition: '0% 0%' },
        },
        'border-beam': {
          '100%': { 'offset-distance': '100%' },
        },
        marquee: {
          from: { transform: 'translateX(0)' },
          to: { transform: 'translateX(calc(-100% - var(--gap,1rem)))' },
        },
        spotlight: {
          '0%': { opacity: '0', transform: 'translate(-72%, -62%) scale(0.5)' },
          '100%': { opacity: '1', transform: 'translate(-50%,-40%) scale(1)' },
        },
        'background-position-spin': {
          '0%': { backgroundPosition: 'top center' },
          '100%': { backgroundPosition: 'bottom center' },
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
