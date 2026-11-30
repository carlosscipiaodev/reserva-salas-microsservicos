// sala_id e usuario_id apontam para dados de OUTROS serviços (cada um com seu banco),
// por isso não há chave estrangeira: a consistência é garantida pelas chamadas HTTP.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS reservas (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id VARCHAR(50) NOT NULL,
  sala_id    INT NOT NULL,
  sala_nome  VARCHAR(100),
  data       DATE NOT NULL,
  inicio     TIME NOT NULL,
  fim        TIME NOT NULL,
  motivo     VARCHAR(255),
  status     ENUM('PENDENTE', 'CONFIRMADA', 'CANCELADA') NOT NULL DEFAULT 'PENDENTE',
  criado_em  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_usuario (usuario_id),
  INDEX idx_sala_data (sala_id, data)
);
`;
