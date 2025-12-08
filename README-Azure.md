# Azure Deployment Guide (ChristmasRaffle)

This guide sets up two services on Azure:
- Frontend: Angular app on Azure Static Web Apps
- Backend: Node proxy on Azure App Service (Linux)

## Prerequisites
- Azure subscription
- GitHub repository connected to your project
- Repo branch: `main`

## Frontend: Azure Static Web Apps
1. Create Static Web App in Azure Portal.
   - Deployment source: GitHub
   - Select this repo and branch `main`
   - Build presets: Custom
   - App location: `/`
   - Output location: `dist/ChristmasRaffle`
   - API location: (leave empty)
2. After creation, set `AZURE_STATIC_WEB_APPS_API_TOKEN` in GitHub repo secrets.
3. Workflow: `.github/workflows/azure-static-web-apps.yml` builds and deploys on push to `main`.

## Backend: Azure App Service (Linux)
1. Create a Web App (Node 20).
   - Runtime stack: Node 20
   - Linux plan (Basic is fine)
2. Configure the app:
   - Startup command: `node tools/fetch-proxy/server.js`
   - Environment variables:
     - `API_KEY`: your 4fund API key
     - `USE_PUPPETEER`: `false` (recommended initially)
     - `TARGET_URL`: optional default fundraiser URL
3. In Azure Portal → Web App → Deployment Center → Get Publish Profile.
   - Add GitHub repo secrets:
     - `AZUREAPPSERVICE_PUBLISHPROFILE`: contents of publish profile XML
     - `AZURE_APP_SERVICE_NAME`: your web app name
4. The workflow `.github/workflows/azure-app-service.yml` deploys the proxy on push to files under `tools/fetch-proxy/`.

## Nginx (optional)
If you prefer a VM + Nginx, see the Debian VM instructions previously provided.

## Environment / Secrets Summary
- Frontend:
  - `AZURE_STATIC_WEB_APPS_API_TOKEN` (GitHub secret)
- Backend:
  - `AZUREAPPSERVICE_PUBLISHPROFILE` (GitHub secret)
  - `AZURE_APP_SERVICE_NAME` (GitHub secret)
  - App Service app settings: `API_KEY`, `USE_PUPPETEER`, `TARGET_URL`

## Notes
- Puppeteer can be heavy; start with `USE_PUPPETEER=false` and enable only if necessary. Ensure Chrome dependencies are present in App Service if enabling.
- For SPA routing in Static Web Apps, the default rewrite to `index.html` is handled automatically.
- Angular build output path is `dist/ChristmasRaffle` per `angular.json`.

## Troubleshooting
- Frontend build errors: ensure Node 20 in workflow, run `npm ci` and `npm run build` locally.
- Proxy deployment errors:
  - Check App Service logs (Log Stream) and `WEBSITES_ENABLE_APP_SERVICE_STORAGE`.
  - Verify Startup Command and environment variables.

## Quick Test
- Frontend URL: provided by Static Web Apps after deploy
- Backend: https://<your-app-service>.azurewebsites.net/api/donators/h3


