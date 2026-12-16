This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Tests

```bash
bun run test:unit   # unit tests (bun test), e.g. the airport matcher
bun run cy:run:e2e  # end-to-end tests; needs `bun dev` running
```

## Data sources

The flight search fills in airport codes from the bundled `lib/airports/airports.json`, built from [OurAirports](https://ourairports.com/data/) data, which is in the public domain. It keeps large and medium airports that have an IATA code and scheduled flights. City codes that cover several airports (LON, NYC…) are kept by hand in `lib/airports/metros.ts`, and names that point at one airport (Wien, Barcelona, Heathrow…) in `lib/airports/places.ts`.

To refresh the data, download `airports.csv` from OurAirports and run:

```bash
bun run build:airports path/to/airports.csv
```

The script also lists city codes found in the data that differ from `metros.ts`. Commit the new `airports.json`; the CSV itself stays out of the repository.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
