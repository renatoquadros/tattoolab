"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

/**
 * Sai da conta e leva para a página inicial.
 *
 * Antes era uma server action chamando `signOut()` SEM destino; nesse caso o Auth.js volta
 * para a página de onde a pessoa saiu (o perfil). Aqui o destino é explícito, e por ser o
 * `signOut` do cliente ele também limpa a sessão no navegador e nas outras abas abertas.
 */
export function SignOutButton() {
  return (
    <Button variant="outline" size="sm" onClick={() => signOut({ redirectTo: "/" })}>
      Sair
    </Button>
  );
}
