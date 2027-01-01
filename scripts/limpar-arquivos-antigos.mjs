#!/usr/bin/env node
/**
 * Remove os arquivos da versão anterior (corpos artificiais), que o zip não apaga ao ser
 * extraído por cima do projeto. Funciona no Windows, macOS e Linux:
 *
 *     node scripts/limpar-arquivos-antigos.mjs
 *
 * Só apaga a lista fixa abaixo, dentro da pasta do projeto. Se algum não existir, ignora.
 * Sem esta limpeza o `next build` pode falhar (arquivos antigos usam tipos que não existem mais).
 */
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const OBSOLETOS = [
  "public/body", // 70 imagens de corpo artificial
  "tools", // gerador das imagens (gen_body_images.py)
  "src/lib/body", // body-art.ts (+ JSON antigo)
  "src/constants/bodyParts.ts",
  "src/components/tryon/BodyPartPicker.tsx",
  "src/components/search/TattooPickerModal.tsx",
];

let removidos = 0;
for (const rel of OBSOLETOS) {
  const alvo = path.resolve(root, rel);
  if (!alvo.startsWith(root + path.sep)) continue; // nunca sai da pasta do projeto
  if (existsSync(alvo)) {
    rmSync(alvo, { recursive: true, force: true });
    console.log("removido:", rel);
    removidos++;
  }
}
console.log(removidos ? `\nPronto: ${removidos} item(ns) removido(s).` : "Nada a remover: já está limpo.");
