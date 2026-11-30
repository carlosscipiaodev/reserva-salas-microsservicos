export class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export function idValido(valor, campo = 'id') {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErroHttp(400, `${campo} inválido`);
  return id;
}

// Valida data (AAAA-MM-DD) e horário (HH:MM) e devolve os horários como HH:MM.
export function periodoValido({ data, inicio, fim }) {
  if (!RE_DATA.test(data ?? '') || Number.isNaN(Date.parse(data))) {
    throw new ErroHttp(400, 'data deve estar no formato AAAA-MM-DD');
  }
  if (!RE_HORA.test(inicio ?? '') || !RE_HORA.test(fim ?? '')) {
    throw new ErroHttp(400, 'inicio e fim devem estar no formato HH:MM');
  }
  const ini = inicio.slice(0, 5);
  const fi = fim.slice(0, 5);
  if (ini >= fi) throw new ErroHttp(400, 'o horário de início deve ser antes do fim');
  return { data, inicio: ini, fim: fi };
}

