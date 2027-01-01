import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations/auth.schema";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { firstName, lastName, username, email, birthDate, password } = parsed.data;

  // E-mail sem diferenciar maiúsculas (a conta do Google guarda em minúsculas).
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: { equals: normalizedEmail, mode: "insensitive" } }, { username }] },
  });

  if (existing) {
    return NextResponse.json(
      { error: "E-mail ou nome de usuário já cadastrado" },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: { firstName, lastName, username, email: normalizedEmail, birthDate, passwordHash },
    select: { id: true, username: true, email: true },
  });

  return NextResponse.json({ user }, { status: 201 });
}
