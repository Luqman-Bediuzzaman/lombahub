import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers(){
    const privatePaths=['/admin/:path*','/mitra/:path*','/workspace/:path*','/compare/:path*','/profile/:path*','/api/achievement/:path*','/api/monitoring/:path*','/api/feedback/:path*','/api/cron/:path*'];
    const noindex=[{key:'X-Robots-Tag',value:'noindex, nofollow'}];
    return [...privatePaths.map(source=>({source,headers:noindex})),...(process.env.VERCEL_ENV==='preview'?[{source:'/:path*',headers:noindex}]:[])];
  },
};
export default nextConfig;
