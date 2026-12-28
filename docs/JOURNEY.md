# Daftar journey and review guide

## What gets saved

The calendar at `/#cover` starts with an example. `/#try` continues with hypothetical amounts. `/#safety` asks for personal inputs one at a time. The first explicit plan save creates a check-in only if the ledger is empty. Later edits change the estimate without rewriting the balance. A higher balance does not automatically become emergency cash. A lower balance caps the amount counted as immediately available.

The local key stays `daftar-balances-v1`. The version 3 payload includes the original entries and goal, the budget, last suggested lesson, explored lessons, skipped suggestions, completed scenario inputs and illustration choice. Version 1 imports start with blank progress. Version 2 keeps explored lessons. Version 3 adds per-story attempts and validated answers. The next successful save upgrades the payload. A JSON export contains sensitive personal details in plain text. Server portfolio data and practice balances stay separate. Use a different browser profile for demos. The preview has its own browser storage.

Money inputs accept up to two decimal places, including Arabic and Persian digits. The notebook stores up to 999,999,999,999 piastres per field. The calendar requires positive daily spending and keeps the 30-day estimate within that same range. A new personal plan can review the edited calendar amounts before saving. Existing balances and plans take priority.

## Review the journey

| Entry point | Check |
| --- | --- |
| `/#cover` | Change daily spending from 500 to 400 with 30,000 available. Days rise from 60 to 75. Try 125,000.50 and 625.25, then check that the 199 full days and monthly cost of 18,757.50 survive a reload. Continue with the example and confirm the ledger stays empty. |
| `/#safety` | Enter 3,000 available, 4,500 monthly essentials and 6,000 income. A one-month reserve needs another 1,500. Set income to zero and follow the unexpected-expense path. |
| `/#shock`, `/#inflation`, `/#gold` | Vary the bill, inflation and resale spread. Check that none creates a balance entry. Gold ownership and resale in the example refer to physical gold. |
| `/#shop`, `/#profits`, `/#price` | Five of 100 shares with 10,000 sales, 8,000 costs and half of profit paid out yield 50. Raise costs above sales and check that dividends vanish. Change share price without changing operating profit. |
| `/#screen`, `/tools#screener` | Compare the simplified ratios with a company. Inspect the data period. Read the explanation before opening advanced metrics. The company data requires the existing pledge. |
| `/tools#paper/EGAL` | Edit quantity, review the split, tap the price-drop row, then go back. Verify the quantity remains and no trade is submitted. Confirm a practice trade only in a test account. Practice orders use the stored quote without fees. No order reaches a broker. |
| `/tools#time` | The bundled EGAL series rebased to EGP 1,000 in December 2025 reaches 972.40 in February 2026 and 1,234.01 in December 2026. These are fixture checks, not independently verified prices. |
| `/#invest`, `/#future` | Check the broker register, simulated fees, zero and negative return, delayed start and inflation. The advanced distribution tool at `/tools#retire` starts with an editable example of a 4% annual payout and no securities selected. Selecting companies switches to the weighted historical yield. Set all custom weights to zero to check the inline error. With no inflation or growth, EGP 30,000 monthly spending and 20 years to save, the 4% example needs EGP 37,500 per month. |
| `/#risk-lab`, `/#split` | A 50% loss takes a 100% gain to recover. Compare cash with correlated company losses. Allocate only the surplus after emergency funding. The old `/tools#path` address opens this planner. |
| `/#home`, `/#journey` | Add two dated check-ins, set a goal, skip a suggestion, reload, export, and restore in a fresh browser. Test keyboard input, reduced motion, dark mode, and a narrow phone. |

## Story challenges

