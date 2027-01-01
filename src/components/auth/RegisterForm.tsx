"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleButton, OrDivider } from "@/components/auth/GoogleButton";
import { describeAuthError } from "@/components/auth/auth-errors";

export function RegisterForm({ googleEnabled, authError }: { googleEnabled: boolean; authError?: string }) {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    birthDate: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(describeAuthError(authError));
  const [loading, setLoading] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(data.error ?? "Erro ao criar conta");
      setLoading(false);
      return;
    }

    // login automático após cadastro
    await signIn("credentials", {
      email: form.email,
      password: form.password,
      redirect: false,
    });

    router.push("/perfil");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-sm space-y-5 py-6 sm:py-16">
      <h1 className="text-2xl font-semibold text-neutral-900">Criar conta</h1>

      <GoogleButton label="Cadastrar com o Google" enabled={googleEnabled} />
      {googleEnabled && (
        <>
          <p className="-mt-2 text-xs text-neutral-400">
            Com o Google é mais rápido: depois só pedimos o nome de usuário e a data de nascimento.
          </p>
          <OrDivider />
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex gap-3">
          <Input
            placeholder="Nome"
            value={form.firstName}
            onChange={(e) => update("firstName", e.target.value)}
            required
          />
          <Input
            placeholder="Sobrenome"
            value={form.lastName}
            onChange={(e) => update("lastName", e.target.value)}
            required
          />
        </div>
        <Input
          placeholder="Nome de usuário"
          value={form.username}
          onChange={(e) => update("username", e.target.value.toLowerCase())}
          required
        />
        <Input
          type="email"
          placeholder="E-mail"
          autoComplete="email"
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
          required
        />
        <div>
          <label className="mb-1 block text-xs text-neutral-500">Data de nascimento</label>
          <Input
            type="date"
            value={form.birthDate}
            onChange={(e) => update("birthDate", e.target.value)}
            required
          />
        </div>
        <Input
          type="password"
          placeholder="Senha"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
          required
        />
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Criando conta..." : "Criar conta"}
        </Button>
      </form>
      <p className="text-sm text-neutral-500">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-neutral-900 underline">
          Entrar
        </Link>
      </p>
    </div>
  );
}
