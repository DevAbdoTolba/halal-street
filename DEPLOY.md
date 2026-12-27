# Deploy دفتر / Deploy Daftar

الموقع تطبيق Next.js عادي. قاعدة البيانات Postgres عبر `DATABASE_URL`. بدونها يعمل محلياً على PGlite. النشر على Grok Build يبقى كما هو.

This is a normal Next.js app. Use any Postgres through `DATABASE_URL`. Without it, local runs use PGlite. Grok Build publishing stays the same.

## مشترك / Shared

1. أنشئ قاعدة Postgres مجانية على Neon أو Supabase.
2. انسخ `.env.example` واضبط `DATABASE_URL` و`OWNER_TOKEN` و`CRON_SECRET`.
3. `npm ci && npm run build && npm run db:setup`
4. التشغيل: `npm start`

1. Create a free Postgres database on Neon or Supabase.
2. Copy `.env.example` and set `DATABASE_URL`, `OWNER_TOKEN`, and `CRON_SECRET`.
3. `npm ci && npm run build && npm run db:setup`
4. Start with `npm start`.

لوحة المالك: `/analytics`. التحديث اليدوي ودخول المالك يستخدمان `OWNER_TOKEN` أو `OWNER_PASSWORD`.

اختيار الإحصائيات وجدول المتغيرات وأمثلة كل مزوّد في [`docs/ANALYTICS.md`](docs/ANALYTICS.md).

Analytics provider selection, the env table, and per-provider examples are in [`docs/ANALYTICS.md`](docs/ANALYTICS.md).

Owner dashboard: `/analytics`. Manual refresh and owner login use `OWNER_TOKEN` or `OWNER_PASSWORD`.

## Vercel

1. Import `DevAbdoTolba/halal-street`.
2. أضف متغيرات البيئة أعلاه. Vercel يضبط `VERCEL` تلقائياً.
3. Deploy. أمر البناء: `npm run build`.
4. في GitHub أضف `APP_URL` و`CRON_SECRET` حتى يعمل التحديث المجدول، لأن خادم Vercel لا يبقى يعمل طوال اليوم.

1. Import the repo.
2. Add the env vars above. Vercel sets `VERCEL` itself.
3. Deploy with build command `npm run build`.
4. Add GitHub secrets `APP_URL` and `CRON_SECRET` so the scheduled refresh still runs. The in-process scheduler does not stay alive on serverless.

## Netlify

1. New site from the GitHub repo.
2. Build command `npm run build`, publish uses the Next.js runtime.
3. أضف نفس متغيرات البيئة.
4. فعّل GitHub Action `EGX refresh` بنفس سرّي `APP_URL` و`CRON_SECRET`.

1. Create a site from the GitHub repo.
2. Build command `npm run build` with the Next.js runtime.
3. Add the same env vars.
4. Enable the `EGX refresh` GitHub Action with `APP_URL` and `CRON_SECRET`.

## Cloudflare

Cloudflare Workers لا يشغّل `next start` مباشرة. الأسهل خادم Node مثل Render أو VPS، وCloudflare أمامه كـ DNS/CDN. إن ظهر ترويسة `cf-ipcountry` تظهر الدولة في الإحصائيات. وإلا تظهر غير متاح.

Cloudflare Workers do not run `next start` directly. The simple path is a Node host such as Render or a VPS, with Cloudflare in front for DNS/CDN. If `cf-ipcountry` is present, analytics can show the country. Otherwise the country stays unavailable.

## استضافة ذاتية / Self-host

```bash
npm ci
npm run build
npm run db:setup
npm start
```

المجدول الداخلي يعمل على خادم Node دائم: الأحد–الخميس 10:05 و14:35 بتوقيت القاهرة. على الاستضافة التي تنام، اعتمد على GitHub Actions.

The in-process scheduler runs on a long-lived Node server: Sunday–Thursday 10:05 and 14:35 Cairo time. On a host that sleeps, use GitHub Actions.
