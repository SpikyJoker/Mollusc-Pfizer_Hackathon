# Mollusc

Mollusc helps managers turn notes and documents into organised notes and calendar events.

## Run locally

From the repository root:
Download dependencies
```sh
npm install
```
Run the frontend
```sh
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` to type-check the app and generate a production bundle.

## Example workflow

Select sources and set scan preferences, then start a scan. Review the files as they appear, choose from suggested titles, and download the resulting Markdown notes or calendar event. Scan settings are stored in the browser. The target folder is a saved preference. Browser download settings control where exports land.

The frontend uses a mocked scan response. The local backend integration will handle file discovery, hashing, temporary staging and model inference.

## License

MIT. See [LICENSE](LICENSE).
