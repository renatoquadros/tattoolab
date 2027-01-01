/**
 * Fluxo do botão "Concluir cadastro", separado do React para poder ser testado.
 * As dependências (fetch, atualizar sessão, navegar) são injetadas.
 */
export interface CompleteProfileInput {
  username: string;
  birthDate: string;
}

export interface CompleteProfileDeps {
  fetchFn: typeof fetch;
  /** `update` do useSession. */
  updateSession: (data: object) => Promise<unknown>;
  navigate: (url: string) => void;
}

export type CompleteProfileResult = { ok: true } | { ok: false; error: string };

/**
 * Ligação com o navegador. O `fetch` é EMBRULHADO numa arrow function de propósito: no navegador
 * ele só funciona chamado como função solta. Guardá-lo como propriedade de um objeto
 * (`{ fetchFn: fetch }`) e chamar `deps.fetchFn(...)` faz o `this` virar o objeto e o navegador
 * lança "TypeError: Illegal invocation" — a requisição nem sai. Foi exatamente este o bug.
 */
export function browserDeps(updateSession: CompleteProfileDeps["updateSession"]): CompleteProfileDeps {
  return {
    fetchFn: (input, init) => fetch(input, init),
    updateSession,
    navigate: (url) => window.location.assign(url),
  };
}

export async function runCompleteProfile(
  input: CompleteProfileInput,
  deps: CompleteProfileDeps
): Promise<CompleteProfileResult> {
  const { fetchFn } = deps; // chamado como função solta (ver browserDeps)
  const res = await fetchFn("/api/complete-profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    return { ok: false, error: (data as { error?: string }).error ?? "Não foi possível concluir agora." };
  }

  // ATENÇÃO: `update()` SEM argumentos faz só um GET na sessão e o Auth.js NÃO o trata como
  // atualização — o token continuaria "cadastro incompleto" e o usuário voltaria ao formulário.
  // Passar um objeto (mesmo vazio) faz o POST que dispara a releitura. Era este o bug.
  await deps.updateSession({});

  // Navegação completa (não só router.push): garante que o servidor renderize a próxima tela
  // já com o cookie de sessão atualizado.
  deps.navigate("/perfil");
  return { ok: true };
}
