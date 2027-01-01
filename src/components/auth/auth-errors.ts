/** Mensagens amigáveis para os códigos de erro que o Auth.js coloca na URL (?error=...). */
export function describeAuthError(code: string | undefined): string | null {
  if (!code) return null;
  switch (code) {
    case "AccessDenied":
      return "Não foi possível entrar com o Google. Confirme que o e-mail da sua conta Google está verificado e tente de novo.";
    case "Configuration":
      return "O login com Google não está configurado corretamente neste servidor.";
    case "OAuthCallbackError":
    case "OAuthSignin":
    case "Callback":
    case "OAuthAccountNotLinked":
      return "Algo deu errado ao entrar com o Google. Tente novamente.";
    case "CredentialsSignin":
      return "E-mail ou senha inválidos.";
    default:
      return "Não foi possível entrar. Tente novamente.";
  }
}
