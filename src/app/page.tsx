import Link from "next/link";
import { SearchBar } from "@/components/search/SearchBar";
import { CATEGORIES } from "@/constants/categories";

export default function HomePage() {
  return (
    <div className="space-y-10 sm:space-y-14">
      <section className="flex flex-col items-center gap-5 py-8 text-center sm:gap-6 sm:py-16">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-neutral-900 sm:text-5xl">
          Encontre a tatuagem certa. Experimente antes de tatuar.
        </h1>
        <p className="max-w-xl text-neutral-500">
          Busque por estilo, categoria ou palavra-chave, escolha o desenho e veja como ele fica na
          foto do seu próprio corpo antes de decidir.
        </p>
        <SearchBar />
        <p className="text-sm text-neutral-500">
          Já tem um decalque baixado?{" "}
          <Link href="/try-on/upload" className="font-medium text-neutral-900 underline underline-offset-2">
            Envie o seu e teste na sua foto
          </Link>
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-medium text-neutral-800">Categorias</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/categoria/${category.slug}`}
              className="flex items-center justify-center rounded-2xl border border-neutral-200 bg-white px-4 py-8 text-center text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50"
            >
              {category.label}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-medium text-neutral-800">Como funciona</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["1", "Escolha a tatuagem", "Busque por palavra-chave ou navegue pelas categorias."],
            ["2", "Envie a foto do seu corpo", "Tire uma foto na hora ou escolha da galeria do celular."],
            ["3", "Posicione e ajuste", "Arraste e use dois dedos para aumentar, diminuir e girar."],
            ["4", "Salve e baixe", "Guarde no perfil e baixe o teste ou só a tatuagem."],
          ].map(([n, title, text]) => (
            <li key={n} className="rounded-2xl border border-neutral-200 bg-white p-5">
              <span className="mb-3 flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
                {n}
              </span>
              <p className="font-medium text-neutral-900">{title}</p>
              <p className="mt-1 text-sm text-neutral-500">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
