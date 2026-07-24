(()=>{var F={filler:{id:"filler",label:"Filler & Fluff",description:"Boring dialogues, slow pacing, scenes that don't advance the plot",icon:"\u{1F4A4}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>',color:"#8B8FE8",defaultEnabled:!0},intro:{id:"intro",label:"Intro & Opening Credits",description:"Opening credits, theme songs, title sequences",icon:"\u{1F3AC}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/><line x1="17" y1="17" x2="22" y2="17"/></svg>',color:"#4FC3F7",defaultEnabled:!1},outro:{id:"outro",label:"Outro & End Credits",description:"End credits, post-credit scenes, closing sequences",icon:"\u{1F51A}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="9" y1="2" x2="9" y2="22"/><line x1="15" y1="2" x2="15" y2="22"/></svg>',color:"#78909C",defaultEnabled:!1},recap:{id:"recap",label:"Recap & Previously On",description:'"Previously on..." recaps and episode summaries',icon:"\u23EA",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 19 2 12 11 5 11 19"/><polygon points="22 19 13 12 22 5 22 19"/></svg>',color:"#FFB74D",defaultEnabled:!1},sponsor:{id:"sponsor",label:"Sponsor & Ad Reads",description:"Sponsored segments, ad reads, product placements",icon:"\u{1F4E2}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',color:"#81C784",defaultEnabled:!1},gore:{id:"gore",label:"Gore & Graphic Violence",description:"Bloody scenes, body horror, graphic injuries",icon:"\u{1FA78}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',color:"#E85D5D",defaultEnabled:!1},horror:{id:"horror",label:"Horror & Jumpscares",description:"Sudden scary audio/visual triggers, screaming, tension peaks",icon:"\u{1F47B}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>',color:"#E8A84C",defaultEnabled:!1},nsfw:{id:"nsfw",label:"NSFW / Explicit Content",description:"Highly intimate or explicit scenes",icon:"\u{1F51E}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',color:"#D94FB3",defaultEnabled:!1}},Re=Object.keys(F),z={GET_SKIP_MAP:"GET_SKIP_MAP",CHECK_USAGE:"CHECK_USAGE",INCREMENT_USAGE:"INCREMENT_USAGE",LIMIT_REACHED:"LIMIT_REACHED",CONTENT_READY:"CONTENT_READY",PREFS_UPDATED:"PREFS_UPDATED",OPEN_PREMIUM:"OPEN_PREMIUM",SAVE_CUSTOM_SEGMENT:"SAVE_CUSTOM_SEGMENT",DELETE_CUSTOM_SEGMENT:"DELETE_CUSTOM_SEGMENT",GET_TIME_SAVED:"GET_TIME_SAVED",ANALYZE_WITH_AI:"ANALYZE_WITH_AI",TEST_AI_KEY:"TEST_AI_KEY",DELETE_AI_MAP:"DELETE_AI_MAP",DELETE_AI_SEGMENT:"DELETE_AI_SEGMENT",IMPORT_MAPS:"IMPORT_MAPS",EXPORT_MAPS:"EXPORT_MAPS"},O={enabled:!0,filler:!0,intro:!1,outro:!1,recap:!1,sponsor:!1,gore:!1,horror:!1,nsfw:!1,skipMode:"auto",muteJumpscares:!1,theme:"dark"};var w={PREFERENCES:"skiplazier_preferences",USAGE:"skiplazier_usage",PREMIUM:"skiplazier_premium",EPISODES_WATCHED:"skiplazier_episodes",TIME_SAVED:"skiplazier_time_saved",CUSTOM_MAPS:"skiplazier_custom_maps",AI_SETTINGS:"skiplazier_ai_settings",AI_MAPS:"skiplazier_ai_maps",COLLECTION_META:"skiplazier_collection_meta",IMPORTED_MAPS:"skiplazier_imported_maps",DATA_MIGRATED:"skiplazier_data_migrated"};var Ee=[{id:"youtube",label:"YouTube",hostPatterns:["youtube.com","youtu.be","m.youtube.com"],extractVideoId:p=>{let l=new URL(p);return l.hostname==="youtu.be"?l.pathname.slice(1)||null:l.searchParams.get("v")||null},videoSelectors:["#movie_player video","video.html5-main-video"],containerSelectors:["#movie_player",".html5-video-player"],scrubberSelectors:[".ytp-progress-bar",".ytp-progress-bar-container"],spaEvents:["yt-navigate-finish"],titleSelector:"h1.ytd-watch-metadata",titleSuffix:/\s*-\s*YouTube$/i},{id:"netflix",label:"Netflix",hostPatterns:["netflix.com"],extractVideoId:p=>{let l=new URL(p).pathname.match(/\/watch\/(\d+)/);return l?l[1]:null},videoSelectors:[".watch-video--player-view video",".NFPlayer video",'[data-uia="player"] video'],containerSelectors:[".watch-video--player-view",".NFPlayer",'[data-uia="player"]'],scrubberSelectors:[".scrubber-bar-container",'[data-uia="timeline"]',".nf-player-progress-bar"],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"amazon",label:"Amazon Prime Video",hostPatterns:["primevideo.com","amazon.com"],extractVideoId:p=>{let l=new URL(p),x=l.pathname.match(/\/detail\/([^/]+)/);if(x)return x[1];let b=l.searchParams.get("gti");return b||null},videoSelectors:[".webPlayerElement video",'[class*="webPlayer"] video',".atvwebplayersdk-overlays-container video"],containerSelectors:[".webPlayerElement",'[class*="webPlayer"]',".atvwebplayersdk-overlays-container"],scrubberSelectors:[".atvwebplayersdk-timeindicator-bar",'[class*="progressbar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"disney",label:"Disney+",hostPatterns:["disneyplus.com"],extractVideoId:p=>{let l=new URL(p).pathname.match(/\/video\/([^/]+)/);return l?l[1]:null},videoSelectors:['[data-testid="media-player"] video',".btm-media-player video"],containerSelectors:['[data-testid="media-player"]',".btm-media-player"],scrubberSelectors:['[data-testid="progress-bar"]','[class*="progress-bar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"crunchyroll",label:"Crunchyroll",hostPatterns:["crunchyroll.com"],extractVideoId:p=>{let l=new URL(p).pathname.match(/\/watch\/([^/]+)/);return l?l[1]:null},videoSelectors:["#vilosRoot video","#player0 video"],containerSelectors:["#vilosRoot","#player0"],scrubberSelectors:[],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"twitch",label:"Twitch",hostPatterns:["twitch.tv"],extractVideoId:p=>{let l=new URL(p).pathname.match(/\/videos\/(\d+)/);return l?l[1]:null},videoSelectors:[".video-player__container video",'[data-a-target="video-player"] video'],containerSelectors:[".video-player__container",'[data-a-target="video-player"]'],scrubberSelectors:[".seekbar-bar",'[data-a-target="player-seekbar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null}],Se={id:"generic",label:"Unknown Site",hostPatterns:[],extractVideoId:p=>{let l=new URL(p),x=[/\/watch\/([^/?#]+)/,/\/video\/([^/?#]+)/,/\/embed\/([^/?#]+)/,/\/play\/([^/?#]+)/,/\/v\/([^/?#]+)/,/[?&]v=([^&#]+)/,/[?&]id=([^&#]+)/];for(let b of x){let U=l.href.match(b);if(U)return U[1]}return l.pathname.replace(/\//g,"_").replace(/^_|_$/g,"")||l.hostname},videoSelectors:[],containerSelectors:[],scrubberSelectors:[],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null};(function(){"use strict";function l(e){return e?String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"):""}let x={dark:{accent:"#6C63FF",accentHover:"#8C6CFF",bgCard:"rgba(20, 20, 35, 0.92)",textPrimary:"#f0f0f5",buttonBg:"#6C63FF",buttonText:"#ffffff"},github:{accent:"#238636",accentHover:"#2ea043",bgCard:"rgba(22, 27, 34, 0.94)",textPrimary:"#c9d1d9",buttonBg:"#238636",buttonText:"#ffffff"},gitea:{accent:"#608a4f",accentHover:"#71a05d",bgCard:"rgba(34, 39, 46, 0.94)",textPrimary:"#adbac7",buttonBg:"#608a4f",buttonText:"#ffffff"},youtube:{accent:"#ff0000",accentHover:"#cc0000",bgCard:"rgba(31, 31, 31, 0.94)",textPrimary:"#f1f1f1",buttonBg:"#ff0000",buttonText:"#ffffff"},netflix:{accent:"#e50914",accentHover:"#b80710",bgCard:"rgba(24, 24, 24, 0.94)",textPrimary:"#ffffff",buttonBg:"#e50914",buttonText:"#ffffff"},amazon:{accent:"#00a8e1",accentHover:"#0084b3",bgCard:"rgba(27, 37, 48, 0.94)",textPrimary:"#ffffff",buttonBg:"#00a8e1",buttonText:"#ffffff"},disney:{accent:"#0063e5",accentHover:"#004ecb",bgCard:"rgba(16, 30, 56, 0.94)",textPrimary:"#f0f4fd",buttonBg:"#0063e5",buttonText:"#ffffff"},starwars:{accent:"#ffe81f",accentHover:"#d4bf00",bgCard:"rgba(17, 17, 17, 0.95)",textPrimary:"#ffe81f",buttonBg:"#ffe81f",buttonText:"#000000"},cyberpunk:{accent:"#fcee0a",accentHover:"#00f0ff",bgCard:"rgba(25, 5, 57, 0.94)",textPrimary:"#00f0ff",buttonBg:"#fcee0a",buttonText:"#000000"},dracula:{accent:"#bd93f9",accentHover:"#ff79c6",bgCard:"rgba(40, 42, 54, 0.94)",textPrimary:"#f8f8f2",buttonBg:"#bd93f9",buttonText:"#282a36"},nord:{accent:"#88c0d0",accentHover:"#81a1c1",bgCard:"rgba(43, 52, 66, 0.94)",textPrimary:"#eceff4",buttonBg:"#88c0d0",buttonText:"#2e3440"},monokai:{accent:"#f92672",accentHover:"#a6e22e",bgCard:"rgba(39, 40, 34, 0.94)",textPrimary:"#f8f8f2",buttonBg:"#f92672",buttonText:"#ffffff"},matrix:{accent:"#00ff66",accentHover:"#00cc52",bgCard:"rgba(0, 31, 16, 0.95)",textPrimary:"#00ff66",buttonBg:"#00ff66",buttonText:"#000f08"},sunset:{accent:"#ff8b94",accentHover:"#ffaaa5",bgCard:"rgba(43, 16, 47, 0.94)",textPrimary:"#ffd3b6",buttonBg:"#ff8b94",buttonText:"#1a0c1e"}};function b(){return x[u.theme]||x.dark}function U(){let e=window.location.hostname;for(let t of Ee)if(t.hostPatterns.some(r=>e.includes(r)))return t;return Se}function K(e){return e.extractVideoId(window.location.href)}let c=U(),o=null,m=null,d=[],_=new Set,P=new Set,u={...O},W=-1/0,ie=.5,M=!1,I=null,J=window.location.href,v=new Set,X=0,E=!1,B=!1;async function Z(e,t={},r=3,n=200){for(let s=0;s<=r;s++)try{if(!chrome.runtime?.id)throw new Error("Extension context invalidated (extension reloaded)");return await new Promise((a,f)=>{chrome.runtime.sendMessage({type:e,...t},g=>{chrome.runtime.lastError?f(new Error(chrome.runtime.lastError.message)):a(g)})})}catch(i){if(s===r||i.message?.includes("context invalidated"))throw i;await new Promise(a=>setTimeout(a,Math.round(n*Math.pow(1.5,s))))}}async function ye(){try{let e=await chrome.storage.local.get([w.PREFERENCES]);u={...O,...e[w.PREFERENCES]||{}}}catch(e){console.warn("[SkipLazier] Failed to load preferences from storage:",e)}}chrome.storage.onChanged.addListener((e,t)=>{t==="local"&&(e[w.PREFERENCES]&&(u={...O,...e[w.PREFERENCES].newValue||{}},N()),(e[w.AI_MAPS]||e[w.CUSTOM_MAPS])&&L())}),chrome.runtime.onMessage.addListener(e=>{e?.type===z.PREFS_UPDATED&&e.preferences&&(u={...O,...e.preferences},N())});let H=null,R=0;async function L(){if(!m){d=[],R=0;return}H&&(clearTimeout(H),H=null);try{let e=document.title;if(c.titleSelector){let n=document.querySelector(c.titleSelector);n&&(e=n.textContent)}c.titleSuffix&&(e=e.replace(c.titleSuffix,"")),e=e.trim(),console.log(`[SkipLazier] Fetching skip map for ${c.id}:${m} ("${e}")`);let t=await Z(z.GET_SKIP_MAP,{platform:c.id,videoId:m,title:e});R=0;let r=t?.skipMap||(t?.segments?t:null);r&&r.segments&&Array.isArray(r.segments)?(d=r.segments.slice().sort((n,s)=>n.startTime-s.startTime),console.log(`[SkipLazier] Loaded ${d.length} segment(s) for video ${m}`)):(d=[],console.log(`[SkipLazier] No skip map found for video ${m}`))}catch(e){d=[],R++,R<=3?(console.warn(`[SkipLazier] Failed to fetch skip map (attempt ${R}/3):`,e.message),H=setTimeout(()=>{m&&L()},1500)):console.error('[SkipLazier] Service worker is unreachable. If using Vivaldi/Brave/Chrome, ensure you loaded the extension from "dist/chrome/" (NOT the project root folder) in chrome://extensions.')}_.clear(),v.clear(),P.clear(),W=-1/0,N()}function Q(){if(M)return;M=!0;function e(){if(!M||!o){M=!1;return}u.enabled&&V(),I=requestAnimationFrame(e)}I=requestAnimationFrame(e)}function ee(){M=!1,I!==null&&(cancelAnimationFrame(I),I=null)}function V(){if(!o||o.paused||o.seeking||Date.now()-X<150)return;let e=o.currentTime,t=!1;for(let r=0;r<d.length;r++){let n=d[r];if(n.startTime>e+ie)break;if(e>=n.startTime&&e<n.endTime){if(!u[n.category]||(u.muteJumpscares&&(n.category==="horror"||n.category==="gore")&&(t=!0),v.has(r)))continue;let s=_.has(r)||P.has(r);u.skipMode==="prompt"||s?ke(n,r):ae(r,n);return}}if(u.muteJumpscares&&(t&&!E?(B=o.muted,o.muted=!0,E=!0,console.log("[SkipLazier] Temporarily muted audio during horror/gore segment")):!t&&E&&(o.muted=B,E=!1,console.log("[SkipLazier] Restored original audio mute state"))),y&&A!==null&&d[A]){let r=d[A];(e>=r.endTime||e<r.startTime-ie)&&$()}}function ae(e,t){let r=t.startTime;console.log(`[SkipLazier] Skipping segment [${t.startTime}s - ${t.endTime}s] (${t.category}: ${t.label||"Filtered content"})`),X=Date.now(),W=t.endTime,v.add(e),_.delete(e),P.delete(e),$(),E&&(o.muted=B,E=!1);let n=t.endTime;for(let i=0;i<d.length;i++){if(i===e||v.has(i))continue;let a=d[i];u[a.category]&&(_.has(i)||P.has(i)||n>=a.startTime-.5&&n<a.endTime&&(console.log(`[SkipLazier] Chaining skip into close segment [${a.startTime}s - ${a.endTime}s] (${a.category})`),v.add(i),n=a.endTime))}let s=Math.round(n-r);o.currentTime=n,xe(t,e,s,r),Z(z.INCREMENT_USAGE,{duration:s,category:t.category}).catch(i=>{console.warn("[SkipLazier] Failed to send skip metrics:",i)})}function te(){let e=document.createElement("div");return e.attachShadow({mode:"open"}),e}let S=null,G=null;function xe(e,t,r,n){T();let s=F[e.category]||{icon:"\u23ED\uFE0F",label:e.category,color:"#888"},i=b(),a=te();a.style.pointerEvents="none",a.shadowRoot.innerHTML=`
      <style>
        :host {
          position: absolute;
          bottom: 80px;
          right: 20px;
          z-index: 2147483644;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji', 'Twemoji', 'Android Emoji', 'EmojiSymbols';
          pointer-events: none;
        }

        .ss-toast {
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 18px;
          min-width: 260px;
          max-width: 380px;
          background: ${i.bgCard};
          backdrop-filter: blur(20px) saturate(1.8);
          -webkit-backdrop-filter: blur(20px) saturate(1.8);
          border: 1px solid ${i.accent}44;
          border-radius: 14px;
          box-shadow:
            0 8px 32px rgba(0, 0, 0, 0.45),
            0 0 12px ${i.accent}33;
          color: ${i.textPrimary};
          font-size: 13px;
          line-height: 1.4;
          animation: ss-slide-in 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          transition: opacity 0.3s ease, transform 0.3s ease;
        }

        .ss-toast.ss-fade-out {
          opacity: 0;
          transform: translateY(8px) scale(0.96);
        }

        .ss-icon {
          font-size: 22px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: ${i.accent}22;
        }

        .ss-body {
          flex: 1;
          min-width: 0;
        }

        .ss-title {
          font-weight: 600;
          font-size: 13px;
          color: ${i.accent};
          margin-bottom: 2px;
        }

        .ss-desc {
          font-size: 12px;
          color: rgba(240, 240, 245, 0.7);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .ss-undo {
          flex-shrink: 0;
          padding: 6px 14px;
          border: 1px solid ${i.accent}88;
          border-radius: 8px;
          background: ${i.buttonBg};
          color: ${i.buttonText};
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.15s ease, background 0.2s ease, filter 0.2s ease;
          font-family: inherit;
          line-height: 1;
          box-shadow: 0 2px 8px ${i.accent}44;
        }

        .ss-undo:hover {
          background: ${i.accentHover};
          filter: brightness(1.15);
          transform: scale(1.03);
        }

        .ss-undo:active {
          transform: scale(0.95);
        }

        .ss-progress {
          position: absolute;
          bottom: 0;
          left: 18px;
          right: 18px;
          height: 2px;
          border-radius: 1px;
          background: rgba(255, 255, 255, 0.08);
          overflow: hidden;
        }

        .ss-progress-bar {
          height: 100%;
          background: ${i.accent};
          border-radius: 1px;
          animation: ss-progress-shrink 4s linear forwards;
        }

        @keyframes ss-slide-in {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.92);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes ss-progress-shrink {
          from { width: 100%; }
          to   { width: 0%; }
        }
      </style>

      <div class="ss-toast" role="status" aria-live="polite">
        <div class="ss-icon">${s.svg||s.icon}</div>
        <div class="ss-body">
          <div class="ss-title">Skipped ${r}s of ${l(s.label)}</div>
          <div class="ss-desc" title="${l(e.label||"")}">${l(e.label||"Content filtered")}</div>
        </div>
        <button class="ss-undo" aria-label="Undo skip" type="button">Undo</button>
        <div class="ss-progress"><div class="ss-progress-bar"></div></div>
      </div>
    `;let f=a.shadowRoot.querySelector(".ss-undo");f.textContent="Undo [U]",f.addEventListener("click",()=>{_.add(t),v.delete(t),o&&(o.currentTime=n),T()});let g=se();g?(getComputedStyle(g).position==="static"&&(g.style.position="relative"),g.appendChild(a)):(a.style.position="fixed",document.body.appendChild(a)),S=a,G=setTimeout(()=>{Te()},4e3)}function Te(){if(!S)return;let e=S.shadowRoot?.querySelector(".ss-toast");e?(e.classList.add("ss-fade-out"),setTimeout(()=>{T()},300)):T()}function T(){G&&(clearTimeout(G),G=null),S&&(S.remove(),S=null)}let y=null,A=null;function ke(e,t){if(y&&A===t)return;$(),A=t;let r=F[e.category]||{icon:"\u23ED\uFE0F",label:e.category,color:"#8C6CFF"},n=Math.round(e.endTime-e.startTime),i=_.has(t)||P.has(t)?"Revisited":"Upcoming",a=b(),f=te();f.style.pointerEvents="none",f.shadowRoot.innerHTML=`
      <style>
        :host {
          position: absolute;
          bottom: 90px;
          right: 20px;
          z-index: 2147483645;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji', 'Twemoji', 'Android Emoji', 'EmojiSymbols';
          pointer-events: none;
        }

        .ss-prompt-card {
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 18px;
          background: ${a.bgCard};
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid ${a.accent}66;
          border-radius: 14px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), 0 0 16px ${a.accent}33;
          color: ${a.textPrimary};
          font-size: 13px;
          animation: ss-prompt-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .ss-prompt-icon {
          font-size: 24px;
        }

        .ss-prompt-info {
          display: flex;
          flex-direction: column;
        }

        .ss-prompt-title {
          font-weight: 700;
          color: ${a.accent};
        }

        .ss-prompt-sub {
          font-size: 11px;
          color: rgba(240, 240, 245, 0.7);
        }

        .ss-prompt-btn {
          margin-left: 8px;
          padding: 8px 16px;
          border: none;
          border-radius: 8px;
          background: ${a.buttonBg};
          color: ${a.buttonText};
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          font-family: inherit;
          box-shadow: 0 4px 12px ${a.accent}55;
          transition: transform 0.15s ease, filter 0.15s ease, background 0.15s ease;
        }

        .ss-prompt-btn:hover {
          background: ${a.accentHover};
          filter: brightness(1.15);
          transform: scale(1.03);
        }

        .ss-prompt-btn:active {
          transform: scale(0.97);
        }

        @keyframes ss-prompt-in {
          from { opacity: 0; transform: translateY(12px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
      </style>

      <div class="ss-prompt-card">
        <div class="ss-prompt-icon">${r.svg||r.icon}</div>
        <div class="ss-prompt-info">
          <span class="ss-prompt-title">${i} ${l(r.label)} (${n}s)</span>
          <span class="ss-prompt-sub">${l(e.label||"Filter segment detected")}</span>
        </div>
        <button class="ss-prompt-btn" type="button">Skip [Shift+S]</button>
      </div>
    `,f.shadowRoot.querySelector(".ss-prompt-btn").addEventListener("click",()=>{ae(t,e)});let k=se();k?(getComputedStyle(k).position==="static"&&(k.style.position="relative"),k.appendChild(f)):(f.style.position="fixed",document.body.appendChild(f)),y=f}function $(){y&&(y.remove(),y=null,A=null)}document.addEventListener("keydown",e=>{let t=document.activeElement?.tagName;if(!(t==="INPUT"||t==="TEXTAREA"||document.activeElement?.isContentEditable)){if((e.key==="u"||e.key==="U")&&S){let r=S.shadowRoot?.querySelector(".ss-undo");r&&(e.preventDefault(),r.click())}if((e.shiftKey&&(e.key==="s"||e.key==="S")||e.key==="]")&&y){let r=y.shadowRoot?.querySelector(".ss-prompt-btn");r&&(e.preventDefault(),r.click())}}});function oe(){if(c.videoSelectors.length>0){let n=document.querySelector(c.videoSelectors.join(", "));if(n&&n.tagName==="VIDEO")return n}let e=document.querySelectorAll("video");if(e.length===0)return null;if(e.length===1)return e[0];let t=null,r=-1;return e.forEach(n=>{let i=(n.videoWidth||n.clientWidth||0)*(n.videoHeight||n.clientHeight||0);n.paused||(i+=1e9),(n.src||n.querySelector("source"))&&(i+=1e6),i>r&&(r=i,t=n)}),t}function se(){if(!o)return null;if(c.containerSelectors.length>0)for(let e of c.containerSelectors){let t=o.closest(e)||document.querySelector(e);if(t)return t}return o.parentElement}function le(){o&&(o.addEventListener("seeking",ce),o.addEventListener("seeked",de),o.addEventListener("play",ue),o.addEventListener("pause",fe),o.addEventListener("timeupdate",pe),o.addEventListener("ratechange",me),o.addEventListener("loadedmetadata",j),o.addEventListener("durationchange",j),N())}function re(){o&&(o.removeEventListener("seeking",ce),o.removeEventListener("seeked",de),o.removeEventListener("play",ue),o.removeEventListener("pause",fe),o.removeEventListener("timeupdate",pe),o.removeEventListener("ratechange",me),o.removeEventListener("loadedmetadata",j),o.removeEventListener("durationchange",j),Y())}function ce(){}function de(){if(o&&Date.now()-X>600){let e=o.currentTime;for(let t of Array.from(v)){let r=d[t];r&&e<r.endTime-.5&&(v.delete(t),P.add(t))}W=-1/0,V()}}function ue(){Q()}function fe(){}function pe(){u.enabled&&o&&!o.paused&&V()}function me(){u.enabled&&V()}function j(){N()}let h=null;function we(){return c.scrubberSelectors.length>0?document.querySelector(c.scrubberSelectors.join(", ")):null}function he(e){if(isNaN(e))return"00:00";let t=Math.floor(e/60),r=Math.floor(e%60);return`${String(t).padStart(2,"0")}:${String(r).padStart(2,"0")}`}function N(){if(!o||!o.duration||d.length===0){Y();return}let e=we();if(!e)return;(!h||!h.isConnected)&&(Y(),h=te(),getComputedStyle(e).position==="static"&&(e.style.position="relative"),e.appendChild(h));let t=o.duration,r=b(),n=`
      <style>
        :host {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 20;
        }

        .ss-markers-track {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }

        .ss-marker-item {
          position: absolute;
          top: 0;
          bottom: 0;
          pointer-events: auto;
          cursor: pointer;
          border-radius: 2px;
          opacity: 0.9;
          box-shadow: 0 0 6px ${r.accent}aa, 0 0 2px rgba(0, 0, 0, 0.8);
          border-left: 2px solid ${r.accent};
          border-right: 2px solid ${r.accent};
          transition: transform 0.15s ease, opacity 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
        }

        .ss-marker-item:hover {
          opacity: 1;
          transform: scaleY(1.4);
          filter: brightness(1.3);
          box-shadow: 0 0 10px ${r.accent}, 0 0 4px ${r.accent};
          z-index: 30;
        }
      </style>
      <div class="ss-markers-track">
    `;d.forEach((s,i)=>{if(!u[s.category])return;let a=F[s.category]||{icon:"\u23ED\uFE0F",label:s.category,color:"#8C6CFF"},f=Math.max(0,Math.min(100,s.startTime/t*100)),g=Math.max(0,Math.min(100,s.endTime/t*100)),k=Math.max(.4,g-f),ve=`${a.icon} ${a.label} [${he(s.startTime)} - ${he(s.endTime)}] \u2014 ${s.label||"Filtered content"}`,Ie=u.theme&&u.theme!=="dark"?`linear-gradient(180deg, ${r.accent}, ${a.color})`:a.color;n+=`
        <div class="ss-marker-item"
             data-start-time="${s.startTime}"
             style="left: ${f}%; width: ${k}%; background: ${Ie};"
             title="${l(ve)}">
        </div>
      `}),n+="</div>",h.shadowRoot.innerHTML=n,h.shadowRoot.querySelectorAll(".ss-marker-item").forEach(s=>{s.addEventListener("click",i=>{i.stopPropagation(),i.preventDefault();let a=parseFloat(s.getAttribute("data-start-time"));!isNaN(a)&&o&&(o.currentTime=a)})})}function Y(){h&&(h.remove(),h=null)}let C=null,ne=!1;function _e(){if(C)return;C=new MutationObserver(()=>{ne||(ne=!0,requestAnimationFrame(()=>{ne=!1;let t=oe();t&&t!==o&&ge(t)}))}),C.observe(document.documentElement,{childList:!0,subtree:!0});let e=oe();e&&ge(e)}async function ge(e){o&&o!==e&&(re(),ee(),T()),o=e,le(),console.log("[SkipLazier] Attached to main video element");let t=K(c);t&&t!==m&&(m=t,await L()),Q(),Z(z.CONTENT_READY,{platform:c.id,videoId:m}).catch(()=>{})}let q=null;function Pe(){if(c.spaEvents&&c.spaEvents.length>0)for(let r of c.spaEvents)document.addEventListener(r,()=>{D()});window.addEventListener("popstate",()=>{D()});let e=history.pushState;history.pushState=function(){e.apply(this,arguments),D()};let t=history.replaceState;history.replaceState=function(){t.apply(this,arguments),D()},c.usePollNavigation&&(q=setInterval(()=>{window.location.href!==J&&D()},1e3))}function Ae(){q!==null&&(clearInterval(q),q=null)}async function D(){if(window.location.href===J)return;J=window.location.href;let e=K(c);if(e!==m)if(ee(),T(),$(),m=e,m){await L();let t=oe();t&&(t!==o&&(re(),o=t,le()),Q())}else m=null,d=[],o=null}async function Ce(){console.log(`[SkipLazier] Content script initialized on adapter: ${c.id}`),await ye(),_e(),Pe();let e=K(c);e&&(m=e,console.log(`[SkipLazier] Detected initial video ID: ${e}`),await L())}function be(){ee(),T(),$(),Y(),E&&o&&(o.muted=B,E=!1),o&&(re(),o=null),C&&(C.disconnect(),C=null),Ae(),console.log("[SkipLazier] Cleanup complete")}let Me=setInterval(()=>{chrome.runtime?.id||(clearInterval(Me),be(),console.warn("[SkipLazier] Extension context invalidated \u2014 cleaned up"))},5e3);window.addEventListener("pagehide",be),Ce()})();})();
