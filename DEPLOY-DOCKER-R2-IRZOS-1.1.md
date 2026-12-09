# Aurora Demo Backend — R2 / irzOS 1.1 (x86_64)

Demo-only image with the **irzOS 1.1** profile (`r2-irzos-1.1`, R2/RL22w,
MediaTek) and the Donyx-flavoured Aurora Vue 2 frontend from the `compressed` line. It is separate from the Donyx
image: the default profile and frontend are not replaced.

## Package contents

| File | Purpose |
| --- | --- |
| `aurora-demo-backend-2026-12-07-r2-irzos-1.1-amd64.tar` | Docker image archive, `linux/amd64` |
| `aurora-demo-backend-2026-12-07-r2-irzos-1.1-amd64.tar.sha256` | SHA-256 checksum |
| `docker-compose.deploy.r2-irzos-1.1.yml` | Compose file for the same image |

Image name/tag after loading:

```text
aurora-demo-backend:2026-12-07-r2-irzos-1.1-amd64
```

## 1. Copy files to the server

```sh
scp aurora-demo-backend-2026-12-07-r2-irzos-1.1-amd64.tar* \
    docker-compose.deploy.r2-irzos-1.1.yml \
    user@server:/opt/aurora-demo-r2/
```

## 2. Verify and load

```sh
cd /opt/aurora-demo-r2
sha256sum -c aurora-demo-backend-2026-12-07-r2-irzos-1.1-amd64.tar.sha256
docker load -i aurora-demo-backend-2026-12-07-r2-irzos-1.1-amd64.tar
docker image inspect aurora-demo-backend:2026-12-07-r2-irzos-1.1-amd64 \
  --format '{{.Architecture}} {{.Os}}'
```

Expected:

```text
amd64 linux
```

## 3. Start

```sh
docker rm -f aurora-demo-r2 2>/dev/null || true
docker run -d \
  --name aurora-demo-r2 \
  --hostname aurora-demo-r2 \
  --restart unless-stopped \
  -p 8080:8080 \
  -e PORT=8080 \
  -e DEMO_PROFILE=r2-irzos-1.1 \
  -e FRONTEND_DIST=/app/frontend/aurora \
  -e DEMO_SESSION_TTL=3600 \
  -e DEMO_MAX_SESSIONS=200 \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,nodev \
  --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --memory 256m \
  --pids-limit 100 \
  aurora-demo-backend:2026-12-07-r2-irzos-1.1-amd64
```

Or:

```sh
docker compose -f docker-compose.deploy.r2-irzos-1.1.yml up -d
```

## 4. Verify

```sh
curl http://127.0.0.1:8080/healthz
```

Expected:

```json
{"ok":true,"sessions":0}
```

Frontend title:

```sh
curl -s http://127.0.0.1:8080/ | grep -o '<title>[^<]*</title>'
```

Expected:

```text
<title>Donyx - Control Panel</title>
```

Profile check: `@schemas` returns 72 visible and 3 hidden schemas; dashboard
contains the R2 board (`RL22w`, MediaTek) and firmware `1.1.2`.

Login: any non-empty username, any password.

## Fixtures override

Fixtures can be mounted into the container and applied over the selected
profile without rebuilding the image:

```sh
DEMO_FIXTURES_DIR=./my-fixtures \
DEMO_FIXTURES=/fixtures/fixtures.json \
docker compose -f docker-compose.deploy.r2-irzos-1.1.yml \
  -f docker-compose.fixtures.yml up -d
```

Several files are merged in order:

```sh
DEMO_FIXTURES_DIR=./my-fixtures \
DEMO_FIXTURES=/fixtures/base.json,/fixtures/extra.json \
docker compose -f docker-compose.deploy.r2-irzos-1.1.yml \
  -f docker-compose.fixtures.yml up -d
```

A fixture file is either:

- an object in the `fixtures/fixtures.json` shape
  (`source`, `hostname`, `model`, `serial`, `list`, `hidden`, `data`),
  optionally with `dashboard`;
- a JSON array in the `fixtures/dashboard.json` shape.

Files are applied in order: `data` overrides by path, `list`/`hidden` are
united, `dashboard` comes from the last file that provides it. The same can be
passed on the command line:

```sh
node src/server.mjs --fixtures /fixtures/base.json --fixtures /fixtures/extra.json
```

## Notes

- The Donyx image (`aurora-demo-backend:2026-12-07-donyx-amd64`) remains
  unchanged; this image is an additional profile.
- The profile is selected by `DEMO_PROFILE=r2-irzos-1.1` and uses
  `/app/frontend/aurora`.
- Data is in memory and is reset when the container is removed.
