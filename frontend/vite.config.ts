import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// /api 요청은 Spring Boot(기본 8080, 검증용 서버는 API_PORT로 바꿈)로 프록시
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': `http://localhost:${process.env.API_PORT ?? 8080}` } },
})
