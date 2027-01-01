"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleButton, OrDivider } from "@/components/auth/GoogleButton";
import { describeAuthError } from "@/components/auth/auth-errors";

export function LoginForm({ googleEnabled, authError }: { googleEnabled: boolean; authError?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(describeAuthError(authError));
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await signIn("credentials", { email, password, redirect: false });

    if (res?.error) {
      setError("E-mail ou senha inválidos. Se você criou a conta com o Google, use o botão do Google.");
      setLoading(false);
      return;
    }

    router.push("/perfil");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-sm space-y-5 py-6 sm:py-16">
      <h1 className="text-2xl font-semibold text-neutral-900">Entrar</h1>

      <GoogleButton label="Entrar com o Google" enabled={googleEnabled} />
      {googleEnabled && <OrDivider />}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          type="email"
          placeholder="E-mail"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          type="password"
          placeholder="Senha"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </Button>
      </form>
      <p className="text-sm text-neutral-500">
        Não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-neutral-900 underline">
          Cadastre-se
        </Link>
      </p>
    </div>
  );
}
