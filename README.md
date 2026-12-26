# CSV Viewer

Open CSV and TSV files in a searchable table. Check column counts and export all matching rows to CSV.

**[Try the live online demo](https://xnian.app/text/csv-viewer/?utm_source=github&utm_medium=referral&utm_campaign=csv_viewer)**

## Run locally

Requires Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:4321/. Use `npm run build` to generate a static site in `dist/`.

## How to use this tool

1. **Try it.** The first row supplies headers. Search across columns and browse 100 matches per page. Export includes all matches.

## Frequently asked questions

### Can I find a city with a partial name?

The search matches part of a cell in any column and ignores letter case. Downloading the filtered CSV includes matching rows from every page. Example — jak → Jakarta,002

## License

[MIT](LICENSE). Third-party npm packages retain their own licenses.
