import type { NextConfig } from "next";

const apiUrl =
    process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
    env: {
        NEXT_PUBLIC_API_URL: apiUrl,
    },

    async rewrites() {
        return [
            {
                source: "/api/auth/:path*",
                destination: `${apiUrl}/api/auth/:path*`,
            },
            {
                source: "/inbound/:path*",
                destination: `${apiUrl}/inbound/:path*`,
            },
        ];
    },

    transpilePackages: ["@sunai/auth", "@sunai/db", "@sunai/ui"],

    serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],

    images: {
        formats: ["image/avif", "image/webp"],
        remotePatterns: [
            { protocol: "https", hostname: "**blob.vercel-storage.com" },
        ],
    },

    experimental: {
        optimizePackageImports: ["@carbon/icons-react", "recharts"],
    },

    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    {
                        key: "Content-Security-Policy",
                        value:
                            "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https: blob:; connect-src 'self' https://*.blob.vercel-storage.com wss://agent.deepgram.com ws://localhost:3001 wss://sunaiapp.duckdns.org; frame-ancestors 'none'",
                    },
                    { key: "X-Frame-Options", value: "DENY" },
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    {
                        key: "Referrer-Policy",
                        value: "strict-origin-when-cross-origin",
                    },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), microphone=(self), geolocation=()",
                    },
                    ...(process.env.NODE_ENV === "production"
                        ? [
                            {
                                key: "Strict-Transport-Security",
                                value: "max-age=31536000; includeSubDomains; preload",
                            },
                        ]
                        : []),
                ],
            },
        ];
    },
};

export default nextConfig;
