// Dog Bypass frontend. Set API_BASE to your deployed Cloudflare Worker URL.
const API_BASE = "https://YOUR-WORKER.workers.dev";
const $ = (id) => document.getElementById(id);
const storageKey = "dog-bypass-history-v1";
let busy = false;

$("year").textContent = new Date().getFullYear();
const configured = API_BASE.startsWith("https://") && !API_BASE.includes("YOUR-WORKER");
$("apiStatus").textContent = configured ? "API connected" : "API not configured";
if (configured) document.querySelector(".status-pill").classList.add("ready");

function setMode(mode) {
  const single = mode === "single";
  $("singlePanel").hidden = !single;
  $("bulkPanel").hidden = single;
  $("singleTab").classList.toggle("active", single);
  $("bulkTab").classList.toggle("active", !single);
  $("singleTab").setAttribute("aria-selected", String(single));
  $("bulkTab").setAttribute("aria-selected", String(!single));
  hideMessages();
}
$("singleTab").addEventListener("click", () => setMode("single"));
$("bulkTab").addEventListener("click", () => setMode("bulk"));
$("clearSingle").addEventListener("click", () => {$("singleUrl").value="";$("singleUrl").focus();});

function hideMessages(){ $("errorBox").hidden=true; $("results").hidden=true; }
function showError(message){ $("errorBox").textContent=message; $("errorBox").hidden=false; }
function validUrl(value){
  try { const u=new URL(value.trim()); return ["http:","https:"].includes(u.protocol) ? u.href : null; }
  catch { return null; }
}
function setBusy(value, message="Processing…"){
  busy=value; $("processSingle").disabled=value; $("processBulk").disabled=value;
  $("progress").hidden=!value; $("progressText").textContent=message;
}
async function processOne(url){
  const response = await fetch(`${API_BASE}/api/process`, {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({url})
  });
  const data = await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  if(!data.result) throw new Error("The API response did not include a result URL.");
  const resultUrl=validUrl(data.result);
  if(!resultUrl) throw new Error("The API returned an invalid destination URL.");
  return resultUrl;
}
function getHistory(){try{return JSON.parse(localStorage.getItem(storageKey)||"[]")}catch{return []}}
function saveHistory(items){localStorage.setItem(storageKey,JSON.stringify(items.slice(0,30)));renderHistory()}
function addHistory(source,result){
  const items=getHistory(); items.unshift({source,result,time:new Date().toISOString()}); saveHistory(items);
}
function renderResult(items){
  $("results").innerHTML='<div class="result-title">✓ PROCESSING RESULTS</div>'+items.map((item,i)=>`
    <div class="result-item"><div class="result-source">SOURCE ${i+1}: ${escapeHtml(item.source)}</div>
    <div class="result-url">${escapeHtml(item.result)}</div>
    <div class="result-actions"><button class="small-btn" data-copy="${i}">Copy result</button><a class="small-btn" href="${escapeAttr(item.result)}" target="_blank" rel="noopener noreferrer">Open destination ↗</a></div></div>`).join("");
  $("results").hidden=false;
  $("results").querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{
    const item=items[Number(btn.dataset.copy)];
    try{await navigator.clipboard.writeText(item.result);btn.textContent="Copied ✓"}catch{btn.textContent="Copy unavailable"}
  }));
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function escapeAttr(s){return escapeHtml(s)}
async function runBatch(urls){
  if(busy)return; hideMessages(); setBusy(true,`Processing 0 of ${urls.length}…`);
  const output=[]; const errors=[];
  for(let i=0;i<urls.length;i++){
    $("progressText").textContent=`Processing ${i+1} of ${urls.length}…`;
    try{const result=await processOne(urls[i]);output.push({source:urls[i],result});addHistory(urls[i],result)}
    catch(e){errors.push(`${urls[i]} — ${e.message}`)}
  }
  setBusy(false);
  if(output.length)renderResult(output);
  if(errors.length)showError(`${errors.length} link(s) could not be processed: ${errors.join(" | ")}`);
  if(!output.length&&!errors.length)showError("No links to process.");
}
$("processSingle").addEventListener("click",()=>{
  const url=validUrl($("singleUrl").value);
  if(!url)return showError("Please enter a valid http:// or https:// URL.");
  if(!configured)return showError("Backend is not configured yet. Deploy the Cloudflare Worker, then replace API_BASE in assets/app.js with your Worker URL.");
  runBatch([url]);
});
$("processBulk").addEventListener("click",()=>{
  const raw=$("bulkUrls").value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(!raw.length)return showError("Please enter at least one URL.");
  if(raw.length>10)return showError("Please submit no more than 10 URLs at a time.");
  const urls=raw.map(validUrl);
  if(urls.some(x=>!x))return showError("One or more lines contain an invalid URL. Use complete http:// or https:// links.");
  if(!configured)return showError("Backend is not configured yet. Deploy the Cloudflare Worker, then replace API_BASE in assets/app.js with your Worker URL.");
  runBatch(urls);
});
function renderHistory(){
  const items=getHistory();
  if(!items.length){$("historyList").innerHTML='<div class="empty-state">No processed links yet. Your recent activity will appear here.</div>';return}
  $("historyList").innerHTML=items.map((item,i)=>`<div class="history-row"><div><strong title="${escapeAttr(item.result)}">${escapeHtml(item.result)}</strong><small>${new Date(item.time).toLocaleString()}</small></div><button class="small-btn" data-hcopy="${i}">Copy</button></div>`).join("");
  $("historyList").querySelectorAll("[data-hcopy]").forEach(btn=>btn.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(items[Number(btn.dataset.hcopy)].result);btn.textContent="Copied ✓"}catch{btn.textContent="Unavailable"}}));
}
$("clearHistory").addEventListener("click",()=>{localStorage.removeItem(storageKey);renderHistory()});
renderHistory();


// Delta link checker: validates URL syntax only; it does not bypass key verification.
$("clearDelta").addEventListener("click", () => {
  $("deltaUrl").value = "";
  $("deltaResult").hidden = true;
  $("deltaUrl").focus();
});
$("checkDelta").addEventListener("click", () => {
  const raw = $("deltaUrl").value.trim();
  const box = $("deltaResult");
  box.hidden = false;
  if (!raw) {
    box.className = "delta-result bad";
    box.textContent = "Please paste a link first.";
    return;
  }
  const checked = validUrl(raw);
  if (!checked) {
    box.className = "delta-result bad";
    box.textContent = "Invalid URL format. Enter a complete http:// or https:// URL.";
    return;
  }
  const parsed = new URL(checked);
  box.className = "delta-result good";
  box.innerHTML = `<strong>✓ URL format looks valid</strong>
    <div class="delta-domain">Domain: ${escapeHtml(parsed.hostname)}</div>
    <div class="delta-domain">Note: format validation does not confirm that the link is safe, active, or a valid Delta key.</div>
    <div class="delta-actions">
      <button class="small-btn" id="copyDelta">Copy link</button>
      <a class="small-btn" href="${escapeAttr(checked)}" target="_blank" rel="noopener noreferrer">Open link ↗</a>
    </div>`;
  $("copyDelta").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(checked);
      $("copyDelta").textContent = "Copied ✓";
    } catch {
      $("copyDelta").textContent = "Copy unavailable";
    }
  });
  addHistory(checked, checked);
});
