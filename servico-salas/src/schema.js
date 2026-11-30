export const SCHEMA = `
CREATE TABLE IF NOT EXISTS salas (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  capacidade  INT NOT NULL,
  localizacao VARCHAR(150) NOT NULL,
  status      ENUM('ATIVA', 'DESATIVADA') NOT NULL DEFAULT 'ATIVA',
  criado_em   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Horários ocupados de cada sala. O Serviço de Reservas registra aqui
-- cada reserva aceita, e a sala usa essa agenda para dizer se está livre.
CREATE TABLE IF NOT EXISTS ocupacoes (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  sala_id    INT NOT NULL,
  reserva_id VARCHAR(50) NOT NULL UNIQUE,
  data       DATE NOT NULL,
  inicio     TIME NOT NULL,
  fim        TIME NOT NULL,
  FOREIGN KEY (sala_id) REFERENCES salas(id),
  INDEX idx_sala_data (sala_id, data)
);
`;

export const SALAS_INICIAIS = [
  ['Laboratório de Informática 1', 30, 'Bloco A, 1º andar'],
  ['Sala de Aula 204', 45, 'Bloco B, 2º andar'],
  ['Auditório Central', 120, 'Bloco C, térreo'],
];
