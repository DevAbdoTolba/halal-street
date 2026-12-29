# Analytics / الإحصائيات

الدفتر يجمع إحصائيات مجهولة داخل قاعدته، ويمكنه تمرير الأحداث إلى مزوّدين خارجيين. الاختيار صريح عبر البيئة. إذا لم يُضبط `ANALYTICS_PROVIDERS` فالمزوّد الوحيد هو `builtin`.

Daftar stores anonymous first-party stats in its own database and can fan events out to optional providers. Selection is explicit. If `ANALYTICS_PROVIDERS` is unset, only `builtin` runs. A credential sitting in the environment does not turn that provider on by itself.

## الاختيار / Selection

`ANALYTICS_PROVIDERS` و`NEXT_PUBLIC_ANALYTICS_PROVIDERS` قائمة مفصولة بفواصل. الحالة والمسافات لا تهم، والتكرار يُتجاهل.

- فارغ أو غير مضبوط: `builtin` فقط
- `builtin,clarity`
- `vercel,umami`
- `all`: كل مزوّد اكتملت بياناته
- `none`: إيقاف الجامع المدمج وإشارة المتصفح وكل المزوّدين

مزوّد مذكور بلا بياناته يُتخطى مع تحذير في سجل الخادم، ولا يوقف الدفتر. الاسم غير المعروف يُتجاهل مع تحذير. `vercel` خارج Vercel لا يعمل ويُسجَّل تحذير، إلا إذا ضُبط `NEXT_PUBLIC_VERCEL_ANALYTICS=1`.

Set both variables to the same comma-separated list. Unset means `builtin` only. `all` enables every provider whose credentials exist. `none` disables the built-in collector, the client beacon, and every third party. A listed provider with missing or invalid credentials is skipped with one server warning. Unknown names are ignored. `vercel` off Vercel is a no-op with a warning unless `NEXT_PUBLIC_VERCEL_ANALYTICS=1`.

لا يُحمَّل أي مزوّد قبل قبول إقرار الدخول. Do Not Track وGlobal Privacy Control محترمان افتراضياً. الزيارات المحلية وpreview متوقفة افتراضياً. فشل سكربت أو مانع إعلانات لا يكسر الصفحة: `track()` يضع الحدث في طابور قصير ثم يسقطه. إذا تعذرت قاعدة البيانات يتجاهل الجامع الطلب بهدوء.

The notebook never sends balances, goals or personal notes to analytics. Clarity session replay is limited to `/tools` and requires a separate, unchecked opt-in on the disclaimer. Existing visitors can opt in or withdraw through إقرار إخلاء المسؤولية in the tool footer. On withdrawal the page reloads to unload the tag. The [Clarity consent API](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2) receives analytics storage permission only after opt-in and advertising storage stays denied. Financial tool content uses `data-clarity-mask`. Keep masking enabled in Clarity. No provider loads before the disclaimer is accepted. DNT/GPC are respected by default. Bots and owner visits are skipped. Localhost, `next dev`, and preview deployments are skipped by default. A blocked script does not break the page: `track()` queues briefly, then drops the event. If the database is down, ingest is skipped and pages keep working.

## المتغيرات / Environment

| Name | Required | Default | Example | Provider |
| --- | --- | --- | --- | --- |
| `ANALYTICS_PROVIDERS` | optional | `builtin` | `builtin,clarity` | all |
| `NEXT_PUBLIC_ANALYTICS_PROVIDERS` | optional | same as above | `builtin,clarity` | all |
| `ANALYTICS_ENABLED` | optional | `1` | `0` | builtin |
| `NEXT_PUBLIC_ANALYTICS` | optional | `1` | `0` | builtin |
| `ANALYTICS_RESPECT_DNT` | optional | `1` | `0` | all |
| `NEXT_PUBLIC_ANALYTICS_RESPECT_DNT` | optional | `1` | `0` | all |
| `ANALYTICS_DISABLE_IN_DEV` | optional | `1` | `0` | all |
| `NEXT_PUBLIC_ANALYTICS_DISABLE_IN_DEV` | optional | `1` | `0` | all |
| `NEXT_PUBLIC_CLARITY_PROJECT_ID` | if clarity | empty | `abcd1234` | clarity |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | if umami | empty | `2c1e...` UUID | umami |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL` | if umami | empty | `https://cloud.umami.is/script.js` | umami |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | if plausible | empty | `daftar.example` | plausible |
| `NEXT_PUBLIC_PLAUSIBLE_SCRIPT_URL` | optional | Plausible cloud script | `https://plausible.io/js/script.js` | plausible |
| `VERCEL` | set by Vercel | empty | `1` | vercel |
| `NEXT_PUBLIC_VERCEL_ANALYTICS` | optional | empty | `1` | vercel |
| `DATABASE_URL` | for stored stats | empty, local PGlite | Neon URL | builtin |

## أمثلة / Combos

