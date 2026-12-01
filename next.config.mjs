const nextConfig = {
  output: "export",
  distDir: 'dist',
  basePath: "",
  reactCompiler: true,
  allowedDevOrigins: ['192.168.*.*'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;