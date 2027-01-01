import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth.schema";
import { jwtCallback, sessionCallback, signInCallback } from "@/lib/auth-callbacks";

/** O botão "Entrar com Google" só aparece se as duas variáveis estiverem no .env. */
export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Sessão em JWT; sem adapter (o PrismaAdapter padrão não conhece o nosso modelo User).
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findFirst({
          where: { email: { equals: parsed.data.email.trim(), mode: "insensitive" } },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.username,
        };
      },
    }),
    ...(googleEnabled
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            // Deixa a pessoa escolher a conta Google (em vez de entrar direto na última usada).
            authorization: { params: { prompt: "select_account" } },
          }),
        ]
      : []),
  ],
  callbacks: {
    signIn: ({ account, profile }) => signInCallback({ account, profile }),
    jwt: ({ token, user, account, profile, trigger }) =>
      jwtCallback({ token, user, account, profile, trigger }),
    session: ({ session, token }) => sessionCallback({ session, token }),
  },
});
