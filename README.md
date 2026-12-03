# ZeroQueue

**Send from home. Print next door. No queue.**

ZeroQueue connects customers with neighbourhood print and photocopy shops in Bangladesh. Customers send a file from their phone, the app checks and prices the job, both sides confirm, and the shop prints straight from its phone. There's no WhatsApp, no Gmail, no queue, and no PC needed. Files are deleted from the shop 24 hours after printing.

> Prototype for the **AETHERMIND 2026 National Innovation Challenge (BUCC)** · Track: Industry and Enterprise Automation · UN SDG target **8.3** (also 8.2)

**Live prototype:** https://sidrat00.github.io/ZeroQueue/

Stand-alone phone apps (full screen, can be added to the home screen):
- Customer: https://sidrat00.github.io/ZeroQueue/customer/
- Shop: https://sidrat00.github.io/ZeroQueue/shop/

The prototype has no server, so the two apps share jobs only inside the **same browser** (for example two tabs on one laptop). Two different phones do not see each other's jobs; a real build would add a backend for that.

<!-- The product name is a working name. Change it in src/config.js. -->

## The problem

Customers send files to photocopy shops over WhatsApp or Gmail. The shopkeeper scrolls through chats, guesses the print settings, counts pages by eye, and writes prices in a diary. Mistakes lead to arguments, the queue keeps growing, and customers' private files (NIDs, certificates, medical reports) stay on the shop's phone and PC forever. Small shops also have to buy a ৳30,000+ PC just to receive files.

## What the prototype shows

The page shows two phones side by side, sharing live data. On a phone screen you can switch between them.

