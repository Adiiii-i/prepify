/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#F8FAFC',
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          700: '#334155',
          800: '#1E293B',
          900: '#1E293B',
          950: '#0F172A',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          300: '#5EEAD4',
          400: '#2DD4BF',
          500: '#06B6D4',
          600: '#0891B2',
          700: '#0E7490',
          800: '#155E75',
        },
        emerald: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          600: '#16A34A',
        },
        rose: {
          50: '#FFF1F2',
          100: '#FFE4E6',
          300: '#FCA5A5',
          500: '#F43F5E',
          600: '#E11D48',
        },
        amber: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          400: '#FBBF24',
          600: '#D97706',
        },
        blue: {
          50: '#EFF6FF',
          100: '#DBEAFE',
        },
        indigo: {
          50: '#F0F9FF',
          100: '#E0E7FF',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'display-lg': ['48px', { lineHeight: '1.2', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-md': ['36px', { lineHeight: '1.3', letterSpacing: '-0.3px', fontWeight: '600' }],
        'heading-1': ['28px', { lineHeight: '1.4', letterSpacing: '-0.1px', fontWeight: '600' }],
        'heading-2': ['20px', { lineHeight: '1.4', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '1.6', fontWeight: '400' }],
        'body': ['14px', { lineHeight: '1.6', letterSpacing: '0.3px', fontWeight: '400' }],
        'caption': ['12px', { lineHeight: '1.5', letterSpacing: '0.4px', fontWeight: '500' }],
      },
      borderRadius: {
        'sm': '4px',
        'md': '8px',
        'lg': '12px',
        'xl': '16px',
      },
      boxShadow: {
        'sm': '0 1px 3px rgba(0, 0, 0, 0.06)',
        'md': '0 4px 12px rgba(0, 0, 0, 0.08)',
        'lg': '0 8px 24px rgba(0, 0, 0, 0.12)',
        'xl': '0 20px 40px rgba(0, 0, 0, 0.15)',
        'teal-glow': '0 0 0 3px rgba(8, 145, 178, 0.1)',
        'none': 'none',
      },
      animation: {
        spotlight: "spotlight 2s ease .75s 1 forwards",
        'float': "float 6s ease-in-out infinite",
        'pulse-glow': "pulse-glow 2s infinite",
        'fade-in-up': "fadeInUp 0.5s ease-out forwards",
      },
      keyframes: {
        spotlight: {
          "0%": { opacity: 0, transform: "translate(-72%, -62%) scale(0.5)" },
          "100%": { opacity: 1, transform: "translate(-50%,-40%) scale(1)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 20px rgba(8, 145, 178, 0.3)", transform: "scale(1)" },
          "50%": { boxShadow: "0 0 50px rgba(8, 145, 178, 0.5)", transform: "scale(1.05)" },
        },
        fadeInUp: {
          "0%": { opacity: 0, transform: "translateY(16px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
      },
      transitionTimingFunction: {
        'premium': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  plugins: [],
}