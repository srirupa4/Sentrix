/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        app: {
          bg: '#F4F6F8',
          surface: '#FFFFFF',
        },
        sidebar: {
          DEFAULT: '#172536',
          secondary: '#213449',
          border: '#2A3F58',
        },
        brand: {
          primary: '#2563A6',
          'primary-hover': '#1D4F85',
          secondary: '#0F766E',
          'secondary-hover': '#0B5953',
        },
        slateText: {
          main: '#1F2937',
          muted: '#64748B',
          light: '#94A3B8',
        },
        borderSubtle: '#DCE2E8',
        status: {
          pending: '#B7791F',
          'pending-bg': '#FEF3C7',
          alert: '#B42318',
          'alert-bg': '#FEE2E2',
          verified: '#237A57',
          'verified-bg': '#DCFCE7',
          neutral: '#64748B',
          'neutral-bg': '#F1F5F9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        control: '6px',
        card: '8px',
        modal: '10px',
      },
      boxShadow: {
        subtle: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        card: '0 1px 4px 0 rgba(15, 23, 42, 0.06)',
        dropdown: '0 4px 12px 0 rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
}
