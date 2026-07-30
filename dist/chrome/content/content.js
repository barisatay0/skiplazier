(()=>{var V={filler:{id:"filler",label:"Filler & Fluff",description:"Boring dialogues, slow pacing, scenes that don't advance the plot",icon:"\u{1F4A4}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>',color:"#8B8FE8",defaultEnabled:!0},intro:{id:"intro",label:"Intro & Opening Credits",description:"Opening credits, theme songs, title sequences",icon:"\u{1F3AC}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/><line x1="17" y1="17" x2="22" y2="17"/></svg>',color:"#4FC3F7",defaultEnabled:!1},outro:{id:"outro",label:"Outro & End Credits",description:"End credits, post-credit scenes, closing sequences",icon:"\u{1F51A}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="9" y1="2" x2="9" y2="22"/><line x1="15" y1="2" x2="15" y2="22"/></svg>',color:"#78909C",defaultEnabled:!1},recap:{id:"recap",label:"Recap & Previously On",description:'"Previously on..." recaps and episode summaries',icon:"\u23EA",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 19 2 12 11 5 11 19"/><polygon points="22 19 13 12 22 5 22 19"/></svg>',color:"#FFB74D",defaultEnabled:!1},sponsor:{id:"sponsor",label:"Sponsor & Ad Reads",description:"Sponsored segments, ad reads, product placements",icon:"\u{1F4E2}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',color:"#81C784",defaultEnabled:!1},gore:{id:"gore",label:"Gore & Graphic Violence",description:"Bloody scenes, body horror, graphic injuries",icon:"\u{1FA78}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',color:"#E85D5D",defaultEnabled:!1},horror:{id:"horror",label:"Horror & Jumpscares",description:"Sudden scary audio/visual triggers, screaming, tension peaks",icon:"\u{1F47B}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>',color:"#E8A84C",defaultEnabled:!1},nsfw:{id:"nsfw",label:"NSFW / Explicit Content",description:"Highly intimate or explicit scenes",icon:"\u{1F51E}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',color:"#D94FB3",defaultEnabled:!1}},qe=Object.keys(V),M={GET_SKIP_MAP:"GET_SKIP_MAP",CHECK_USAGE:"CHECK_USAGE",INCREMENT_USAGE:"INCREMENT_USAGE",LIMIT_REACHED:"LIMIT_REACHED",CONTENT_READY:"CONTENT_READY",PREFS_UPDATED:"PREFS_UPDATED",OPEN_PREMIUM:"OPEN_PREMIUM",SAVE_CUSTOM_SEGMENT:"SAVE_CUSTOM_SEGMENT",DELETE_CUSTOM_SEGMENT:"DELETE_CUSTOM_SEGMENT",GET_TIME_SAVED:"GET_TIME_SAVED",ANALYZE_WITH_AI:"ANALYZE_WITH_AI",TEST_AI_KEY:"TEST_AI_KEY",DELETE_AI_MAP:"DELETE_AI_MAP",DELETE_AI_SEGMENT:"DELETE_AI_SEGMENT",IMPORT_MAPS:"IMPORT_MAPS",EXPORT_MAPS:"EXPORT_MAPS",EXTRACT_SUBTITLES:"EXTRACT_SUBTITLES",CAPTURE_FRAMES:"CAPTURE_FRAMES",ANALYSIS_TIER_UPDATE:"ANALYSIS_TIER_UPDATE"},G={enabled:!0,filler:!0,intro:!1,outro:!1,recap:!1,sponsor:!1,gore:!1,horror:!1,nsfw:!1,skipMode:"auto",muteJumpscares:!1,theme:"dark"};var I={PREFERENCES:"skiplazier_preferences",USAGE:"skiplazier_usage",PREMIUM:"skiplazier_premium",EPISODES_WATCHED:"skiplazier_episodes",TIME_SAVED:"skiplazier_time_saved",CUSTOM_MAPS:"skiplazier_custom_maps",AI_SETTINGS:"skiplazier_ai_settings",AI_MAPS:"skiplazier_ai_maps",COLLECTION_META:"skiplazier_collection_meta",IMPORTED_MAPS:"skiplazier_imported_maps",DATA_MIGRATED:"skiplazier_data_migrated"};var v={frameInterval:5,maxFrames:24,frameWidth:480,frameHeight:270,jpegQuality:.6,blackFrameThreshold:10,sponsorBlockCategoryMap:{sponsor:"sponsor",intro:"intro",outro:"outro",selfpromo:"filler",interaction:"filler",preview:"recap",music_offtopic:"filler",filler:"filler"}},pe={netflix:[".player-timedtext span",".player-timedtext-text-container span"],amazon:[".atvwebplayersdk-captions-text",".atvwebplayersdk-captions-overlay span"],disney:['[data-testid="subtitle-text"]',".subtitle-renderer span"],crunchyroll:[".vilosTextSubtitle span"],generic:[".captions-text span",".subtitles span",".subtitle span",'[class*="caption"] span','[class*="subtitle"] span']},Pe=[{id:"youtube",label:"YouTube",hostPatterns:["youtube.com","youtu.be","m.youtube.com"],extractVideoId:g=>{let l=new URL(g);return l.hostname==="youtu.be"?l.pathname.slice(1)||null:l.searchParams.get("v")||null},videoSelectors:["#movie_player video","video.html5-main-video"],containerSelectors:["#movie_player",".html5-video-player"],scrubberSelectors:[".ytp-progress-bar",".ytp-progress-bar-container"],spaEvents:["yt-navigate-finish"],titleSelector:"h1.ytd-watch-metadata",titleSuffix:/\s*-\s*YouTube$/i},{id:"netflix",label:"Netflix",hostPatterns:["netflix.com"],extractVideoId:g=>{let l=new URL(g).pathname.match(/\/watch\/(\d+)/);return l?l[1]:null},videoSelectors:[".watch-video--player-view video",".NFPlayer video",'[data-uia="player"] video'],containerSelectors:[".watch-video--player-view",".NFPlayer",'[data-uia="player"]'],scrubberSelectors:[".scrubber-bar-container",'[data-uia="timeline"]',".nf-player-progress-bar"],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"amazon",label:"Amazon Prime Video",hostPatterns:["primevideo.com","amazon.com"],extractVideoId:g=>{let l=new URL(g),P=l.pathname.match(/\/detail\/([^/]+)/);if(P)return P[1];let x=l.searchParams.get("gti");return x||null},videoSelectors:[".webPlayerElement video",'[class*="webPlayer"] video',".atvwebplayersdk-overlays-container video"],containerSelectors:[".webPlayerElement",'[class*="webPlayer"]',".atvwebplayersdk-overlays-container"],scrubberSelectors:[".atvwebplayersdk-timeindicator-bar",'[class*="progressbar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"disney",label:"Disney+",hostPatterns:["disneyplus.com"],extractVideoId:g=>{let l=new URL(g).pathname.match(/\/video\/([^/]+)/);return l?l[1]:null},videoSelectors:['[data-testid="media-player"] video',".btm-media-player video"],containerSelectors:['[data-testid="media-player"]',".btm-media-player"],scrubberSelectors:['[data-testid="progress-bar"]','[class*="progress-bar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"crunchyroll",label:"Crunchyroll",hostPatterns:["crunchyroll.com"],extractVideoId:g=>{let l=new URL(g).pathname.match(/\/watch\/([^/]+)/);return l?l[1]:null},videoSelectors:["#vilosRoot video","#player0 video"],containerSelectors:["#vilosRoot","#player0"],scrubberSelectors:[],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"twitch",label:"Twitch",hostPatterns:["twitch.tv"],extractVideoId:g=>{let l=new URL(g).pathname.match(/\/videos\/(\d+)/);return l?l[1]:null},videoSelectors:[".video-player__container video",'[data-a-target="video-player"] video'],containerSelectors:[".video-player__container",'[data-a-target="video-player"]'],scrubberSelectors:[".seekbar-bar",'[data-a-target="player-seekbar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null}],Ce={id:"generic",label:"Unknown Site",hostPatterns:[],extractVideoId:g=>{let l=new URL(g),P=[/\/watch\/([^/?#]+)/,/\/video\/([^/?#]+)/,/\/embed\/([^/?#]+)/,/\/play\/([^/?#]+)/,/\/v\/([^/?#]+)/,/[?&]v=([^&#]+)/,/[?&]id=([^&#]+)/];for(let x of P){let j=l.href.match(x);if(j)return j[1]}return l.pathname.replace(/\//g,"_").replace(/^_|_$/g,"")||l.hostname},videoSelectors:[],containerSelectors:[],scrubberSelectors:[],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null};(function(){"use strict";function l(e){return e?String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"):""}let P={dark:{accent:"#6C63FF",accentHover:"#8C6CFF",bgCard:"rgba(20, 20, 35, 0.92)",textPrimary:"#f0f0f5",buttonBg:"#6C63FF",buttonText:"#ffffff"},github:{accent:"#238636",accentHover:"#2ea043",bgCard:"rgba(22, 27, 34, 0.94)",textPrimary:"#c9d1d9",buttonBg:"#238636",buttonText:"#ffffff"},gitea:{accent:"#608a4f",accentHover:"#71a05d",bgCard:"rgba(34, 39, 46, 0.94)",textPrimary:"#adbac7",buttonBg:"#608a4f",buttonText:"#ffffff"},youtube:{accent:"#ff0000",accentHover:"#cc0000",bgCard:"rgba(31, 31, 31, 0.94)",textPrimary:"#f1f1f1",buttonBg:"#ff0000",buttonText:"#ffffff"},netflix:{accent:"#e50914",accentHover:"#b80710",bgCard:"rgba(24, 24, 24, 0.94)",textPrimary:"#ffffff",buttonBg:"#e50914",buttonText:"#ffffff"},amazon:{accent:"#00a8e1",accentHover:"#0084b3",bgCard:"rgba(27, 37, 48, 0.94)",textPrimary:"#ffffff",buttonBg:"#00a8e1",buttonText:"#ffffff"},disney:{accent:"#0063e5",accentHover:"#004ecb",bgCard:"rgba(16, 30, 56, 0.94)",textPrimary:"#f0f4fd",buttonBg:"#0063e5",buttonText:"#ffffff"},starwars:{accent:"#ffe81f",accentHover:"#d4bf00",bgCard:"rgba(17, 17, 17, 0.95)",textPrimary:"#ffe81f",buttonBg:"#ffe81f",buttonText:"#000000"},cyberpunk:{accent:"#fcee0a",accentHover:"#00f0ff",bgCard:"rgba(25, 5, 57, 0.94)",textPrimary:"#00f0ff",buttonBg:"#fcee0a",buttonText:"#000000"},dracula:{accent:"#bd93f9",accentHover:"#ff79c6",bgCard:"rgba(40, 42, 54, 0.94)",textPrimary:"#f8f8f2",buttonBg:"#bd93f9",buttonText:"#282a36"},nord:{accent:"#88c0d0",accentHover:"#81a1c1",bgCard:"rgba(43, 52, 66, 0.94)",textPrimary:"#eceff4",buttonBg:"#88c0d0",buttonText:"#2e3440"},monokai:{accent:"#f92672",accentHover:"#a6e22e",bgCard:"rgba(39, 40, 34, 0.94)",textPrimary:"#f8f8f2",buttonBg:"#f92672",buttonText:"#ffffff"},matrix:{accent:"#00ff66",accentHover:"#00cc52",bgCard:"rgba(0, 31, 16, 0.95)",textPrimary:"#00ff66",buttonBg:"#00ff66",buttonText:"#000f08"},sunset:{accent:"#ff8b94",accentHover:"#ffaaa5",bgCard:"rgba(43, 16, 47, 0.94)",textPrimary:"#ffd3b6",buttonBg:"#ff8b94",buttonText:"#1a0c1e"}};function x(){return P[m.theme]||P.dark}function j(){let e=window.location.hostname;for(let t of Pe)if(t.hostPatterns.some(r=>e.includes(r)))return t;return Ce}function Z(e){return e.extractVideoId(window.location.href)}let c=j(),o=null,b=null,p=[],L=new Set,R=new Set,m={...G},ee=-1/0,me=.5,D=!1,F=null,te=window.location.href,T=new Set,oe=0,k=!1,Y=!1;async function re(e,t={},r=3,n=200){for(let s=0;s<=r;s++)try{if(!chrome.runtime?.id)throw new Error("Extension context invalidated (extension reloaded)");return await new Promise((a,u)=>{chrome.runtime.sendMessage({type:e,...t},f=>{chrome.runtime.lastError?u(new Error(chrome.runtime.lastError.message)):a(f)})})}catch(i){if(s===r||i.message?.includes("context invalidated"))throw i;await new Promise(a=>setTimeout(a,Math.round(n*Math.pow(1.5,s))))}}async function Me(){try{let e=await chrome.storage.local.get([I.PREFERENCES]);m={...G,...e[I.PREFERENCES]||{}}}catch(e){console.warn("[SkipLazier] Failed to load preferences from storage:",e)}}chrome.storage.onChanged.addListener((e,t)=>{t==="local"&&(e[I.PREFERENCES]&&(m={...G,...e[I.PREFERENCES].newValue||{}},B()),(e[I.AI_MAPS]||e[I.CUSTOM_MAPS])&&z())}),chrome.runtime.onMessage.addListener((e,t,r)=>{if(e?.type===M.PREFS_UPDATED&&e.preferences&&(m={...G,...e.preferences},B()),e?.type===M.EXTRACT_SUBTITLES)return(async()=>{try{let n=await Ue(),s=ze(n);r({success:n.length>0,subtitles:n,transcript:s,count:n.length})}catch(n){r({success:!1,subtitles:[],transcript:"",error:n.message})}})(),!0;if(e?.type===M.CAPTURE_FRAMES)return(async()=>{try{let n=await Oe(e.interval||v.frameInterval,e.maxFrames||v.maxFrames);r(n)}catch(n){r({success:!1,frames:[],error:n.message})}})(),!0});let q=null,U=0;async function z(){if(!b){p=[],U=0;return}q&&(clearTimeout(q),q=null);try{let e=document.title;if(c.titleSelector){let n=document.querySelector(c.titleSelector);n&&(e=n.textContent)}c.titleSuffix&&(e=e.replace(c.titleSuffix,"")),e=e.trim(),console.log(`[SkipLazier] Fetching skip map for ${c.id}:${b} ("${e}")`);let t=await re(M.GET_SKIP_MAP,{platform:c.id,videoId:b,title:e});U=0;let r=t?.skipMap||(t?.segments?t:null);r&&r.segments&&Array.isArray(r.segments)?(p=r.segments.slice().sort((n,s)=>n.startTime-s.startTime),console.log(`[SkipLazier] Loaded ${p.length} segment(s) for video ${b}`)):(p=[],console.log(`[SkipLazier] No skip map found for video ${b}`))}catch(e){p=[],U++,U<=3?(console.warn(`[SkipLazier] Failed to fetch skip map (attempt ${U}/3):`,e.message),q=setTimeout(()=>{b&&z()},1500)):console.error('[SkipLazier] Service worker is unreachable. If using Vivaldi/Brave/Chrome, ensure you loaded the extension from "dist/chrome/" (NOT the project root folder) in chrome://extensions.')}L.clear(),T.clear(),R.clear(),ee=-1/0,B()}function ne(){if(D)return;D=!0;function e(){if(!D||!o){D=!1;return}m.enabled&&K(),F=requestAnimationFrame(e)}F=requestAnimationFrame(e)}function ie(){D=!1,F!==null&&(cancelAnimationFrame(F),F=null)}function K(){if(!o||o.paused||o.seeking||Date.now()-oe<150)return;let e=o.currentTime,t=!1;for(let r=0;r<p.length;r++){let n=p[r];if(n.startTime>e+me)break;if(e>=n.startTime&&e<n.endTime){if(!m[n.category]||(m.muteJumpscares&&(n.category==="horror"||n.category==="gore")&&(t=!0),T.has(r)))continue;let s=L.has(r)||R.has(r);m.skipMode==="prompt"||s?Re(n,r):he(r,n);return}}if(m.muteJumpscares&&(t&&!k?(Y=o.muted,o.muted=!0,k=!0,console.log("[SkipLazier] Temporarily muted audio during horror/gore segment")):!t&&k&&(o.muted=Y,k=!1,console.log("[SkipLazier] Restored original audio mute state"))),_&&$!==null&&p[$]){let r=p[$];(e>=r.endTime||e<r.startTime-me)&&O()}}function he(e,t){let r=t.startTime;console.log(`[SkipLazier] Skipping segment [${t.startTime}s - ${t.endTime}s] (${t.category}: ${t.label||"Filtered content"})`),oe=Date.now(),ee=t.endTime,T.add(e),L.delete(e),R.delete(e),O(),k&&(o.muted=Y,k=!1);let n=t.endTime;for(let i=0;i<p.length;i++){if(i===e||T.has(i))continue;let a=p[i];m[a.category]&&(L.has(i)||R.has(i)||n>=a.startTime-.5&&n<a.endTime&&(console.log(`[SkipLazier] Chaining skip into close segment [${a.startTime}s - ${a.endTime}s] (${a.category})`),T.add(i),n=a.endTime))}let s=Math.round(n-r);o.currentTime=n,Ie(t,e,s,r),re(M.INCREMENT_USAGE,{duration:s,category:t.category}).catch(i=>{console.warn("[SkipLazier] Failed to send skip metrics:",i)})}function ae(){let e=document.createElement("div");return e.attachShadow({mode:"open"}),e}let w=null,W=null;function Ie(e,t,r,n){C();let s=V[e.category]||{icon:"\u23ED\uFE0F",label:e.category,color:"#888"},i=x(),a=ae();a.style.pointerEvents="none",a.shadowRoot.innerHTML=`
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
    `;let u=a.shadowRoot.querySelector(".ss-undo");u.textContent="Undo [U]",u.addEventListener("click",()=>{L.add(t),T.delete(t),o&&(o.currentTime=n),C()});let f=ge();f?(getComputedStyle(f).position==="static"&&(f.style.position="relative"),f.appendChild(a)):(a.style.position="fixed",document.body.appendChild(a)),w=a,W=setTimeout(()=>{Le()},4e3)}function Le(){if(!w)return;let e=w.shadowRoot?.querySelector(".ss-toast");e?(e.classList.add("ss-fade-out"),setTimeout(()=>{C()},300)):C()}function C(){W&&(clearTimeout(W),W=null),w&&(w.remove(),w=null)}let _=null,$=null;function Re(e,t){if(_&&$===t)return;O(),$=t;let r=V[e.category]||{icon:"\u23ED\uFE0F",label:e.category,color:"#8C6CFF"},n=Math.round(e.endTime-e.startTime),i=L.has(t)||R.has(t)?"Revisited":"Upcoming",a=x(),u=ae();u.style.pointerEvents="none",u.shadowRoot.innerHTML=`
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
    `,u.shadowRoot.querySelector(".ss-prompt-btn").addEventListener("click",()=>{he(t,e)});let d=ge();d?(getComputedStyle(d).position==="static"&&(d.style.position="relative"),d.appendChild(u)):(u.style.position="fixed",document.body.appendChild(u)),_=u}function O(){_&&(_.remove(),_=null,$=null)}document.addEventListener("keydown",e=>{let t=document.activeElement?.tagName;if(!(t==="INPUT"||t==="TEXTAREA"||document.activeElement?.isContentEditable)){if((e.key==="u"||e.key==="U")&&w){let r=w.shadowRoot?.querySelector(".ss-undo");r&&(e.preventDefault(),r.click())}if((e.shiftKey&&(e.key==="s"||e.key==="S")||e.key==="]")&&_){let r=_.shadowRoot?.querySelector(".ss-prompt-btn");r&&(e.preventDefault(),r.click())}}});function se(){if(c.videoSelectors.length>0){let n=document.querySelector(c.videoSelectors.join(", "));if(n&&n.tagName==="VIDEO")return n}let e=document.querySelectorAll("video");if(e.length===0)return null;if(e.length===1)return e[0];let t=null,r=-1;return e.forEach(n=>{let i=(n.videoWidth||n.clientWidth||0)*(n.videoHeight||n.clientHeight||0);n.paused||(i+=1e9),(n.src||n.querySelector("source"))&&(i+=1e6),i>r&&(r=i,t=n)}),t}function ge(){if(!o)return null;if(c.containerSelectors.length>0)for(let e of c.containerSelectors){let t=o.closest(e)||document.querySelector(e);if(t)return t}return o.parentElement}function be(){o&&(o.addEventListener("seeking",Ee),o.addEventListener("seeked",ve),o.addEventListener("play",Se),o.addEventListener("pause",ye),o.addEventListener("timeupdate",xe),o.addEventListener("ratechange",Te),o.addEventListener("loadedmetadata",X),o.addEventListener("durationchange",X),B())}function le(){o&&(o.removeEventListener("seeking",Ee),o.removeEventListener("seeked",ve),o.removeEventListener("play",Se),o.removeEventListener("pause",ye),o.removeEventListener("timeupdate",xe),o.removeEventListener("ratechange",Te),o.removeEventListener("loadedmetadata",X),o.removeEventListener("durationchange",X),J())}function Ee(){}function ve(){if(o&&Date.now()-oe>600){let e=o.currentTime;for(let t of Array.from(T)){let r=p[t];r&&e<r.endTime-.5&&(T.delete(t),R.add(t))}ee=-1/0,K()}}function Se(){ne()}function ye(){}function xe(){m.enabled&&o&&!o.paused&&K()}function Te(){m.enabled&&K()}function X(){B()}let y=null;function $e(){return c.scrubberSelectors.length>0?document.querySelector(c.scrubberSelectors.join(", ")):null}function ke(e){if(isNaN(e))return"00:00";let t=Math.floor(e/60),r=Math.floor(e%60);return`${String(t).padStart(2,"0")}:${String(r).padStart(2,"0")}`}function B(){if(!o||!o.duration||p.length===0){J();return}let e=$e();if(!e)return;(!y||!y.isConnected)&&(J(),y=ae(),getComputedStyle(e).position==="static"&&(e.style.position="relative"),e.appendChild(y));let t=o.duration,r=x(),n=`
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
    `;p.forEach((s,i)=>{if(!m[s.category])return;let a=V[s.category]||{icon:"\u23ED\uFE0F",label:s.category,color:"#8C6CFF"},u=Math.max(0,Math.min(100,s.startTime/t*100)),f=Math.max(0,Math.min(100,s.endTime/t*100)),d=Math.max(.4,f-u),S=`${a.icon} ${a.label} [${ke(s.startTime)} - ${ke(s.endTime)}] \u2014 ${s.label||"Filtered content"}`,h=m.theme&&m.theme!=="dark"?`linear-gradient(180deg, ${r.accent}, ${a.color})`:a.color;n+=`
        <div class="ss-marker-item"
             data-start-time="${s.startTime}"
             style="left: ${u}%; width: ${d}%; background: ${h};"
             title="${l(S)}">
        </div>
      `}),n+="</div>",y.shadowRoot.innerHTML=n,y.shadowRoot.querySelectorAll(".ss-marker-item").forEach(s=>{s.addEventListener("click",i=>{i.stopPropagation(),i.preventDefault();let a=parseFloat(s.getAttribute("data-start-time"));!isNaN(a)&&o&&(o.currentTime=a)})})}function J(){y&&(y.remove(),y=null)}let N=null,ce=!1;function Ne(){if(N)return;N=new MutationObserver(()=>{ce||(ce=!0,requestAnimationFrame(()=>{ce=!1;let t=se();t&&t!==o&&we(t)}))}),N.observe(document.documentElement,{childList:!0,subtree:!0});let e=se();e&&we(e)}async function we(e){o&&o!==e&&(le(),ie(),C()),o=e,be(),console.log("[SkipLazier] Attached to main video element");let t=Z(c);t&&t!==b&&(b=t,await z()),ne(),re(M.CONTENT_READY,{platform:c.id,videoId:b}).catch(()=>{})}let Q=null;function De(){if(c.spaEvents&&c.spaEvents.length>0)for(let r of c.spaEvents)document.addEventListener(r,()=>{H()});window.addEventListener("popstate",()=>{H()});let e=history.pushState;history.pushState=function(){e.apply(this,arguments),H()};let t=history.replaceState;history.replaceState=function(){t.apply(this,arguments),H()},c.usePollNavigation&&(Q=setInterval(()=>{window.location.href!==te&&H()},1e3))}function Fe(){Q!==null&&(clearInterval(Q),Q=null)}async function H(){if(window.location.href===te)return;te=window.location.href;let e=Z(c);if(e!==b)if(ie(),C(),O(),b=e,b){await z();let t=se();t&&(t!==o&&(le(),o=t,be()),ne())}else b=null,p=[],o=null}async function Ue(){let e=[];if(o&&o.textTracks)for(let f=0;f<o.textTracks.length;f++){let d=o.textTracks[f];if((d.kind==="subtitles"||d.kind==="captions")&&(d.mode==="disabled"&&(d.mode="hidden"),await new Promise(S=>setTimeout(S,500)),d.cues&&d.cues.length>0)){for(let S=0;S<d.cues.length;S++){let h=d.cues[S];e.push({start:Math.round(h.startTime*10)/10,end:Math.round(h.endTime*10)/10,text:h.text?.replace(/\n/g," ").trim()||""})}return console.log(`[SkipLazier] Extracted ${e.length} subtitle cues via TextTrack API`),e}}let t=c.id,r=[...pe[t]||[],...pe.generic],n=[],s=1e4,i=500,a=Date.now(),u=new Set;for(;Date.now()-a<s;){let f=o?.currentTime||0;for(let d of r)document.querySelectorAll(d).forEach(h=>{let E=h.textContent?.trim();E&&E.length>1&&!u.has(E)&&(u.add(E),n.push({start:Math.round(f*10)/10,end:Math.round((f+2)*10)/10,text:E}))});await new Promise(d=>setTimeout(d,i))}return n.length>0?console.log(`[SkipLazier] Extracted ${n.length} subtitle samples via DOM scraping`):console.log("[SkipLazier] No subtitles found via TextTrack or DOM methods"),n}function ze(e){return!e||e.length===0?"":e.map(t=>{let r=Math.floor(t.start/60),n=Math.floor(t.start%60);return`[${String(r).padStart(2,"0")}:${String(n).padStart(2,"0")}] ${t.text}`}).join(`
`)}async function Oe(e=v.frameInterval,t=v.maxFrames){if(!o)return{success:!1,frames:[],error:"No active video element"};let r=o.duration;if(!r||isNaN(r)||r<=0)return{success:!1,frames:[],error:"Video duration unavailable"};let n=document.createElement("canvas");n.width=v.frameWidth,n.height=v.frameHeight;let s=n.getContext("2d",{willReadFrequently:!0}),i=[],a=!1,u=Math.min(t,Math.floor(r/e)),f=[];for(let h=0;h<u;h++)f.push(Math.min(h*e+2,r-1));let d=o.currentTime,S=o.paused;S||o.pause();try{for(let h of f){o.currentTime=h,await new Promise(E=>{let A=()=>{o.removeEventListener("seeked",A),E()};o.addEventListener("seeked",A),setTimeout(E,2e3)}),await new Promise(E=>setTimeout(E,100));try{s.drawImage(o,0,0,v.frameWidth,v.frameHeight);let A=s.getImageData(0,0,v.frameWidth,v.frameHeight).data,Ae=0,de=Math.min(1e3,A.length/4),Ve=Math.floor(A.length/4/de);for(let ue=0;ue<de;ue++){let fe=ue*Ve*4;Ae+=(A[fe]+A[fe+1]+A[fe+2])/3}if(Ae/de<v.blackFrameThreshold){console.warn("[SkipLazier] Black frame detected (possible DRM). Aborting frame capture."),a=!0;break}let Ge=n.toDataURL("image/jpeg",v.jpegQuality).replace(/^data:image\/jpeg;base64,/,"");i.push({time:Math.round(h),data:Ge})}catch(E){if(E.name==="SecurityError"){console.warn("[SkipLazier] Canvas tainted (CORS). Aborting frame capture."),a=!0;break}console.warn(`[SkipLazier] Frame capture error at ${h}s:`,E.message)}}}finally{if(o.currentTime=d,!S)try{o.play()}catch{}}return a&&i.length===0?{success:!1,frames:[],error:"DRM-protected content detected. Frame capture unavailable."}:(console.log(`[SkipLazier] Captured ${i.length} frames (DRM: ${a})`),{success:i.length>0,frames:i,error:a?"Partial capture \u2014 some frames blocked by DRM":void 0})}async function Be(){console.log(`[SkipLazier] Content script initialized on adapter: ${c.id}`),await Me(),Ne(),De();let e=Z(c);e&&(b=e,console.log(`[SkipLazier] Detected initial video ID: ${e}`),await z())}function _e(){ie(),C(),O(),J(),k&&o&&(o.muted=Y,k=!1),o&&(le(),o=null),N&&(N.disconnect(),N=null),Fe(),console.log("[SkipLazier] Cleanup complete")}let He=setInterval(()=>{chrome.runtime?.id||(clearInterval(He),_e(),console.warn("[SkipLazier] Extension context invalidated \u2014 cleaned up"))},5e3);window.addEventListener("pagehide",_e),Be()})();})();
