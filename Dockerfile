# Stage 1: compile the stylesheet. This stage has the development dependencies, which include Sass.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY src/web/styles ./src/web/styles
RUN npm run build:css

# Stage 2: the image that runs. Production dependencies, the source and the compiled stylesheet.
# There is no compile step for the code: Node runs the TypeScript directly.
FROM node:24-slim
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY --from=build /app/public ./public

# The official image comes with an unprivileged user called node.
USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:' + process.env.PORT + '/health').then((res) => process.exit(res.ok ? 0 : 1), () => process.exit(1))"

# The array form runs node as the main process, so it receives SIGTERM and can shut down cleanly.
CMD ["node", "src/server.ts"]
