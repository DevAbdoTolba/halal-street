# نشر الدفتر / Deploy Daftar

الدفتر تطبيق Next.js عادي. قاعدة البيانات Postgres عبر `DATABASE_URL`. بدونها يعمل محلياً على PGlite. النشر على Grok Build يبقى كما هو.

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

## Vercel + Neon

- في إعدادات المشروع استخدم Node.js 24 واربط قاعدة Neon في فرانكفورت. خليك على نفس رابط الموقع بعد النشر عشان تسجيلات المتصفح تفضل متاحة.
- قبل تغيير الموقع، من إعدادات «دفتري» اضغط «نزّل نسخة احتياطية»، وعلى الموقع الجديد اختار «استرجع نسخة من ملف». النسخة دي مش بتشمل بيانات المحفظة والتداول المخزنة على الخادم.

1. Use a Next.js project with Node.js 24. Vercel functions run in Frankfurt next to the Neon database. Use an empty database on the first deployment. Keep previews on separate branches with their own environment variables.
2. Set production secrets in Vercel. Use the pooled Neon URI for `DATABASE_URL`. Setup derives the direct Neon host for migrations and seeding. Both use verified TLS. Set `DATABASE_URL_UNPOOLED` only to supply a separate migration connection. Set a strong random `CRON_SECRET`. Owner login is disabled unless `OWNER_PASSWORD` or `OWNER_TOKEN` is configured. Keep these values out of git, client code and build logs.
3. The build in `vercel.json` runs the migrations and seeds the bundled market data once. Missing production connection settings or cron credentials stop the build. No Grok database credentials are needed to start a fresh instance.
4. Two daily Vercel Cron triggers run in the 08:00 and 12:00 UTC hours. The server checks Cairo time, skips Friday and Saturday and ignores completed slots. Vercel adds the bearer token. Leave the alternative GitHub Actions scheduler disabled for this URL.
5. Check `/api/bootstrap` for 45 stocks and 132 monthly observations on the first build. An anonymous request to `/api/cron/refresh` must return HTTP 401. Use two separate browser profiles to check that test notes and practice balances stay separate.
6. The new origin cannot read local storage or visitor cookies from the previous domain. Use the notebook backup and restore controls before retiring the old site. Migrating existing server data requires a separate export and an account mapping. Never publish an export as a project asset.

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
