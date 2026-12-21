# Included only inside the nifun.top TLS server (443).
root /opt/nifun-garden/current/dist;
location = /api/garden/world {
    proxy_pass http://127.0.0.1:17836;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_buffering off;
    proxy_read_timeout 75s;
}
location ^~ /api/garden/ {
    client_max_body_size 1m;
    proxy_pass http://127.0.0.1:17836;
    proxy_set_header Host $host;
    proxy_set_header X-Garden-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_cache off;
}
location = / {
    add_header Cache-Control "no-cache";
    try_files /index.html =404;
}
location ~ ^/(index\.html|registerSW\.js|sw\.js|manifest\.webmanifest|workbox-[a-z0-9]+\.js)$ {
    add_header Cache-Control "no-cache";
    try_files $uri @nifun_original_assets;
}
location ^~ /assets/ {
    try_files $uri @nifun_original_assets;
}
location @nifun_original_assets {
    proxy_pass http://127.0.0.1:80;
    include /etc/nginx/snippets/https-migration-20261013.inc;
}
