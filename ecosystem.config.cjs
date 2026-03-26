// ecosystem.config.cjs — Configuration PM2 pour o2switch
// Démarrage : pm2 start ecosystem.config.cjs
// Arrêt     : pm2 stop fuwalab
// Logs      : pm2 logs fuwalab
// Reload    : pm2 reload fuwalab (zero-downtime)

module.exports = {
  apps: [{
    name:         'fuwalab',
    script:       'server.js',
    instances:    1,           // 1 seule instance (o2switch mutualisé)
    exec_mode:    'fork',      // fork = 1 process, cluster = plusieurs (éviter sur mutualisé)
    max_memory_restart: '400M', // Redémarre si > 400MB RAM (limite o2switch ~512MB)
    env_production: {
      NODE_ENV:  'production',
      PORT:      3000,
    },
    // Redémarrage automatique si crash
    autorestart:  true,
    watch:        false,       // Ne pas surveiller les fichiers en prod
    max_restarts: 10,
    restart_delay: 5000,       // 5s entre les redémarrages
    // Logs
    out_file:  './logs/pm2-out.log',
    error_file: './logs/pm2-err.log',
    merge_logs: true,
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
  }],
};
