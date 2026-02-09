FROM node:lts-alpine

WORKDIR /leia-designer-frontend

COPY . .

RUN npm install && \
    npm run build && \
    rm -rf $(npm get cache)

ENTRYPOINT ["node", "server.cjs"]
