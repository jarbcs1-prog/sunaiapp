#!/bin/sh
docker exec sunai-app-1 node -e "fetch('http://api:3001/health').then(r=>r.text()).then(t=>console.log('API-FETCH-OK:',t)).catch(e=>console.log('API-FETCH-FAIL:',e.message))"
