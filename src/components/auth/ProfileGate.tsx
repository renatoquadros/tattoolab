"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

/**
 * Quem entrou pelo Google e ainda não informou a data de nascimento é levado à tela
 * "Completar cadastro" em qualquer página (a regra de idade mínima vale para todos).
 * O servidor também bloqueia o salvamento enquanto o cadastro estiver incompleto.
 */
export function ProfileGate() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status !== "authenticated") return;
    if (session.user.profileComplete === false && pathname !== "/completar-cadastro") {
      router.replace("/completar-cadastro");
    }
  }, [status, session, pathname, router]);

  return null;
}
