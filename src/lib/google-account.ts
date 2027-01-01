import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { BIRTHDATE_UNSET } from "@/lib/profile";
import { usernameCandidates } from "@/lib/username";

/**
 * Entrada com Google (Auth.js usa JWT aqui; NÃO usamos o PrismaAdapter porque o nosso
 * `User` tem campos obrigatórios que o adapter padrão não conhece).
 *
 * Regras:
 *  1. Já existe vínculo (tabela accounts) com este Google  -> entra na conta vinculada.
 *  2. Existe usuário com o MESMO e-mail (já verificado pelo Google) -> vincula.
 *     Como o cadastro por senha NÃO verifica a posse do e-mail, a senha antiga é
 *     invalidada nesse momento: impede que alguém que cadastrou o e-mail de outra pessoa
 *     (pré-sequestro) continue com acesso depois que o dono real entrar pelo Google.
 *  3. Senão cria um usuário novo (nome/sobrenome/e-mail do Google, senha inutilizável,
 *     data de nascimento "não informada" -> tela "Completar cadastro").
 */

export class GoogleAuthError extends Error {
  constructor(public code: "email_not_verified" | "missing_email" | "create_failed") {
    super(code);
  }
}

export interface GoogleIdentity {
  /** `sub` do Google: identificador estável da conta. */
  sub: string;
  email?: string | null;
  emailVerified?: boolean;
  givenName?: string | null;
  familyName?: string | null;
  name?: string | null;
}

export interface AppUserRef {
  id: string;
  username: string;
  birthDate: Date;
}

type Db = typeof prisma;

/** Hash de uma senha aleatória que ninguém conhece: a conta só entra pelo Google. */
async function unusablePasswordHash(): Promise<string> {
  return bcrypt.hash(randomBytes(32).toString("hex"), 10);
}

export function splitName(g: GoogleIdentity, fallback: string): { firstName: string; lastName: string } {
  const full = (g.name ?? "").trim();
  const [firstWord, ...rest] = full.split(/\s+/).filter(Boolean);
  const firstName = (g.givenName ?? "").trim() || firstWord || fallback;
  const lastName = (g.familyName ?? "").trim() || (g.givenName ? "" : rest.join(" "));
  return { firstName: firstName.slice(0, 80), lastName: lastName.slice(0, 80) };
}

function isUniqueViolation(err: unknown, field?: string): boolean {
  const e = err as { code?: string; meta?: { target?: unknown } } | null;
  if (e?.code !== "P2002") return false;
  if (!field) return true;
  const target = e.meta?.target;
  return Array.isArray(target) ? target.includes(field) : String(target ?? "").includes(field);
}

const pick = (u: { id: string; username: string; birthDate: Date }): AppUserRef => ({
  id: u.id,
  username: u.username,
  birthDate: u.birthDate,
});

export async function findOrCreateGoogleUser(g: GoogleIdentity, db: Db = prisma): Promise<AppUserRef> {
  if (!g.email) throw new GoogleAuthError("missing_email");
  if (g.emailVerified !== true) throw new GoogleAuthError("email_not_verified");
  const email = g.email.trim().toLowerCase();

  const lookup = async (): Promise<AppUserRef | null> => {
    // 1) já vinculado a este Google
    const linked = await db.account.findUnique({
      where: { provider_providerAccountId: { provider: "google", providerAccountId: g.sub } },
      include: { user: true },
    });
    if (linked) return pick(linked.user);

    // 2) mesmo e-mail -> vincula (e invalida a senha antiga; ver comentário no topo)
    const existing = await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    if (existing) {
      const passwordHash = await unusablePasswordHash();
      await db.$transaction([
        db.account.create({
          data: { userId: existing.id, type: "oidc", provider: "google", providerAccountId: g.sub },
        }),
        db.user.update({ where: { id: existing.id }, data: { passwordHash } }),
      ]);
      return pick(existing);
    }
    return null;
  };

  const found = await lookup();
  if (found) return found;

  // 3) usuário novo
  const seed = email.split("@")[0];
  const { firstName, lastName } = splitName(g, seed);
  const passwordHash = await unusablePasswordHash();

  for (const username of usernameCandidates(seed)) {
    try {
      const created = await db.user.create({
        data: {
          firstName,
          lastName,
          username,
          email,
          passwordHash,
          birthDate: BIRTHDATE_UNSET,
          accounts: { create: { type: "oidc", provider: "google", providerAccountId: g.sub } },
        },
      });
      return pick(created);
    } catch (err) {
      if (isUniqueViolation(err, "username")) continue; // nome ocupado: tenta o próximo candidato
      if (isUniqueViolation(err, "email")) {
        // Corrida: outro login criou o mesmo e-mail agora há pouco. Reaproveita.
        const again = await lookup();
        if (again) return again;
      }
      throw err;
    }
  }
  throw new GoogleAuthError("create_failed");
}
