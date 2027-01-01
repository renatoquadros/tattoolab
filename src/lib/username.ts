import { stripDiacritics } from "@/lib/relevance";

/** Mesma regra do cadastro: minúsculas, números e underscore, de 3 a 20 caracteres. */
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

const BASE_MAX = 14; // sobra espaço para o sufixo numérico (até 20)

export function slugifyUsername(input: string): string {
  return stripDiacritics(input.toLowerCase())
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, BASE_MAX);
}

/**
 * Candidatos a nome de usuário, do mais "limpo" ao com sufixo numérico.
 * `rand` é injetável para os testes serem determinísticos.
 */
export function usernameCandidates(seed: string, extra = 6, rand: () => number = Math.random): string[] {
  let base = slugifyUsername(seed);
  if (base.length < 3) base = `${base}user`.slice(0, BASE_MAX);
  const out = [base];
  for (let i = 0; i < extra; i++) {
    const suffix = String(Math.floor(rand() * 9000) + 1000);
    out.push(`${base}${suffix}`);
  }
  return [...new Set(out)];
}
