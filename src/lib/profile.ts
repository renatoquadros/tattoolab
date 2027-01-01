/**
 * "Cadastro completo" = o usuário informou a data de nascimento (exigida para a
 * regra de idade mínima). Quem entra pelo Google ainda não tem essa informação.
 *
 * Decisão consciente: em vez de tornar `birthDate` opcional no schema (o que exigiria
 * migração de banco), usamos uma data-sentinela para "ainda não informada". Se você
 * preferir, dá para trocar por `birthDate DateTime?` + `prisma migrate` e apagar isto.
 */
export const BIRTHDATE_UNSET = new Date(Date.UTC(1900, 0, 1));

/** Datas de nascimento válidas começam aqui (a validação do cadastro exige > 1905-01-01). */
const EARLIEST_REAL_BIRTHDATE = Date.UTC(1905, 0, 1);

/**
 * Compara com o limite das datas REAIS, e não com a sentinela exata. Assim um driver de banco
 * que leia o timestamp com algumas horas de diferença (fuso) não transforma "não informada"
 * (1900-01-01) em "completo".
 */
export function isProfileComplete(birthDate: Date | null | undefined): boolean {
  if (!birthDate) return false;
  return birthDate.getTime() >= EARLIEST_REAL_BIRTHDATE;
}

/** Idade mínima para usar o produto (mesma regra do cadastro por e-mail/senha). */
export const MIN_AGE_YEARS = 16;

export function isOldEnough(birthDate: Date, now: Date = new Date()): boolean {
  const years = (now.getTime() - birthDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
  return years >= MIN_AGE_YEARS;
}
