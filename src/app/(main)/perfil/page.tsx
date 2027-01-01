"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { SavedTattooCard, type SavedTattooItem } from "@/components/profile/SavedTattooCard";
import { Button } from "@/components/ui/button";

export default function PerfilPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [tattoos, setTattoos] = useState<SavedTattooItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
      return;
    }
    if (status !== "authenticated") return;

    fetch("/api/save-tattoo")
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => setTattoos(data.tattoos ?? []))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [status, router]);

  async function handleDelete(id: string) {
    const previous = tattoos;
    setTattoos((prev) => prev.filter((t) => t.id !== id));
    const res = await fetch("/api/save-tattoo", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) setTattoos(previous); // desfaz se o servidor recusar
  }

  if (status === "loading" || loading) {
    return <p className="text-neutral-400">Carregando perfil...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Meu perfil</h1>
          <p className="text-sm text-neutral-500">
            Olá, {session?.user?.name}. Aqui estão os testes que você salvou
            {tattoos.length > 0 && ` (${tattoos.length})`}.
          </p>
        </div>
        <Link href="/">
          <Button variant="outline" size="sm">Buscar mais tatuagens</Button>
        </Link>
      </div>

      {loadError && <p className="text-sm text-red-500">Não foi possível carregar seus itens agora.</p>}

      {tattoos.length === 0 && !loadError ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 py-16 text-center">
          <p className="text-neutral-500">Você ainda não salvou nenhum teste.</p>
          <p className="mt-1 text-sm text-neutral-400">
            Escolha uma tatuagem, envie a foto do seu corpo e toque em &ldquo;Salvar&rdquo;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {tattoos.map((t) => (
            <SavedTattooCard key={t.id} item={t} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
