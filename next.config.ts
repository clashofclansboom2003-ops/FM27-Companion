import type { NextConfig } from "next";

const nextConfig: NextConfig = { outputFileTracingIncludes: { "/": ["./catalog/*.gz"], "/portrait/*": ["./catalog/*-*.gz"] } };

export default nextConfig;
