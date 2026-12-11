# The hosted copy of By Right: the Next.js app with the Relate directory store inside the image.
# Read-only by design: BYRIGHT_VAULT is not set, so the what-if reset route is off and nothing writes to either store.
FROM node:24-bookworm-slim
WORKDIR /repo
COPY app/package.json app/package-lock.json app/
RUN cd app && npm ci
COPY app app
COPY store store
# A saved what-if example: store/ plus a draft scenario holding one illustrative edit (RM4, 1,200 to 600 sq ft per unit).
COPY store.example store.example
COPY cookbook cookbook
ENV NEXT_TELEMETRY_DISABLED=1
RUN cd app && npm run build
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 BYRIGHT_MODEL_CACHE=/cache BYRIGHT_STORE=/repo/store.example
# The server user may write the framework's page cache and the search model download, and nothing else.
RUN mkdir /cache && chown -R node:node /cache app/.next
USER node
WORKDIR /repo/app
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
