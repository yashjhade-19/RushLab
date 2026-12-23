# Serve the exact tested offline release. Regenerate it with npm run release.
FROM nginx:alpine
COPY --chmod=644 RushLab.html /usr/share/nginx/html/index.html
EXPOSE 80
