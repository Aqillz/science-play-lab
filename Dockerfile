FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_PATH=/var/data/lab.sqlite
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY index.html styles.css ./
COPY src ./src
COPY content ./content
COPY server ./server
COPY multiplayer ./multiplayer
RUN mkdir -p /var/data && chown node:node /var/data
USER node
EXPOSE 3000
CMD ["node", "server/index.js"]