- On a fresh browser, open `/#journey` or a direct challenge. The four branches link to lessons and tools. The introduction includes optional English videos from [TED-Ed](https://www.youtube.com/watch?v=p7HKvqRI_Bo) and [Ray Dalio](https://www.youtube.com/watch?v=PHe0bXAIuk0). Links open externally without loading an embedded player. Reopen the map from «خريطة الأركان».
- Solve juice-shop Bronze, then open Silver. Check that converting shares to a percentage replaces the ticket game. Gold introduces dilution. Reload a solved tier to review the saved answer. A new level triggers one celebration, with a still version for reduced motion. Replays award zero points.

- Open `/#journey`, then `/#challenge/future/0`. EGP 20,000 a month lasts 150 months. EGP 15,000 lasts all 180. Try the second tier with EGP 7,000 and 10% annual inflation. Try the same amount on gold with EGP 500,000 protected. It falls short.
- Each correct solution earns 50, 75 or 125 XP once per story and tier. Hints, trades and visiting a calculator earn nothing. Repeat after reloading. All 13 stories total 3,250 XP. Progress and ranks are personal and local. `/#badges` shows one medal per pillar. Silver requires clearing every silver exam in that pillar. Gold requires clearing every gold exam.
- At `/#risk` choose a split, see the shock and compare the cost of fixing the bike. At `/#risk-lab` change the loss from 43% to 71% and verify that the controls stay put.
- Reveal a different skyline with seven sun taps. Five folded-corner taps reveal the inflation example. Starting with exactly EGP 1 reveals a coin. Earn all four gold medals for the special stamp.

## Market and account history

- Migration `007_valuations.sql` creates owner-scoped observations. `GET /api/valuations?account=paper` and `?account=real` return up to six months of observations for the current viewer and cached daily closes. Paper reset clears that account’s observations. A holding without a price suppresses a new valuation.
- The line joins successive recorded values. Equal totals immediately after a practice buy are expected. The simulated day's change requires fresh observations on adjacent Cairo calendar days. Changes in manually recorded holdings include additions and withdrawals.
- In `/tools#screener` check the eye control, account switch, and EGAL lookup. The sparkline uses actual cached or bundled closes. For companies without a series the dot shows the quote inside its reported 52-week range, when available.
- On the preview without a database connection the server data is in memory. Keep real holdings out of a shared demo. Use a persistent database for deployment.

## Practice trading

- Open `/tools#market/EGAL`, its company sheet or `/tools#paper/EGAL`. Select 5, 22, 66 or all available sessions and drag or use arrow keys. Changes are relative to the first displayed close. Scrubbing must leave the order total unchanged.
- The chart uses delayed Yahoo Finance closes when current enough. The fallback in `data/egx_closes.json` contains [Stock Analysis EGX history](https://stockanalysis.com/quote/egx/EGAL/history/) through the bundled quote session. Substitute the ticker in the source URL. When updating the bundled quotes, align the closing price column to ascending session dates, using nulls for missing trades. The test suite verifies that each final close matches the bundled quote. These are historical prices, excluding dividends and fees.
- The order page focuses on quantity. The next screen shows the full position after the proposed order, including any earlier shares. Only confirmation submits an order. Opening a review URL without the matching in-memory draft returns to editing.
- In the review, tap the price-change row to adjust a hypothetical move between −50% and +50%. The other holdings stay fixed. A 20% drop in a stock making up 30.4% of the account reduces total account value by roughly 6.08%. A missing quote suppresses account percentages.
- Open «حسابي» for positions, sales, trade history and reset. «عن المحاكاة والأسعار» contains the data timestamp, methodology and disclaimer. With reduced motion enabled, totals and the allocation ring update immediately.
- Design references include [Apple on interactive onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding/), [Apple on motion](https://developer.apple.com/design/human-interface-guidelines/motion/), [GOV.UK on focused questions](https://design-system.service.gov.uk/patterns/question-pages/) and [Nielsen Norman Group on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/).

## Assumptions to verify before publication

- The budget uses integer piastres and a 30-day planning month. The first reserve target is one month. Choices are 1, 3, 6 or 9 months. Unallocated amounts include rounding remainders. The opportunity envelope is optional and capped at 15% of the remaining surplus. The 25/60/15 split is a fictional example.
- Projection uses equal end-of-month contributions and converts an effective annual return to a monthly rate. Purchasing power discounts by annual inflation. Post-retirement income is a hypothetical annual distribution divided by twelve. Fees, taxes and changing yields can affect outcomes.
- Daftar compares the debt and cash ratios to 30% and non-compliant income to 5%. Values above 27% or 4% up to those limits trigger Daftar's own review margin. Missing ratios require review. Islamic banks use their separate recorded status. EGX33 membership and its ratio comparison are separate. Practice purchases also require compatible activity, a recorded halal status, a false boycott flag and a positive quote. Existing positions can be sold if classification changes.
- File metadata identifies Yahoo Finance adjusted stock closes including splits and dividends. The gold series is a futures reference and the S&P 500 is a price index. Both are converted to EGP. Only reference comparisons are provided for these benchmarks. The initial fee and annual inflation start at zero. Monthly observations miss intramonth lows. Current screening cannot establish historical compliance. Review dates, corporate actions, filings, exclusions and religious methodology with qualified reviewers before release.
- Observe new users attempting the journey without coaching. Ask what a share represents, why dividends differ from sales, and which funds they can afford to risk. Automated coverage cannot establish comprehension or retention.

## Hidden details for maintainers

1. Tap the folded calendar corner five times to open «تحت البلاطة».
2. Tap the calendar sun seven times to switch the Nile to Alexandria. Repeat to return.
3. Choose mango at the juice shop to change the fruit, shop sign and menu.
4. Complete one lesson in each of the four chapters, then open «رحلتي» for the «يا مدير يا مالي» stamp.
5. Start with an earliest recorded balance of exactly EGP 1 to see the «أهو بدأنا» coin on «دفتري».
