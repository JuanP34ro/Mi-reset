/* Pruebas de sincronización entre dos "móviles" contra un Gist SIMULADO (no toca GitHub).
   Uso: node tests/sync.test.js   (necesita Playwright con Chromium instalado) */
const { chromium, devices } = require("playwright");
const path = require("path");
const assert = require("assert");
const APP = "file://" + path.resolve(__dirname, "..", "index.html");
const FILE = "mi-reset-saludable-backup.json";

async function main(){
  const browser = await chromium.launch();
  const gist = { id:null, content:null };          // la "nube" compartida
  async function phone(){
    const ctx = await browser.newContext({ ...devices["iPhone 14"] });
    await ctx.route("https://api.github.com/**", async route=>{
      const req = route.request(), url = req.url(), m = req.method();
      const json = (status, body)=>route.fulfill({ status, contentType:"application/json", body:JSON.stringify(body) });
      const body = ()=>({ id:gist.id, files:{ [FILE]:{ content:gist.content } } });
      if(m==="GET" && /\/gists\?/.test(url)) return json(200, gist.id ? [body()] : []);
      if(m==="GET") return gist.id ? json(200, body()) : json(404, {});
      const sent = JSON.parse(req.postData());
      if(m==="POST"){ gist.id="g1"; gist.content=sent.files[FILE].content; return json(201, body()); }
      if(m==="PATCH"){ gist.content=sent.files[FILE].content; return json(200, body()); }
      return json(400, {});
    });
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", e=>errors.push(e.message));
    page.on("dialog", d=>d.accept());
    await page.goto(APP);
    await page.evaluate(()=>setProfile("fuerza"));
    page.errors = errors;
    page.connect = ()=>page.evaluate(async()=>{ document.getElementById("ghToken").value="ghp_prueba"; await cloudConnect(); });
    page.push = ()=>page.evaluate(()=>cloudPush());
    page.entry = k=>page.evaluate(k=>LOG[k] ? { w:LOG[k].sets.map(s=>s.w).join(","), note:LOG[k].note, empty:isEmptyEntry(LOG[k]) } : null, k);
    return page;
  }
  const K = "1|gym|torso_a|press";
  const fill = (p, w, note)=>p.evaluate(([k,w,note])=>{
    LOG[k] = sanitizeEntry({ sets:[{w, r:"8", done:true}], note }); touchEntry(LOG[k]); persistLocal();
  }, [K, w, note||""]);

  const A = await phone(), B = await phone();

  // 1) A registra y conecta; B conecta y recibe lo de A, incluido el plan elegido
  await fill(A, "50", "buena sesión");
  await A.evaluate(()=>setProfile("tono"));
  await A.connect();
  await B.connect();
  assert.deepStrictEqual(await B.entry(K), { w:"50", note:"buena sesión", empty:false }, "B recibe el registro de A");
  assert.strictEqual(await B.evaluate(()=>PROFILE), "tono", "B adopta el plan de A al conectar");

  // 2) La edición más reciente gana en el otro móvil
  await new Promise(r=>setTimeout(r, 5));
  await fill(B, "55"); await B.push();
  await A.push();
  assert.strictEqual((await A.entry(K)).w, "55", "A recibe la edición más nueva de B");

  // 3) Un registro vaciado a propósito NO resucita, ni aquí ni en el otro móvil
  await new Promise(r=>setTimeout(r, 5));
  await A.evaluate(k=>{ const e=LOG[k]; e.sets.forEach(s=>{ s.w=""; s.r=""; s.done=false; }); e.note=""; touchEntry(e); persistLocal(); }, K);
  await A.push();
  assert.strictEqual((await A.entry(K)).empty, true, "lo borrado en A sigue borrado tras sincronizar");
  await B.push();
  assert.strictEqual((await B.entry(K)).empty, true, "el borrado de A llega a B");
  await A.push();
  assert.strictEqual((await A.entry(K)).empty, true, "B no devuelve a A lo borrado");

  // 4) «Borrar semana» en un móvil tampoco resucita desde el otro
  const K2 = "1|gym|torso_a|remo";
  await A.evaluate(k=>{ LOG[k]=sanitizeEntry({sets:[{w:"40",r:"10",done:true}]}); touchEntry(LOG[k]); persistLocal(); }, K2);
  await A.push(); await B.push();
  assert.strictEqual((await B.entry(K2)).w, "40");
  await new Promise(r=>setTimeout(r, 5));
  await A.evaluate(()=>{ WEEK=1; LOCATION="gym"; activeTab="entreno"; selectedDay=DAY_ORDER.find(d=>PROGRAM[d].type==="session"); render(); document.getElementById("btnClear").click(); });
  await A.push(); await B.push(); await A.push();
  assert.strictEqual((await A.entry(K2)).empty, true, "semana borrada en A");
  assert.strictEqual((await B.entry(K2)).empty, true, "semana borrada también en B");

  // 5) Un registro nuevo sobre algo borrado vuelve a contar
  await new Promise(r=>setTimeout(r, 5));
  await fill(B, "60"); await B.push(); await A.push();
  assert.strictEqual((await A.entry(K)).w, "60", "registrar de nuevo tras borrar funciona");

  assert.deepStrictEqual([...A.errors, ...B.errors], [], "sin errores de JavaScript");
  await browser.close();
  console.log("OK · 5 escenarios de sincronización");
}
main().catch(e=>{ console.error("FALLO:", e.message); process.exit(1); });
