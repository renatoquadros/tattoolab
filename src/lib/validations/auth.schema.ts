import { z } from "zod";
import { MIN_AGE_YEARS, isOldEnough } from "@/lib/profile";

const usernameField = z
  .string()
  .min(3, "Mínimo de 3 caracteres")
  .max(20, "Máximo de 20 caracteres")
  .regex(/^[a-z0-9_]+$/, "Apenas letras minúsculas, números e underscore");

const birthDateField = z.coerce
  .date({ invalid_type_error: "Data de nascimento inválida" })
  // Limite inferior: evita datas absurdas e, principalmente, a data-sentinela "não informada".
  .refine((date) => date.getTime() > Date.UTC(1905, 0, 1), "Data de nascimento inválida")
  .refine((date) => isOldEnough(date), `Você precisa ter pelo menos ${MIN_AGE_YEARS} anos`);

/** Segunda etapa de quem entrou com o Google: escolher o usuário e informar a idade. */
export const completeProfileSchema = z.object({
  username: usernameField,
  birthDate: birthDateField,
});

export const registerSchema = z.object({
  firstName: z.string().min(2, "Nome muito curto"),
  lastName: z.string().min(2, "Sobrenome muito curto"),
  username: usernameField,
  email: z.string().email("E-mail inválido"),
  birthDate: birthDateField,
  password: z
    .string()
    .min(8, "Mínimo de 8 caracteres")
    .regex(/[A-Z]/, "Precisa de uma letra maiúscula")
    .regex(/[0-9]/, "Precisa de um número"),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Senha obrigatória"),
});

export type LoginInput = z.infer<typeof loginSchema>;
