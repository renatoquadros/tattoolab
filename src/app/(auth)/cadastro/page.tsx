import { googleEnabled } from "@/lib/auth";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default async function CadastroPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { error } = await searchParams;
  return <RegisterForm googleEnabled={googleEnabled} authError={typeof error === "string" ? error : undefined} />;
}
