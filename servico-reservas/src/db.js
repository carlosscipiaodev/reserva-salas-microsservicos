import mysql from 'mysql2/promise';

let embutido = null;

// Conecta no MySQL do serviço e cria as tabelas.
// Com DB_HOST no .env usa um MySQL de verdade (DB_SSL=true para banco na nuvem); sem ele sobe um MySQL embutido
// (mysql-memory-server), só para desenvolvimento, que é apagado ao parar o serviço.
export async function conectar(schemaSql, nomeBanco) {
  let config;

  if (process.env.DB_HOST) {
    config = {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      // Bancos na nuvem (TiDB Cloud, Aiven, Azure...) exigem conexão segura.
      ...(process.env.DB_SSL === 'true' && { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } }),
    };
    const admin = await mysql.createConnection(config);
    await admin.query(`CREATE DATABASE IF NOT EXISTS \`${nomeBanco}\``);
    await admin.end();
  } else {
    console.log('DB_HOST não definido: subindo um MySQL embutido (somente desenvolvimento)...');
    const { createDB } = await import('mysql-memory-server');
    embutido = await createDB({ dbName: nomeBanco, logLevel: 'ERROR' });
    config = { host: '127.0.0.1', port: embutido.port, user: embutido.username, password: '' };
  }

  const pool = mysql.createPool({
    ...config,
    database: nomeBanco,
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true,
    multipleStatements: true,
  });
  await pool.query(schemaSql);
  console.log(`Banco "${nomeBanco}" pronto em ${config.host}:${config.port}`);
  return pool;
}

export async function encerrar() {
  if (embutido) await embutido.stop();
}
