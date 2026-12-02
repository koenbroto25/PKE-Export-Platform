import { spawn } from "node:child_process";
import { chromium } from "playwright";

const root=process.cwd(), apiPort=Number(process.env.PKE_E2E_API_PORT||3000), frontPort=Number(process.env.PKE_E2E_FRONTEND_PORT||3001);
const apiUrl=`http://127.0.0.1:${apiPort}`,frontUrl=`http://127.0.0.1:${frontPort}`;
const children=[];
const fail=(message)=>{throw new Error("Manual Trial browser acceptance failed: "+message)};
function terminateChildren(){
 for(const p of children){
  try{if(p.child.pid&&process.platform!=="win32")process.kill(-p.child.pid,"SIGTERM");else p.child.kill("SIGTERM");}catch{}
  try{p.child.stdout?.destroy();p.child.stderr?.destroy();}catch{}
 }
}
const watchdog=setTimeout(()=>{console.error("Manual Trial browser acceptance exceeded 8-minute safety timeout.");terminateChildren();process.exit(124);},8*60*1000);
watchdog.unref();
function start(command,args,env,cwd=root){
 const child=spawn(command,args,{cwd,env:{...process.env,...env},stdio:["ignore","pipe","pipe"],detached:process.platform!=="win32"});
 let output="";child.stdout.on("data",d=>output+=d.toString());child.stderr.on("data",d=>output+=d.toString());
 children.push({child,getOutput:()=>output});child.on("error",e=>fail(`process launch: ${e.message}`));return child;
}
async function waitFor(url,timeout=60000){
 const deadline=Date.now()+timeout;
 while(Date.now()<deadline){try{const r=await fetch(url);if(r.ok)return;}catch{} await new Promise(r=>setTimeout(r,400));}
 fail(`server did not become ready: ${url}`);
}
async function login(page,role){
 await page.goto(frontUrl+"/login");
 await page.getByLabel("Persona simulasi").selectOption(role);
 await page.getByRole("button",{name:/Masuk Simulasi/}).click();
 await page.waitForURL(url=>!url.pathname.includes("/login"),{timeout:30000});
 await page.locator(".manual-trial-banner").waitFor({state:"visible",timeout:30000});
}
async function selectProject(page){
 const picker=page.locator(".project-picker select");
 await picker.waitFor({state:"visible",timeout:30000});
 await picker.selectOption("DEMO-PROJECT-0001");
 await page.waitForTimeout(1200);
}
async function signOut(page){
 await page.locator('button[title="Keluar"]').click();
 await page.waitForURL(url=>url.pathname==="/login",{timeout:15000});
}
let browser;
try{
 start("npx",["tsx","src/index.ts"],{NODE_ENV:"development",PKE_MANUAL_TRIAL_MODE:"true",HOST:"127.0.0.1",PORT:String(apiPort),DATABASE_URL:"",NEON_AUTH_BASE_URL:"",NEON_AUTH_JWKS_URL:""});
 start("npm",["run","dev","--prefix","frontend","--","--host","127.0.0.1","--port",String(frontPort),"--strictPort"],{VITE_PKE_MANUAL_TRIAL_MODE:"true",VITE_API_BASE:"/api/v1",PKE_MANUAL_TRIAL_API_ORIGIN:apiUrl,VITE_NEON_AUTH_URL:"http://127.0.0.1/manual-trial-disabled"});
 await waitFor(apiUrl+"/api/v1/health");
 await waitFor(frontUrl);
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 page.setDefaultTimeout(20000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await login(page,"admin");
 await selectProject(page);
 await page.getByRole("link",{name:/Simulation & Training Center/}).click();
 await page.getByRole("heading",{name:"Simulation & Training Center"}).waitFor();
 await page.getByLabel("Scenario").selectOption("canonical-role-task-handoff");
 await page.getByRole("button",{name:"Mulai Training Run"}).click();
 await page.getByText("Training run dimulai dengan data sintetis.",{exact:true}).waitFor();
 await page.getByLabel("Scenario").selectOption("external-portal-scope");
 await page.getByRole("button",{name:"Mulai Training Run"}).click();
 await page.getByText("Training run dimulai dengan data sintetis.",{exact:true}).waitFor();
 await signOut(page);

 for(const partner of [{role:"buyer",portal:"Buyer Portal",step:"portal-buyer-scope"},{role:"supplier",portal:"Supplier / PKS",step:"portal-supplier-scope"},{role:"funder",portal:"Funder",step:"portal-funder-scope"}]){
   await login(page,partner.role);
   await selectProject(page);
   await page.getByRole("link",{name:new RegExp(partner.portal)}).click();
   await page.waitForURL(url=>url.pathname==="/"+partner.role,{timeout:15000});
   if(partner.role==="buyer"){
     await page.getByRole("heading",{name:"Buyer Project Overview"}).waitFor({timeout:15000});
     await page.getByRole("heading",{name:"Demo PKE Export Project"}).waitFor({timeout:15000});
     await page.getByText("Buyer access verified",{exact:true}).waitFor({timeout:15000});
   }
   await page.getByRole("link",{name:/Simulation & Training Center/}).click();
   const row=page.locator(".training-step-row").filter({hasText:partner.step.replace("portal-","")}).first();
   const exactRow=page.locator(".training-step-row").filter({hasText:partner.role==="buyer"?"Buyer portal":partner.role==="supplier"?"Supplier portal":"Funder read-only"}).first();
   await exactRow.getByRole("button",{name:"Catat lulus"}).click();
   await page.getByText("Bukti langkah training tercatat.",{exact:true}).waitFor();
   await signOut(page);
 }

 await login(page,"qc_officer");
 await selectProject(page);
 await page.goto(frontUrl+"/my-work");
 await page.getByRole("heading",{name:"Tugas & instruksi"}).waitFor();
 const taskCard=page.locator(".panel").filter({hasText:"Training task — Quality Control Officer"}).first();
 await taskCard.waitFor({state:"visible"});
 await taskCard.getByRole("button",{name:"Akui tugas"}).click();
 await taskCard.getByRole("button",{name:"Mulai"}).click();
 await taskCard.getByRole("button",{name:"Kirim selesai"}).click();
 await page.getByRole("link",{name:/Simulation & Training Center/}).click();
 const stepRow=page.locator(".training-step-row").filter({hasText:"Quality Control Officer"}).first();
 await stepRow.getByRole("button",{name:"Catat lulus"}).click();
 await page.getByText("Bukti langkah training tercatat.",{exact:true}).waitFor();
 await signOut(page);

 await login(page,"pm");
 await selectProject(page);
 await page.goto(frontUrl+"/my-work");
 await page.getByRole("heading",{name:"Tugas & instruksi"}).waitFor();
 const pmTask=page.locator(".panel").filter({hasText:"Training task — Quality Control Officer"}).first();
 await pmTask.waitFor({state:"visible"});
 await pmTask.getByRole("button",{name:"Setujui penyelesaian"}).click();
 await pmTask.getByRole("button",{name:"Tutup tugas"}).click();
 await page.getByText("Status tugas diperbarui.",{exact:true}).waitFor();
 if(errors.length)fail("browser runtime errors: "+errors.join("; "));
 console.log("PASS: loopback Manual Trial browser acceptance — Admin starts role training; QC acknowledges/starts/submits and records training evidence; PM resolves/closes the task; all sessions use synthetic in-memory data.");
}catch(error){
 console.error(error);
 for(const p of children)console.error(p.getOutput());
 process.exitCode=1;
}finally{
 clearTimeout(watchdog);
 if(browser)await browser.close();
 terminateChildren();
}
