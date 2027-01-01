import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CompleteProfileForm } from "@/components/auth/CompleteProfileForm";

export default async function CompletarCadastroPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // Cadastro já completo (ou conta antiga por senha): nada a fazer aqui.
  if (session.user.profileComplete) redirect("/perfil");

  return (
    <CompleteProfileForm defaultUsername={session.user.name ?? ""} email={session.user.email ?? ""} />
  );
}
