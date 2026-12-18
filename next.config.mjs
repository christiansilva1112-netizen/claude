/** @type {import('next').NextConfig} */
const nextConfig = {
  // Aumenta o limite de body para uploads de imagem base64
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  // Headers de segurança aplicados a todas as páginas
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Impede que o site seja carregado dentro de iframes (Clickjacking)
          { key: "X-Frame-Options", value: "DENY" },
          // Impede que o browser "adivinhe" o tipo de conteúdo (MIME sniffing)
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Não envia o endereço de origem ao navegar para outros sites
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Força conexão segura HTTPS por 1 ano
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          // Desativa funcionalidades desnecessárias do browser
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Controle de cache para dados sensíveis
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
