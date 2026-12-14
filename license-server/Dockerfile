FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs crypto.mjs db.mjs admin.html sync-key.mjs ./
ENV HOST=0.0.0.0
ENV PORT=8787
ENV DATA_DIR=/app/data
VOLUME ["/app/data"]
EXPOSE 8787
CMD ["node", "server.mjs"]
