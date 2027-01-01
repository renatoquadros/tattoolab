import type { JWT } from "next-auth/jwt";
import { prisma } from "@/lib/prisma";
import { findOrCreateGoogleUser, GoogleAuthError } from "@/lib/google-account";
import { isProfileComplete } from "@/lib/profile";

/**
 * Callbacks do Auth.js separados da configuração para poderem ser testados.
 * Sessão = JWT (sem tabela de sessões); o JWT guarda id, nome de usuário e se o
 * cadastro está completo.
 */

/** Subconjunto do perfil do Google que usamos (o `Profile` do Auth.js permite null/undefined). */
interface GoogleProfileLike {
  email?: string | null;
  email_verified?: boolean | null;
  given_name?: string | null;
  family_name?: string | null;
  name?: string | null;
}

/** Recusa o login com Google se o e-mail não estiver verificado pelo Google. */
export function signInCallback(args: { account?: { provider?: string } | null; profile?: GoogleProfileLike | null }) {
  if (args.account?.provider !== "google") return true;
  return Boolean(args.profile?.email) && args.profile?.email_verified === true;
}

interface JwtArgs {
  token: JWT;
  user?: { id?: string } | null;
  account?: { provider?: string; providerAccountId?: string } | null;
  profile?: GoogleProfileLike | null;
  trigger?: "signIn" | "signUp" | "update";
}

export async function jwtCallback({ token, user, account, profile, trigger }: JwtArgs): Promise<JWT> {
  // Primeiro passo do login com Google: acha/cria o usuário e grava o id dele no token.
  if (account?.provider === "google" && profile && account.providerAccountId) {
    try {
      const appUser = await findOrCreateGoogleUser({
        sub: account.providerAccountId,
        email: profile.email,
        emailVerified: profile.email_verified === true,
        givenName: profile.given_name,
        familyName: profile.family_name,
        name: profile.name,
      });
      token.id = appUser.id;
      token.sub = appUser.id;
      token.name = appUser.username;
      token.profileComplete = isProfileComplete(appUser.birthDate);
      return token;
    } catch (err) {
      if (err instanceof GoogleAuthError) throw err;
      console.error("Falha ao criar/vincular usuário do Google:", err);
      throw err;
    }
  }

  // Login por e-mail/senha: o `user` vem do authorize().
  if (user?.id) token.id = user.id;

  // Relê o banco (nome de usuário e se a data de nascimento já foi informada):
  //  - no login e quando o cliente chama update(dados);
  //  - e SEMPRE que o token ainda diz "cadastro incompleto". Esse último caso é de propósito:
  //    `update()` SEM argumentos faz só um GET e o Auth.js não o trata como atualização
  //    (trigger "update"), então confiar só nele deixava o token preso em "incompleto"
  //    mesmo depois de o cadastro ter sido concluído. Quem está incompleto é raro e passa
  //    pouco tempo assim, então 1 consulta por leitura de sessão é barato.
  const stillIncomplete = token.profileComplete === false;
  if ((user || trigger === "update" || stillIncomplete) && token.id) {
    const row = await prisma.user.findUnique({
      where: { id: token.id },
      select: { username: true, birthDate: true },
    });
    if (row) {
      token.name = row.username;
      token.profileComplete = isProfileComplete(row.birthDate);
    }
  }
  return token;
}

export function sessionCallback<S extends { user?: object }>({
  session,
  token,
}: {
  session: S;
  token: JWT;
}): S {
  const user = session.user as { id?: string; profileComplete?: boolean } | undefined;
  if (user) {
    user.id = token.id as string;
    // Tokens antigos (sem o campo) vêm de contas por senha, sempre completas.
    user.profileComplete = token.profileComplete !== false;
  }
  return session;
}
