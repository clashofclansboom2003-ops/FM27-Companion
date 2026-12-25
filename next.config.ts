import type { NextConfig } from "next";

const nextConfig: NextConfig = { outputFileTracingIncludes: { "/": ["./catalog/*.gz"] } };

export default nextConfig;
