import Link from "next/link";
import { auth } from "@/lib/auth";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { Button } from "@/components/ui/button";

export async function Navbar() {
  const session = await auth();

  return (
    <header className="border-b border-neutral-100 bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="inline-flex min-h-11 items-center text-lg font-semibold tracking-tight text-neutral-900">
          TattooLab
        </Link>

        <nav className="flex items-center gap-3 sm:gap-4">
          {session?.user ? (
            <>
              <Link href="/perfil" className="inline-flex min-h-11 items-center text-sm text-neutral-600 hover:text-neutral-900">
                Meu perfil
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="inline-flex min-h-11 items-center text-sm text-neutral-600 hover:text-neutral-900">
                Entrar
              </Link>
              <Link href="/cadastro">
                <Button size="sm">Criar conta</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
