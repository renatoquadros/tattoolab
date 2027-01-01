"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { browserDeps, runCompleteProfile } from "@/lib/complete-profile-flow";

export function CompleteProfileForm({ defaultUsername, email }: { defaultUsername: string; email: string }) {
  const { update } = useSession();
  const [username, setUsername] = useState(defaultUsername);
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return; // evita envio duplo (duplo clique / Enter repetido)
    setLoading(true);
    setError(null);

    try {
      const result = await runCompleteProfile({ username, birthDate }, browserDeps(update));
      if (!result.ok) {
        setError(result.error);
        setLoading(false);
      }
      // Em caso de sucesso a página é trocada por navigate(); o botão fica "Salvando..." até lá.
    } catch (err) {
      // Mostra a causa no console do navegador (F12) para facilitar o diagnóstico.
      console.error("Falha ao concluir o cadastro:", err);
      setError("Não foi possível concluir agora. Verifique sua conexão e tente de novo.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-5 py-6 sm:py-16">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Falta pouco</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Você entrou como <span className="font-medium text-neutral-700">{email}</span>. Escolha um nome de usuário e
          informe sua data de nascimento para continuar.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs text-neutral-500">Nome de usuário</label>
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            minLength={3}
            maxLength={20}
            pattern="[a-z0-9_]+"
            title="Apenas letras minúsculas, números e underscore"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-neutral-500">Data de nascimento</label>
          <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
          <p className="mt-1 text-xs text-neutral-400">É preciso ter pelo menos 16 anos.</p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Salvando..." : "Concluir cadastro"}
        </Button>
      </form>
    </div>
  );
}
