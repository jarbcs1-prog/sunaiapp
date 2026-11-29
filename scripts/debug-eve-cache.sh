#!/bin/sh
docker run --rm --entrypoint sh sunai-agent -c 'grep -oE ".{120}set together.{300}" /app/apps/agent/node_modules/.cache/eve/authored-modules/e9a157663762b9d4a11e965258c2f6c30f72613b.mjs | head -1'
