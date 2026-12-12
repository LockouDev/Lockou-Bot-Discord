module.exports = {
    apps: [
        {
            name: 'Lockou-Bot',
            cwd: __dirname,
            script: 'bun',
            // --smol: o Bun libera memória com mais frequência
            args: '--smol run index.ts',
            interpreter: 'none',
            autorestart: true,
            watch: false,
            max_memory_restart: '250M',
            env: {
                NODE_ENV: 'production',
            },
        },
    ],
};
