import { spawn } from "node:child_process";
import { chromium } from "playwright";
import path from "node:path";

const root=process.cwd();
const frontend=path.join(root,"frontend");
const port=Number(process.env.PKE_FIELD_ENCRYPTION_PORT||3002);
const origin=`http://127.0.0.1:${port}`;
const viteBin=path.join(frontend,"node_modules","vite","bin","vite.js");
let server;
let browser;
let output="";
const fail=(message)=>{throw new Error("Field Capture encryption browser acceptance failed: "+message)};
async function waitForServer(){
 const deadline=Date.now()+60000;
 while(Date.now()<deadline){
  try{const response=await fetch(origin);if(response.ok)return;}catch{}
  await new Promise(resolve=>setTimeout(resolve,300));
 }
 fail("Vite browser-test server did not become ready: "+output.slice(-3000));
}
try{
 server=spawn(process.execPath,[viteBin,"--host","127.0.0.1","--port",String(port),"--strictPort"],{cwd:frontend,env:{...process.env,VITE_PKE_MANUAL_TRIAL_MODE:"true",PKE_MANUAL_TRIAL_API_ORIGIN:"http://127.0.0.1:3000"},stdio:["ignore","pipe","pipe"],windowsHide:true});
 server.stdout.on("data",chunk=>output+=chunk.toString());
 server.stderr.on("data",chunk=>output+=chunk.toString());
 await waitForServer();
 browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage();
 const errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 await page.goto(origin,{waitUntil:"domcontentloaded"});
 await page.setContent("<!doctype html><html><body></body></html>");
 const modulePath="/@fs"+path.join(root,"src","components","field","field-offline-queue.ts").replace(/\\\\/g,"/");
 const result=await page.evaluate(async(moduleUrl)=>{
  const deleteDb=(name)=>new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase(name);request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error("database delete blocked: "+name));});
  const openDb=(name,version)=>new Promise((resolve,reject)=>{const request=indexedDB.open(name,version);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  const txDone=(tx)=>new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
  const getAll=(db,store)=>new Promise((resolve,reject)=>{const tx=db.transaction(store,"readonly");const req=tx.objectStore(store).getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const digest=async(blob)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()))).map(x=>x.toString(16).padStart(2,"0")).join("");
  await deleteDb("pke-field-local");
  await deleteDb("pke-field-keys");
  const v3=await new Promise((resolve,reject)=>{const request=indexedDB.open("pke-field-local",3);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains("drafts")){const drafts=db.createObjectStore("drafts",{keyPath:"id"});drafts.createIndex("projectId","projectId");drafts.createIndex("status","status");drafts.createIndex("principalId","principalId");}if(!db.objectStoreNames.contains("assignment-cache")){const caches=db.createObjectStore("assignment-cache",{keyPath:"cacheKey"});caches.createIndex("principalId","principalId");caches.createIndex("projectId","projectId");}};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  const evidence=new Blob(["PRIVATE FIELD EVIDENCE - original v3 plaintext"],{type:"image/jpeg"});
  const checksum=await digest(evidence);
  const legacyDraft={id:"legacy-draft-A",principalId:"principal-A",projectId:"project-1",assignmentId:"task-1",assignmentLabel:"Sensitive loading inspection",kind:"inspection",note:"CONFIDENTIAL LEGACY FIELD NOTE 7f3a",capturedAt:"2026-12-22T10:00:00.000Z",evidenceName:"private.jpg",evidenceType:"image/jpeg",evidenceSize:evidence.size,evidenceBlob:evidence,checksum,status:"queued"};
  const legacyCache={cacheKey:"principal-A::project-1",principalId:"principal-A",projectId:"project-1",cachedAt:"2026-12-22T10:01:00.000Z",assignments:[{id:"task-1",title:"Sensitive loading inspection",status:"active",assignee_user_id:"principal-A"}]};
  const seed=v3.transaction(["drafts","assignment-cache"],"readwrite");
  seed.objectStore("drafts").put(legacyDraft);seed.objectStore("assignment-cache").put(legacyCache);await txDone(seed);v3.close();

  let api=await import(moduleUrl+"?enc-test=1");
  const migrated=await api.listFieldDrafts("principal-A","project-1");
  if(migrated.length!==1||migrated[0].note!==legacyDraft.note||migrated[0].evidenceBlob.size!==evidence.size)throw new Error("v3 draft migration did not restore the original draft");
  const cache=await api.getFieldAssignmentCache("principal-A","project-1");
  if(!cache||cache.assignments[0].title!==legacyCache.assignments[0].title)throw new Error("v3 assignment-cache migration did not restore cache");
  let db=await openDb("pke-field-local",4);
  const legacyRows=await getAll(db,"drafts"),legacyCaches=await getAll(db,"assignment-cache");
  const encryptedRows=await getAll(db,"encrypted-drafts"),encryptedCaches=await getAll(db,"encrypted-assignment-cache");
  db.close();
  if(legacyRows.length||legacyCaches.length)throw new Error("plaintext v3 records remained after successful migration");
  if(encryptedRows.length!==1||encryptedCaches.length!==1)throw new Error("encrypted v4 stores were not populated");
  if("note" in encryptedRows[0]||"evidenceBlob" in encryptedRows[0]||"assignments" in encryptedCaches[0])throw new Error("plaintext fields were persisted in encrypted stores");
  const cipherText=new TextDecoder().decode(encryptedRows[0].metadataCiphertext);
  if(cipherText.includes("CONFIDENTIAL LEGACY FIELD NOTE"))throw new Error("draft metadata ciphertext contains plaintext note");
  const keyDb=await openDb("pke-field-keys",1);
  const keyRows=await getAll(keyDb,"principal-keys");
  keyDb.close();
  const keyA=keyRows.find(row=>row.principalId==="principal-A");
  if(!keyA||keyA.key.extractable!==false)throw new Error("principal KEK was not persisted as a non-extractable CryptoKey");

  const second=await api.createFieldDraft({principalId:"principal-B",projectId:"project-1",assignmentId:"task-B",kind:"checkpoint",note:"USER B PRIVATE NOTE"});
  await api.saveFieldDraft(second);
  if((await api.listFieldDrafts("principal-A","project-1")).some(row=>row.principalId!=="principal-A"))throw new Error("principal A received another user's draft");
  if((await api.listFieldDrafts("principal-B","project-1")).length!==1)throw new Error("principal B cannot read its own draft");

  const reviewDraft={...migrated[0],status:"needs-review",lastError:"Assignment revoked; retained locally"};
  await api.saveFieldDraft(reviewDraft);
  const retained=await api.listFieldDrafts("principal-A","project-1");
  if(retained.length!==1||retained[0].status!=="needs-review"||retained[0].evidenceBlob.size!==evidence.size)throw new Error("revoked-assignment draft was not retained encrypted");

  // Simulate a crash after encrypted copy commit but before deleting the old v3 row.
  db=await openDb("pke-field-local",4);
  const retryTx=db.transaction(["drafts","assignment-cache"],"readwrite");
  retryTx.objectStore("drafts").put(reviewDraft);
  retryTx.objectStore("assignment-cache").put(legacyCache);
  await txDone(retryTx);db.close();
  const retry=await api.migrateLegacyFieldData("principal-A");
  if(retry.drafts!==1||retry.assignmentCaches!==1)throw new Error("interrupted v3 migration was not resumed idempotently");
  db=await openDb("pke-field-local",4);
  const retryLegacy=await getAll(db,"drafts"),retryLegacyCaches=await getAll(db,"assignment-cache");db.close();
  if(retryLegacy.length||retryLegacyCaches.length)throw new Error("retry left plaintext legacy records behind");

  // Reload to prove the non-extractable CryptoKey survives a browser restart.
  return {ready:true};
 },modulePath);
 if(!result.ready)fail("pre-reload browser acceptance failed");
 await page.reload({waitUntil:"domcontentloaded"});
 await page.setContent("<!doctype html><html><body></body></html>");
 const afterReload=await page.evaluate(async(moduleUrl)=>{
  const api=await import(moduleUrl+"?enc-test=2");
  const rows=await api.listFieldDrafts("principal-A","project-1");
  const cache=await api.getFieldAssignmentCache("principal-A","project-1");
  if(rows.length!==1||rows[0].note!=="CONFIDENTIAL LEGACY FIELD NOTE 7f3a"||rows[0].status!=="needs-review"||!rows[0].evidenceBlob)throw new Error("encrypted draft could not be recovered after browser reload");
  if(!cache||cache.assignments[0].title!=="Sensitive loading inspection")throw new Error("encrypted assignment cache could not be recovered after browser reload");
  await api.deleteFieldAssignmentCachesForPrincipal("principal-A");
  if((await api.listFieldDrafts("principal-A","project-1")).length!==1)throw new Error("logout-style cache cleanup deleted encrypted drafts");
  if(await api.getFieldAssignmentCache("principal-A","project-1"))throw new Error("logout-style cache cleanup retained assignment cache");
  const keyDb=await new Promise((resolve,reject)=>{const r=indexedDB.open("pke-field-keys",1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const keyTx=keyDb.transaction("principal-keys","readwrite");keyTx.objectStore("principal-keys").delete("principal-A::field-capture-aeskw-v1");await new Promise((resolve,reject)=>{keyTx.oncomplete=resolve;keyTx.onerror=()=>reject(keyTx.error);});
  keyDb.close();
  let locked=false;try{await api.listFieldDrafts("principal-A","project-1");}catch(error){locked=/kunci enkripsi|kunci draft/i.test(error.message);}
  if(!locked)throw new Error("missing key did not fail closed");
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open("pke-field-local",4);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const encrypted=await new Promise((resolve,reject)=>{const tx=db.transaction("encrypted-drafts","readonly");const req=tx.objectStore("encrypted-drafts").get("legacy-draft-A");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const legacy=await new Promise((resolve,reject)=>{const tx=db.transaction("drafts","readonly");const req=tx.objectStore("drafts").getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  db.close();
  if(!encrypted||legacy.length)throw new Error("key-loss path deleted ciphertext or restored plaintext");
  if((await api.listFieldDrafts("principal-B","project-1")).length!==1)throw new Error("key loss for principal A affected principal B");
  return {migration:true,restart:true,principalIsolation:true,keyUnavailableFailClosed:true,logoutRetention:true,revokedAssignmentRetention:true};
 },modulePath);
 if(errors.length)fail("browser errors: "+errors.join("; "));
 console.log("PASS: Field Capture AES-GCM/AES-KW browser acceptance — v3 migration, ciphertext-only stores, non-extractable principal keys, browser restart recovery, user isolation, retry/idempotency, revoked-assignment retention, logout retention, and key-loss fail-closed verified.");
}catch(error){
 console.error(error);
 console.error(output.slice(-5000));
 process.exitCode=1;
}finally{
 if(browser)await browser.close();
 if(server){server.kill("SIGTERM");}
}
