import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      /** false = entrou com o Google e ainda falta informar nome de usuário/data de nascimento. */
      profileComplete: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    profileComplete?: boolean;
  }
}
