# Throne of Olympus

A Greek-mythology open-world action RPG with 4-player online co-op, playable in the browser.

## Deploy on Render
1. Push this folder to a GitHub repository.
2. In Render: **New → Blueprint**, pick the repo (it reads `render.yaml`), or **New → Web Service** with:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
3. Open the `.onrender.com` URL. Share it with friends; one player hosts a party, the others join with its code.

The free plan sleeps after 15 minutes without visitors, so the first load after a pause can take about a minute.

## Run locally
```
npm install
npm start
```
Then open http://localhost:10000
