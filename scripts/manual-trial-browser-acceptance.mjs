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
async function login(page,role,verifyDirectory=false){
 await page.goto(frontUrl+"/login");
 if(verifyDirectory){
  const directory=page.locator(".manual-trial-account-directory");
  await directory.locator("summary").click();
  await page.getByText("buyer@demo.pke.local",{exact:true}).waitFor({state:"visible"});
  await page.getByText("warehouse_manager@demo.pke.local",{exact:true}).waitFor({state:"visible"});
 }
 await page.getByLabel("Persona simulasi").selectOption(role);
 await page.getByRole("button",{name:/Masuk Simulasi/}).click();
 await page.waitForURL(url=>!url.pathname.includes("/login"),{timeout:30000});
 await page.locator(".manual-trial-banner").waitFor({state:"visible",timeout:30000});
}
async function demoApi(page,path,method="GET",body){
 const session=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("pke.manual-trial.session")||"null"));
 if(!session?.token)fail("missing Manual Trial session token for API acceptance");
 const response=await fetch(apiUrl+path,{method,headers:{Authorization:`Bearer ${session.token}`,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const payload=await response.json().catch(()=>({}));
 return {status:response.status,payload};
}
async function waitForInputValue(locator,expected,timeout=10000){
 await locator.evaluate(async(element,args)=>{
  const deadline=Date.now()+args.timeout;
  while(element.value!==args.expected&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,25));
 },{expected,timeout});
}
async function clickWorkItemAction(page,button,timeout=15000){
 const responsePromise=page.waitForResponse(response=>{
  if(response.request().method()!=="PATCH")return false;
  return /\/work-items\/[^/]+$/.test(new URL(response.url()).pathname);
 },{timeout});
 await button.click();
 const response=await responsePromise;
 if(!response.ok())fail("Work item action returned HTTP "+response.status());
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

async function assertProjectRouteContext(page,routeProjectId,staleProjectId){
 const observed=[];
 const capture=request=>{
  const url=new URL(request.url());
  if(request.method()!=="GET")return;
  const permission=url.pathname.match(new RegExp("^/api/v1/projects/([^/]+)/my-permissions$"));
  const detail=url.pathname.match(new RegExp("^/api/v1/projects/([^/]+)/detail$"));
  const match=permission||detail;
  if(match)observed.push({kind:permission?"permissions":"detail",projectId:decodeURIComponent(match[1])});
 };
 const waitForProject=async expected=>{
  await page.getByRole("heading",{name:"PM Project 360"}).waitFor({timeout:20000});
  await page.waitForFunction(id=>document.querySelector(".project-picker select")?.value===id,expected,{timeout:15000});
 };
 const pushProjectRoute=async id=>page.evaluate(projectId=>{
  const path="/projects/"+encodeURIComponent(projectId);
  window.history.pushState(window.history.state,"",path);
  window.dispatchEvent(new PopStateEvent("popstate",{state:window.history.state}));
 },id);
 page.on("request",capture);
 try{
  // Direct entry: persisted Project B must not override route Project A.
  await page.evaluate(id=>sessionStorage.setItem("pke.manual-trial.projectId",id),staleProjectId);
  observed.length=0;
  await page.goto(frontUrl+"/projects/"+encodeURIComponent(routeProjectId),{waitUntil:"domcontentloaded"});
  await waitForProject(routeProjectId);
  if(!observed.some(item=>item.kind==="permissions"&&item.projectId===routeProjectId))fail("direct Project route did not request permissions for route Project A: "+JSON.stringify(observed));
  if(observed.some(item=>item.projectId===staleProjectId))fail("direct Project route issued a scoped request using stale Project B: "+JSON.stringify(observed));

  // Refresh with stale storage again; route identity must win on first load.
  await page.evaluate(id=>sessionStorage.setItem("pke.manual-trial.projectId",id),staleProjectId);
  observed.length=0;
  await page.reload({waitUntil:"domcontentloaded"});
  await waitForProject(routeProjectId);
  if(!observed.some(item=>item.kind==="permissions"&&item.projectId===routeProjectId))fail("Project refresh did not request permissions for route Project A: "+JSON.stringify(observed));
  if(observed.some(item=>item.projectId===staleProjectId))fail("Project refresh used stale Project B for a scoped request: "+JSON.stringify(observed));

  // Delay Project A permission response, switch to Project B, then ensure the late response cannot replace B.
  await pushProjectRoute(staleProjectId);
  await waitForProject(staleProjectId);
  const delayedPattern="**/api/v1/projects/"+routeProjectId+"/my-permissions";
  let markDelayedStarted;
  const delayedStarted=new Promise(resolve=>{markDelayedStarted=resolve;});
  await page.route(delayedPattern,async route=>{
   markDelayedStarted();
   await new Promise(resolve=>setTimeout(resolve,1400));
   await route.continue();
  });
  await pushProjectRoute(routeProjectId);
  await Promise.race([delayedStarted,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Project A permission request was not observed during race test")),10000))]);
  await pushProjectRoute(staleProjectId);
  await waitForProject(staleProjectId);
  await page.waitForTimeout(1600);
  await page.unroute(delayedPattern);
  const selected=await page.locator(".project-picker select").inputValue();
  if(selected!==staleProjectId)fail("late Project A permission response replaced active Project B context: "+selected);
  if(!observed.some(item=>item.kind==="permissions"&&item.projectId===staleProjectId))fail("Project B permission request was not observed after route switch: "+JSON.stringify(observed));
 }finally{
  await page.unrouteAll({behavior:"wait"}).catch(()=>{});
  page.off("request",capture);
 }
}

async function assertDirectRouteDenied(page,path,label){
 const originalUrl=page.url();
 const originalPath=new URL(originalUrl).pathname;
 try {
  await page.goto(frontUrl+path);
  await page.getByText(/Akses tidak diizinkan/).waitFor({state:"visible",timeout:20000});
  if(await page.locator(".main-area h1").count())fail(label+" rendered an internal page title after direct entry to "+path);
 } finally {
  await page.goto(originalUrl);
  await page.waitForFunction((expectedPath)=>location.pathname===expectedPath&&document.querySelector(".app-frame")!==null,originalPath,{timeout:20000});
  await page.locator(".sidebar").waitFor({state:"attached",timeout:10000});
  await page.waitForFunction(()=>document.querySelector(".sidebar")?.inert===false,{timeout:5000});
 }
}

async function assertRoleDashboardResponsive(page,label){
 await page.locator(".role-dashboard").waitFor({state:"visible",timeout:20000});
 const widths=[320,360,375,390,414,768,1280];
 for(const width of widths){
  await page.setViewportSize({width,height:width<600?844:900});
  const state=await page.evaluate(()=>{
   const dashboard=document.querySelector(".role-dashboard");
   const shortcutElements=[...document.querySelectorAll(".dashboard-icon-grid > .dashboard-icon-tile")];
   const shortcuts=shortcutElements.map(element=>{
    const rect=element.getBoundingClientRect();
    return {left:rect.left,right:rect.right,width:rect.width,height:rect.height};
   });
   return {
    viewport:document.documentElement.clientWidth,
    scrollWidth:document.documentElement.scrollWidth,
    dashboardWidth:dashboard?.getBoundingClientRect().width||0,
    shortcuts,
   };
  });
  if(state.viewport!==width||state.scrollWidth>width+1)fail(label+" role dashboard overflows at "+width+"px: "+JSON.stringify(state));
  if(state.shortcuts.some(box=>box.width<44||box.height<44||box.left < -1||box.right>width+1))fail(label+" has inaccessible or clipped shortcuts at "+width+"px: "+JSON.stringify(state.shortcuts));
 }
 await page.setViewportSize({width:1280,height:900});
 await page.waitForFunction(()=>document.querySelector(".sidebar")?.inert===false,{timeout:5000});

 // Keyboard-only traversal must reach the Project scope selector and expose a visible focus ring.
 const activeNavigation=page.locator(".sidebar .nav-active").first();
 if(await activeNavigation.count()!==1)fail(label+" active navigation link is missing for selector focus acceptance");
 await activeNavigation.focus();
 let projectSelectorFocus=null;
 for(let i=0;i<120;i++){
  await page.keyboard.press("Tab");
  const focusState=await page.evaluate(()=>({
   projectSelector:document.activeElement===document.querySelector(".project-picker select"),
   visible:document.activeElement?.matches(":focus-visible")===true,
   outline:document.activeElement instanceof HTMLElement?getComputedStyle(document.activeElement).outlineWidth:"0px",
  }));
  if(focusState.projectSelector){projectSelectorFocus=focusState;break;}
 }
 if(!projectSelectorFocus||!projectSelectorFocus.visible||projectSelectorFocus.outline==="0px")fail(label+" Project selector must be keyboard reachable with a visible focus ring: "+JSON.stringify(projectSelectorFocus));
 const pickerBounds=await page.locator(".project-picker").boundingBox();
 if(!pickerBounds||pickerBounds.height<44)fail(label+" Project selector must retain a 44px minimum touch target: "+JSON.stringify(pickerBounds));

 // The application-wide reduced-motion preference must suppress long loader animation and UI transitions.
 await page.emulateMedia({reducedMotion:"reduce"});
 const reducedMotion=await page.evaluate(()=>{
  const loader=document.createElement("div");loader.className="loader";document.body.append(loader);
  const nav=document.createElement("button");nav.className="workspace-nav-button";document.body.append(nav);
  const result={animation:parseFloat(getComputedStyle(loader).animationDuration)||0,transition:parseFloat(getComputedStyle(nav).transitionDuration)||0};
  loader.remove();nav.remove();return result;
 });
 if(reducedMotion.animation>0.0001||reducedMotion.transition>0.0001)fail(label+" reduced-motion preference must suppress loader animation and control transitions: "+JSON.stringify(reducedMotion));
 await page.emulateMedia({reducedMotion:"no-preference"});
}

async function assertMobileDashboard(page,label){
 const dashboard=page.locator(".role-dashboard");
 await dashboard.waitFor({state:"visible",timeout:20000});
 const shortcuts=page.locator(".dashboard-icon-grid > .dashboard-icon-tile");
 const count=await shortcuts.count();
 if(count<3)fail(label+" mobile dashboard has fewer than three primary shortcuts");
 const navControls=page.locator(".workspace-nav-button");
 for(const width of [320,360,375,390,414]){
  await page.setViewportSize({width,height:844});
  const bounds=await shortcuts.evaluateAll(elements=>elements.map(element=>{
   const rect=element.getBoundingClientRect();
   return {left:rect.left,right:rect.right,width:rect.width};
  }));
  const viewport=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
  if(viewport.width!==width||viewport.scrollWidth>width+1){
   const overflowElements=await page.evaluate(()=>[...document.querySelectorAll("body *")].map(element=>{
    const r=element.getBoundingClientRect();
    const style=getComputedStyle(element);
    return {tag:element.tagName,cls:typeof element.className==="string"?element.className:"",text:(element.textContent||"").trim().slice(0,70),left:Math.round(r.left*10)/10,right:Math.round(r.right*10)/10,width:Math.round(r.width*10)/10,position:style.position,overflowX:style.overflowX};
   }).filter(item=>item.width>0&&(item.left < -0.5 || item.right > document.documentElement.clientWidth+0.5)).sort((a,b)=>b.right-a.right).slice(0,15));
   fail(label+" dashboard has horizontal overflow at "+width+"px: "+JSON.stringify({viewport,overflowElements}));
  }
  if(bounds.some(box=>box.width<=0||box.left < -1||box.right > width+1))fail(label+" mobile shortcuts overflow or are not visible at "+width+"px: "+JSON.stringify({bounds,viewport}));
  const navBounds=await navControls.evaluateAll(elements=>elements.map(element=>{
   const rect=element.getBoundingClientRect();
   return {label:element.getAttribute("aria-label"),width:rect.width,height:rect.height,left:rect.left,right:rect.right};
  }));
  if(navBounds.length!==2||navBounds.some(box=>box.width<44||box.height<44||box.left < -1||box.right>width+1))fail(label+" Back/Home controls must be visible 44px touch targets at "+width+"px: "+JSON.stringify(navBounds));
 }
 await page.setViewportSize({width:390,height:844});
 const mobileMenu=page.getByRole("button",{name:"Buka menu"});
 if(!await mobileMenu.isVisible())fail(label+" mobile menu trigger is not visible at 390px");
 if(await mobileMenu.getAttribute("aria-expanded")!=="false")fail(label+" mobile menu must start collapsed");
 const menuBounds=await mobileMenu.boundingBox();
 if(!menuBounds||menuBounds.width<44||menuBounds.height<44)fail(label+" mobile menu trigger must be a 44px touch target");
 await mobileMenu.focus();
 await page.keyboard.press("Enter");
 await page.waitForFunction(()=>document.querySelector(".mobile-menu")?.getAttribute("aria-expanded")==="true");
 const navigation=page.getByRole("navigation",{name:"Navigasi utama"});
 await navigation.waitFor({state:"visible",timeout:5000});
 const homeLink=navigation.getByRole("link",{name:/Ringkasan/});
 await homeLink.waitFor({state:"visible",timeout:5000});
 const initialDrawerFocus=await page.evaluate(()=>({
  label:document.activeElement?.getAttribute("aria-label"),
  inside:document.querySelector(".sidebar")?.contains(document.activeElement)===true,
 }));
 if(initialDrawerFocus.label!=="Tutup menu"||!initialDrawerFocus.inside)fail(label+" keyboard-opened drawer must move focus to its close control: "+JSON.stringify(initialDrawerFocus));
 await page.keyboard.press("Shift+Tab");
 const reverseWrap=await page.evaluate(()=>({
  inside:document.querySelector(".sidebar")?.contains(document.activeElement)===true,
  close:document.activeElement?.getAttribute("aria-label")==="Tutup menu",
 }));
 if(!reverseWrap.inside||reverseWrap.close)fail(label+" Shift+Tab must remain trapped inside the open navigation drawer");
 await page.keyboard.press("Tab");
 const forwardWrap=await page.evaluate(()=>document.activeElement?.getAttribute("aria-label"));
 if(forwardWrap!=="Tutup menu")fail(label+" Tab from the last drawer control must wrap to the close control: "+String(forwardWrap));
 await page.keyboard.press("Escape");
 await page.waitForFunction(()=>document.querySelector(".mobile-menu")?.getAttribute("aria-expanded")==="false");
 const escapeRestore=await page.evaluate(()=>document.activeElement?.matches(".mobile-menu")===true);
 if(!escapeRestore)fail(label+" Escape must close the mobile drawer and restore focus to its trigger");
 await mobileMenu.click();
 await page.waitForFunction(()=>document.querySelector(".mobile-menu")?.getAttribute("aria-expanded")==="true");
 await navigation.waitFor({state:"visible",timeout:5000});
 await homeLink.waitFor({state:"visible",timeout:5000});
 await homeLink.click();
 await page.waitForFunction(()=>document.querySelector(".mobile-menu")?.getAttribute("aria-expanded")==="false");
 const drawerOpen=await page.locator(".sidebar").evaluate(element=>element.classList.contains("sidebar-open"));
 if(drawerOpen)fail(label+" mobile navigation drawer did not close after selecting a route");
 const closedDrawerState=await page.locator(".sidebar").evaluate(element=>{
  const activeBefore=document.activeElement;
  const activeNavigation=element.querySelector(".nav-active");
  activeNavigation?.focus();
  return {
   sidebarVisibility:getComputedStyle(element).visibility,
   inert:element.inert,
   focusStayedOutside:!element.contains(document.activeElement),
   focusBefore:activeBefore instanceof HTMLElement?activeBefore.getAttribute("aria-label")||activeBefore.className:"",
   focusAfter:document.activeElement instanceof HTMLElement?document.activeElement.getAttribute("aria-label")||document.activeElement.className:"",
  };
 });
 if(closedDrawerState.sidebarVisibility!=="hidden"||!closedDrawerState.inert||!closedDrawerState.focusStayedOutside)fail(label+" closed mobile navigation must be hidden and inert, and must reject programmatic focus: "+JSON.stringify(closedDrawerState));
 await mobileMenu.click();
 await page.waitForFunction(()=>document.querySelector(".mobile-menu")?.getAttribute("aria-expanded")==="true");
 await page.setViewportSize({width:1280,height:900});
 await page.waitForFunction(()=>document.querySelector(".mobile-menu")?.getAttribute("aria-expanded")==="false");
 await page.waitForFunction(()=>document.querySelector(".sidebar")?.inert===false,{timeout:5000});
 const desktopResizeFocus=await page.evaluate(()=>({
  triggerDisplay:getComputedStyle(document.querySelector(".mobile-menu")).display,
  activeNavigation:document.querySelector(".sidebar .nav-active")===document.activeElement,
 }));
 if(desktopResizeFocus.triggerDisplay!=="none"||!desktopResizeFocus.activeNavigation)fail(label+" widening the viewport must close the mobile drawer and restore focus to the visible active navigation: "+JSON.stringify(desktopResizeFocus));
 await page.locator("body").click({position:{x:1,y:1}});
 let keyboardReachedBack=false;
 for(let i=0;i<100;i++){
  await page.keyboard.press("Tab");
  const focus=await page.evaluate(()=>({label:document.activeElement?.getAttribute("aria-label"),visible:document.activeElement?.matches(":focus-visible")===true,outline:getComputedStyle(document.activeElement).outlineWidth}));
  if(focus.label==="Kembali ke halaman sebelumnya"){
   keyboardReachedBack=focus.visible&&focus.outline!=="0px";
   break;
  }
 }
 if(!keyboardReachedBack)fail(label+" Back control is not reachable with visible keyboard focus");
 await page.setViewportSize({width:768,height:900});
 const tablet=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
 if(tablet.width!==768||tablet.scrollWidth>769)fail(label+" tablet dashboard has horizontal overflow at 768px: "+JSON.stringify(tablet));
 await page.setViewportSize({width:1280,height:900});
 const desktop=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
 if(desktop.width!==1280||desktop.scrollWidth>1281)fail(label+" desktop dashboard has horizontal overflow at 1280px: "+JSON.stringify(desktop));
 await page.reload({waitUntil:"domcontentloaded"});
 await page.locator(".role-dashboard").waitFor({state:"visible",timeout:20000});
 await page.setViewportSize({width:1280,height:900});
 await page.keyboard.press("Tab");
 const skipState=await page.locator(".skip-to-content").evaluate(element=>{
  const rect=element.getBoundingClientRect();
  return {focused:document.activeElement===element,visible:element.matches(":focus-visible"),left:rect.left,top:rect.top,width:rect.width,height:rect.height};
 });
 if(!skipState.focused||!skipState.visible||skipState.left<0||skipState.top<0||skipState.width<100||skipState.height<30)fail(label+" skip link is not the first visible keyboard target: "+JSON.stringify(skipState));
 await page.keyboard.press("Enter");
 await page.waitForFunction(()=>document.activeElement?.id==="main-content");
 const mainFocusVisible=await page.evaluate(()=>document.activeElement?.matches(":focus-visible")===true);
 if(!mainFocusVisible)fail(label+" skipped main landmark does not retain visible keyboard focus");
}
let browser;
try{
 start("npx",["tsx","src/index.ts"],{NODE_ENV:"development",PKE_MANUAL_TRIAL_MODE:"true",HOST:"127.0.0.1",PORT:String(apiPort),DATABASE_URL:"",NEON_AUTH_BASE_URL:"",NEON_AUTH_JWKS_URL:""});
 start("npm",["run","dev","--prefix","frontend","--","--host","127.0.0.1","--port",String(frontPort),"--strictPort"],{VITE_PKE_MANUAL_TRIAL_MODE:"true",VITE_API_BASE:"/api/v1",PKE_MANUAL_TRIAL_API_ORIGIN:apiUrl,VITE_NEON_AUTH_URL:"http://127.0.0.1/manual-trial-disabled"});
 await waitFor(apiUrl+"/api/v1/health");
 await waitFor(frontUrl);
 browser=await chromium.launch({headless:true});
 const trainerPage=await browser.newPage();
 const participantPage=await browser.newPage();
 const errors=[];
 trainerPage.on("pageerror",e=>errors.push("trainer: "+e.message));
 participantPage.on("pageerror",e=>errors.push("participant: "+e.message));

 // Verify the compact login directory before starting the shared simulation.
 await login(trainerPage,"admin",true);
 // API login/read/logout smoke for every seeded persona, not just the UI walkthrough roles.
 const personaDirectory=await fetch(apiUrl+"/api/v1/demo/users").then(r=>r.json());
 if(!Array.isArray(personaDirectory.users)||personaDirectory.users.length<20)fail("complete synthetic persona directory is not available");
 for(const persona of personaDirectory.users){
   const authResponse=await fetch(apiUrl+"/api/v1/demo/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({role:persona.personaKey})});
   const authPayload=await authResponse.json().catch(()=>({}));
   if(!authResponse.ok||!authPayload.token||authPayload.user?.id!==persona.id)fail("synthetic login failed for persona "+persona.personaKey);
   const headers={Authorization:"Bearer "+authPayload.token};
   const [meResponse,projectsResponse]=await Promise.all([fetch(apiUrl+"/api/v1/me",{headers}),fetch(apiUrl+"/api/v1/projects",{headers})]);
   const mePayload=await meResponse.json().catch(()=>({})),projectsPayload=await projectsResponse.json().catch(()=>({}));
   if(!meResponse.ok||mePayload.user?.id!==persona.id)fail("identity context failed for persona "+persona.personaKey);
   if(!projectsResponse.ok||!Array.isArray(projectsPayload.projects))fail("Project scope read failed for persona "+persona.personaKey);
   const logoutResponse=await fetch(apiUrl+"/api/v1/demo/logout",{method:"POST",headers});
   if(!logoutResponse.ok)fail("synthetic logout failed for persona "+persona.personaKey);
 }
 // Browser-render every seeded role dashboard, not only API-authenticate the persona.
 let renderedRoleDashboards = 0;
 for (const persona of personaDirectory.users) {
   await login(participantPage, persona.personaKey);
   if (persona.personaKey === "pm_secondary") {
     // PM secondary is intentionally unassigned until Admin completes the appointment-first flow below.
     await signOut(participantPage);
     continue;
   }
   const projectPicker=participantPage.locator(".project-picker select");
   if (await projectPicker.count()) {
     const demoProjectOption=projectPicker.locator('option[value="DEMO-PROJECT-0001"]');
     if (await demoProjectOption.count()) {
       await projectPicker.selectOption("DEMO-PROJECT-0001");
       await participantPage.waitForTimeout(350);
     }
   }
   try {
     await participantPage.locator(".role-dashboard").waitFor({state:"visible",timeout:20000});
   } catch {
     const pageText=(await participantPage.locator("body").innerText().catch(()=>"" )).slice(0,500);
     fail("role dashboard did not render for persona "+persona.personaKey+" at "+participantPage.url()+"; page="+pageText);
   }
   const dashboardText = await participantPage.locator(".role-dashboard").innerText();
   if (!dashboardText.trim()) fail("empty role dashboard for persona " + persona.personaKey);
   await assertRoleDashboardResponsive(participantPage,"Role "+persona.personaKey);
   renderedRoleDashboards += 1;
   if(persona.personaKey==="project_admin"){
     await assertDirectRouteDenied(participantPage,"/people-work","Project Admin");
     // Clear the persona setup's inherited Project context. Access & Role is
     // intentionally Project-scoped: no Project means neither menu nor direct route.
     const projectPicker=participantPage.locator(".project-picker select");
     participantPage.once("dialog",dialog=>dialog.accept());
     await projectPicker.selectOption("");
     await participantPage.waitForFunction(()=>document.querySelector(".project-picker select")?.value==="");
     const accessLink=participantPage.getByRole("link",{name:"Akses & Role"});
     if(await accessLink.isVisible())fail("Project-scoped Access & Role appeared without a selected Project");
     await assertDirectRouteDenied(participantPage,"/access","Project Admin without selected Project");
     // Select an authorized Project before asserting the navigation entry.
     await selectProject(participantPage);
     try {
      // Wait for the permission-filtered navigation item instead of sampling the sidebar
      // while /my-permissions is still loading and temporarily hides project actions.
      await accessLink.waitFor({state:"visible",timeout:15000});
     } catch(error) {
      const accessNavigationState=await participantPage.evaluate(()=>{
       const sidebar=document.querySelector(".sidebar");
       const stored=(()=>{try{return JSON.parse(sessionStorage.getItem("pke.manual-trial.session")||"null");}catch{return null;}})();
       return {
        pathname:location.pathname,
        viewport:innerWidth,
        role:stored?.user?.role,
        selectedProject:document.querySelector(".project-picker select")?.value||"",
        identity:stored?.user?.id||null,
        sidebarClass:sidebar?.className,
        sidebarInert:sidebar instanceof HTMLElement?sidebar.inert:null,
        sidebarVisibility:sidebar?getComputedStyle(sidebar).visibility:null,
        links:[...(sidebar?.querySelectorAll("a")||[])].map(link=>({text:(link.textContent||"").trim(),href:link.getAttribute("href"),visible:link.getClientRects().length>0&&getComputedStyle(link).visibility!=="hidden"})),
        groups:[...(sidebar?.querySelectorAll(".nav-group")||[])].map(group=>({title:group.querySelector(".nav-group-toggle")?.textContent?.trim(),expanded:group.querySelector(".nav-group-toggle")?.getAttribute("aria-expanded")})),
       };
      });
      const permissionProbe=accessNavigationState.selectedProject
       ? await demoApi(participantPage,"/api/v1/projects/"+encodeURIComponent(accessNavigationState.selectedProject)+"/my-permissions")
       : null;
      fail("Project Admin Akses & Role link did not appear after permission loading completed: "+JSON.stringify({accessNavigationState,permissionProbe})+"; "+String(error));
     }
     await accessLink.click();
     try {
       await participantPage.getByRole("heading",{name:"Pengguna & akses"}).waitFor({timeout:20000});
     } catch(error) {
       const diagnostic=await participantPage.evaluate(()=>{
         const stored=(()=>{try{return JSON.parse(sessionStorage.getItem("pke.manual-trial.session")||"null");}catch{return null;}})();
         return {pathname:location.pathname,heading:[...document.querySelectorAll("h1,h2,h3")].map(x=>x.textContent?.trim()).filter(Boolean),body:document.querySelector(".page-content")?.innerText?.slice(0,1000),role:stored?.user?.role,selectedProject:sessionStorage.getItem("pke.manual-trial.projectId")};
       });
       fail("Project Admin Access & Role destination failed after its visible navigation link was activated: "+JSON.stringify(diagnostic)+"; "+String(error));
     }
   }
   await signOut(participantPage);
 }
 if (renderedRoleDashboards !== personaDirectory.users.length-1) fail("not all currently assigned role dashboards rendered in browser");
 await selectProject(trainerPage);

 // Platform Admin session is created before the Buyer Portal check and reused for later Admin acceptance.
 const platformAdminPage=await browser.newPage();
 await login(platformAdminPage,"platform_admin");
 await platformAdminPage.locator(".profile-meta").getByText("Platform Admin",{exact:true}).waitFor({state:"visible",timeout:30000});
 // Platform Admin opens a separate Buyer persona tab; the Trainer session must remain untouched.
 const partnerGroupToggle = platformAdminPage.getByRole("button",{name:/MITRA/});
 if (await partnerGroupToggle.getAttribute("aria-expanded") !== "true") await partnerGroupToggle.click();
 const buyerPortalLink=platformAdminPage.getByRole("link",{name:/Buyer Portal/});
 try {
   await buyerPortalLink.waitFor({state:"visible",timeout:15000});
 } catch(error) {
   const navState=await platformAdminPage.evaluate(()=>({
     profile:document.querySelector(".profile-meta")?.innerText||"",
     groups:[...document.querySelectorAll(".nav-group")].map(group=>({title:group.querySelector(".nav-group-toggle")?.innerText||"",expanded:group.querySelector(".nav-group-toggle")?.getAttribute("aria-expanded"),links:[...group.querySelectorAll(".nav-link")].map(link=>link.textContent?.trim())})),
     sessionRole:(()=>{try{return JSON.parse(sessionStorage.getItem("pke.manual-trial.session")||"null")?.user?.role||null;}catch{return null;}})(),
   }));
   fail("Platform Admin Buyer Portal navigation did not render; navState="+JSON.stringify(navState)+"; waitError="+String(error));
 }
 await buyerPortalLink.click();
 await platformAdminPage.getByRole("heading",{name:"Buyer Project Overview"}).waitFor();
 // Instrument the actual opener before clicking. Playwright emits a page-scoped
 // "popup" event for window.open(); context "page" is retained as a diagnostic
 // because the destination must remain in the Admin page's isolated context.
 const buyerTrialDiagnostics=[];
 platformAdminPage.on("pageerror",error=>buyerTrialDiagnostics.push("opener pageerror: "+error.message));
 platformAdminPage.on("console",message=>{if(message.type()==="error")buyerTrialDiagnostics.push("opener console: "+message.text());});
 await platformAdminPage.evaluate(()=>{
   const nativeOpen=window.open.bind(window);
   (window).__pkeBuyerTrialOpenResult={called:false,returnedNull:null,url:null};
   window.open=(...args)=>{
     const opened=nativeOpen(...args);
     (window).__pkeBuyerTrialOpenResult={called:true,returnedNull:opened===null,url:String(args[0]||"")};
     return opened;
   };
 });
 const buyerTrialPopupPromise=platformAdminPage.waitForEvent("popup",{timeout:15000}).catch(error=>({popupTimeout:error.message}));
 const buyerTrialContextPagePromise=platformAdminPage.context().waitForEvent("page",{timeout:15000}).catch(error=>({pageTimeout:error.message}));
 await platformAdminPage.getByRole("button",{name:"Simulasikan sebagai Buyer"}).click();
 const [buyerTrialPopup,buyerTrialContextPage,openResult]=await Promise.all([
   buyerTrialPopupPromise,buyerTrialContextPagePromise,
   platformAdminPage.evaluate(()=>(window).__pkeBuyerTrialOpenResult)
 ]);
 if ("popupTimeout" in buyerTrialPopup || "pageTimeout" in buyerTrialContextPage) {
   fail("Buyer Trial popup was not observed; window.open="+JSON.stringify(openResult)
     +"; popup="+JSON.stringify(buyerTrialPopup)
     +"; contextPage="+JSON.stringify(buyerTrialContextPage)
     +"; diagnostics="+JSON.stringify(buyerTrialDiagnostics));
 }
 if (buyerTrialPopup !== buyerTrialContextPage) fail("Buyer Trial popup/context page events resolved to different pages");
 const buyerTrialPage=buyerTrialPopup;
 const buyerTrialPageDiagnostics=[];
 buyerTrialPage.on("pageerror",error=>buyerTrialPageDiagnostics.push("pageerror: "+error.message));
 buyerTrialPage.on("console",message=>{if(message.type()==="error")buyerTrialPageDiagnostics.push("console: "+message.text());});
 try {
   await buyerTrialPage.getByRole("heading",{name:"Buyer Project Overview"}).waitFor({timeout:30000});
 } catch(error) {
   const pageState=await buyerTrialPage.evaluate(()=>({
     url:location.href,
     title:document.title,
     headings:[...document.querySelectorAll("h1,h2,h3")].map(node=>node.textContent?.trim()).filter(Boolean).slice(0,20),
     body:(document.body?.innerText||"").slice(0,1800),
     sessionRole:(()=>{try{return JSON.parse(sessionStorage.getItem("pke.manual-trial.session")||"null")?.user?.role||null;}catch{return null;}})(),
   })).catch(e=>({diagnosticError:String(e)}));
   fail("Buyer Trial destination did not render Buyer Project Overview; pageState="+JSON.stringify(pageState)+"; browserErrors="+JSON.stringify(buyerTrialPageDiagnostics)+"; waitError="+String(error));
 }
 await buyerTrialPage.getByText("MODE SIMULASI — BUYER",{exact:false}).waitFor({timeout:30000});
 await buyerTrialPage.getByRole("heading",{name:"Demo PKE Export Project"}).waitFor({timeout:30000});
 const buyerTrialClosed=buyerTrialPage.waitForEvent("close");
 await buyerTrialPage.getByRole("button",{name:"Tutup Buyer Trial"}).click();
 await buyerTrialClosed;
 await platformAdminPage.getByRole("heading",{name:"Buyer Project Overview"}).waitFor({timeout:15000});
 // The Admin source tab must retain its own session after the separate Buyer tab closes.
 await platformAdminPage.goto(frontUrl+"/");
 await platformAdminPage.locator(".role-dashboard").waitFor({state:"visible",timeout:20000});
 // A full-page direct entry must keep Back inside the authenticated workspace.
 await platformAdminPage.goto(frontUrl+"/contracts");
 await platformAdminPage.locator(".manual-trial-banner").waitFor({state:"visible",timeout:20000});
 await platformAdminPage.locator(".workspace-nav-button").first().click();
 await platformAdminPage.waitForURL(url=>url.pathname==="/",{timeout:15000});
 await platformAdminPage.locator(".role-dashboard").waitFor({state:"visible",timeout:20000});
 // Verify Admin appointment -> PM buyer negotiation -> PM Project creation.
 await assertMobileDashboard(platformAdminPage,"Platform Admin");
 const adminPortfolioCheck=await demoApi(platformAdminPage,"/api/v1/admin/portfolio-summary");
 if(adminPortfolioCheck.status!==200 || adminPortfolioCheck.payload.projectProgress?.[0]?.target?.status!=="verified") {
   fail("Admin portfolio synthetic progress API did not return verified 50% evidence: "+JSON.stringify(adminPortfolioCheck.payload).slice(0,1200));
 }
 // UX-04 places Admin Control Center inside the collapsed Detail Dashboard drawer.
 // Open the disclosure explicitly before asserting the Admin panel is visible.
 const adminDetailDrawer = platformAdminPage.locator(".dashboard-detail-drawer");
 await adminDetailDrawer.locator("summary").click();
 await platformAdminPage.locator(".admin-control-center").waitFor({state:"visible",timeout:20000});
 await platformAdminPage.getByRole("heading",{name:"Ringkasan portofolio"}).waitFor({timeout:15000});
 await platformAdminPage.getByText("Perlu tindakan",{exact:true}).waitFor({timeout:15000});
 await platformAdminPage.getByText("Komposisi proyek",{exact:true}).waitFor({timeout:15000});
 await platformAdminPage.getByText("Progress proyek",{exact:true}).waitFor({timeout:15000});
 await platformAdminPage.getByText("50%",{exact:true}).first().waitFor({timeout:15000});
 // Responsive audit for the full Admin Control Center inside the detail drawer.
 for(const width of [320,360,375,390,414,768]){
  await platformAdminPage.setViewportSize({width,height:900});
  const adminCenterLayout=await platformAdminPage.evaluate(()=>{
   const panel=document.querySelector(".admin-control-center")?.getBoundingClientRect();
   return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,
    panel:panel?{left:panel.left,right:panel.right,width:panel.width}:null};
  });
  if(adminCenterLayout.width!==width||adminCenterLayout.scrollWidth>width+1||!adminCenterLayout.panel||adminCenterLayout.panel.left < -1||adminCenterLayout.panel.right>width+1)
   fail("Admin Control Center overflows at "+width+"px: "+JSON.stringify(adminCenterLayout));
 }
 await platformAdminPage.setViewportSize({width:1280,height:900});
 const demoDirectory=await demoApi(platformAdminPage,"/api/v1/demo/users");
 const secondaryPmId=demoDirectory.payload.users?.find(user=>user.personaKey==="pm_secondary")?.id;
 if(!secondaryPmId)fail("secondary synthetic PM persona is missing from the current role directory");
 const appointmentList=await demoApi(platformAdminPage,"/api/v1/admin/pm-appointments");
 if(appointmentList.status!==200)fail("Admin PM appointment list unavailable");
 const secondaryAppointment=appointmentList.payload.appointments?.find(a=>a.user_id===secondaryPmId);
 if(!secondaryAppointment)fail("secondary synthetic PM appointment missing");
 const revoked=await demoApi(platformAdminPage,`/api/v1/admin/pm-appointments/${secondaryAppointment.id}`,"PATCH",{status:"revoked",reason:"P55 appointment-first acceptance reset"});
 if(revoked.status!==200)fail("Admin could not revoke secondary PM appointment for controlled acceptance");
 // Exercise the actual Admin PM Governance UI. Do not pre-appoint through the API:
 // the UI intentionally hides users who already have an active global appointment.
 await platformAdminPage.goto(frontUrl+"/projects");
 const pmPersonaSelect=platformAdminPage.locator("select").filter({has:platformAdminPage.locator(`option[value="${secondaryPmId}"]`)});
 await pmPersonaSelect.waitFor({state:"visible",timeout:20000});
 await pmPersonaSelect.selectOption(secondaryPmId);
 await platformAdminPage.getByLabel("Reason").fill("P55 UI Admin appointment-first acceptance");
 await platformAdminPage.getByRole("button",{name:"Appoint PM"}).click();
 await platformAdminPage.getByText("PM berhasil ditunjuk secara global. PM sekarang dapat membuat Project.",{exact:true}).waitFor({timeout:15000});
 const appointed=await demoApi(platformAdminPage,"/api/v1/admin/pm-appointments");
 if(appointed.status!==200||!appointed.payload.appointments?.some(a=>a.user_id===secondaryPmId&&a.status==="active"))fail("Admin UI appointment was not persisted");
 // Global appointment is only the prerequisite. Admin must separately assign that PM to this Project.
 // Access has its own Project selector; do not use the global picker, which navigates back to the dashboard.
 // This selection updates only AccessPage state and leaves the route mounted.
 await platformAdminPage.goto(frontUrl+"/access");
 await platformAdminPage.waitForURL(url=>url.pathname==="/access",{timeout:15000});
 await platformAdminPage.getByRole("heading",{name:"Pengguna & akses"}).waitFor({timeout:15000});
 await platformAdminPage.getByRole("button",{name:/Keanggotaan & PM/}).click();
 await platformAdminPage.getByLabel("Pilih proyek").selectOption("DEMO-PROJECT-0001");
 const projectPmSelect=platformAdminPage.locator("select").filter({has:platformAdminPage.locator(`option[value="${secondaryPmId}"]`)});
 await projectPmSelect.waitFor({state:"visible",timeout:20000});
 await projectPmSelect.selectOption(secondaryPmId);
 await platformAdminPage.getByLabel("Alasan penunjukan").fill("P55 UI project PM assignment acceptance");
 await platformAdminPage.getByRole("button",{name:"Tunjuk Project Manager"}).click();
 await platformAdminPage.getByText("Project Manager berhasil ditunjuk oleh Admin. Riwayat penunjukan tercatat.",{exact:true}).waitFor({timeout:15000});

 // Audit the Admin Work Overview at mobile width; it is a read-only monitoring surface.
 await platformAdminPage.goto(frontUrl+"/people-work");
 await platformAdminPage.getByRole("heading",{name:"People & Work"}).waitFor({timeout:20000});
 await platformAdminPage.locator(".pke-pw-layout").waitFor({state:"visible",timeout:20000});
 await platformAdminPage.locator(".pke-pw-people-list").waitFor({state:"visible",timeout:10000});
 // Responsive audit for People Directory and its adjacent Person 360 profile panel.
 for(const width of [320,360,375,390,414,768]){
  await platformAdminPage.setViewportSize({width,height:844});
  const peopleLayout=await platformAdminPage.evaluate(()=>{
   const bounds=selector=>{const r=document.querySelector(selector)?.getBoundingClientRect();return r?{left:r.left,right:r.right,width:r.width}:null;};
   return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,
    layout:bounds(".pke-pw-layout"),list:bounds(".pke-pw-people-list"),profile:bounds(".pke-pw-profile")};
  });
  if(peopleLayout.width!==width||peopleLayout.scrollWidth>width+1||!peopleLayout.layout||peopleLayout.layout.left < -1||peopleLayout.layout.right>width+1||
     [peopleLayout.list,peopleLayout.profile].some(box=>box&&(box.left < -1||box.right>width+1||box.width<Math.min(240,width-24))))
   fail("People Directory / Person 360 overflows or collapses at "+width+"px: "+JSON.stringify(peopleLayout));
 }
 await platformAdminPage.setViewportSize({width:1280,height:900});
 await platformAdminPage.getByRole("button",{name:/Work Overview/}).click();
 await platformAdminPage.getByRole("heading",{name:"Work Overview"}).waitFor({timeout:15000});
 for(const width of [320,360,375,390,414,768]){
  await platformAdminPage.setViewportSize({width,height:844});
  const adminWorkLayout=await platformAdminPage.evaluate(()=>({
   width:document.documentElement.clientWidth,
   scrollWidth:document.documentElement.scrollWidth,
   rows:[...document.querySelectorAll(".pke-pw-work-row")].map(element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};}),
   actions:[...document.querySelectorAll(".pke-pw-work-meta button")].map(element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height,text:element.textContent?.trim()};})
  }));
  if(adminWorkLayout.width!==width||adminWorkLayout.scrollWidth>width+1||adminWorkLayout.rows.some(row=>row.left<0||row.right>width+1||row.width<Math.min(250,width-24))) fail("Admin Work Overview overflows at "+width+"px: "+JSON.stringify(adminWorkLayout));
  if(width<=414&&adminWorkLayout.actions.some(action=>action.height<44||action.left<0||action.right>width+1)) fail("Admin Work Overview Project action is not a 44px mobile touch target at "+width+"px: "+JSON.stringify(adminWorkLayout.actions));
  if(adminWorkLayout.actions.some(action=>/transfer|alih tugas/i.test(action.text||""))) fail("Admin Work Overview unexpectedly exposes a transfer action");
 }
 await platformAdminPage.setViewportSize({width:1280,height:900});

 const projectGovernance=await demoApi(platformAdminPage,"/api/v1/admin/projects/DEMO-PROJECT-0001/pm-governance");
 if(projectGovernance.status!==200||!projectGovernance.payload.members?.some(m=>m.user_id===secondaryPmId&&(m.role_assignments||[]).some(a=>a.roleCode==="pm"&&a.isActive===true)))fail("Admin UI did not assign the globally appointed synthetic PM to the selected Project");
 await signOut(platformAdminPage);
 await platformAdminPage.close();
 const pmAppointmentPage=await browser.newPage();
 await login(pmAppointmentPage,"pm_secondary");
 await selectProject(pmAppointmentPage);
 await assertMobileDashboard(pmAppointmentPage,"PM");
 const appointmentState=await demoApi(pmAppointmentPage,"/api/v1/pm/appointment/me");
 if(appointmentState.status!==200||appointmentState.payload.canCreateProject!==true)fail("PM appointment did not unlock project creation");
 const buyerCatalog=await demoApi(pmAppointmentPage,"/api/v1/pm/buyers");
 if(buyerCatalog.status!==200||!buyerCatalog.payload.buyers?.some(b=>b.id==="DEMO-BUYER-0001"))fail("PM buyer negotiation catalog is unavailable");
 const projectPayload={idempotencyKey:"p55-manual-trial-pm-create-0001",name:"P55 SIMULATION — PM Appointment Acceptance",buyerId:"DEMO-BUYER-0001",basisType:"buyer_agreement",basisReference:"P55-SIMULATED-BUYER-AGREEMENT",settlementUnit:"MT",targetQuantity:125,exportCountryCode:"CN",description:"SIMULATION ONLY — deterministic Manual Trial acceptance project."};
 const createdProject=await demoApi(pmAppointmentPage,"/api/v1/pm/projects","POST",projectPayload);
 if(createdProject.status!==201||!createdProject.payload.project?.id)fail("PM appointment-first Project creation failed");
 const replayedProject=await demoApi(pmAppointmentPage,"/api/v1/pm/projects","POST",projectPayload);
 if(replayedProject.status!==200||replayedProject.payload.idempotentReplay!==true||replayedProject.payload.project?.id!==createdProject.payload.project.id)fail("PM Project idempotency replay failed");
 const conflictProject=await demoApi(pmAppointmentPage,"/api/v1/pm/projects","POST",{...projectPayload,targetQuantity:126});
 if(conflictProject.status!==409)fail("PM Project idempotency payload conflict was not rejected");
 // P0 Project-context browser acceptance: newly created Project A vs previously selected Project B.
 await assertProjectRouteContext(pmAppointmentPage,String(createdProject.payload.project.id),"DEMO-PROJECT-0001");
 // Responsive audit for the PM Project 360 source-of-truth workspace.
 await pmAppointmentPage.goto(frontUrl+"/projects/DEMO-PROJECT-0001");
 await pmAppointmentPage.getByRole("heading",{name:"PM Project 360"}).waitFor({timeout:20000});
 const lifecycleDisclosure=pmAppointmentPage.locator(".pm-project-360 .ux-disclosure").filter({hasText:"Buka bila ingin menelusuri tahapan proyek"}).first();
 await lifecycleDisclosure.locator("summary").click();
 await lifecycleDisclosure.locator(".ux-stage-grid .ux-stage").first().waitFor({state:"visible",timeout:10000});
 for(const width of [320,360,375,390,414,768]){
  await pmAppointmentPage.setViewportSize({width,height:900});
  const project360Layout=await pmAppointmentPage.evaluate(()=>{
   const panel=document.querySelector(".pm-project-360")?.getBoundingClientRect();
   const stages=[...document.querySelectorAll(".pm-project-360 .ux-stage")].map(element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};});
   return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,
    panel:panel?{left:panel.left,right:panel.right,width:panel.width}:null,stages};
  });
  const minimumStageWidth=width<=380?220:140;
  if(project360Layout.width!==width||project360Layout.scrollWidth>width+1||!project360Layout.panel||project360Layout.panel.left < -1||project360Layout.panel.right>width+1||
     project360Layout.stages.some(box=>box.left < -1||box.right>width+1||box.width<Math.min(minimumStageWidth,width-24)))
   fail("PM Project 360 lifecycle overflows or collapses at "+width+"px: "+JSON.stringify(project360Layout));
 }
 await pmAppointmentPage.setViewportSize({width:1280,height:900});
 await signOut(pmAppointmentPage);
 await pmAppointmentPage.close();
 const buyerProbePage=await browser.newPage();
 await login(buyerProbePage,"buyer");
 const buyerProjects=await demoApi(buyerProbePage,"/api/v1/buyer-projects");
 if(buyerProjects.status!==200||!buyerProjects.payload.buyerProjects?.some(p=>p.name==="P55 SIMULATION — PM Appointment Acceptance"))fail("Buyer visibility did not include the PM-created simulated Project");
 await signOut(buyerProbePage);
 await buyerProbePage.close();

 await trainerPage.getByRole("link",{name:/Simulation & Training Center/}).click();
 await trainerPage.getByRole("heading",{name:"Simulation & Training Center"}).waitFor();
 await trainerPage.getByLabel("Scenario").selectOption("canonical-role-task-handoff");
 await trainerPage.getByRole("button",{name:"Mulai Training Run"}).click();
 await trainerPage.getByText("Training run dimulai dengan data sintetis.",{exact:true}).waitFor();
 await trainerPage.getByLabel("Scenario").selectOption("external-portal-scope");
 await trainerPage.getByRole("button",{name:"Mulai Training Run"}).click();
 await trainerPage.getByText("Training run dimulai dengan data sintetis.",{exact:true}).waitFor();

 // Keep the Trainer session active in its own browser context while partner personas participate.
 // Logging out the last active persona intentionally resets all in-memory training state.
 for(const partner of [
   {role:"buyer",portal:"Buyer Portal",rowText:"Buyer portal"},
   {role:"supplier",portal:"Supplier / PKS",rowText:"Supplier portal"},
   {role:"funder",portal:"Funder",rowText:"Funder read-only"}
 ]){
   await login(participantPage,partner.role);
   const participantPartnerToggle=participantPage.getByRole("button",{name:/MITRA/});
   if(await participantPartnerToggle.getAttribute("aria-expanded")!=="true") await participantPartnerToggle.click();
   // Buyer uses buyer visibility grants; Supplier and Funder are Project-scoped and require internal Project context.
 // Buyer intentionally skips ProjectPicker; Supplier/Funder retain it to load their project permissions.
   if(partner.role!=="buyer") await selectProject(participantPage);
   await participantPage.getByRole("link",{name:partner.portal,exact:true}).click();
   await participantPage.waitForURL(url=>url.pathname==="/"+partner.role,{timeout:15000});
   if(partner.role==="buyer"){
     await participantPage.getByRole("heading",{name:"Buyer Project Overview"}).waitFor({timeout:15000});
     await participantPage.getByRole("heading",{name:"Demo PKE Export Project"}).waitFor({timeout:15000});
     await participantPage.getByText("Buyer access verified",{exact:true}).first().waitFor({timeout:15000});
     await participantPage.getByText("Project details are read-only",{exact:true}).first().waitFor({timeout:15000});
   }else if(partner.role==="supplier"){
     await participantPage.getByRole("heading",{name:"Workspace Supplier / PKS"}).waitFor({timeout:15000});
     await participantPage.locator(".list-row").filter({hasText:"Demo PKE Export Project"}).first().waitFor({state:"visible",timeout:15000});
   }else{
     await participantPage.getByRole("heading",{name:"Workspace Funder"}).waitFor({timeout:15000});
     await participantPage.getByText("Belum ada funding agreement view",{exact:true}).waitFor({timeout:15000});
     await participantPage.getByText("SD-EXPORT-READINESS",{exact:true}).waitFor({timeout:15000});
     await participantPage.getByText("SD-REPORTS/SD-PROJECT-001/SD-REPORT-001.json",{exact:true}).waitFor({timeout:15000});
   }
   // Partner-only identities must remain blocked from internal Port/Maritime even by direct URL.
   for(const internalPath of ["/port-network","/maritime-operations"]){
     await assertDirectRouteDenied(participantPage,internalPath,partner.role);
   }
   await participantPage.goto(frontUrl+"/"+partner.role);
   if(partner.role==="buyer") await participantPage.getByRole("heading",{name:"Buyer Project Overview"}).waitFor({timeout:15000});
   else if(partner.role==="supplier") await participantPage.getByRole("heading",{name:"Workspace Supplier / PKS"}).waitFor({timeout:15000});
   else await participantPage.getByRole("heading",{name:"Workspace Funder"}).waitFor({timeout:15000});
   await participantPage.getByRole("link",{name:/Simulation & Training Center/}).click();
   const exactRow=participantPage.locator(".training-step-row").filter({hasText:partner.rowText}).first();
   await exactRow.waitFor({state:"visible"});
   await exactRow.getByRole("button",{name:"Catat lulus"}).click();
   await participantPage.getByText("Bukti langkah training tercatat.",{exact:true}).waitFor();
   await signOut(participantPage);
 }

 // Exercise the synthetic Field Capture UI and server receipt in the same in-memory dataset.
 await login(participantPage,"field_manager");
 await selectProject(participantPage);
 await participantPage.setViewportSize({width:390,height:844});
 await participantPage.goto(frontUrl+"/field");
 await participantPage.getByRole("heading",{name:"Field Capture"}).waitFor();
 // Seed a stale local sync marker to emulate a browser crash after the request started.
 const interruptedDraftId=await participantPage.evaluate(async()=>{
  const session=JSON.parse(sessionStorage.getItem("pke.manual-trial.session")||"null");
  if(!session?.user?.id)throw new Error("Manual Trial Field Capture session is missing");
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("pke-field-local");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const id="SD-INTERRUPTED-SYNC-RECOVERY";
  await new Promise((resolve,reject)=>{const tx=db.transaction("drafts","readwrite");tx.objectStore("drafts").put({id,principalId:session.user.id,projectId:"DEMO-PROJECT-0001",assignmentId:"DEMO-WORK-0004",assignmentLabel:"Interrupted sync recovery",kind:"checkpoint",note:"SD-INTERRUPTED-SYNC-RECOVERY",capturedAt:new Date().toISOString(),status:"syncing"});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
  db.close();return id;
 });
 await participantPage.reload();
 await participantPage.getByRole("heading",{name:"Field Capture"}).waitFor();
 const localDraftDisclosure=participantPage.locator(".ux-disclosure").filter({hasText:"Draft lokal"});
 const recoveredDraft=participantPage.locator(".data-list-row").filter({hasText:"Interrupted sync recovery"}).first();
 await recoveredDraft.waitFor({state:"visible",timeout:15000});
 if(!await localDraftDisclosure.evaluate(element=>element.open)) fail("Failed local draft disclosure did not auto-open");
 await recoveredDraft.getByText(/checkpoint · failed/).waitFor();
 await recoveredDraft.getByText(/Sync sebelumnya terputus/).waitFor();
 await recoveredDraft.getByRole("button",{name:"Retry sync"}).waitFor({state:"visible"});
 await participantPage.evaluate(async(id)=>{
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("pke-field-local");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  await new Promise((resolve,reject)=>{const tx=db.transaction("drafts","readwrite");tx.objectStore("drafts").delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
  db.close();
 },interruptedDraftId);
 await participantPage.getByRole("button",{name:"Refresh"}).click();
 await participantPage.getByLabel("Tugas / Assignment").selectOption("DEMO-WORK-0004");
 await participantPage.getByLabel("Catatan lapangan").fill("Synthetic field checkpoint for Buyer visibility backtest.");
 await participantPage.context().setOffline(true);
 await participantPage.getByRole("button",{name:"Simpan draft offline"}).click();
 if(!await localDraftDisclosure.evaluate(element=>element.open)) await localDraftDisclosure.locator("summary").click();
 const fieldDraft=participantPage.locator(".data-list-row").filter({hasText:"Capture dispatch readiness evidence"}).first();
 await fieldDraft.waitFor({state:"visible"});
 await fieldDraft.getByRole("button",{name:"Sync"}).waitFor({state:"visible"});
 await participantPage.context().setOffline(false);
 await fieldDraft.getByRole("button",{name:"Sync"}).click();
 await participantPage.setViewportSize({width:1280,height:900});
 await participantPage.getByText("Capture diterima server dan receipt disimpan.",{exact:true}).waitFor({timeout:20000});
 await participantPage.getByText("Submission server",{exact:true}).waitFor();
 await signOut(participantPage);

 await login(participantPage,"qc_officer");
 await selectProject(participantPage);
 await participantPage.goto(frontUrl+"/my-work");
 await participantPage.getByRole("heading",{name:"Tugas & instruksi"}).waitFor();
 const taskCard=participantPage.locator(".panel").filter({hasText:"Training task — Quality Control Officer"}).first();
 await taskCard.waitFor({state:"visible"});
 await taskCard.getByRole("button",{name:"Akui tugas"}).click();
 await taskCard.getByRole("button",{name:"Mulai"}).click();
 await taskCard.getByRole("button",{name:"Kirim selesai"}).click();
 await participantPage.getByRole("link",{name:/Simulation & Training Center/}).click();
 const stepRow=participantPage.locator(".training-step-row").filter({hasText:"Quality Control Officer"}).first();
 await stepRow.getByRole("button",{name:"Catat lulus"}).click();
 await participantPage.getByText("Bukti langkah training tercatat.",{exact:true}).waitFor();
 await signOut(participantPage);

 // The appointment-first acceptance assigns the dynamically resolved pm_secondary persona to this Project; use that same persona for PM task review.
 await login(participantPage,"pm_secondary");
 await selectProject(participantPage);
 await participantPage.locator(".role-dashboard").waitFor({state:"visible",timeout:20000});
 await assertMobileDashboard(participantPage,"Project Manager");
 renderedRoleDashboards += 1;
 if (renderedRoleDashboards !== personaDirectory.users.length) fail("PM secondary dashboard did not render after Admin appointment and Project assignment");
 await participantPage.goto(frontUrl+"/projects/DEMO-PROJECT-0001");
 await participantPage.getByText("Verified quantity & delivery blockers",{exact:true}).waitFor({timeout:20000});
 await participantPage.getByText("50%",{exact:true}).first().waitFor({timeout:15000});
 await participantPage.getByText("Schedule health: UNCONFIGURED",{exact:false}).waitFor({timeout:15000});
 await participantPage.goto(frontUrl+"/my-work");
 await participantPage.getByRole("heading",{name:"Tugas & instruksi"}).waitFor();

 // Create two PM-owned work items and verify every action draft remains isolated by work-item ID.
 const createPmTask=async(title)=>{
  await participantPage.getByRole("button",{name:/Instruksi baru/}).click();
  const createPanel=participantPage.locator(".panel").filter({hasText:"Buat tugas / instruksi PM"}).first();
  await createPanel.getByLabel("Judul tugas").fill(title);
  await createPanel.getByLabel("Role penanggung jawab").selectOption("pm");
  await createPanel.getByRole("button",{name:"Buat & tugaskan"}).click();
  await participantPage.locator(".panel").filter({hasText:title}).first().waitFor({state:"visible",timeout:15000});
 };
 const taskATitle="Browser isolation — Task A";
 const taskBTitle="Browser isolation — Task B";
 await createPmTask(taskATitle);
 await createPmTask(taskBTitle);
 const taskA=participantPage.locator(".panel").filter({hasText:taskATitle}).first();
 const taskB=participantPage.locator(".panel").filter({hasText:taskBTitle}).first();
 for(const width of [320,360,375,390,414,768]){
  await participantPage.setViewportSize({width,height:844});
  const mobileQueueLayout=await Promise.all([taskA,taskB].map(card=>card.evaluate(element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};})));
  const mobileQueueViewport=await participantPage.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
  if(mobileQueueViewport.width!==width||mobileQueueViewport.scrollWidth>width+1||mobileQueueLayout.some(box=>box.left<0||box.right>width+1||box.width<Math.min(250,width-24))) fail("PM Work Queue cards overflow or collapse at "+width+"px: "+JSON.stringify({mobileQueueViewport,mobileQueueLayout}));
  const mobileReasonInput=await taskA.locator("input").evaluate(element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};});
  if(mobileReasonInput.width<Math.min(180,width-32)||mobileReasonInput.right>width+1||mobileReasonInput.height<40) fail("PM Work Queue reason input is not usable at "+width+"px: "+JSON.stringify(mobileReasonInput));
 }
 await participantPage.setViewportSize({width:1280,height:900});
 const reasonLabel="Catatan / alasan blokir / eskalasi / buka kembali";
 await taskA.getByLabel(reasonLabel).fill("Task A draft must stay on A");
 await taskB.getByLabel(reasonLabel).fill("Task B escalation reason");
 if(await taskA.getByLabel(reasonLabel).inputValue()!=="Task A draft must stay on A") fail("Task A reason draft changed when Task B was edited");
 if(await taskB.getByLabel(reasonLabel).inputValue()!=="Task B escalation reason") fail("Task B reason draft was not retained on Task B");
 await clickWorkItemAction(participantPage,taskB.getByRole("button",{name:"Eskalasi ke PM"}));
 await waitForInputValue(taskB.getByLabel(reasonLabel),"");
 if(await taskB.getByLabel(reasonLabel).inputValue()!=="") fail("Successful Task B escalation did not clear only its own draft");
 if(await taskA.getByLabel(reasonLabel).inputValue()!=="Task A draft must stay on A") fail("Task B escalation cleared or overwrote Task A draft");
 await taskB.getByLabel(reasonLabel).fill("Task B comment stays on B");
 await clickWorkItemAction(participantPage,taskB.getByRole("button",{name:"Catat komentar"}));
 await waitForInputValue(taskB.getByLabel(reasonLabel),"");
 if(await taskA.getByLabel(reasonLabel).inputValue()!=="Task A draft must stay on A") fail("Task B comment changed Task A draft");

 await clickWorkItemAction(participantPage,taskA.getByRole("button",{name:"Akui tugas"}));
 await clickWorkItemAction(participantPage,taskA.getByRole("button",{name:"Mulai"}));
 await taskA.getByLabel(reasonLabel).fill("Task A block reason only");
 await clickWorkItemAction(participantPage,taskA.getByRole("button",{name:"Blokir"}));
 await taskA.getByRole("button",{name:"Mulai"}).click();
 await clickWorkItemAction(participantPage,taskA.getByRole("button",{name:"Kirim selesai"}));
 await clickWorkItemAction(participantPage,taskA.getByRole("button",{name:"Setujui penyelesaian"}));
 await clickWorkItemAction(participantPage,taskA.getByRole("button",{name:"Tutup tugas"}));
 await taskA.getByLabel(reasonLabel).fill("Task A reopen reason only");
 await clickWorkItemAction(participantPage,taskA.getByRole("button",{name:"Buka kembali"}));

 const taskRows=await demoApi(participantPage,"/api/v1/projects/DEMO-PROJECT-0001/work-items");
 const taskARecord=taskRows.payload.workItems?.find(item=>item.title===taskATitle);
 const taskBRecord=taskRows.payload.workItems?.find(item=>item.title===taskBTitle);
 if(taskRows.status!==200||!taskARecord||!taskBRecord||taskARecord.status!=="open"||Number(taskBRecord.escalation_level)!==1) fail("PM work-item lifecycle did not persist the expected independent states");
 const [taskAHistory,taskBHistory]=await Promise.all([
  demoApi(participantPage,"/api/v1/projects/DEMO-PROJECT-0001/work-items/"+taskARecord.id+"/events"),
  demoApi(participantPage,"/api/v1/projects/DEMO-PROJECT-0001/work-items/"+taskBRecord.id+"/events")
 ]);
 const reasonsA=(taskAHistory.payload.events||[]).map(event=>String(event.reason||""));
 const reasonsB=(taskBHistory.payload.events||[]).map(event=>String(event.reason||""));
 if(!reasonsA.includes("Task A block reason only")||!reasonsA.includes("Task A reopen reason only")) fail("Task A event history omitted its own block/reopen reasons");
 if(!reasonsB.includes("Task B escalation reason")||!reasonsB.includes("Task B comment stays on B")) fail("Task B event history omitted its own escalation/comment evidence");
 if(reasonsA.some(reason=>reason.includes("Task B "))||reasonsB.some(reason=>reason.includes("Task A "))) fail("Work-item event history contains a reason from another task");
 const wrongProjectHistory=await demoApi(participantPage,"/api/v1/projects/DEMO-PROJECT-OTHER/work-items/"+taskARecord.id+"/events");
 if(wrongProjectHistory.status!==404) fail("Work-item history did not fail closed for a mismatched Project path");

 const pmTask=participantPage.locator(".panel").filter({hasText:"Training task — Quality Control Officer"}).first();
 await pmTask.waitFor({state:"visible"});
 await pmTask.getByRole("button",{name:"Setujui penyelesaian"}).click();
 await pmTask.getByRole("button",{name:"Tutup tugas"}).click();
 await participantPage.getByText("Status tugas diperbarui.",{exact:true}).waitFor();
 const pendingCaptures=await demoApi(participantPage,"/api/v1/projects/DEMO-PROJECT-0001/field-captures");
 const pendingCapture=pendingCaptures.payload.submissions?.find(s=>s.status==="submitted"&&!s.reviewDecision);
 if(pendingCaptures.status!==200||!pendingCapture)fail("PM could not retrieve the Field Capture submission for independent review");
 const fieldReview=await demoApi(participantPage,`/api/v1/projects/DEMO-PROJECT-0001/field-captures/${pendingCapture.id}/review`,"POST",{decision:"accepted"});
 const reviewer=await participantPage.evaluate(()=>JSON.parse(sessionStorage.getItem("pke.manual-trial.session")||"null"));
 if(fieldReview.status!==200||fieldReview.payload.submission?.reviewerUserId!==reviewer.user.id)fail("PM independent Field Capture review did not complete");
 const reviewedCaptures=await demoApi(participantPage,"/api/v1/projects/DEMO-PROJECT-0001/field-captures");
 if(!reviewedCaptures.payload.submissions?.some(s=>s.id===pendingCapture.id&&s.status==="accepted"&&s.actorUserId!==s.reviewerUserId))fail("Field Capture maker-checker evidence is incomplete");
 await signOut(participantPage);

 // Exercise assigned logistics personas end-to-end in the synthetic trip workspace.
 await login(participantPage,"transporter");
 await selectProject(participantPage);
 await participantPage.goto(frontUrl+"/transporter");
 await participantPage.getByRole("heading",{name:"Workspace Transporter"}).waitFor();
 await participantPage.getByRole("button",{name:/SD-TRIP-001/}).waitFor();
 await participantPage.getByLabel("Jenis event").selectOption("departure");
 await participantPage.getByLabel("Catatan event").fill("Browser synthetic departure by assigned transporter.");
 await participantPage.getByRole("button",{name:"Catat event sintetis"}).click();
 await participantPage.getByText(/Event perjalanan sintetis berhasil dicatat/).waitFor();
 await signOut(participantPage);

 await login(participantPage,"driver");
 await selectProject(participantPage);
 await participantPage.goto(frontUrl+"/transporter");
 await participantPage.getByRole("heading",{name:"Workspace Transporter"}).waitFor();
 await participantPage.getByLabel("Jenis event").selectOption("arrival");
 await participantPage.getByLabel("Catatan event").fill("Browser synthetic arrival by assigned driver.");
 await participantPage.getByRole("button",{name:"Catat event sintetis"}).click();
 await participantPage.getByText(/Event perjalanan sintetis berhasil dicatat/).waitFor();
 await signOut(participantPage);

 await login(participantPage,"checker");
 await selectProject(participantPage);
 await participantPage.goto(frontUrl+"/transporter");
 await participantPage.getByRole("heading",{name:"Workspace Transporter"}).waitFor();
 await participantPage.getByLabel("Jenis event").selectOption("checkpoint_verified");
 await participantPage.getByLabel("Catatan event").fill("Independent Checker verified the synthetic checkpoint.");
 await participantPage.getByRole("button",{name:"Catat event sintetis"}).click();
 await participantPage.getByText(/Event perjalanan sintetis berhasil dicatat/).waitFor();
 await signOut(participantPage);

 // Exercise the assigned Warehouse Officer receipt hand-off and quantity tolerance in the same trip.
 await login(participantPage,"warehouse_officer");
 await selectProject(participantPage);
 await participantPage.goto(frontUrl+"/transporter");
 await participantPage.getByRole("heading",{name:"Workspace Transporter"}).waitFor();
 await participantPage.getByLabel("Jenis event").selectOption("receipt");
 await participantPage.getByLabel("Jumlah diterima (MT)").fill("25");
 await participantPage.getByLabel("Catatan event").fill("Synthetic warehouse receipt within tolerance.");
 await participantPage.getByRole("button",{name:"Catat event sintetis"}).click();
 await participantPage.getByText("Penerimaan sintetis tercatat dan sesuai toleransi kuantitas.",{exact:true}).waitFor();
 await signOut(participantPage);

 // The final active logout is the reset boundary; a fresh Trainer login must see no prior runs.
 await signOut(trainerPage);
 await login(trainerPage,"admin");
 await selectProject(trainerPage);
 await trainerPage.getByRole("link",{name:/Simulation & Training Center/}).click();
 await trainerPage.getByText("Belum ada training run",{exact:true}).waitFor();
 await signOut(trainerPage);

 if(errors.length)fail("browser runtime errors: "+errors.join("; "));
 console.log("PASS: loopback Manual Trial browser acceptance — login directory, 42 role dashboard renders, isolated Buyer Trial tab, Buyer/Supplier/Funder portal scopes, synthetic Field Capture receipt, assigned Transporter departure, Driver arrival, independent Checker verification, Warehouse receipt quantity tolerance, shared multi-role training, QC-to-PM hand-off, and final-logout reset verified with synthetic in-memory data.");
}catch(error){
 console.error(error);
 for(const p of children)console.error(p.getOutput());
 process.exitCode=1;
}finally{
 clearTimeout(watchdog);
 if(browser)await browser.close();
 terminateChildren();
}
