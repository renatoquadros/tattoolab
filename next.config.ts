import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Konva (usado no try-on) resolve para "index-node.js" no servidor, que exige o
  // módulo opcional "canvas". Ele só roda no navegador, então marcamos como externo.
  webpack: (config) => {
    config.externals = Array.isArray(config.externals)
      ? [...config.externals, { canvas: "canvas" }]
      : [config.externals, { canvas: "canvas" }].filter(Boolean);
    return config;
  },
};

export default nextConfig;
