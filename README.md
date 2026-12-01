<div align="center">

<img src="https://user-images.githubusercontent.com/11615615/146594532-b7aeb31d-5b52-43c8-8216-4183ce4e24a5.png" alt="Actï" width="420">

**What should we do in Québec? A bilingual, open source guide to outings, season by season.**

[**acti.quebec**](https://www.acti.quebec) · An [h2t.club](https://www.h2t.club) initiative

[![MIT license](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<img src="docs/screenshot.jpg" alt="Actï home page: pick a season, search and browse activities" width="820">

</div>

## About

After two years spent surveying Québec, we gathered our adventures in one place: places to go without taking a plane, sorted by season, price and carbon footprint. The platform is reusable: swap the data and it can list anything you want.

## Features

- Browse by season, search, and filter by price, carbon footprint or kid-friendliness
- Map view
- Illustrated slow-travel stories
- French and English
- Newsletter sign-up

## Getting started

You need Node.js and a [Supabase](https://supabase.com) project.

```bash
git clone https://github.com/AlexisAnzieu/Acti.git
cd Acti
npm install
cp .env.example .env.local   # fill in your credentials
npm run dev                  # http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `APP_SUPABASE_URL`, `APP_SUPABASE_ANON_KEY` | Activity database |
| `NEXT_PUBLIC_BASE_URL` | Public URL of the site |
| `SIB_API_KEY` | Newsletter (Brevo, formerly Sendinblue) |

## Database

Activities live in an `activity` table. TypeScript types are in [`type/supabase.ts`](type/supabase.ts).

<details>
<summary>Schema</summary>

| Column | Type |
| --- | --- |
| id | uuid |
| created_at | timestamp with time zone |
| name | jsonb |
| description | jsonb |
| compagny | text |
| picture_url | text |
| address | text |
| city | text |
| postal_code | text |
| location | json |
| phone | text |
| email | text |
| website | text |
| social_media | json |
| price | bigint |
| carbon_footprint | bigint |
| review | jsonb |
| seasons | ARRAY |

</details>

## Project structure

```text
pages/            Home, activities, trips and API routes
component/        Interface components
content/trip/     Travel stories
helpers/          Supabase client and formatting
public/locales/   French and English texts
theme.ts          Chakra UI theme
```

## Tech stack

Next.js 14, React 18, TypeScript, Chakra UI, Supabase, Leaflet, next-i18next, Vercel.

## Contributing

Know a great outing, or found a bug? Open an [issue](https://github.com/AlexisAnzieu/Acti/issues) or a pull request.

## License

[MIT](LICENSE)