**Customer app**
- Sign up with your phone number: an SMS code checks the number, then you choose a 4-digit PIN to log in with
- Shop owners also sign up and log in with their shop phone number, an SMS code and a 4-digit PIN. At sign-up they enter the shop address (or use their phone's exact location) and confirm it on a Google Map. The pin stays saved until they change it in Profile, and customers get Directions to it
- Shopkeeper selfie is required at sign-up (camera or upload). Customers see it on the shop card so they can recognise the shopkeeper and confirm the right shop, and it gives a record for safety. Customers can add their own photo in Profile (optional)
- Visit requests: a customer asks a nearby shop "are you open, am I going the right way?". The shopkeeper accepts or says busy. Once accepted, the customer gets directions and the shopkeeper sees how far away the customer is (simulated walking in the demo; a real build would use live GPS)
- The customer's photo is shown to a shopkeeper only during an accepted visit, and is wiped from the shop's side when the job is paid or the visit ends. Photos in this demo stay in the browser's local storage
- Photo print preview: for photos, a before/after slider shows how the picture will look on paper (duller and softer than on screen), and a "print match" fix adjusts the file (upscale, light sharpen, and the inverse of the printer's dulling) so the printed photo looks like the original on screen. The customer can also view the original, and picks which version to print. In the prototype this runs in the browser with classic image processing; a real build would use an AI super-resolution model
- Phone first: the whole system runs on phones through the app. The shopkeeper's phone is on the shop's Wi-Fi router and sends each job straight to the Wi-Fi printer (it finds the printer and prints a test page). A PC is only a fallback for a shop with no phone: the same shop app runs in a PC browser
- No mobile data? Customers can join the shop's Wi-Fi in the shop (ideally a guest network). The shop sets the Wi-Fi name and password once and shows a Wi-Fi QR code at the counter; the customer sees the same details on the shop's page and then sends files as usual. The network details in the demo are made up
- Page-by-page preview before sending: every page as it will print (B/W shown in grey, skipped pages dimmed), with blank or near-edge pages flagged
- Photobooth: original strip, grid, instant and film templates drawn in the app, frame colours and patterns, filters, caption and date, booth camera with countdown, and "add your own frame" for a PNG overlay. Prints two strips on one 4×6 sheet
- Scan to PDF: take a picture or upload photos of paper pages. The app finds the page edges, flattens the angle (perspective warp), removes shadows and folds, straightens text lines bent by folds and curl (it lines up the text in narrow vertical strips and flattens the waves), redraws ink edges at 200 DPI so letters are crisp, whitens the paper and keeps pen colour (or black & white). A full-size preview of every finished page is shown before printing. It then builds a clean multi-page A4 PDF to print, save or download. This is classic image processing that runs in your browser (edge detection, perspective correction, background normalisation, text-line dewarping). It does not retype the text, so it never changes a word, **not a trained AI model**. The two sample exam pages were photographed by the team; the student ID and the grade are blurred. It also scans **class slides** (finds the bright screen, removes projector glare and screen lines, keeps colours, landscape PDF), **whiteboards** (removes reflections, makes the marker bold) and **blackboards** (turns chalk into dark ink on white to save toner). It guesses which one you photographed, and you can change it per page. The slide, whiteboard and blackboard sample photos are **AI-generated** for the demo (not taken in a real classroom) and carry an "AI-generated sample image" label on the picture and in the app.
- Profile pages for the customer (name, PIN change, stats, sign out) and the shopkeeper (owner, hours, weekly totals)
- English / বাংলা switch in each profile (main screens are translated; deeper screens are still English in the prototype)
- History sorted by the most recently shared file, grouped by day
- Print view: when a job is ready to print, the shop sees only that one file, with no queue, other files or pop-ups on screen
- Forgot your PIN? Get a one-time SMS code, then set a new PIN (SMS is simulated: a new random code is shown on screen each time)
- Opening animation: tap the printer, the ZeroQueue page prints out and drops, then sign-in slides up
- Upload a PDF, Word, PowerPoint or image file, or try a bundled sample
- **Smart check (rule-based)** that counts pages exactly, finds the pages that really have colour, flags blank pages and content near the edge, and warns about low resolution
- **Auto-naming (rule-based)** that turns `scan_0042.pdf` into “Certificate of Achievement” and sorts it into a folder
- Settings for B/W or colour, single or double-sided, copies, page range, paper size and quality (certificate, photo, passport, stamp), with rule-based suggestions
- **Exact price**, calculated from the shop's own rates, before sending
- First-contact check with a new shop (name and number must match)
- Approve the shop's summary, or edit and resend if the shop pressed Undo
- **Pay first, then print.** After checking the preview and approving, the customer taps *Get bKash number*; the shopkeeper sends their bKash number; the customer copies it, pays in their own bKash app and types the TrxID. The shop checks it in its bKash app and only then prints. Cash at the counter works the same way: the shop prints after the cash is in. The app never sees or shows anyone's bKash balance
- Receipt, history across all shops, rating (only after a completed job), delete the file early, print again
- **Scan cleanup (classic image processing)** that finds the page in a crooked phone photo, straightens it, crops it and whitens the background
- **CV maker (template-based)** in English or **বাংলা**
- Map of nearby open shops, low-rating warnings, and blocking. The shops and addresses are **made up for the demo**. They are not real businesses, and the shop map and Directions in the shop list are simulated.

**Shop app** (runs on the shopkeeper's Android phone)
- On duty / off duty switch (controls whether the shop shows as open on the map)
- Today's queue with masked customers (“Nafisa ••• 217”)
- **Two-sided confirmation:** the shop sends a summary, the customer taps OK, then the shop taps *Approve and print*
- Undo with a reason
- Payment confirmation (cash or bKash transaction check)
- **Automatic daily ledger** with cash and bKash totals, end of day, and past days
- Editable price list that every quote uses
- **24-hour auto-delete.** Use *Skip 24 hours* in the header to see it happen. Only the receipt stays.

### 2-minute demo script
1. Sign in on the customer phone. Tap **Scan a page** and try the sample crooked photo.
2. **Upload file**, pick *Biology notes*, skip the blank page, and send it to Rahman Photocopy.
3. On the shop phone: open the job and tap **Send summary**. On the customer phone tap **Looks right, go to payment**, then **Get bKash number**.
4. On the shop phone tap **Send my bKash number**. On the customer phone copy it, tap **Fill demo ID** and **I've paid**. On the shop phone tap **Received**, then **Approve and print**. Check the **Ledger**.
5. Click **Skip 24 hours** to show the file gone from the shop, with only the receipt left.
6. **Make a CV** in বাংলা and print it.

## AI and tools disclosure

The competition asks teams to disclose all AI tools and APIs used. Here is everything.

### AI used to build this project
- **Claude (Anthropic), via Claude Code.** The model was Claude Opus 5.5. Claude wrote most of the code in this repository (React components, the scan cleanup and file analysis algorithms, styles, sample PDFs, the AI-generated slide, whiteboard and blackboard sample photos, the deploy workflow) and this README, working from the team's own product idea and spec. The team directed the work, reviewed it, and is responsible for it.

### AI features inside the app
**This is a front-end-only prototype for Round 1.** It has no backend, no database server, no API integrations and no AI or machine-learning model. It calls no AI APIs, and your files never leave the browser. Features marked "AI" in the product plan are shown here with rule-based or classic image-processing stand-ins:

| Feature | How it works in this prototype | Plan for production |
|---|---|---|
| Page count, colour pages, blank pages, edge check | **Real.** Each PDF page is rendered with [pdf.js](https://mozilla.github.io/pdf.js/) and its pixels are analysed on the device. | Same, on the server for office files |
| Price quote | **Real and exact.** Counted pages × the shop's own rates. No AI guessing. | Same |
| Scan cleanup | **Classic image processing, no AI model.** Our own canvas code finds the page edges, corrects the perspective, removes shadows and folds, straightens curved text lines and whitens the paper. | Same, plus an AI model for hard photos |
| File naming and folders | **Rule-based stand-in.** It reads the PDF title or first-page text and matches keywords. | LLM API (provider to be chosen) |
| Settings suggestions | **Rule-based stand-in** | LLM API |
| CV maker (English / বাংলা) | **Template-based stand-in** that polishes the answers into a fixed layout | LLM API |
| Office file page count | **Estimate** from file size, clearly labelled in the app | Server-side conversion to PDF, then exact count |

SMS codes, bKash payments (the customer pays in their own bKash app; the TrxID is typed in by hand), the nearby-shops map, the visit walking distance, the Wi-Fi printer search and printing, and the server are **simulated** in the prototype. Data is stored in your browser's `localStorage` (files in IndexedDB) (PINs are kept only as a hash, never as plain digits; a real build would check them on the server) and synced between tabs with `BroadcastChannel`, so you can open the customer and shop apps in two tabs.

### Open-source libraries
- [React](https://react.dev) (MIT) and [Vite](https://vite.dev) (MIT)
- [pdf.js / pdfjs-dist](https://github.com/mozilla/pdf.js) (Apache 2.0)
- Fonts: [Unbounded](https://fonts.google.com/specimen/Unbounded) (wordmark and headings) via Fontsource, [Inter](https://rsms.me/inter/) and [Hind Siliguri](https://fonts.google.com/specimen/Hind+Siliguri) via Google Fonts (SIL Open Font License)
- [qrcode](https://github.com/soldair/node-qrcode) (MIT) for the shop Wi-Fi QR code
- [Fontsource](https://fontsource.org) (MIT) to bundle the Unbounded font
- Sample PDFs generated with [ReportLab](https://www.reportlab.com/) (BSD) (`scripts/make_samples.py`)

### Outside services the page loads
- **Google Fonts** for the Inter and Hind Siliguri fonts.
- **Google Maps** (a standard map embed and a directions link, no API key) to show a shop's own address at sign-up and in Profile.
- **GitHub Pages** hosts the site.

No other outside service is contacted. The browser's camera and location are used only after you allow them, and stay on the device.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

Every push to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## Project structure

```
src/
  App.jsx        page layout: two phones, demo guide, demo tools
  Customer.jsx   customer app screens
  Shop.jsx       shop app screens
  analyse.js     file checks, warnings, suggestions, price quote
  scan.js        scan cleanup and sample photo
  cv.js          CV writer (English / Bangla)
  store.js       demo data kept in the browser: state, saving, sample data
  config.js      app name and tagline
```

## Roadmap
- **Before the finale (Dec 21):** real backend with SMS OTP, real printing from an Android phone to a Wi-Fi printer (IPP/Mopria), LLM-powered naming and CVs, passport photo crop, and a pilot with 2–3 shops near campus.
- **Next:** AI typing from voice and handwriting, home delivery, bKash online checkout, and an AI error helper in Bangla.
- **Later:** expansion to other cities, and an optional add-on for shops whose printer has no Wi-Fi.

## Business model
Free for customers, always. Free tier for shops, then a small monthly fee for extras: a top spot on the map, sales reports and bKash online checkout. Later, a small fee per online-paid job.

## License
[MIT](LICENSE)
