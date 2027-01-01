// Este seed não é mais necessário.
//
// Ele criava registros em `curated_tattoos` com fotos aleatórias do picsum.photos
// (que não são tatuagens) e usava `new PrismaClient()` sem o adapter exigido pelo
// Prisma 7, então não funcionava no seu projeto de qualquer forma.
//
// As imagens agora vêm da busca (Pixabay). A tabela `curated_tattoos` continua
// existindo e, se você inserir linhas nela, elas aparecem junto dos resultados.
console.log("Nada a fazer: as imagens de tatuagem agora vêm da API do Pixabay (veja o README).");