```bash
# First-party only. This is the default.
ANALYTICS_PROVIDERS=builtin
NEXT_PUBLIC_ANALYTICS_PROVIDERS=builtin

# First-party plus Clarity
ANALYTICS_PROVIDERS=builtin,clarity
NEXT_PUBLIC_ANALYTICS_PROVIDERS=builtin,clarity
NEXT_PUBLIC_CLARITY_PROJECT_ID=abcd1234

# Vercel plus Umami, no first-party collector
ANALYTICS_PROVIDERS=vercel,umami
NEXT_PUBLIC_ANALYTICS_PROVIDERS=vercel,umami
NEXT_PUBLIC_UMAMI_WEBSITE_ID=2c1e0b7a-4d3a-4f1a-9c2b-7a6d5e4f3a21
NEXT_PUBLIC_UMAMI_SCRIPT_URL=https://cloud.umami.is/script.js

# Everything that has credentials
ANALYTICS_PROVIDERS=all
NEXT_PUBLIC_ANALYTICS_PROVIDERS=all

# Off
ANALYTICS_PROVIDERS=none
NEXT_PUBLIC_ANALYTICS_PROVIDERS=none
```

## من أين المعرّف / Where the ID comes from

- Clarity: [clarity.microsoft.com](https://clarity.microsoft.com) → Settings → Overview → Project ID.
- Umami: Umami Cloud أو خادمك → Website → Tracking code. المعرّف هو `data-website-id`، والرابط هو `src`.
- Plausible: Site settings → domain exactly as visitors open it, such as `daftar.example`.
- Vercel: Project → Analytics. على Vercel يكفي اختيار `vercel` في القائمة. الحزمة `@vercel/analytics` و`@vercel/speed-insights` موجودتان في المشروع.

## الأسرار حسب المنصة / Secrets by platform

متغيرات `NEXT_PUBLIC_` تدخل حزمة المتصفح وقت البناء. أعد البناء بعد تغييرها.

`NEXT_PUBLIC_` values are inlined at build time. Rebuild after changing them.

### GitHub Actions

Repository → Settings → Secrets and variables → Actions. أضف الأسماء أعلاه، ومرّرها إلى خطوة البناء:

```yaml
env:
  ANALYTICS_PROVIDERS: ${{ vars.ANALYTICS_PROVIDERS }}
  NEXT_PUBLIC_ANALYTICS_PROVIDERS: ${{ vars.NEXT_PUBLIC_ANALYTICS_PROVIDERS }}
  NEXT_PUBLIC_CLARITY_PROJECT_ID: ${{ secrets.NEXT_PUBLIC_CLARITY_PROJECT_ID }}
```

### Vercel

Enable Web Analytics in the Vercel project and deploy with both provider lists set to `builtin,clarity,vercel` to keep all three providers. The Vercel integration starts after the financial tools disclaimer is accepted. It excludes the owner page, strips query strings and hashes, and sends only event names. Speed Insights is independent and requires `NEXT_PUBLIC_VERCEL_SPEED_INSIGHTS=1` plus activation in Vercel.

Project → Settings → Environment Variables. أضف القيم لـ Production. Preview يبقى بلا جمع ما دام `ANALYTICS_DISABLE_IN_DEV` على وضعه الافتراضي.

### Netlify

Site configuration → Environment variables. نفس الأسماء، ثم أعد النشر.

### Cloudflare

ضع المتغيرات في إعدادات المشروع أو في خادم Node الذي يشغّل `next start`. Workers لا تشغّل الدفتر مباشرة. راجع `DEPLOY.md`.

### Grok Build

الأسرار العامة `NEXT_PUBLIC_` لا تُربط كأسرار خادم. الإحصائيات المدمجة تعمل افتراضياً من غير مزوّد خارجي.

## أعطال شائعة / FAQ

- اللوحة فارغة محلياً: هذا متوقع. `ANALYTICS_DISABLE_IN_DEV` يمنع الجمع على localhost. للاختبار اضبطه `0` وأعد التشغيل.
- المزوّد لا يظهر: تأكد أن اسمه في القائمة، وأن معرّفه صالح، وأن الزائر قبل الإقرار، وأن المتصفح لا يرسل DNT.
- تحذير في السجل: افتح `/analytics`، بطاقة المزوّدين تعرض النشط والتحذيرات.
- الصفحة تعمل والسكربت محجوب: هذا مقصود.
- الدولة غير متاح: الاستضافة لا ترسل ترويسة دولة. Vercel وCloudflare يرسلانها عادة.

لوحة المالك على `/analytics` تعرض المزوّدين النشطين وأي تحذير إعداد.

## Learning journey

The journey emits `lesson_open`, `lesson_interact` (first adjustment per lesson visit), `lesson_complete` and `journey_return` through the existing pledge and opt-out checks. Lesson events use a fixed lesson ID. They exclude balances, goals, projections, amounts and notes. Returns mean a notebook load with existing local data and may include reloads. Completion means following a lesson's continuation action. Neither event proves comprehension. Users who explore only the local notebook without accepting the tools pledge are absent from the measurements.

In Clarity, filter sessions with the custom tag `daftar_tool`. Its values are a fixed set of tool names such as `paper`, `screener`, and `retire`, or `index` for the directory. Custom events use event names only, for example `paper_trade`. The tag excludes ticker symbols, amounts, and free text. No second tracking snippet is required.
