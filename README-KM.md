# Dog Bypass — GitHub Pages + Cloudflare Worker

នេះជា project website Dog Bypass។ Frontend ដាក់លើ GitHub Pages; backend ដាក់លើ Cloudflare Workers។ Frontend មាន Single Link, Bulk (រហូតដល់ 10), Copy Result និង History ក្នុង browser។

> **សំខាន់:** Project នេះមិនមាន resolver service ភ្ជាប់មកជាមួយទេ។ វាត្រូវការ API provider ដែលអ្នកមានសិទ្ធិប្រើប្រាស់ និងមាន API documentation។ វាមិនបំបែក login, paid access, key checks ឬ access controls ទេ។

## 1. Upload ទៅ GitHub

1. បង្កើត GitHub repository ថ្មី ឧ. `dog-bypass`។
2. Upload `index.html`, `assets/` និង folder `backend/` ទៅ repository។
3. ចូល **Settings → Pages**។
4. នៅ Build and deployment ជ្រើស **Deploy from a branch**។
5. ជ្រើស branch `main`, folder `/ (root)` រួច Save។
6. រង់ចាំ GitHub បង្ហាញ URL របស់ website។

## 2. Deploy Backend នៅ Cloudflare

1. បង្កើត Cloudflare account ហើយបើក Workers & Pages។
2. បង្កើត Worker ឈ្មោះ `dog-bypass-api`។
3. Copy code ពី `backend/worker.js` ទៅ Worker editor រួច Deploy។
4. កំណត់ Variables:
   - `ALLOWED_ORIGIN` = GitHub Pages origin ពិតប្រាកដរបស់អ្នក (ឧ. `https://YOURNAME.github.io`)។
   - `PROVIDER_URL` = API endpoint របស់ provider ដែលអ្នកមានសិទ្ធិប្រើ។
5. កំណត់ Secrets:
   - `PROVIDER_API_KEY` = API key របស់ provider។ ដាក់ជា **Secret** មិនមែន frontend។
6. (ជាជម្រើស) កំណត់ `ALLOWED_TARGET_HOSTS` ជា hostname ដែលអនុញ្ញាត ដោយបំបែកដោយ comma។
7. Deploy Worker ហើយចម្លង Worker URL ឧ. `https://dog-bypass-api.YOUR-SUBDOMAIN.workers.dev`។

## 3. ភ្ជាប់ Frontend ទៅ Worker

បើក `assets/app.js` ហើយប្ដូរ៖

`const API_BASE = "https://YOUR-WORKER.workers.dev";`

ទៅជា Worker URL ពិតប្រាកដរបស់អ្នក។ Commit changes ទៅ GitHub។ ចូល website ម្តងទៀត។

## 4. API Provider Contract

Worker ឧទាហរណ៍នេះផ្ញើ request ទៅ provider ដូចនេះ៖

- Method: `POST`
- Header: `Authorization: Bearer YOUR_PROVIDER_KEY`
- JSON body: `{"url":"https://example.com/link"}`

Provider គួរតែឆ្លើយតបជា JSON មាន field `result`, `url`, ឬ `destination` ដែលជាតំណ HTTP/HTTPS។ ប្រសិនបើ API របស់អ្នកប្រើ header ឬ JSON field ផ្សេង សូមកែផ្នែក `fetch(env.PROVIDER_URL, ...)` និងការអាន response ក្នុង `backend/worker.js` ឱ្យត្រូវតាម documentation របស់ provider។

## 5. សាកល្បង

- បើក `https://YOUR-WORKER.workers.dev/api/health` ដើម្បីពិនិត្យ backend។
- ដាក់ URL ដែល provider គាំទ្រ និងអ្នកមានសិទ្ធិដំណើរការ។
- សាកល្បង Single និង Bulk។
- បើមិនទាន់កំណត់ API នោះ UI នឹងប្រាប់ថា Backend មិនទាន់បាន configure។

## Security checklist

- កុំដាក់ API key ក្នុង `assets/app.js`, HTML ឬ GitHub repository។
- ប្រើ Cloudflare Secret សម្រាប់ API key។
- កំណត់ `ALLOWED_ORIGIN` ជា origin របស់ GitHub Pages ពិតប្រាកដ។
- ប្រើ `ALLOWED_TARGET_HOSTS` ប្រសិនបើ provider របស់អ្នកមាន target hosts កំណត់។
- កុំដំណើរការ URL ដែលមានគោលបំណងបំពានលក្ខខណ្ឌសេវា ឬគេចវេះសិទ្ធិចូលប្រើ។
- ពិនិត្យ destination URL មុនបើក ព្រោះលទ្ធផលពី API មិនធានាថាសុវត្ថិភាពទេ។

## Files

- `index.html` — website structure
- `assets/style.css` — responsive dark UI
- `assets/app.js` — frontend behavior
- `assets/dog.svg` — logo
- `backend/worker.js` — Cloudflare Worker API adapter
- `backend/wrangler.toml` — Worker configuration sample


## Delta Link Checker
Frontend មានផ្នែក Delta Link Checker សម្រាប់ពិនិត្យទម្រង់ URL, បង្ហាញ domain, Copy Link និង Open Link។ វាពិនិត្យតែទម្រង់ URL ប៉ុណ្ណោះ មិនបញ្ជាក់ថា Key មានសុពលភាព ឬរំលង Key Verification ទេ។
