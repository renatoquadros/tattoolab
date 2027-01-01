import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";

/**
 * Armazenamento das imagens que o usuário salva (a tatuagem escolhida e o
 * resultado do teste no corpo).
 *
 *  - Se CLOUDINARY_* estiver configurado no .env, usa o Cloudinary.
 *  - Caso contrário, grava em disco (pasta .uploads/ na raiz do projeto) e
 *    serve por /api/uploads/<arquivo>. Ótimo para desenvolvimento; em
 *    produção serverless (Vercel) o disco é efêmero — configure o Cloudinary.
 */

const LOCAL_DIR = path.join(process.cwd(), ".uploads");
const LOCAL_PREFIX = "/api/uploads/";
const FILE_NAME_RE = /^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/;

export const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

function cloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export interface StoredFile {
  url: string;
}

export async function storeImage(buffer: Buffer, ext: string): Promise<StoredFile> {
  const id = randomUUID();

  if (cloudinaryConfigured()) {
    configureCloudinary();
    const url = await new Promise<string>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: "tattoolab", public_id: id, resource_type: "image", overwrite: false },
        (error, result) => {
          if (error || !result) return reject(error ?? new Error("Upload falhou"));
          resolve(result.secure_url);
        }
      );
      stream.end(buffer);
    });
    return { url };
  }

  await mkdir(LOCAL_DIR, { recursive: true });
  const name = `${id}.${ext}`;
  await writeFile(path.join(LOCAL_DIR, name), buffer);
  return { url: `${LOCAL_PREFIX}${name}` };
}

/** True se a URL aponta para um arquivo que NÓS armazenamos. */
export function isOwnStoredUrl(url: string): boolean {
  if (url.startsWith(LOCAL_PREFIX)) return FILE_NAME_RE.test(url.slice(LOCAL_PREFIX.length));
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  return Boolean(cloud && url.startsWith(`https://res.cloudinary.com/${cloud}/`) && url.includes("/tattoolab/"));
}

export async function deleteStoredImage(url: string | null | undefined): Promise<void> {
  if (!url || !isOwnStoredUrl(url)) return;

  try {
    if (url.startsWith(LOCAL_PREFIX)) {
      await unlink(path.join(LOCAL_DIR, url.slice(LOCAL_PREFIX.length)));
      return;
    }
    if (cloudinaryConfigured()) {
      configureCloudinary();
      const match = url.match(/\/(tattoolab\/[a-f0-9-]{36})\.[a-z]+$/);
      if (match) await cloudinary.uploader.destroy(match[1]);
    }
  } catch (err) {
    // Apagar o arquivo é "melhor esforço"; o registro no banco já foi removido.
    console.error("Não foi possível apagar o arquivo armazenado:", err);
  }
}

export async function readLocalFile(name: string): Promise<{ data: Buffer; contentType: string } | null> {
  if (!FILE_NAME_RE.test(name)) return null;
  try {
    const data = await readFile(path.join(LOCAL_DIR, name));
    const ext = name.split(".").pop() ?? "png";
    return { data, contentType: MIME_BY_EXT[ext] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}
