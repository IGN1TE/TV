(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const toast = $('#toast');
  let toastTimer, logItems = [], installedApps = [];
  function notify(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2300);addLog(msg);}
  function addLog(msg){const t=new Date().toLocaleTimeString();logItems.unshift(`${t}  ${msg}`);logItems=logItems.slice(0,30);$('#full-log').innerHTML=logItems.map(x=>`<p>› ${escapeHtml(x)}</p>`).join('');}
  function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  const pages=['home','launcher','apps','store','updates','install','retro','themes','settings','security','network','system','command','performance','media','remote','gaming','homeplus','discover','gamecenter','entertainment','control','smarthome','developer','activity','files','backup'];
  function showPage(name){
    if(!pages.includes(name)) name='home';
    $$('.page').forEach(p=>{
      const active = p.id === 'page-' + name;
      p.classList.remove('active');
      if (active) { void p.offsetWidth; p.classList.add('active'); }
    });
    $$('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===name));
    const labels={home:['Welcome home.','Everything you use, one place.'],launcher:['Home Launcher','Your apps, your layout, your home screen.'],apps:['App library','Your installed webOS apps.'],store:['HallowOS Store','Discover apps and tools.'],updates:['Update Center','Check and install verified HallowOS releases.'],install:['Package Installer','Install trusted webOS packages using your Mac.'],retro:['Retro Arcade','Classic systems and emulator guides.'],themes:['Theme Studio','Personalize your HallowOS experience.'],settings:['Settings','HallowOS preferences.'],security:['Security','App permissions and device safety.'],network:['Network','Connection tools and status.'],system:['System','HallowOS build and device information.'],command:['Command Centre','One place for runtime, storage, app and connection diagnostics.'],performance:['Performance Center','Measure local runtime responsiveness and resource usage.'],media:['Media Center','Play your selected local audio and video files.'],remote:['Remote Hub','Navigate HallowOS with on-screen controls.'],gaming:['Steam Gaming Hub','Connect your PC to the TV with Moonlight TV.'],homeplus:['Home Studio 3.0','Shape your HallowOS dashboard.'],discover:['Repository Manager','Manage trusted app catalog sources.'],gamecenter:['Gaming Center','Your games and controller shortcuts.'],entertainment:['Entertainment Center','Local media and personal media servers.'],control:['Advanced Control Center','On-demand local diagnostics.'],smarthome:['Smart Home Hub','Connect your Home Assistant dashboard.'],backup:['Backup & Restore','Protect and move your HallowOS setup.'],developer:['Developer','Developer tools and diagnostics.'],activity:['Activity log','Recent launcher events.'],files:['Files','File tools and storage.']};
    $('#page-title').textContent=labels[name][0];$('#page-subtitle').textContent=labels[name][1];
    const first=$('#page-'+name+' button, #page-'+name+' input'); if(first) first.focus();
    if(name==='command' && typeof refreshCommandCentre==='function') refreshCommandCentre();
  }
  function requestLuna(uri,method,parameters={},timeout=5000){
    return new Promise((resolve,reject)=>{
      if(!window.webOS || !webOS.service || !webOS.service.request){reject(new Error('webOS service bridge is not available in this runtime'));return;}
      let done=false;const timer=setTimeout(()=>{if(!done){done=true;reject(new Error('webOS service request timed out'));}},timeout);
      try{webOS.service.request(uri,{method,parameters, onSuccess:r=>{if(!done){done=true;clearTimeout(timer);resolve(r);}},onFailure:e=>{if(!done){done=true;clearTimeout(timer);reject(new Error(e&& (e.errorText||e.message)||'webOS service request failed'));}}});}
      catch(e){clearTimeout(timer);reject(e);}
    });
  }
  function normalizeApps(data){
    const arr=Array.isArray(data)?data:(data&& (data.apps||data.results||data.applications))||[];
    return arr.filter(x=>x && (x.id||x.appId)).map(x=>({id:x.id||x.appId,title:x.title||x.appName||x.id,icon:x.icon||x.largeIcon||''})).sort((a,b)=>a.title.localeCompare(b.title));
  }
  const hiddenApps=new Set(JSON.parse(localStorage.getItem('hallowos-hidden-apps')||'[]'));
  function appCategory(a){const s=(a.title+' '+a.id).toLowerCase();if(/netflix|prime|youtube|disney|spotify|crave|apple.?tv|twitch/.test(s))return 'Streaming';if(/plex|jellyfin|media|photo|video|music|kodi/.test(s))return 'Media';if(/game|steam|moonlight|retro|xbox|playstation/.test(s))return 'Games';if(/settings|browser|file|homebrew|manager|developer|utility/.test(s))return 'Utilities';return 'Other';}
  function saveHiddenApps(){localStorage.setItem('hallowos-hidden-apps',JSON.stringify([...hiddenApps]));}
  function renderApps(){
    const q=$('#app-search').value.trim().toLowerCase(),category=$('#app-category')?.value||'all',showHidden=$('#app-show-hidden')?.checked||false;
    const filtered=installedApps.filter(a=>(a.title+' '+a.id).toLowerCase().includes(q)&&(category==='all'||appCategory(a)===category)&&(showHidden||!hiddenApps.has(a.id)));
    $('#app-count').textContent=`${filtered.length} APP${filtered.length===1?'':'S'}`;
    const host=$('#installed-apps');
    if(!filtered.length){host.innerHTML='<div class="empty-state">No matching apps found. If the list is empty, this TV may block app discovery from ordinary applications.</div>';return;}
    host.innerHTML=filtered.map((a,i)=>`<article class="installed-app-wrap"><button class="installed-app" data-installed="${i}"><b>${escapeHtml(a.title)}</b><small>${escapeHtml(a.id)}</small><em>${appCategory(a)}</em></button><button class="app-hide-btn" data-hide-app="${i}" aria-label="${hiddenApps.has(a.id)?'Unhide':'Hide'} ${escapeHtml(a.title)}">${hiddenApps.has(a.id)?'Unhide':'Hide'}</button></article>`).join('');
    host.querySelectorAll('[data-installed]').forEach((el)=>el.addEventListener('click',()=>launchApp(filtered[Number(el.dataset.installed)].id)));
    host.querySelectorAll('[data-hide-app]').forEach(el=>el.addEventListener('click',()=>{const a=filtered[Number(el.dataset.hideApp)];if(hiddenApps.has(a.id))hiddenApps.delete(a.id);else hiddenApps.add(a.id);saveHiddenApps();renderApps();renderLauncher();notify((hiddenApps.has(a.id)?'Hidden ':'Visible ')+a.title+' in HallowOS launcher lists.');}));
  }
  async function refreshApps(){
    $('#installed-apps').innerHTML='<div class="empty-state">Requesting installed app list…</div>';
    try{
      // Public application-manager API; availability and permissions vary by webOS TV release.
      const data=await requestLuna('luna://com.webos.applicationManager','listApps',{});
      installedApps=normalizeApps(data);
      $('#app-bridge-status').textContent='RESPONDED';$('#app-bridge-dot').className='green';$('#bridge-meter').style.width='85%';
      renderApps();renderLauncher();addLog(`App manager responded; ${installedApps.length} app entries returned.`);
    }catch(e){
      installedApps=[];$('#app-bridge-status').textContent='UNAVAILABLE';$('#app-bridge-dot').className='red';$('#bridge-meter').style.width='8%';
      $('#installed-apps').innerHTML=`<div class="empty-state">App discovery is unavailable from this app: ${escapeHtml(e.message)}. This is a webOS permission/API limitation, not a TV fault.</div>`;
      $('#app-count').textContent='NOT CONNECTED';addLog('App manager unavailable: '+e.message);
    }
  }
  async function launchApp(id,params={}){
    try{
      await requestLuna('luna://com.webos.applicationManager','launch',{id,params});
      const known=[...installedApps,...launcherFavourites].find(a=>a.id===id);
      const recents=JSON.parse(localStorage.getItem('hallowos-launcher-recents')||'[]').filter(a=>a.id!==id);
      recents.unshift({id,title:known?.title||id,openedAt:Date.now()});
      localStorage.setItem('hallowos-launcher-recents',JSON.stringify(recents.slice(0,8)));
      renderLauncherRecent();notify('Launch request sent: '+(known?.title||id));
    }catch(e){notify('Could not launch '+id+': '+e.message);}
  }

  // Home Launcher 2.0: local favourites, ordering and recent-app history.
  let launcherFavourites=JSON.parse(localStorage.getItem('hallowos-launcher-favourites')||'[]');
  function saveLauncherFavourites(){localStorage.setItem('hallowos-launcher-favourites',JSON.stringify(launcherFavourites));}
  function safeAppId(value){return /^[A-Za-z0-9._-]{2,180}$/.test(value||'')&&value.includes('.');}
  function pinLauncherApp(app){
    if(!app||!safeAppId(app.id)){notify('That does not look like a valid webOS app ID.');return;}
    if(launcherFavourites.some(a=>a.id===app.id)){notify('That app is already pinned.');return;}
    launcherFavourites.push({id:app.id,title:app.title||app.id});
    saveLauncherFavourites();renderLauncher();notify((app.title||app.id)+' pinned to favourites.');
  }
  function renderLauncherFavourites(){
    const host=$('#launcher-favourites'),q=$('#launcher-search').value.trim().toLowerCase();
    const rows=launcherFavourites.map((a,i)=>({...a,index:i})).filter(a=>!hiddenApps.has(a.id)&&(a.title+' '+a.id).toLowerCase().includes(q));
    $('#launcher-fav-count').textContent=launcherFavourites.length+' PINNED';
    if(!rows.length){host.innerHTML='<div class="empty-state">No favourites match your search. Pin an app from the list below.</div>';return;}
    host.innerHTML=rows.map(a=>`<article class="launcher-fav-card"><button class="launcher-app-open" data-fav-launch="${a.index}"><span class="launcher-app-icon">${escapeHtml((a.title||a.id).slice(0,1).toUpperCase())}</span><span><b>${escapeHtml(a.title)}</b><small>${escapeHtml(a.id)}</small></span></button><div class="launcher-card-actions"><button title="Move up" aria-label="Move ${escapeHtml(a.title)} up" data-fav-up="${a.index}">↑</button><button title="Move down" aria-label="Move ${escapeHtml(a.title)} down" data-fav-down="${a.index}">↓</button><button title="Unpin" aria-label="Unpin ${escapeHtml(a.title)}" data-fav-remove="${a.index}">×</button></div></article>`).join('');
    host.querySelectorAll('[data-fav-launch]').forEach(b=>b.addEventListener('click',()=>launchApp(launcherFavourites[+b.dataset.favLaunch].id)));
    host.querySelectorAll('[data-fav-remove]').forEach(b=>b.addEventListener('click',()=>{launcherFavourites.splice(+b.dataset.favRemove,1);saveLauncherFavourites();renderLauncher();}));
    host.querySelectorAll('[data-fav-up]').forEach(b=>b.addEventListener('click',()=>moveFavourite(+b.dataset.favUp,-1)));
    host.querySelectorAll('[data-fav-down]').forEach(b=>b.addEventListener('click',()=>moveFavourite(+b.dataset.favDown,1)));
  }
  function moveFavourite(index,delta){const target=index+delta;if(target<0||target>=launcherFavourites.length)return;[launcherFavourites[index],launcherFavourites[target]]=[launcherFavourites[target],launcherFavourites[index]];saveLauncherFavourites();renderLauncher();}
  function renderLauncherAllApps(){
    const host=$('#launcher-all-apps'),q=$('#launcher-search').value.trim().toLowerCase();
    const rows=installedApps.filter(a=>!hiddenApps.has(a.id)&&(a.title+' '+a.id).toLowerCase().includes(q));
    $('#launcher-app-count').textContent=installedApps.length?rows.length+' APPS':'NOT SCANNED';
    if(!installedApps.length){host.innerHTML='<div class="empty-state">No installed apps loaded. Refresh the list to check what webOS exposes to HallowOS.</div>';return;}
    if(!rows.length){host.innerHTML='<div class="empty-state">No apps match your search.</div>';return;}
    host.innerHTML=rows.map((a,i)=>`<article class="launcher-all-card"><button class="launcher-app-open" data-all-launch="${i}"><span class="launcher-app-icon">${escapeHtml((a.title||a.id).slice(0,1).toUpperCase())}</span><span><b>${escapeHtml(a.title)}</b><small>${escapeHtml(a.id)} · ${appCategory(a)}</small></span></button><button class="launcher-pin-btn" data-all-pin="${i}" ${launcherFavourites.some(f=>f.id===a.id)?'disabled':''}>${launcherFavourites.some(f=>f.id===a.id)?'PINNED':'＋ PIN'}</button></article>`).join('');
    host.querySelectorAll('[data-all-launch]').forEach(b=>b.addEventListener('click',()=>launchApp(rows[+b.dataset.allLaunch].id)));
    host.querySelectorAll('[data-all-pin]').forEach(b=>b.addEventListener('click',()=>pinLauncherApp(rows[+b.dataset.allPin])));
  }
  function renderLauncherRecent(){
    renderHomeRecent();
    const host=$('#launcher-recent');let recents=[];
    try{recents=JSON.parse(localStorage.getItem('hallowos-launcher-recents')||'[]');}catch(e){}
    if(!recents.length){host.innerHTML='<p class="empty-note">Apps you launch will appear here.</p>';return;}
    const visibleRecents=recents.filter(a=>!hiddenApps.has(a.id)).slice(0,6);
    host.innerHTML=visibleRecents.map((a,i)=>`<button class="launcher-recent-item" data-recent="${i}"><span class="launcher-recent-icon">↗</span><span><b>${escapeHtml(a.title||a.id)}</b><small>${escapeHtml(a.id)}</small></span></button>`).join('');
    host.querySelectorAll('[data-recent]').forEach(b=>b.addEventListener('click',()=>launchApp(visibleRecents[+b.dataset.recent].id)));
  }
  function renderLauncher(){renderLauncherFavourites();renderLauncherAllApps();renderLauncherRecent();}
  function addManualLauncherId(){
    const input=$('#launcher-manual-id'),id=input.value.trim();
    if(!safeAppId(id)){notify('Enter a valid app ID, such as com.example.app.');return;}
    pinLauncherApp({id,title:id});input.value='';
  }

  const storeItems = [
    {name:'YouTube',cat:'Streaming',icon:'▶',desc:'Video streaming app. Launch is available if the app is installed and the TV permits the app-manager request.',kind:'webOS app',availability:'launch-shortcut',provider:'Google',platform:'webOS TV',url:'https://www.youtube.com/tv',notes:'The app ID is a known webOS YouTube identifier, but launch permission and app presence still depend on the TV.',id:'com.webos.app.youtube',bg:'#61263b',glow:'rgba(255,45,70,.2)'},
    {name:'Netflix',cat:'Streaming',icon:'N',desc:'Streaming service. Check the LG Content Store on your TV for availability and updates.',kind:'TV app',availability:'check-tv-store',provider:'Netflix',platform:'webOS TV',url:'https://www.netflix.com/',notes:'HallowOS does not install Netflix or bypass regional/device eligibility.',bg:'#59202a',glow:'rgba(255,35,55,.2)'},
    {name:'Prime Video',cat:'Streaming',icon:'▶',desc:'Streaming service for supported webOS TV models. Check the TV app store.',kind:'TV app',availability:'check-tv-store',provider:'Amazon',platform:'webOS TV',url:'https://www.primevideo.com/',notes:'Availability may vary by region, model and provider support.',bg:'#17415e',glow:'rgba(30,160,255,.2)'},
    {name:'Plex',cat:'Media',icon:'▣',desc:'Personal media library platform. Use the TV app if available or open Plex Web.',kind:'TV app / web',availability:'check-tv-store',provider:'Plex',platform:'webOS TV / browser',url:'https://app.plex.tv/desktop/',notes:'Playback quality depends on the client, server and media format.',bg:'#61491d',glow:'rgba(255,180,45,.2)'},
    {name:'Jellyfin',cat:'Media',icon:'✦',desc:'Open media system. Save your server in Entertainment Center or check for a compatible webOS client.',kind:'Community / web',availability:'community',provider:'Jellyfin',platform:'Browser / community client',url:'https://jellyfin.org/',notes:'Client compatibility and playback support vary. No Jellyfin client is bundled with HallowOS.',bg:'#274b70',glow:'rgba(45,150,255,.2)'},
    {name:'Spotify',cat:'Streaming',icon:'♫',desc:'Music streaming app for supported webOS TVs. Check the TV app store.',kind:'TV app',availability:'check-tv-store',provider:'Spotify',platform:'webOS TV',url:'https://www.spotify.com/',notes:'Availability depends on model and region.',bg:'#15553c',glow:'rgba(40,230,130,.2)'},
    {name:'Web Browser',cat:'Utilities',icon:'◎',desc:'Use the built-in webOS browser for compatible web apps and services.',kind:'Built-in',availability:'built-in',provider:'LG',platform:'webOS TV',notes:'Browser features and codec support depend on webOS firmware.',bg:'#1e4b66',glow:'rgba(35,190,240,.2)'},
    {name:'Device Connector',cat:'Utilities',icon:'⌘',desc:'Manage connected devices and input sources through the TV settings interface.',kind:'Built-in',availability:'built-in',provider:'LG',platform:'webOS TV',notes:'HallowOS provides a shortcut guide, not privileged input switching.',bg:'#2d3d62',glow:'rgba(70,130,255,.2)'},
    {name:'Moonlight TV',cat:'Games',icon:'☾',desc:'Native webOS game-streaming client for compatible LG TVs. Pair it with Sunshine on your gaming PC.',kind:'Community project',availability:'community',provider:'Moonlight community',platform:'webOS TV',url:'https://github.com/mariotaku/moonlight-tv/releases/latest',notes:'Install separately using a trusted release and your webOS developer workflow. HallowOS can send a launch request if installed.',id:'com.limelight.webos',bg:'#29345e',glow:'rgba(90,110,255,.2)'},
    {name:'RetroArch',cat:'Games',icon:'🎮',desc:'Multi-system emulator frontend. Compatibility with this TV firmware is not verified by HallowOS.',kind:'Experimental',availability:'experimental',provider:'Libretro',platform:'webOS build required',url:'https://www.retroarch.com/',notes:'Do not assume desktop or Android builds work on webOS. Requires a compatible webOS package and legally obtained game files.',bg:'#3c285f',glow:'rgba(165,80,255,.2)'},
    {name:'Kodi',cat:'Media',icon:'K',desc:'Media center project. Official webOS TV support and build availability are not confirmed here.',kind:'Experimental',availability:'experimental',provider:'Kodi Foundation',platform:'Build-dependent',url:'https://kodi.tv/',notes:'Do not install a package unless it explicitly targets your webOS architecture and firmware.',bg:'#225b6b',glow:'rgba(35,200,220,.2)'},
    {name:'Homebrew Channel',cat:'Utilities',icon:'⌂',desc:'Community homebrew discovery. Verify the project, source and compatibility before installing packages.',kind:'Research',availability:'community',provider:'webOS community',platform:'webOS TV',url:'https://repo.webosbrew.org/',notes:'A repository listing is not a security guarantee. Check package origin, permissions and hashes.',bg:'#31523e',glow:'rgba(50,210,120,.2)'},
    {name:'Home Assistant',cat:'Utilities',icon:'⌂',desc:'Smart-home dashboard. Connect your own server through the HallowOS Smart Home Hub.',kind:'Web integration',availability:'web-integration',provider:'Open Home Foundation',platform:'Browser / server',url:'https://www.home-assistant.io/',notes:'HallowOS stores only your server address; sign in directly with Home Assistant.',bg:'#31523e',glow:'rgba(50,210,120,.2)'}
  ];
  const systems = [
    {name:'NES',maker:'Nintendo',icon:'▰',era:'8-bit',status:'Common',ext:['nes','fds','unf'],desc:'Classic 8-bit Nintendo games.'},
    {name:'SNES',maker:'Nintendo',icon:'▱',era:'16-bit',status:'Common',ext:['smc','sfc'],desc:'16-bit Nintendo classics.'},
    {name:'Nintendo 64',maker:'Nintendo',icon:'◆',era:'3D era',status:'Experimental',ext:['n64','z64','v64'],desc:'Early 3D Nintendo games; more demanding.'},
    {name:'Game Boy / Color',maker:'Nintendo',icon:'▣',era:'Handheld',status:'Common',ext:['gb','gbc'],desc:'Original Game Boy and Color libraries.'},
    {name:'Game Boy Advance',maker:'Nintendo',icon:'▣',era:'Handheld',status:'Common',ext:['gba'],desc:'Portable 32-bit generation.'},
    {name:'Nintendo DS',maker:'Nintendo',icon:'▤',era:'Dual screen',status:'Experimental',ext:['nds'],desc:'Dual-screen controls may need a touch or pointer solution.'},
    {name:'Wii',maker:'Nintendo',icon:'◎',era:'Motion / 3D',status:'Research',ext:['iso','wbfs'],desc:'High performance demands and motion-control requirements.'},
    {name:'PlayStation 1',maker:'PlayStation',icon:'△',era:'32-bit 3D',status:'Common',ext:['bin','cue','chd','pbp'],desc:'Early PlayStation 3D era; some setups require a BIOS.'},
    {name:'PlayStation 2',maker:'PlayStation',icon:'△',era:'6th gen',status:'Research',ext:['iso','chd'],desc:'High-performance emulator requirements; TV support uncertain.'},
    {name:'PSP',maker:'PlayStation',icon:'▰',era:'Handheld',status:'Experimental',ext:['iso','cso','pbp'],desc:'Portable 3D games; performance varies.'},
    {name:'Sega Genesis',maker:'Sega',icon:'✦',era:'16-bit',status:'Common',ext:['md','gen'],desc:'Sega 16-bit classics.'},
    {name:'Sega Master System / Game Gear',maker:'Sega',icon:'✧',era:'8-bit',status:'Common',ext:['sms','gg'],desc:'Sega 8-bit console and handheld.'},
    {name:'Dreamcast',maker:'Sega',icon:'◈',era:'6th gen',status:'Research',ext:['gdi','cdi'],desc:'3D emulation is demanding; verify device support.'},
    {name:'Atari 2600',maker:'Other',icon:'✧',era:'8-bit era',status:'Common',ext:['a26'],desc:'Very lightweight classic system.'},
    {name:'MAME / Arcade',maker:'Other',icon:'👾',era:'Arcade',status:'Experimental',ext:['zip'],desc:'Arcade support depends on core and ROM-set version.'},
    {name:'Commodore 64',maker:'Other',icon:'▤',era:'8-bit computer',status:'Experimental',ext:['d64','tap','t64'],desc:'Computer emulation; keyboard input is recommended.'}
  ];
  const romExtensions=['nes','fds','unf','smc','sfc','gba','gb','gbc','nds','n64','z64','v64','iso','bin','cue','chd','pbp','cso','md','gen','sms','gg','a26','a78','zip','7z','gdi','cdi','wbfs','d64','tap','t64'];
  const gameLibrary=JSON.parse(localStorage.getItem('hallowos-retro-games')||'[]');
  let retroFilter='All', retroFavOnly=false, retroActiveTab='library';
  const retroFavs=new Set(JSON.parse(localStorage.getItem('hallowos-retro-favs')||'[]'));
  const retroHistory=JSON.parse(localStorage.getItem('hallowos-retro-history')||'[]');
  function saveRetro(){localStorage.setItem('hallowos-retro-games',JSON.stringify(gameLibrary));localStorage.setItem('hallowos-retro-favs',JSON.stringify([...retroFavs]));localStorage.setItem('hallowos-retro-history',JSON.stringify(retroHistory));}
  function guessSystem(ext){return systems.find(s=>s.ext.includes(ext))||null;}
  function renderRetroStats(){
    $('#retro-game-count').textContent=gameLibrary.length;$('#retro-system-count').textContent=systems.length;
    $('#retro-fav-count').textContent=retroFavs.size;$('#retro-recent-count').textContent=retroHistory.length;
  }
  function renderRetroLibrary(){
    const q=$('#retro-search').value.trim().toLowerCase();
    const items=gameLibrary.filter(g=>(!retroFavOnly||retroFavs.has(g.key))&&(retroFilter==='All'||g.maker===retroFilter)&&(g.name+' '+g.system+' '+g.maker).toLowerCase().includes(q));
    $('#retro-game-library').innerHTML=items.map(g=>{const fav=retroFavs.has(g.key);return `<article class="retro-game-card"><div class="retro-game-art">${g.icon||'🎮'}</div><div class="retro-game-info"><h3>${escapeHtml(g.name)}</h3><p>${escapeHtml(g.system)} · ${escapeHtml(g.fileName)}</p><div class="retro-game-actions"><button class="retro-game-launch" data-game-launch="${escapeHtml(g.key)}">Launch emulator</button><button class="retro-game-fav" data-game-fav="${escapeHtml(g.key)}">${fav?'♥':'♡'}</button></div></div></article>`;}).join('')||'<div class="empty-state catalog-empty">Your library is empty. Import legally owned game files to add titles here.</div>';
    $$('#retro-game-library [data-game-fav]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.gameFav;retroFavs.has(k)?retroFavs.delete(k):retroFavs.add(k);saveRetro();renderRetroLibrary();renderRetroStats();}));
    $$('#retro-game-library [data-game-launch]').forEach(b=>b.addEventListener('click',()=>{const g=gameLibrary.find(x=>x.key===b.dataset.gameLaunch);if(!g)return;const profile=localStorage.getItem('hallowos-emulator-'+g.systemKey)||'';if(!profile){notify('Set an installed emulator app ID for '+g.system+' in Systems & Emulators first.');setRetroTab('systems');return;}retroHistory.unshift({name:g.name,system:g.system,time:new Date().toLocaleString()});retroHistory.splice(30);saveRetro();renderRetroStats();renderRetroHistory();launchApp(profile);notify('Launching emulator for '+g.name+'. Select the game inside the emulator.');}));
  }
  function renderRetroSystems(){
    const q=$('#retro-system-search').value.trim().toLowerCase();
    const items=systems.filter(x=>(retroFilter==='All'||x.maker===retroFilter)&&(x.name+' '+x.desc+' '+x.maker).toLowerCase().includes(q));
    $('#retro-catalog').innerHTML=items.map(x=>{const n=systems.indexOf(x),saved=localStorage.getItem('hallowos-emulator-'+n)||'';return `<article class="retro-card"><div class="retro-card-top"><span class="retro-system-icon">${x.icon}</span><div><h3>${escapeHtml(x.name)}</h3><span class="catalog-tag">${escapeHtml(x.era)}</span></div></div><p>${escapeHtml(x.desc)}</p><div class="catalog-meta"><span class="status-pill ${x.status==='Experimental'?'experimental':x.status==='Research'?'research':''}">${escapeHtml(x.status)}</span></div><label class="store-status">Installed emulator app ID<input class="retro-emulator-id" data-emuid="${n}" value="${escapeHtml(saved)}" placeholder="Enter app ID"></label><button class="catalog-action" data-emusave="${n}">Save emulator profile</button><button class="catalog-action" data-emulaunch="${n}">Launch emulator</button></article>`;}).join('')||'<div class="empty-state catalog-empty">No matching systems.</div>';
    $$('#retro-catalog [data-emusave]').forEach(b=>b.addEventListener('click',()=>{const n=b.dataset.emusave,id=$(`[data-emuid="${n}"]`).value.trim();if(!id){localStorage.removeItem('hallowos-emulator-'+n);notify('Emulator profile cleared.');}else{localStorage.setItem('hallowos-emulator-'+n,id);notify('Emulator profile saved for '+systems[n].name+'.');}}));
    $$('#retro-catalog [data-emulaunch]').forEach(b=>b.addEventListener('click',()=>{const id=localStorage.getItem('hallowos-emulator-'+b.dataset.emulaunch);if(!id)return notify('Save an installed emulator app ID first.');launchApp(id);}));
  }
  function renderRetroHistory(){
    $('#retro-history').innerHTML=retroHistory.map(x=>`<div class="retro-history-row"><span>🎮 ${escapeHtml(x.name)} <small>· ${escapeHtml(x.system)}</small></span><small>${escapeHtml(x.time)}</small></div>`).join('')||'<div class="empty-state">No recent emulator launches yet.</div>';
  }
  function setRetroTab(tab){
    retroActiveTab=tab;$$('.retro-tab').forEach(b=>b.classList.toggle('active',b.dataset.retroTab===tab));$$('.retro-panel').forEach(p=>p.classList.toggle('active',p.id==='retro-panel-'+tab));
    if(tab==='activity')renderRetroHistory();
  }
  $$('.retro-tab,[data-retro-tab]').forEach(b=>b.addEventListener('click',()=>setRetroTab(b.dataset.retroTab)));
  $('#retro-search').addEventListener('input',renderRetroLibrary);
  $('#retro-system-search').addEventListener('input',renderRetroSystems);
  $$('#retro-library-filters .filter').forEach(b=>b.addEventListener('click',()=>{$$('#retro-library-filters .filter').forEach(x=>x.classList.remove('active'));b.classList.add('active');retroFilter=b.dataset.filter;renderRetroLibrary();}));
  $$('#retro-filters .filter').forEach(b=>b.addEventListener('click',()=>{$$('#retro-filters .filter').forEach(x=>x.classList.remove('active'));b.classList.add('active');retroFilter=b.dataset.filter;renderRetroSystems();}));
  $('#retro-show-favs').addEventListener('click',()=>{retroFavOnly=!retroFavOnly;$('#retro-show-favs').classList.toggle('active',retroFavOnly);renderRetroLibrary();});
  $('#retro-rom-import').addEventListener('change',e=>{
    const files=[...e.target.files];let added=0;
    files.forEach(f=>{const ext=(f.name.split('.').pop()||'').toLowerCase();if(!romExtensions.includes(ext))return;
      const sys=guessSystem(ext),key=ext+':'+f.name+':'+f.size;
      if(gameLibrary.some(g=>g.key===key))return;
      gameLibrary.push({key,name:f.name.replace(/\.[^.]+$/,''),fileName:f.name,size:f.size,system:sys?.name||'Unassigned system',maker:sys?.maker||'Other',systemKey:sys?String(systems.indexOf(sys)):'',icon:sys?.icon||'🎮'});
      added++;
    });
    saveRetro();renderRetroLibrary();renderRetroStats();notify(added+' game file(s) added to your library.');e.target.value='';
  });
  $('#retro-clear-history').addEventListener('click',()=>{if(!confirm('Clear recently played history?'))return;retroHistory.length=0;saveRetro();renderRetroHistory();renderRetroStats();});
  $('#controller-name').value=localStorage.getItem('hallowos-controller-name')||'';
  $('#controller-connection').value=localStorage.getItem('hallowos-controller-connection')||'Bluetooth';
  $('#controller-layout').value=localStorage.getItem('hallowos-controller-layout')||'Xbox layout';
  $('#controller-save').addEventListener('click',()=>{localStorage.setItem('hallowos-controller-name',$('#controller-name').value.trim());localStorage.setItem('hallowos-controller-connection',$('#controller-connection').value);localStorage.setItem('hallowos-controller-layout',$('#controller-layout').value);$('#controller-status').textContent='Profile saved on this TV.';notify('Controller profile saved.');});
  renderRetroStats();renderRetroLibrary();renderRetroSystems();renderRetroHistory();
  let storeFilter='All', showStoreFavourites=false, storeMode='discover';
  const storeFavourites=new Set(JSON.parse(localStorage.getItem('hallowos-store-favourites')||'[]'));
  const availabilityLabels={
    'launch-shortcut':['Launch shortcut','Available action'],
    'check-tv-store':['Check TV store','Not verified here'],
    'built-in':['Built into webOS','TV feature'],
    'community':['Community project','Verify compatibility'],
    'experimental':['Experimental','Compatibility unverified'],
    'web-integration':['Web integration','Requires your server']
  };
  function saveStoreFavourites(){localStorage.setItem('hallowos-store-favourites',JSON.stringify([...storeFavourites]));$('#store-fav-count').textContent=storeFavourites.size;}
  function installedStoreItem(x){return !!(x.id&&installedApps.some(a=>a.id===x.id));}
  function openStoreDetails(index){
    const x=storeItems[index];if(!x)return;
    const saved=storeFavourites.has(x.name),state=availabilityLabels[x.availability]||['Details','Check source'];
    const isInstalled=installedStoreItem(x);
    const action=x.id?(isInstalled?'Launch app':'Try launch'):'Open official site';
    $('#store-detail-content').innerHTML=`<div class="store-detail-head"><div class="detail-icon" style="--icon-bg:${x.bg}">${escapeHtml(x.icon)}</div><div><span class="eyebrow">${escapeHtml(x.cat)} · ${escapeHtml(x.kind)}</span><h2 id="store-detail-title">${escapeHtml(x.name)}</h2><span class="store-availability">${escapeHtml(state[0])}</span></div></div><p>${escapeHtml(x.desc)}</p><div class="store-detail-facts"><div><small>PROVIDER</small><b>${escapeHtml(x.provider||'Community')}</b></div><div><small>PLATFORM</small><b>${escapeHtml(x.platform||'webOS / web')}</b></div><div><small>STATUS</small><b>${escapeHtml(isInstalled?'Detected in installed app list':state[1])}</b></div></div><div class="store-detail-note">${escapeHtml(x.notes||'Check the official project for current support details.')}</div><div class="store-detail-actions"><button class="store-cta" id="store-detail-primary">${escapeHtml(action)}</button>${x.url?`<button class="store-quiet" id="store-detail-website">Official website ↗</button>`:''}<button class="store-quiet" id="store-detail-fav">${saved?'♥ Saved':'♡ Add to favourites'}</button></div>`;
    $('#store-detail').hidden=false;
    $('#store-detail-primary').onclick=()=>{if(x.id){launchApp(x.id);}else if(x.url){window.open(x.url,'_blank','noopener,noreferrer');}else{notify('No launch or official destination is configured.');}};
    const website=$('#store-detail-website');if(website)website.onclick=()=>window.open(x.url,'_blank','noopener,noreferrer');
    $('#store-detail-fav').onclick=()=>{toggleStoreFavourite(x.name);openStoreDetails(index);};
  }
  function toggleStoreFavourite(name){if(storeFavourites.has(name))storeFavourites.delete(name);else storeFavourites.add(name);saveStoreFavourites();renderStore();}
  function storeModeMatch(x){
    if(storeMode==='tv')return ['launch-shortcut','check-tv-store','built-in'].includes(x.availability);
    if(storeMode==='community')return ['community','web-integration'].includes(x.availability);
    if(storeMode==='experimental')return x.availability==='experimental';
    return true;
  }
  function renderStore(){
    const q=$('#store-search').value.trim().toLowerCase();
    let items=storeItems.filter(x=>(storeFilter==='All'||x.cat===storeFilter)&&storeModeMatch(x)&&(!showStoreFavourites||storeFavourites.has(x.name))&&(x.name+' '+x.desc+' '+x.cat+' '+x.kind+' '+(x.provider||'')+' '+(x.platform||'')).toLowerCase().includes(q));
    const sort=$('#store-sort').value;
    if(sort==='az')items.sort((a,b)=>a.name.localeCompare(b.name));
    if(sort==='category')items.sort((a,b)=>a.cat.localeCompare(b.cat)||a.name.localeCompare(b.name));
    if(sort==='status')items.sort((a,b)=>(a.availability||'').localeCompare(b.availability||'')||a.name.localeCompare(b.name));
    if(sort==='featured')items.sort((a,b)=>storeItems.indexOf(a)-storeItems.indexOf(b));
    $('#store-section-heading').textContent=showStoreFavourites?'Your favourites':storeMode==='tv'?'TV apps & built-ins':storeMode==='community'?'Community projects':storeMode==='experimental'?'Experimental projects':storeFilter==='All'?'Featured apps':storeFilter+' apps';
    $('#store-result-count').textContent=items.length+' of '+storeItems.length+' curated listings · select Details for support notes';
    $('#store-curated-count').textContent=storeItems.length;
    $('#store-catalog').innerHTML=items.map(x=>{
      const n=storeItems.indexOf(x),saved=storeFavourites.has(x.name),state=availabilityLabels[x.availability]||['Details','Check source'],installed=installedStoreItem(x);
      const badge=installed?'INSTALLED':state[0].toUpperCase();
      return `<article class="catalog-card store-v2-card" style="--icon-bg:${x.bg};--glow:${x.glow}"><div class="catalog-top"><span class="catalog-icon">${escapeHtml(x.icon)}</span><div><h3>${escapeHtml(x.name)}</h3><span class="store-status">${escapeHtml(x.cat)} · ${escapeHtml(x.provider||x.kind)}</span></div></div><p>${escapeHtml(x.desc)}</p><div class="store-card-status">${escapeHtml(badge)}</div><div class="catalog-meta"><span class="catalog-tag">${escapeHtml(x.platform||x.kind)}</span><div class="store-card-actions"><button class="store-fav-btn ${saved?'saved':''}" aria-label="${saved?'Remove favourite':'Add favourite'}" data-store-fav="${n}">${saved?'♥':'♡'}</button><button class="store-details-btn" data-store-detail="${n}">Details</button></div></div></article>`;
    }).join('')||'<div class="empty-state catalog-empty">No listings match this view. Clear search or choose another category.</div>';
    $$('#store-catalog [data-store-detail]').forEach(b=>b.addEventListener('click',()=>openStoreDetails(Number(b.dataset.storeDetail))));
    $$('#store-catalog [data-store-fav]').forEach(b=>b.addEventListener('click',()=>toggleStoreFavourite(storeItems[Number(b.dataset.storeFav)].name)));
  }
  $$('#store-filters .filter').forEach(b=>b.addEventListener('click',()=>{
    $$('#store-filters .filter').forEach(x=>x.classList.remove('active'));b.classList.add('active');storeFilter=b.dataset.filter;showStoreFavourites=false;$('#store-favourites').classList.remove('active');renderStore();
  }));
  $$('#store-mode-tabs [data-store-mode]').forEach(b=>b.addEventListener('click',()=>{
    $$('#store-mode-tabs [data-store-mode]').forEach(x=>x.classList.remove('active'));b.classList.add('active');storeMode=b.dataset.storeMode;showStoreFavourites=false;$('#store-favourites').classList.remove('active');renderStore();
  }));
  $('#store-sort').addEventListener('change',renderStore);
  $('#store-favourites').addEventListener('click',()=>{showStoreFavourites=!showStoreFavourites;$('#store-favourites').classList.toggle('active',showStoreFavourites);renderStore();});
  $('#store-check-installed').addEventListener('click',async()=>{await refreshApps();renderStore();notify('Installed app check finished.');});
  $('#store-detail-close').addEventListener('click',()=>$('#store-detail').hidden=true);
  $('#store-detail').addEventListener('click',e=>{if(e.target.id==='store-detail')$('#store-detail').hidden=true;});
  $$('[data-page-jump]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.pageJump)));
  $('#store-search').addEventListener('input',renderStore);
  saveStoreFavourites();renderStore();


  // HallowOS 3.0 Command Centre: only reports browser-exposed measurements.
  const appStartedAt=Date.now();
  function fmtBytes(n){if(!Number.isFinite(n)||n<0)return 'Unavailable';const u=['B','KB','MB','GB'];let i=0;while(n>=1024&&i<u.length-1){n/=1024;i++;}return n.toFixed(i?1:0)+' '+u[i];}
  async function refreshCommandCentre(){
    const now=Date.now(),elapsed=Math.floor((now-appStartedAt)/1000),mins=Math.floor(elapsed/60),hrs=Math.floor(mins/60);
    $('#cmd-uptime').textContent=hrs?`${hrs}h ${mins%60}m`:`${mins}m ${elapsed%60}s`;
    const mem=performance?.memory;
    $('#cmd-heap').textContent=mem?fmtBytes(mem.usedJSHeapSize):'Unavailable';
    $('#cmd-heap-detail').textContent=mem?`Limit ${fmtBytes(mem.jsHeapSizeLimit)} · browser heap only`:'This browser does not expose JavaScript heap metrics';
    let localBytes=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(k.startsWith('hallowos-'))localBytes+=(k.length+(localStorage.getItem(k)||'').length)*2;}
    $('#cmd-storage').textContent=fmtBytes(localBytes);$('#cmd-storage-detail').textContent='Approximate HallowOS localStorage only';
    $('#cmd-network').textContent=navigator.onLine?'Online hint':'Offline hint';
    const conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    $('#cmd-network-detail').textContent=conn?`${conn.effectiveType||'type unknown'} · ${conn.downlink||'?'} Mbps reported`:'No network detail API; not a speed test';
    $('#cmd-apps').textContent=installedApps.length?String(installedApps.length):'Not scanned / unavailable';
    $('#cmd-bridge').textContent='Not configured';$('#cmd-bridge-detail').textContent='Bridge health not checked';
    const ua=navigator.userAgent||'Unavailable';
    const details=[['User agent',ua],['Platform',navigator.platform||'Not exposed'],['Language',navigator.language||'Not exposed'],['Screen',`${screen.width} × ${screen.height} · ${devicePixelRatio||1}×`],['Storage API',navigator.storage?.estimate?'Available':'Unavailable'],['WebOS API',window.webOS?.service?'Service bridge detected':'Not detected'],['App version','3.0.0']];
    $('#command-runtime').innerHTML=details.map(([k,v])=>`<div class="command-runtime-row"><b>${escapeHtml(k)}</b><span>${escapeHtml(String(v))}</span></div>`).join('');
    if(bridgeHost.value.trim()&&bridgeToken.value){try{const h=await bridgeRequest('/health');$('#cmd-bridge').textContent='Connected';$('#cmd-bridge-detail').textContent=h.device||'Mac bridge responded';}catch(e){$('#cmd-bridge').textContent='Unavailable';$('#cmd-bridge-detail').textContent=e.message;}}
    $('#command-overall').textContent='LOCAL DIAGNOSTICS UPDATED';$('#command-updated').textContent='Updated '+new Date().toLocaleTimeString();
    addLog('Command Centre diagnostics refreshed.');
  }
  $('#command-refresh').addEventListener('click',refreshCommandCentre);
  document.querySelectorAll('[data-go="command"]').forEach(b=>b.addEventListener('click',()=>showPage('command')));
  if('onLine' in navigator){window.addEventListener('online',()=>{if($('#page-command').classList.contains('active'))refreshCommandCentre();});window.addEventListener('offline',()=>{if($('#page-command').classList.contains('active'))refreshCommandCentre();});}

  // Local Mac bridge: IPK uploads are sent only to the user-configured LAN host.
  const bridgeHost=$('#bridge-host'), bridgePort=$('#bridge-port'), bridgeToken=$('#bridge-token');
  bridgeHost.value=localStorage.getItem('hallowos-bridge-host')||'';
  bridgeToken.value='';localStorage.removeItem('hallowos-bridge-token');
  bridgePort.value=localStorage.getItem('hallowos-bridge-port')||'8765';
  function bridgeUrl(){const host=bridgeHost.value.trim(),port=bridgePort.value.trim();if(!host||!/^[a-zA-Z0-9.-]+$/.test(host)||!/^\\d{1,5}$/.test(port)||Number(port)>65535)throw new Error('Enter a valid Mac IP address and port.');return `http://${host}:${port}`;}
  function saveBridge(){localStorage.setItem('hallowos-bridge-host',bridgeHost.value.trim());localStorage.setItem('hallowos-bridge-port',bridgePort.value.trim());}
  $('#bridge-test').addEventListener('click',async()=>{try{saveBridge();const r=await fetch(bridgeUrl()+'/health',{headers:{'Authorization':'Bearer '+bridgeToken.value}});if(!r.ok)throw new Error('Bridge rejected the connection ('+r.status+').');const d=await r.json();$('#bridge-status').textContent='Connected · '+(d.device||'webOS CLI bridge');notify('Mac bridge connected.');}catch(e){$('#bridge-status').textContent='Connection failed: '+e.message;notify('Bridge connection failed.');}});
  $('#ipk-install').addEventListener('click',async()=>{const f=$('#ipk-file').files[0];if(!f){notify('Choose an IPK package first.');return;}if(!f.name.toLowerCase().endsWith('.ipk')){notify('Only .ipk files are accepted.');return;}if(f.size>200*1024*1024){notify('Package exceeds the 200 MB limit.');return;}try{saveBridge();$('#install-status').textContent='Uploading package…';const r=await fetch(bridgeUrl()+'/install?name='+encodeURIComponent(f.name),{method:'POST',headers:{'Authorization':'Bearer '+bridgeToken.value,'Content-Type':'application/vnd.webos.ipk'},body:f});const d=await r.json();if(!r.ok)throw new Error(d.error||'Install failed');$('#install-status').textContent=d.message||'Install command completed.';notify('Package installation finished.');addLog('IPK install: '+f.name);}catch(e){$('#install-status').textContent='Install failed: '+e.message;notify('Package installation failed.');}});


  let remoteApps=[];
  async function bridgeRequest(path,options={}){
    const host=bridgeHost.value.trim(),token=bridgeToken.value;
    if(!host||!token)throw new Error('Enter your Mac bridge address and token in Package Installer first.');
    const headers=Object.assign({'Authorization':'Bearer '+token},options.headers||{});
    const response=await fetch(bridgeUrl()+path,Object.assign({},options,{headers}));
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'Bridge request failed ('+response.status+')');
    return data;
  }

  // HallowOS Update Center. The Mac bridge re-fetches and verifies the package before installation.
  const HALLOWOS_VERSION='3.2.0';
  let updateCandidate=null;
  const PREUPDATE_BACKUP_KEY='hallowos-preupdate-backup-v1';
  function createPreUpdateBackup(){
    const settings=Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('hallowos-')&&k!==PREUPDATE_BACKUP_KEY&&!/token|password|secret|credential/i.test(k)).map(k=>[k,localStorage.getItem(k)]));
    const snapshot={format:'hallowos-backup',schema:1,appVersion:HALLOWOS_VERSION,createdAt:new Date().toISOString(),reason:'automatic-pre-update',settings};
    const encoded=JSON.stringify(snapshot);
    if(encoded.length>2*1024*1024)throw new Error('Settings backup exceeds the 2 MB safety limit. Export and reduce stored data before updating.');
    localStorage.setItem(PREUPDATE_BACKUP_KEY,encoded);
    return Object.keys(settings).length;
  }
  $('#updates-rollback-check')?.addEventListener('click',async()=>{
    const status=$('#updates-rollback-status'),button=$('#updates-rollback-run');
    try{status.textContent='Checking the Mac bridge for a verified previous package…';const d=await bridgeRequest('/rollback-status');button.disabled=!d.available;status.textContent=d.available?`Recovery package available: HallowOS ${d.version}. Use rollback only if the current update is broken.`:(d.message||'No recovery package is cached yet.');}
    catch(e){button.disabled=true;status.textContent='Recovery check failed: '+e.message;}
  });
  $('#updates-rollback-run')?.addEventListener('click',async()=>{
    if(!confirm('Reinstall the last verified HallowOS package from the Mac bridge? This may downgrade the app. Keep the TV and Mac powered on.'))return;
    const status=$('#updates-rollback-status'),button=$('#updates-rollback-run');button.disabled=true;status.textContent='Reinstalling recovery package…';
    try{const d=await bridgeRequest('/rollback-last-update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({})});status.textContent=d.message||'Rollback install command completed. Relaunch HallowOS.';notify('Recovery package installation command completed.');}
    catch(e){status.textContent='Rollback failed: '+e.message;notify('Rollback failed: '+e.message);button.disabled=false;}
  });
  function versionParts(v){if(!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(v||''))throw new Error('Release version must use semantic versioning (for example 1.3.1).');return v.split('-')[0].split('.').map(Number);}
  function isNewerVersion(a,b){const x=versionParts(a),y=versionParts(b);for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i];}return false;}
  $('#updates-current-version').textContent=HALLOWOS_VERSION;
  $('#updates-github-repo')?.addEventListener('click',()=>window.open('https://github.com/IGN1TE/TV/releases','_blank','noopener,noreferrer'));
  $('#updates-github-check')?.addEventListener('click',async()=>{
    const status=$('#updates-github-status');
    try{
      status.textContent='Contacting GitHub and checking the latest published release…';
      $('#updates-state').textContent='CHECKING GITHUB';
      const data=await bridgeRequest('/github-update-check');
      if(data.id!=='com.ign1te.hallowos')throw new Error('GitHub release package is not for HallowOS.');
      versionParts(data.version);
      if(!/^[a-f0-9]{64}$/i.test(data.sha256||''))throw new Error('Release checksum is missing or invalid.');
      if(!isNewerVersion(data.version,HALLOWOS_VERSION)){
        updateCandidate=null;$('#updates-state').textContent='UP TO DATE';status.textContent='GitHub latest: '+data.version+' · You already have this version or newer.';
        $('#updates-result').innerHTML='<div class="updates-result-card"><span class="update-status-pill">UP TO DATE</span><h3>HallowOS is up to date.</h3><p>Installed: '+HALLOWOS_VERSION+' · GitHub latest: '+escapeHtml(data.version)+'</p></div>';return;
      }
      updateCandidate={github:true,version:data.version,tag_name:data.tag_name};
      $('#updates-state').textContent='UPDATE AVAILABLE';status.textContent='New GitHub release found: '+data.version;
      $('#updates-result').innerHTML='<div class="updates-result-card"><span class="update-status-pill update-available">GITHUB UPDATE AVAILABLE</span><div class="updates-result-top"><div><span class="eyebrow">LATEST GITHUB RELEASE</span><h3>HallowOS '+escapeHtml(data.version)+'</h3></div><button class="store-cta" id="updates-github-install">Download &amp; install</button></div><p>'+escapeHtml(data.release_notes||'No release notes supplied.')+'</p><small>SHA-256: '+escapeHtml(data.sha256)+'</small><p class="updates-warning">Your Mac bridge downloads the GitHub release, verifies its checksum and installs it. Keep the TV and Mac online.</p></div>';
      $('#updates-github-install').addEventListener('click',async()=>{
        if(!updateCandidate?.github)return;
        if(!confirm('Install HallowOS '+updateCandidate.version+' from IGN1TE/TV? The Mac bridge will download the release, verify SHA-256 and install it.'))return;
        try{
          const backedUp=createPreUpdateBackup();
          $('#updates-state').textContent='BACKUP SAVED';status.textContent=`Saved ${backedUp} preference entries locally. Preparing verified GitHub update…`;
          const result=await bridgeRequest('/install-github-update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:updateCandidate.version,tag_name:updateCandidate.tag_name,current_version:HALLOWOS_VERSION})});
          $('#updates-state').textContent='INSTALL COMMAND COMPLETE';status.textContent=result.message||'Install command completed. Relaunch HallowOS.';
          $('#updates-result').innerHTML='<div class="updates-result-card"><span class="update-status-pill">INSTALL COMMAND COMPLETE</span><h3>GitHub update installed.</h3><p>Close and relaunch HallowOS to load '+escapeHtml(updateCandidate.version)+'.</p></div>';
          notify('HallowOS GitHub update install command completed.');addLog('GitHub update installed: '+updateCandidate.version);updateCandidate=null;
        }catch(e){$('#updates-state').textContent='INSTALL FAILED';status.textContent='Install failed: '+e.message;notify('GitHub update failed: '+e.message);}
      });
    }catch(e){updateCandidate=null;$('#updates-state').textContent='CHECK FAILED';status.textContent='GitHub check failed: '+e.message;$('#updates-result').innerHTML='<div class="empty-state">Could not check GitHub releases. Make sure the Mac bridge is running and connected.</div>'; }
  });
  $('#updates-manifest-url').value=localStorage.getItem('hallowos-update-manifest-url')||'';
  $('#updates-forget-btn').addEventListener('click',()=>{localStorage.removeItem('hallowos-update-manifest-url');$('#updates-manifest-url').value='';$('#updates-check-status').textContent='Saved manifest URL cleared.';updateCandidate=null;$('#updates-result').innerHTML='<div class="empty-state">No release information yet.</div>';});
  $('#updates-check-btn').addEventListener('click',async()=>{
    const url=$('#updates-manifest-url').value.trim();
    if(!/^https:\/\/[^/\s]+\/.+/i.test(url)){notify('Enter a complete HTTPS release manifest URL.');return;}
    try{
      localStorage.setItem('hallowos-update-manifest-url',url);
      $('#updates-check-status').textContent='Checking manifest through your Mac bridge…';
      $('#updates-state').textContent='CHECKING';
      const data=await bridgeRequest('/update-check?manifest='+encodeURIComponent(url));
      if(data.id!=='com.ign1te.hallowos')throw new Error('Manifest is not for HallowOS.');
      versionParts(data.version);
      if(!/^[a-f0-9]{64}$/i.test(data.sha256||''))throw new Error('Manifest SHA-256 is invalid.');
      if(!isNewerVersion(data.version,HALLOWOS_VERSION)){
        updateCandidate=null;$('#updates-state').textContent='UP TO DATE';$('#updates-check-status').textContent='No newer release found. Latest manifest version: '+data.version+'.';
        $('#updates-result').innerHTML='<div class="updates-result-card"><span class="update-status-pill">UP TO DATE</span><h3>You are running the latest listed version.</h3><p>Installed: '+HALLOWOS_VERSION+' · Manifest: '+escapeHtml(data.version)+'</p></div>';return;
      }
      updateCandidate={url,version:data.version};
      $('#updates-state').textContent='UPDATE AVAILABLE';
      $('#updates-check-status').textContent='New release found: '+data.version;
      $('#updates-result').innerHTML='<div class="updates-result-card"><span class="update-status-pill update-available">UPDATE AVAILABLE</span><div class="updates-result-top"><div><span class="eyebrow">NEW RELEASE</span><h3>HallowOS '+escapeHtml(data.version)+'</h3></div><button class="store-cta" id="updates-install-btn">Download &amp; install</button></div><p>'+escapeHtml(data.release_notes||'No release notes supplied.')+'</p><small>Package SHA-256: '+escapeHtml(data.sha256)+'</small><p class="updates-warning">Installation will replace the installed HallowOS app. Keep the TV powered on and do not close the app or bridge while installation runs.</p></div>';
      $('#updates-install-btn').addEventListener('click',async()=>{
        if(!updateCandidate)return;
        if(!confirm('Install HallowOS '+updateCandidate.version+' now? The Mac bridge will download the package, verify its SHA-256, and run ares-install.'))return;
        try{
          $('#updates-check-status').textContent='Downloading, verifying and installing…';
          $('#updates-state').textContent='INSTALLING';
          const result=await bridgeRequest('/install-update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({manifest_url:updateCandidate.url,version:updateCandidate.version})});
          $('#updates-state').textContent='INSTALL COMMAND COMPLETE';
          $('#updates-check-status').textContent=result.message||'Install command completed. Relaunch HallowOS to load the new version.';
          $('#updates-result').innerHTML='<div class="updates-result-card"><span class="update-status-pill">INSTALL COMMAND COMPLETE</span><h3>Package installation reported successful.</h3><p>Close and relaunch HallowOS to load the updated build. This does not prove the app has restarted successfully.</p></div>';
          notify('HallowOS update install command completed.');addLog('HallowOS update installed: '+updateCandidate.version);updateCandidate=null;
        }catch(e){$('#updates-state').textContent='INSTALL FAILED';$('#updates-check-status').textContent='Install failed: '+e.message;notify('Update installation failed.');}
      });
    }catch(e){updateCandidate=null;$('#updates-state').textContent='CHECK FAILED';$('#updates-check-status').textContent='Update check failed: '+e.message;$('#updates-result').innerHTML='<div class="empty-state">Could not check for updates. Verify the manifest URL and Mac bridge connection.</div>';}
  });


  // Security Center performs local configuration checks only; it does not probe the TV or network.
  let lastSecurityReport=null;
  function runSecurityCheck(){
    const checks=[];
    const bridgeHostSaved=localStorage.getItem('hallowos-bridge-host')||'';
    const bridgeTokenSaved=localStorage.getItem('hallowos-bridge-token')||'';
    const updateUrl=localStorage.getItem('hallowos-update-manifest-url')||'';
    const themeRaw=localStorage.getItem('hallowos-theme-settings')||'';
    let themeValid=true;
    if(themeRaw){try{JSON.parse(themeRaw);}catch(e){themeValid=false;}}
    checks.push({name:'Bridge token storage',status:bridgeTokenSaved?'warning':'pass',detail:bridgeTokenSaved?'A legacy bridge token was found in browser storage. It will be cleared on startup; use Forget bridge credentials if needed.':'No bridge bearer token is stored in local app storage.'});
    checks.push({name:'Bridge network transport',status:bridgeHostSaved?'warning':'pass',detail:bridgeHostSaved?'A Mac bridge address is saved. The current bridge uses HTTP; use only on a trusted private LAN and do not port-forward it.':'No Mac bridge host is saved.'});
    checks.push({name:'Update manifest transport',status:updateUrl?(updateUrl.startsWith('https://')?'pass':'warning'):'pass',detail:updateUrl?(updateUrl.startsWith('https://')?'Saved update manifest uses HTTPS.':'Saved update manifest is not HTTPS.'):'No update manifest URL is saved.'});
    checks.push({name:'Theme settings integrity',status:themeValid?'pass':'warning',detail:themeValid?'Saved theme settings can be read as valid JSON.':'Saved theme settings are malformed; reset Theme Studio if it behaves unexpectedly.'});
    checks.push({name:'Application privilege boundary',status:'pass',detail:'HallowOS runs as a standard webOS app and does not claim root access.'});
    checks.push({name:'Package integrity workflow',status:'pass',detail:'The Update Center requires a SHA-256 digest and verifies the downloaded package against the manifest before install.'});
    const pass=checks.filter(x=>x.status==='pass').length;
    const score=Math.round(pass/checks.length*100);
    lastSecurityReport={generated_at:new Date().toISOString(),app_version:'1.4.0',scope:'HallowOS local configuration only; no network or firmware scan',score,checks};
    $('#security-score').textContent=score+'/100';
    $('#security-summary').textContent=pass+' of '+checks.length+' local checks passed · '+checks.filter(x=>x.status==='warning').length+' attention items.';
    $('#security-results').innerHTML=checks.map(c=>`<div class="security-result-row"><span class="security-result-icon ${c.status}">${c.status==='pass'?'✓':c.status==='warning'?'!':'×'}</span><span><b>${escapeHtml(c.name)}</b><small>${escapeHtml(c.detail)}</small></span><em class="${c.status}">${c.status.toUpperCase()}</em></div>`).join('');
    addLog('Security Center local check completed: '+pass+'/'+checks.length+' passed.');
    return lastSecurityReport;
  }
  $('#security-run').addEventListener('click',runSecurityCheck);
  $('#security-export').addEventListener('click',()=>{
    if(!lastSecurityReport)runSecurityCheck();
    const blob=new Blob([JSON.stringify(lastSecurityReport,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='hallowos-security-report.json';a.click();URL.revokeObjectURL(url);
    notify('Security report exported.');
  });
  $('#security-forget-bridge').addEventListener('click',()=>{
    if(!confirm('Forget the saved Mac bridge address and token from HallowOS? You will need to enter them again to install packages.'))return;
    localStorage.removeItem('hallowos-bridge-host');localStorage.removeItem('hallowos-bridge-port');localStorage.removeItem('hallowos-bridge-token');
    bridgeHost.value='';bridgePort.value='8765';bridgeToken.value='';
    $('#bridge-status').textContent='Credentials cleared.';
    notify('Saved bridge credentials cleared.');
    runSecurityCheck();
  });

  const trustedRepos=new Set(JSON.parse(localStorage.getItem('hallowos-trusted-repositories')||'[]'));
  function saveTrustedRepos(){localStorage.setItem('hallowos-trusted-repositories',JSON.stringify([...trustedRepos]));}
  async function refreshRepositories(){
    try{
      const repos=await bridgeRequest('/repositories');
      trustedRepos.clear();(repos.repositories||[]).filter(r=>r.trusted).forEach(r=>trustedRepos.add(r.url));saveTrustedRepos();
      $('#repo-list').innerHTML=repos.repositories.length?repos.repositories.map(r=>`<div class="repo-row"><span class="repo-chip"><b>${escapeHtml(r.name)}</b><small>${trustedRepos.has(r.url)?'TRUSTED':'NOT TRUSTED'}</small></span><button class="repo-trust-btn" data-repo-trust="${escapeHtml(r.url)}">${trustedRepos.has(r.url)?'Revoke trust':'Trust source'}</button><button class="repo-remove-btn" aria-label="Remove ${escapeHtml(r.name)}" data-repo-remove="${escapeHtml(r.url)}">Remove</button></div>`).join(''):'<span class="store-status">No repositories added yet.</span>';
      $$('#repo-list [data-repo-trust]').forEach(b=>b.addEventListener('click',async()=>{const url=b.dataset.repoTrust,next=!trustedRepos.has(url);if(next&&!confirm('Trust this repository? Only do this if you control the source or have independently reviewed its maintainer and package contents.'))return;if(!next&&!confirm('Revoke trust for this repository? Its packages will no longer be installable until trusted again.'))return;try{await bridgeRequest('/repositories/trust',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,trusted:next})});if(next)trustedRepos.add(url);else trustedRepos.delete(url);saveTrustedRepos();await refreshRepositories();renderRemoteCatalog();notify(next?'Repository trusted.':'Repository trust revoked.');}catch(e){notify('Could not change repository trust: '+e.message);}}));
      $$('#repo-list [data-repo-remove]').forEach(b=>b.addEventListener('click',async()=>{if(!confirm('Remove this repository and revoke its local trust?'))return;try{trustedRepos.delete(b.dataset.repoRemove);saveTrustedRepos();await bridgeRequest('/repositories',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:b.dataset.repoRemove})});await refreshRepositories();await refreshRemoteCatalog();}catch(e){notify(e.message);}}));
    }catch(e){$('#repo-list').innerHTML='<span class="store-status">'+escapeHtml(e.message)+'</span>';}
  }
  function renderRemoteCatalog(){
    const q=($('#remote-search')?.value||'').trim().toLowerCase();
    let list=remoteApps.filter(x=>(x.name+' '+(x.description||'')+' '+(x.category||'')+' '+(x.repo_name||'')).toLowerCase().includes(q));
    const sort=$('#remote-sort')?.value||'name';
    if(sort==='category')list.sort((a,b)=>(a.category||'').localeCompare(b.category||'')||a.name.localeCompare(b.name));
    else if(sort==='version')list.sort((a,b)=>(b.version||'').localeCompare(a.version||''));
    else list.sort((a,b)=>a.name.localeCompare(b.name));
    $('#remote-result-count').textContent=list.length+' of '+remoteApps.length+' package entries · configured repositories';
    $('#remote-catalog').innerHTML=list.map(x=>{
      const i=remoteApps.indexOf(x),trusted=trustedRepos.has(x.repo_url);
      return `<article class="catalog-card remote-card"><div class="catalog-top"><span class="catalog-icon">⬇</span><div><h3>${escapeHtml(x.name)}</h3><span class="store-status">${escapeHtml(x.category||'Uncategorized')} · v${escapeHtml(x.version||'unknown')}</span></div></div><p>${escapeHtml(x.description||'No description supplied.')}</p><div class="catalog-meta"><span class="catalog-tag">${escapeHtml(x.repo_name||'Repository')} · ${trusted?'TRUSTED':'UNTRUSTED'}</span><button class="remote-install" data-remote-install="${i}" ${trusted?'':'disabled title="Trust this repository first"'}>${trusted?'Install / Update':'Trust source first'}</button></div></article>`;
    }).join('')||'<div class="empty-state catalog-empty">No packages match. Refresh sources or change your search.</div>';
    $$('#remote-catalog [data-remote-install]').forEach(b=>b.addEventListener('click',async()=>{
      const x=remoteApps[Number(b.dataset.remoteInstall)];
      if(!trustedRepos.has(x.repo_url)){notify('Installation blocked: trust this repository first.');return;}
      if(!confirm('Install '+x.name+' v'+x.version+' from '+x.repo_name+'? HallowOS will require the package SHA-256 check before installation.'))return;
      b.disabled=true;b.textContent='Installing…';
      try{const result=await bridgeRequest('/install-remote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.id,version:x.version})});notify(result.message||'Install complete.');addLog('Store install: '+x.name+' v'+x.version);await refreshApps();}
      catch(e){notify('Install blocked: '+e.message);}
      finally{b.disabled=false;b.textContent='Install / Update';}
    }));
  }
  async function refreshRemoteCatalog(){
    $('#remote-result-count').textContent='Checking configured repositories…';
    try{const data=await bridgeRequest('/catalog');remoteApps=data.apps||[];renderRemoteCatalog();if(data.errors?.length)$('#remote-result-count').textContent+=' · '+data.errors.length+' source error(s)';}
    catch(e){$('#remote-result-count').textContent='Bridge unavailable';$('#remote-catalog').innerHTML='<div class="empty-state catalog-empty">'+escapeHtml(e.message)+'</div>';}
  }
  $('#remote-search').addEventListener('input',renderRemoteCatalog);
  $('#remote-sort').addEventListener('change',renderRemoteCatalog);
  $('#repo-add').addEventListener('click',async()=>{const url=$('#repo-url').value.trim();if(!url)return notify('Enter a repository manifest URL.');try{const result=await bridgeRequest('/repositories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url})});$('#repo-url').value='';notify('Repository added: '+result.app_count+' package(s) found.');await refreshRepositories();await refreshRemoteCatalog();}catch(e){notify('Could not add repository: '+e.message);}});
  $('#repo-refresh').addEventListener('click',async()=>{await refreshRepositories();await refreshRemoteCatalog();});

  const focusable=()=>$$('button:not([disabled]),input:not([disabled]),[tabindex="0"]').filter(el=>el.offsetParent!==null);
  function currentIndex(list,el){const i=list.indexOf(el);return i<0?0:i;}
  function moveFocus(key){
    const list=focusable();if(!list.length)return;
    const active=document.activeElement;let idx=currentIndex(list,active);
    const rect=active.getBoundingClientRect();const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    const candidates=list.map((el,i)=>{if(el===active)return null;const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;let dx=x-cx,dy=y-cy;
      const primary=(key==='ArrowRight'?dx:key==='ArrowLeft'?-dx:key==='ArrowDown'?dy:-dy);
      const secondary=(key==='ArrowRight'||key==='ArrowLeft'?Math.abs(dy):Math.abs(dx));
      if(primary<=2)return null;return {el,i,score:primary+secondary*2.2+Math.abs(primary)*.03};
    }).filter(Boolean).sort((a,b)=>a.score-b.score);
    if(candidates.length)candidates[0].el.focus();else if(idx<0)list[0].focus();
  }
  document.addEventListener('keydown',e=>{
    if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
      const active=document.activeElement;
      if(active && active.tagName==='INPUT' && (e.key==='ArrowLeft'||e.key==='ArrowRight'))return;
      e.preventDefault();moveFocus(e.key);
    }else if(e.key==='Enter'||e.key===' '){
      if(document.activeElement && document.activeElement.tagName==='BUTTON'){e.preventDefault();document.activeElement.click();}
    }else if(e.key==='Escape'||e.key==='Backspace'){
      e.preventDefault();applyHomeLayout();renderLauncher();showPage(validStartupPages.includes(localStorage.getItem('hallowos-startup-page'))?localStorage.getItem('hallowos-startup-page'):'home');$('.tile-apps')?.focus();
    }
  });
  $$('[data-page]').forEach(el=>el.addEventListener('click',()=>showPage(el.dataset.page)));
  $('#launcher-refresh').addEventListener('click',refreshApps);
  $('#launcher-search').addEventListener('input',renderLauncher);
  $('#launcher-add-manual').addEventListener('click',()=>$('#launcher-manual-id').focus());
  $('#launcher-manual-save').addEventListener('click',addManualLauncherId);
  $('#launcher-manual-id').addEventListener('keydown',e=>{if(e.key==='Enter')addManualLauncherId();});
  $('#launcher-clear-recent').addEventListener('click',()=>{localStorage.removeItem('hallowos-launcher-recents');renderLauncherRecent();notify('Recent apps cleared.');});

  $$('[data-go]').forEach(el=>el.addEventListener('click',()=>showPage(el.dataset.go)));
  $$('[data-launch]').forEach(el=>el.addEventListener('click',()=>launchApp(el.dataset.launch)));
  $('#refresh-apps').addEventListener('click',refreshApps);
  $('#app-search').addEventListener('input',renderApps);
  $('#app-category').addEventListener('change',renderApps);
  $('#app-show-hidden').addEventListener('change',renderApps);
  $('#clear-log').addEventListener('click',()=>{logItems=[];$('#full-log').innerHTML='<p>Log cleared.</p>';notify('Activity log cleared');});

  const themeDefaults={theme:'hallow',wallpaper:'aurora',accent:'#ad55ff',animation:true,compact:false,reduceMotion:false,largeFocus:false,customWallpaper:''};
  let themeState=Object.assign({},themeDefaults,JSON.parse(localStorage.getItem('hallowos-theme-settings')||'{}'));
  function persistTheme(){localStorage.setItem('hallowos-theme-settings',JSON.stringify(themeState));}
  function applyTheme(){
    document.body.dataset.theme=themeState.theme;
    document.body.dataset.wallpaper=themeState.customWallpaper?'custom':themeState.wallpaper;
    document.documentElement.style.setProperty('--accent',themeState.accent);
    document.documentElement.style.setProperty('--accent-soft',themeState.accent+'44');
    document.body.classList.toggle('no-ambient-animation',!themeState.animation||themeState.reduceMotion);
    document.body.classList.toggle('compact-ui',themeState.compact);
    document.body.classList.toggle('reduce-motion',themeState.reduceMotion);
    document.body.classList.toggle('large-focus',themeState.largeFocus);
    const ambient=$('.ambient');
    ambient.style.backgroundImage=themeState.customWallpaper?`linear-gradient(#05091466,#05091466),url("${themeState.customWallpaper}")`:'';
    $$('#theme-presets [data-theme-choice]').forEach(b=>b.classList.toggle('selected',b.dataset.themeChoice===themeState.theme));
    $$('#wallpaper-grid [data-wallpaper]').forEach(b=>b.classList.toggle('selected',!themeState.customWallpaper&&b.dataset.wallpaper===themeState.wallpaper));
    $('#theme-accent').value=themeState.accent;
    $('#theme-animation').checked=themeState.animation;
    $('#theme-compact').checked=themeState.compact;
    $('#theme-reduce-motion').checked=themeState.reduceMotion;
    $('#theme-large-focus').checked=themeState.largeFocus;
    $('#theme-status').textContent='Active: '+themeState.theme+' · '+(themeState.customWallpaper?'Custom wallpaper':themeState.wallpaper)+' · saved locally.';
  }
  $$('#theme-presets [data-theme-choice]').forEach(b=>b.addEventListener('click',()=>{themeState.theme=b.dataset.themeChoice;applyTheme();}));
  $$('#wallpaper-grid [data-wallpaper]').forEach(b=>b.addEventListener('click',()=>{themeState.wallpaper=b.dataset.wallpaper;themeState.customWallpaper='';applyTheme();}));
  $('#theme-accent').addEventListener('input',e=>{themeState.accent=e.target.value;applyTheme();});
  $('#theme-animation').addEventListener('change',e=>{themeState.animation=e.target.checked;applyTheme();});
  $('#theme-compact').addEventListener('change',e=>{themeState.compact=e.target.checked;applyTheme();});
  $('#theme-reduce-motion').addEventListener('change',e=>{themeState.reduceMotion=e.target.checked;applyTheme();});
  $('#theme-large-focus').addEventListener('change',e=>{themeState.largeFocus=e.target.checked;applyTheme();});
  $('#theme-wallpaper-file').addEventListener('change',e=>{
    const file=e.target.files[0];if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){notify('Choose a PNG, JPEG or WebP image under 2 MB.');e.target.value='';return;}
    const reader=new FileReader();reader.onload=()=>{try{themeState.customWallpaper=reader.result;applyTheme();notify('Custom wallpaper preview loaded. Press Apply & save theme.');}catch(err){notify('Could not load that wallpaper.');}};
    reader.readAsDataURL(file);e.target.value='';
  });
  $('#theme-clear-wallpaper').addEventListener('click',()=>{themeState.customWallpaper='';applyTheme();});
  $('#theme-apply').addEventListener('click',()=>{try{persistTheme();$('#theme-status').textContent='Theme saved on this TV.';notify('HallowOS theme saved.');}catch(e){notify('Could not save theme. Try a smaller wallpaper image.');}});
  $('#theme-reset').addEventListener('click',()=>{if(!confirm('Reset all theme settings to HallowOS defaults?'))return;themeState=Object.assign({},themeDefaults);applyTheme();persistTheme();notify('Theme reset to defaults.');});
  applyTheme();

  $('#reduce-motion').addEventListener('change',e=>{themeState.reduceMotion=e.target.checked;applyTheme();persistTheme();$('#theme-reduce-motion').checked=e.target.checked;});
  $('#large-focus').addEventListener('change',e=>{themeState.largeFocus=e.target.checked;applyTheme();persistTheme();$('#theme-large-focus').checked=e.target.checked;});
  $('#show-activity').addEventListener('change',e=>$('.log-panel').style.display=e.target.checked?'':'none');

  // Performance Center: browser/runtime measurements only; no privileged hardware telemetry.
  let performanceHistory=[];
  function formatBytes(n){if(!Number.isFinite(n)||n<0)return 'Unavailable';if(n<1024)return n+' B';const units=['KB','MB','GB'];let v=n/1024,u=0;while(v>=1024&&u<units.length-1){v/=1024;u++;}return v.toFixed(1)+' '+units[u];}
  function addPerfHistory(message){performanceHistory.unshift({time:new Date().toLocaleTimeString(),message});performanceHistory=performanceHistory.slice(0,8);$('#performance-history').innerHTML=performanceHistory.map(x=>`<p><time>${escapeHtml(x.time)}</time> ${escapeHtml(x.message)}</p>`).join('');}
  async function runPerformanceTest(){
    const button=$('#performance-run');button.disabled=true;button.textContent='Testing…';
    $('#perf-response').textContent='Running';
    const start=performance.now();
    // A bounded, deterministic main-thread task; this is a responsiveness sample, not a hardware benchmark.
    let checksum=0;for(let i=0;i<120000;i++)checksum=(checksum+i)%1000003;
    const taskMs=performance.now()-start;
    const frameStart=performance.now();
    const frameMs=await new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now()-frameStart)));
    const responseMs=taskMs+frameMs;
    $('#perf-response').textContent=responseMs.toFixed(1)+' ms';
    $('#perf-response').nextElementSibling.textContent='Local task + next animation frame';
    const mem=performance.memory;
    $('#perf-heap').textContent=mem?formatBytes(mem.usedJSHeapSize):'N/A';
    $('#perf-heap-detail').textContent=mem?'of '+formatBytes(mem.jsHeapSizeLimit)+' reported limit':'Heap API not exposed by this browser';
    let storageText='Unavailable',storageDetail='Storage estimate API not supported';
    if(navigator.storage&&navigator.storage.estimate){
      try{const estimate=await navigator.storage.estimate();storageText=formatBytes(estimate.usage||0);storageDetail='Estimated quota: '+formatBytes(estimate.quota||0);}catch(e){storageDetail='Browser denied storage estimate';}
    }
    $('#perf-storage').textContent=storageText;$('#perf-storage-detail').textContent=storageDetail;
    const resources=performance.getEntriesByType?performance.getEntriesByType('resource').length:0;
    $('#perf-resources').textContent=String(resources);
    const caps=[
      ['Logical CPU count',navigator.hardwareConcurrency?String(navigator.hardwareConcurrency):'Not exposed'],
      ['Device memory hint',navigator.deviceMemory?String(navigator.deviceMemory)+' GB':'Not exposed'],
      ['Online indicator',typeof navigator.onLine==='boolean'?(navigator.onLine?'Browser reports online':'Browser reports offline'):'Not exposed'],
      ['Reduced-motion preference',window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches?'Requested':'Not requested'],
      ['Performance API',performance&&performance.now?'Available':'Unavailable'],
      ['Long-task observer',('PerformanceObserver' in window)?'Observer API present':'Not supported']
    ];
    $('#perf-capabilities').innerHTML=caps.map(x=>`<div class="performance-cap-row"><span>${escapeHtml(x[0])}</span><b>${escapeHtml(x[1])}</b></div>`).join('');
    addPerfHistory('Responsiveness sample '+responseMs.toFixed(1)+' ms · '+resources+' resource entries · checksum '+checksum+'.');
    addLog('Performance test completed (local runtime metrics).');
    button.disabled=false;button.textContent='▶ Run quick test';
  }
  $('#performance-run').addEventListener('click',()=>{runPerformanceTest().catch(e=>{notify('Performance test failed: '+e.message);$('#performance-run').disabled=false;$('#performance-run').textContent='▶ Run quick test';});});
  $('#performance-clear').addEventListener('click',()=>{performanceHistory=[];$('#performance-history').innerHTML='<p class="empty-note">No performance tests have been run in this session.</p>';notify('Performance results cleared.');});


  // HallowOS 2.1 — app launch profiles, dashboard connection widget and gaming presets.
  const profileKey='hallowos-app-profiles';
  function readProfiles(){try{const v=JSON.parse(localStorage.getItem(profileKey)||'[]');return Array.isArray(v)?v.filter(x=>x&&typeof x.name==='string'&&typeof x.appId==='string'):[];}catch(e){return [];}}
  function renderProfiles(){
    const host=$('#app-profiles');if(!host)return;const rows=readProfiles();
    host.innerHTML=rows.length?rows.map((x,i)=>`<div class="app-profile-row"><div><b>${escapeHtml(x.name)}</b><small>${escapeHtml(x.appId)}</small></div><button class="store-details-btn" data-profile-launch="${i}">▶ Launch</button><button class="danger-action" data-profile-remove="${i}">Remove</button></div>`).join(''):'<p class="empty-note">No launch profiles saved yet.</p>';
    host.querySelectorAll('[data-profile-launch]').forEach(b=>b.addEventListener('click',()=>{const x=readProfiles()[+b.dataset.profileLaunch];if(x){addLog('Launching profile: '+x.name);launchApp(x.appId);}}));
    host.querySelectorAll('[data-profile-remove]').forEach(b=>b.addEventListener('click',()=>{const rows=readProfiles();rows.splice(+b.dataset.profileRemove,1);localStorage.setItem(profileKey,JSON.stringify(rows));renderProfiles();notify('Launch profile removed.');}));
  }
  $('#profile-add')?.addEventListener('click',()=>{
    const name=$('#profile-name').value.trim(),appId=$('#profile-app-id').value.trim();
    if(!name||!appId)return notify('Enter a profile name and app ID.');
    if(!/^[A-Za-z0-9._-]{1,160}$/.test(appId))return notify('That app ID format is not valid.');
    const rows=readProfiles();if(rows.some(x=>x.appId===appId))return notify('That app ID is already saved.');
    if(rows.length>=30)return notify('You can save up to 30 launch profiles.');
    rows.push({name,appId});localStorage.setItem(profileKey,JSON.stringify(rows));$('#profile-name').value='';$('#profile-app-id').value='';renderProfiles();addLog('Saved app launch profile: '+name);notify('Launch profile saved.');
  });
  renderProfiles();
  function updateDashboardConnection(){
    const online=typeof navigator.onLine==='boolean'?navigator.onLine:null;
    if($('#dashboard-online'))$('#dashboard-online').textContent=online===null?'Not exposed':online?'Browser online':'Browser offline';
    if($('#dashboard-online-detail'))$('#dashboard-online-detail').textContent='Browser network hint · not a TV Wi-Fi diagnostic';
  }
  updateDashboardConnection();window.addEventListener('online',updateDashboardConnection);window.addEventListener('offline',updateDashboardConnection);
  const gamingPresets={
    balanced:'Balanced: start at 1080p, 60 FPS and 30 Mbps. Increase only after a stable test.',
    quality:'Quality: try 4K at 60 FPS and 60 Mbps only if your PC, TV decoder and network remain stable.',
    responsive:'Responsive: try 1080p at 60 FPS and 20 Mbps to reduce bandwidth pressure.'
  };
  const gp=$('#gaming-preset'),gc=$('#gaming-controller'),gpo=$('#gaming-profile-output');
  try{const saved=JSON.parse(localStorage.getItem('hallowos-gaming-profile')||'{}');if(saved.preset&&gp)gp.value=saved.preset;if(saved.controller&&gc)gc.value=saved.controller;}catch(e){}
  if(gpo&&gp)gpo.textContent=gamingPresets[gp.value]||gamingPresets.balanced;
  gp?.addEventListener('change',()=>{if(gpo)gpo.textContent=gamingPresets[gp.value]||gamingPresets.balanced;});
  $('#gaming-save-profile')?.addEventListener('click',()=>{localStorage.setItem('hallowos-gaming-profile',JSON.stringify({preset:gp?.value||'balanced',controller:gc?.value||'Other / Not paired'}));$('#gaming-profile-status').textContent='Saved locally. Controller pairing still happens in Moonlight or TV Bluetooth settings.';notify('Gaming preferences saved.');});

  // HallowOS 2.0 — command palette, portable settings backup and safer restore.
  const palette=$('#command-palette'), paletteInput=$('#palette-search'), paletteResults=$('#palette-results');
  const paletteActions=[
    ...[['Home','home'],['Home Launcher','launcher'],['Installed Apps','apps'],['App Store','store'],['Package Installer','install'],['Update Center','updates'],['Retro Arcade','retro'],['Theme Studio','themes'],['Settings','settings'],['Security Center','security'],['Network','network'],['System','system'],['Performance Center','performance'],['Media Center','media'],['Remote Hub','remote'],['Steam Gaming Hub','gaming'],['Home Studio','homeplus'],['Repository Manager','discover'],['Gaming Center','gamecenter'],['Entertainment Center','entertainment'],['Advanced Control Center','control'],['Smart Home Hub','smarthome'],['Backup & Restore','backup'],['Activity Log','activity'],['Files','files']].map(([label,page])=>({label,detail:'Open page',run:()=>showPage(page)})),
    {label:'Refresh installed apps',detail:'Ask webOS app manager',run:()=>{showPage('apps');refreshApps();}},
    {label:'Run performance test',detail:'Local browser responsiveness',run:()=>{showPage('performance');$('#performance-run').click();}},
    {label:'Open Steam Gaming Hub',detail:'Moonlight and Sunshine setup',run:()=>showPage('gaming')},
    {label:'Open Command Centre',detail:'System and runtime diagnostics',run:()=>showPage('command')},
    {label:'Export HallowOS backup',detail:'Download local preferences',run:()=>{showPage('backup');$('#backup-export').click();}}
  ];
  let paletteIndex=0;
  function renderPalette(){const q=paletteInput.value.trim().toLowerCase();const rows=paletteActions.filter(x=>(x.label+' '+x.detail).toLowerCase().includes(q));paletteIndex=Math.min(paletteIndex,Math.max(0,rows.length-1));paletteResults.innerHTML=rows.map((x,i)=>`<button class="palette-result ${i===paletteIndex?'selected':''}" data-palette-index="${i}"><b>${escapeHtml(x.label)}</b><small>${escapeHtml(x.detail)}</small><span>↵</span></button>`).join('')||'<p class="empty-note">No matching commands.</p>';paletteResults.querySelectorAll('[data-palette-index]').forEach(b=>b.addEventListener('click',()=>{const chosen=rows[+b.dataset.paletteIndex];closePalette();chosen.run();}));}
  function openPalette(){palette.hidden=false;paletteInput.value='';paletteIndex=0;renderPalette();paletteInput.focus();}
  function closePalette(){palette.hidden=true;$('#palette-open').focus();}
  $('#palette-open').addEventListener('click',openPalette);$('#palette-close').addEventListener('click',closePalette);palette.addEventListener('click',e=>{if(e.target===palette)closePalette();});paletteInput.addEventListener('input',()=>{paletteIndex=0;renderPalette();});
  paletteInput.addEventListener('keydown',e=>{const count=paletteResults.querySelectorAll('[data-palette-index]').length;if(e.key==='ArrowDown'){e.preventDefault();paletteIndex=(paletteIndex+1)%Math.max(1,count);renderPalette();}else if(e.key==='ArrowUp'){e.preventDefault();paletteIndex=(paletteIndex-1+Math.max(1,count))%Math.max(1,count);renderPalette();}else if(e.key==='Enter'){e.preventDefault();paletteResults.querySelector(`[data-palette-index="${paletteIndex}"]`)?.click();}else if(e.key==='Escape'){e.preventDefault();closePalette();}});
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPalette();}if(e.key==='Escape'&&!palette.hidden)closePalette();});
  const backupKeys=()=>Object.keys(localStorage).filter(k=>k.startsWith('hallowos-')&&k!==PREUPDATE_BACKUP_KEY&&!/token|password|secret|credential/i.test(k));
  function storageEstimate(){let bytes=0;for(const k of backupKeys())bytes+=(k.length+(localStorage.getItem(k)||'').length)*2;$('#backup-storage').textContent=`${backupKeys().length} HallowOS keys · ${(bytes/1024).toFixed(1)} KB estimated`+(navigator.storage?.estimate?' · Browser quota API available':' · Quota API unavailable');}
  $('#backup-refresh').addEventListener('click',storageEstimate);
  $('#backup-export').addEventListener('click',()=>{try{const data={format:'hallowos-backup',schema:1,appVersion:'3.2.0',createdAt:new Date().toISOString(),settings:Object.fromEntries(backupKeys().map(k=>[k,localStorage.getItem(k)]))};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='HallowOS-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);$('#backup-export-status').textContent=`Exported ${Object.keys(data.settings).length} settings keys.`;notify('HallowOS backup exported.');}catch(e){$('#backup-export-status').textContent='Export failed: '+e.message;notify('Backup export failed.');}});
  $('#backup-import').addEventListener('click',async()=>{const file=$('#backup-file').files[0];if(!file)return notify('Choose a backup JSON file first.');if(file.size>2*1024*1024)return notify('Backup file is larger than 2 MB.');try{const data=JSON.parse(await file.text());if(data.format!=='hallowos-backup'||data.schema!==1||!data.settings||typeof data.settings!=='object'||Array.isArray(data.settings))throw new Error('This is not a supported HallowOS backup.');const entries=Object.entries(data.settings);if(entries.length>300||entries.some(([k,v])=>!/^hallowos-[a-zA-Z0-9._-]{1,100}$/.test(k)||/token|password|secret|credential/i.test(k)||typeof v!=='string'||v.length>300000))throw new Error('Backup contains unsupported keys or values.');if(!confirm(`Restore ${entries.length} HallowOS settings? Existing matching settings will be replaced.`))return;entries.forEach(([k,v])=>localStorage.setItem(k,v));$('#backup-import-status').textContent=`Restored ${entries.length} settings. Reload HallowOS to apply every setting.`;notify('Backup restored. Reload HallowOS to apply all changes.');storageEstimate();}catch(e){$('#backup-import-status').textContent='Restore rejected: '+e.message;notify('Backup was not restored.');}});
  $('#backup-reset').addEventListener('click',()=>{if(!confirm('Reset all HallowOS local settings and favourites on this app? This cannot be undone unless you exported a backup.'))return;backupKeys().forEach(k=>localStorage.removeItem(k));$('#backup-import-status').textContent='Local HallowOS data reset. Reload the app.';storageEstimate();notify('HallowOS local data reset.');});
  $('#backup-restore-preupdate')?.addEventListener('click',()=>{try{const raw=localStorage.getItem('hallowos-preupdate-backup-v1');if(!raw)throw new Error('No automatic pre-update snapshot is stored on this installation.');const data=JSON.parse(raw);if(data.format!=='hallowos-backup'||data.schema!==1||data.reason!=='automatic-pre-update'||!data.settings||typeof data.settings!=='object'||Array.isArray(data.settings))throw new Error('The automatic snapshot is invalid.');const entries=Object.entries(data.settings);if(entries.length>300||entries.some(([k,v])=>!/^hallowos-[a-zA-Z0-9._-]{1,100}$/.test(k)||/token|password|secret|credential/i.test(k)||typeof v!=='string'||v.length>300000))throw new Error('Snapshot contains unsupported data.');if(!confirm(`Restore ${entries.length} settings from the snapshot created ${data.createdAt||'before the update'}?`))return;entries.forEach(([k,v])=>localStorage.setItem(k,v));$('#backup-preupdate-status').textContent=`Restored ${entries.length} settings from ${data.appVersion||'previous'} · ${data.createdAt||'unknown date'}. Reload HallowOS.`;notify('Pre-update settings restored. Reload HallowOS.');storageEstimate();}catch(e){$('#backup-preupdate-status').textContent='Recovery unavailable: '+e.message;notify('Could not restore pre-update settings.');}});
  storageEstimate();


    function clock(){ $('#clock').textContent=new Date().toLocaleString([], {weekday:'short',hour:'2-digit',minute:'2-digit'}).toUpperCase(); }
  clock();setInterval(clock,30000);


  // HallowOS 2.3 — TV-first Home experience, quick control panel and entertainment recents.
  function renderHomeRecent(){
    const host=$('#home-recent-apps');if(!host)return;let items=[];
    try{items=JSON.parse(localStorage.getItem('hallowos-launcher-recents')||'[]');}catch(e){}
    if(!items.length){host.innerHTML='<span class="empty-note">Your launched apps will appear here.</span>';return;}
    const visibleItems=items.filter(a=>!hiddenApps.has(a.id)).slice(0,5);
    host.innerHTML=visibleItems.map((a,i)=>`<button class="home-recent-chip" data-home-recent="${i}"><span>↗</span><b>${escapeHtml(a.title||a.id)}</b></button>`).join('');
    host.querySelectorAll('[data-home-recent]').forEach(b=>b.addEventListener('click',()=>{const a=visibleItems[+b.dataset.homeRecent];if(a)launchApp(a.id);}));
  }
  renderHomeRecent();
  const quickPanel=$('#quick-panel');
  function openQuickPanel(){if(!quickPanel)return;quickPanel.hidden=false;updateQuickPanel();$('#quick-panel-close')?.focus();}
  function closeQuickPanel(){if(!quickPanel)return;quickPanel.hidden=true;$('#quick-panel-open')?.focus();}
  function updateQuickPanel(){
    const now=new Date();if($('#quick-time'))$('#quick-time').textContent=now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
    if($('#quick-online'))$('#quick-online').textContent=navigator.onLine?'Browser online':'Browser offline';
  }
  $('#quick-panel-open')?.addEventListener('click',openQuickPanel);
  $('#home-quick-open')?.addEventListener('click',openQuickPanel);
  $('#quick-panel-close')?.addEventListener('click',closeQuickPanel);
  quickPanel?.addEventListener('click',e=>{if(e.target===quickPanel)closeQuickPanel();});
  quickPanel?.querySelectorAll('[data-quick-go]').forEach(b=>b.addEventListener('click',()=>{showPage(b.dataset.quickGo);closeQuickPanel();}));
  $('#quick-command-open')?.addEventListener('click',()=>{closeQuickPanel();openPalette();});
  $('#remote-audit-run')?.addEventListener('click',()=>{const scope=$('#page-remote');const focusables=[...scope.querySelectorAll('button,a,input,select,textarea,[tabindex]')].filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);const visible=focusables.length;const before=document.activeElement;let keyboardEventSupported=false;try{const probe=new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true});keyboardEventSupported=probe.key==='ArrowRight'&&probe.bubbles;}catch(e){}$('#remote-audit-status').textContent='LOCAL AUDIT COMPLETE · '+new Date().toLocaleTimeString();$('#remote-audit-results').innerHTML=`<b>${visible} focusable controls found</b><p>Keyboard event support: ${keyboardEventSupported?'available':'unavailable'}</p><p>Manual TV test still required: arrows move focus, OK activates, Back/Escape closes overlays, focus remains visible after page changes, and scrolling does not trap the pointer.</p><p>Current focus before audit: ${escapeHtml(before?.tagName||'none')}.</p>`;addLog('Remote navigation audit: '+visible+' focusable controls. Physical Magic Remote test not performed.');});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&quickPanel&&!quickPanel.hidden){e.preventDefault();closeQuickPanel();}
    if((e.key==='q'||e.key==='Q')&&!e.ctrlKey&&!e.metaKey&&!quickPanel?.hidden){e.preventDefault();closeQuickPanel();}
  });
  updateQuickPanel();
  window.addEventListener('online',updateQuickPanel);window.addEventListener('offline',updateQuickPanel);
  const priorLaunchApp=launchApp;
  // Keep home shelf and launcher recents synchronized after successful launch requests.

  // HallowOS 2.2 — startup routing, in-app reminders and expanded diagnostics.
  const startupSelect=$('#startup-page');
  const validStartupPages=['home','launcher','apps','gaming','store'];
  const savedStartup=localStorage.getItem('hallowos-startup-page')||'home';
  if(startupSelect)startupSelect.value=validStartupPages.includes(savedStartup)?savedStartup:'home';
  startupSelect?.addEventListener('change',()=>{const value=validStartupPages.includes(startupSelect.value)?startupSelect.value:'home';localStorage.setItem('hallowos-startup-page',value);notify('Startup page preference saved.');});
  const reminderKey='hallowos-local-reminders';
  function readReminders(){try{const list=JSON.parse(localStorage.getItem(reminderKey)||'[]');return Array.isArray(list)?list.filter(x=>x&&typeof x.id==='string'&&typeof x.label==='string'&&Number.isFinite(x.at)):[];}catch(e){return [];}}
  function saveReminders(list){localStorage.setItem(reminderKey,JSON.stringify(list.slice(0,10)));}
  function renderReminders(){
    const host=$('#reminder-list');if(!host)return;const list=readReminders().sort((a,b)=>a.at-b.at);
    host.innerHTML=list.length?list.map(x=>`<div class="reminder-row"><div><b>${escapeHtml(x.label)}</b><small>${new Date(x.at).toLocaleString()}</small></div><button class="danger-action" data-reminder-remove="${escapeHtml(x.id)}">Remove</button></div>`).join(''):'<p class="empty-note">No reminders scheduled.</p>';
    host.querySelectorAll('[data-reminder-remove]').forEach(b=>b.addEventListener('click',()=>{saveReminders(readReminders().filter(x=>x.id!==b.dataset.reminderRemove));renderReminders();notify('Reminder removed.');}));
  }
  $('#reminder-add')?.addEventListener('click',()=>{
    const label=$('#reminder-label').value.trim(),at=new Date($('#reminder-time').value).getTime();
    if(!label||!Number.isFinite(at))return notify('Enter a reminder and date/time.');
    if(at<=Date.now())return notify('Choose a future time.');
    const list=readReminders();if(list.length>=10)return notify('You can keep up to 10 reminders.');
    list.push({id:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),label,at,fired:false});saveReminders(list);
    $('#reminder-label').value='';renderReminders();notify('Local reminder scheduled.');
  });
  function checkReminders(){
    const now=Date.now(),list=readReminders();let changed=false;
    list.forEach(x=>{if(!x.fired&&x.at<=now){x.fired=true;changed=true;notify('Reminder: '+x.label);addLog('Reminder: '+x.label);}});
    if(changed)saveReminders(list);
  }
  renderReminders();checkReminders();setInterval(checkReminders,15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkReminders();});
  function updateRuntimeNetworkMetrics(){
    const conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    const line=conn?`Connection hint: ${conn.effectiveType||'unknown'} · ${conn.downlink||'?'} Mbps · ${conn.rtt||'?'} ms`:'Connection quality API not exposed by this browser';
    const cap=$('#perf-capabilities');if(cap&&!cap.dataset.networkHintAdded){const item=document.createElement('div');item.className='capability-row';item.innerHTML='<span>Network API</span><b></b>';item.querySelector('b').textContent=line;cap.appendChild(item);cap.dataset.networkHintAdded='1';}
  }
  updateRuntimeNetworkMetrics();

  addLog('HallowOS 3.0.0 started.');addLog('Remote navigation initialized.');addLog('Checking webOS app-manager availability.');
  applyHomeLayout();renderLauncher();showPage(validStartupPages.includes(localStorage.getItem('hallowos-startup-page'))?localStorage.getItem('hallowos-startup-page'):'home');$('.tile-apps')?.focus();
  // Do not query the TV until the user opens Apps; this avoids surprise service calls at startup.
  $('#app-count').textContent='OPEN APPS TO SCAN';
})();