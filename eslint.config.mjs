import coreWebVitals from 'eslint-config-next/core-web-vitals';

const config = [
    ...(Array.isArray(coreWebVitals) ? coreWebVitals : [coreWebVitals]),
    {
        rules: {
            '@next/next/no-img-element': 'off'
        }
    },
    {
        ignores: ['.next/**', 'node_modules/**', 'netlify/**']
    }
];

export default config;
