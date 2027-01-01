import { googleEnabled } from "@/lib/auth";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { error } = await searchParams;
  return <LoginForm googleEnabled={googleEnabled} authError={typeof error === "string" ? error : undefined} />;
}
