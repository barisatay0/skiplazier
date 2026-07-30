(()=>{var G={filler:{id:"filler",label:"Filler & Fluff",description:"Boring dialogues, slow pacing, scenes that don't advance the plot",icon:"\u{1F4A4}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>',color:"#8B8FE8",defaultEnabled:!0},intro:{id:"intro",label:"Intro & Opening Credits",description:"Opening credits, theme songs, title sequences",icon:"\u{1F3AC}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/><line x1="17" y1="17" x2="22" y2="17"/></svg>',color:"#4FC3F7",defaultEnabled:!1},outro:{id:"outro",label:"Outro & End Credits",description:"End credits, post-credit scenes, closing sequences",icon:"\u{1F51A}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="9" y1="2" x2="9" y2="22"/><line x1="15" y1="2" x2="15" y2="22"/></svg>',color:"#78909C",defaultEnabled:!1},recap:{id:"recap",label:"Recap & Previously On",description:'"Previously on..." recaps and episode summaries',icon:"\u23EA",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 19 2 12 11 5 11 19"/><polygon points="22 19 13 12 22 5 22 19"/></svg>',color:"#FFB74D",defaultEnabled:!1},sponsor:{id:"sponsor",label:"Sponsor & Ad Reads",description:"Sponsored segments, ad reads, product placements",icon:"\u{1F4E2}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',color:"#81C784",defaultEnabled:!1},gore:{id:"gore",label:"Gore & Graphic Violence",description:"Bloody scenes, body horror, graphic injuries",icon:"\u{1FA78}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',color:"#E85D5D",defaultEnabled:!1},horror:{id:"horror",label:"Horror & Jumpscares",description:"Sudden scary audio/visual triggers, screaming, tension peaks",icon:"\u{1F47B}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>',color:"#E8A84C",defaultEnabled:!1},nsfw:{id:"nsfw",label:"NSFW / Explicit Content",description:"Highly intimate or explicit scenes",icon:"\u{1F51E}",svg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',color:"#D94FB3",defaultEnabled:!1}},Ke=Object.keys(G),I={GET_SKIP_MAP:"GET_SKIP_MAP",CHECK_USAGE:"CHECK_USAGE",INCREMENT_USAGE:"INCREMENT_USAGE",LIMIT_REACHED:"LIMIT_REACHED",CONTENT_READY:"CONTENT_READY",PREFS_UPDATED:"PREFS_UPDATED",OPEN_PREMIUM:"OPEN_PREMIUM",SAVE_CUSTOM_SEGMENT:"SAVE_CUSTOM_SEGMENT",DELETE_CUSTOM_SEGMENT:"DELETE_CUSTOM_SEGMENT",GET_TIME_SAVED:"GET_TIME_SAVED",ANALYZE_WITH_AI:"ANALYZE_WITH_AI",TEST_AI_KEY:"TEST_AI_KEY",DELETE_AI_MAP:"DELETE_AI_MAP",DELETE_AI_SEGMENT:"DELETE_AI_SEGMENT",IMPORT_MAPS:"IMPORT_MAPS",EXPORT_MAPS:"EXPORT_MAPS",EXTRACT_SUBTITLES:"EXTRACT_SUBTITLES",CAPTURE_FRAMES:"CAPTURE_FRAMES",ANALYSIS_TIER_UPDATE:"ANALYSIS_TIER_UPDATE"},q={enabled:!0,filler:!0,intro:!1,outro:!1,recap:!1,sponsor:!1,gore:!1,horror:!1,nsfw:!1,skipMode:"auto",muteJumpscares:!1,showTimelineMarkers:!0,showOverlayUI:!0,theme:"dark"};var R={PREFERENCES:"skiplazier_preferences",USAGE:"skiplazier_usage",PREMIUM:"skiplazier_premium",EPISODES_WATCHED:"skiplazier_episodes",TIME_SAVED:"skiplazier_time_saved",CUSTOM_MAPS:"skiplazier_custom_maps",AI_SETTINGS:"skiplazier_ai_settings",AI_MAPS:"skiplazier_ai_maps",COLLECTION_META:"skiplazier_collection_meta",IMPORTED_MAPS:"skiplazier_imported_maps",DATA_MIGRATED:"skiplazier_data_migrated"};var E={frameInterval:5,maxFrames:24,frameWidth:480,frameHeight:270,jpegQuality:.6,blackFrameThreshold:10,sponsorBlockCategoryMap:{sponsor:"sponsor",intro:"intro",outro:"outro",selfpromo:"filler",interaction:"filler",preview:"recap",music_offtopic:"filler",filler:"filler"}},me={netflix:[".player-timedtext span",".player-timedtext-text-container span"],amazon:[".atvwebplayersdk-captions-text",".atvwebplayersdk-captions-overlay span"],disney:['[data-testid="subtitle-text"]',".subtitle-renderer span"],crunchyroll:[".vilosTextSubtitle span"],generic:[".captions-text span",".subtitles span",".subtitle span",'[class*="caption"] span','[class*="subtitle"] span']},Me=[{id:"youtube",label:"YouTube",hostPatterns:["youtube.com","youtu.be","m.youtube.com"],extractVideoId:b=>{let l=new URL(b);return l.hostname==="youtu.be"?l.pathname.slice(1)||null:l.searchParams.get("v")||null},videoSelectors:["#movie_player video","video.html5-main-video"],containerSelectors:["#movie_player",".html5-video-player"],scrubberSelectors:[".ytp-progress-bar",".ytp-progress-bar-container"],spaEvents:["yt-navigate-finish"],titleSelector:"h1.ytd-watch-metadata",titleSuffix:/\s*-\s*YouTube$/i},{id:"netflix",label:"Netflix",hostPatterns:["netflix.com"],extractVideoId:b=>{let l=new URL(b).pathname.match(/\/watch\/(\d+)/);return l?l[1]:null},videoSelectors:[".watch-video--player-view video",".NFPlayer video",'[data-uia="player"] video'],containerSelectors:[".watch-video--player-view",".NFPlayer",'[data-uia="player"]'],scrubberSelectors:[".scrubber-bar-container",'[data-uia="timeline"]',".nf-player-progress-bar"],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"amazon",label:"Amazon Prime Video",hostPatterns:["primevideo.com","amazon.com"],extractVideoId:b=>{let l=new URL(b),M=l.pathname.match(/\/detail\/([^/]+)/);if(M)return M[1];let x=l.searchParams.get("gti");return x||null},videoSelectors:[".webPlayerElement video",'[class*="webPlayer"] video',".atvwebplayersdk-overlays-container video"],containerSelectors:[".webPlayerElement",'[class*="webPlayer"]',".atvwebplayersdk-overlays-container"],scrubberSelectors:[".atvwebplayersdk-timeindicator-bar",'[class*="progressbar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"disney",label:"Disney+",hostPatterns:["disneyplus.com"],extractVideoId:b=>{let l=new URL(b).pathname.match(/\/video\/([^/]+)/);return l?l[1]:null},videoSelectors:['[data-testid="media-player"] video',".btm-media-player video"],containerSelectors:['[data-testid="media-player"]',".btm-media-player"],scrubberSelectors:['[data-testid="progress-bar"]','[class*="progress-bar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"crunchyroll",label:"Crunchyroll",hostPatterns:["crunchyroll.com"],extractVideoId:b=>{let l=new URL(b).pathname.match(/\/watch\/([^/]+)/);return l?l[1]:null},videoSelectors:["#vilosRoot video","#player0 video"],containerSelectors:["#vilosRoot","#player0"],scrubberSelectors:[],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null},{id:"twitch",label:"Twitch",hostPatterns:["twitch.tv"],extractVideoId:b=>{let l=new URL(b).pathname.match(/\/videos\/(\d+)/);return l?l[1]:null},videoSelectors:[".video-player__container video",'[data-a-target="video-player"] video'],containerSelectors:[".video-player__container",'[data-a-target="video-player"]'],scrubberSelectors:[".seekbar-bar",'[data-a-target="player-seekbar"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null}],Ce={id:"generic",label:"Web Player",hostPatterns:[],extractVideoId:b=>{try{let l=new URL(b),M=[/\/watch\/([^/?#]+)/,/\/video\/([^/?#]+)/,/\/embed\/([^/?#]+)/,/\/e\/([^/?#]+)/,/\/f\/([^/?#]+)/,/\/d\/([^/?#]+)/,/\/play\/([^/?#]+)/,/\/v\/([^/?#]+)/,/[?&]v=([^&#]+)/,/[?&]id=([^&#]+)/,/[?&]file=([^&#]+)/,/[?&]url=([^&#]+)/];for(let Z of M){let T=l.href.match(Z);if(T&&T[1]&&T[1].length>2)return T[1]}let x=l.pathname.replace(/\//g,"_").replace(/^_|_$/g,"");return x?`${l.hostname}_${x}`:l.hostname}catch{return"generic_video"}},videoSelectors:["video",'[class*="player"] video','[id*="player"] video',".jw-video",".vjs-tech",".plyr__video-wrapper video"],containerSelectors:['[class*="player-container"]','[class*="player_container"]','[class*="video-container"]','[class*="video_container"]','[id*="player"]',".jwplayer",".video-js",".plyr",".clappr"],scrubberSelectors:[".jw-progress",".vjs-progress-control",".plyr__progress",".clappr-seekbar",'[class*="progress-bar"]','[class*="progressbar"]','[class*="seekbar"]','[class*="scrubber"]','[class*="timeline"]','input[type="range"]'],spaEvents:[],usePollNavigation:!0,titleSelector:null,titleSuffix:null};(function(){"use strict";function l(e){return e?String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"):""}let M={dark:{accent:"#6C63FF",accentHover:"#8C6CFF",bgCard:"rgba(20, 20, 35, 0.92)",textPrimary:"#f0f0f5",buttonBg:"#6C63FF",buttonText:"#ffffff"},github:{accent:"#238636",accentHover:"#2ea043",bgCard:"rgba(22, 27, 34, 0.94)",textPrimary:"#c9d1d9",buttonBg:"#238636",buttonText:"#ffffff"},gitea:{accent:"#608a4f",accentHover:"#71a05d",bgCard:"rgba(34, 39, 46, 0.94)",textPrimary:"#adbac7",buttonBg:"#608a4f",buttonText:"#ffffff"},youtube:{accent:"#ff0000",accentHover:"#cc0000",bgCard:"rgba(31, 31, 31, 0.94)",textPrimary:"#f1f1f1",buttonBg:"#ff0000",buttonText:"#ffffff"},netflix:{accent:"#e50914",accentHover:"#b80710",bgCard:"rgba(24, 24, 24, 0.94)",textPrimary:"#ffffff",buttonBg:"#e50914",buttonText:"#ffffff"},amazon:{accent:"#00a8e1",accentHover:"#0084b3",bgCard:"rgba(27, 37, 48, 0.94)",textPrimary:"#ffffff",buttonBg:"#00a8e1",buttonText:"#ffffff"},disney:{accent:"#0063e5",accentHover:"#004ecb",bgCard:"rgba(16, 30, 56, 0.94)",textPrimary:"#f0f4fd",buttonBg:"#0063e5",buttonText:"#ffffff"},starwars:{accent:"#ffe81f",accentHover:"#d4bf00",bgCard:"rgba(17, 17, 17, 0.95)",textPrimary:"#ffe81f",buttonBg:"#ffe81f",buttonText:"#000000"},cyberpunk:{accent:"#fcee0a",accentHover:"#00f0ff",bgCard:"rgba(25, 5, 57, 0.94)",textPrimary:"#00f0ff",buttonBg:"#fcee0a",buttonText:"#000000"},dracula:{accent:"#bd93f9",accentHover:"#ff79c6",bgCard:"rgba(40, 42, 54, 0.94)",textPrimary:"#f8f8f2",buttonBg:"#bd93f9",buttonText:"#282a36"},nord:{accent:"#88c0d0",accentHover:"#81a1c1",bgCard:"rgba(43, 52, 66, 0.94)",textPrimary:"#eceff4",buttonBg:"#88c0d0",buttonText:"#2e3440"},monokai:{accent:"#f92672",accentHover:"#a6e22e",bgCard:"rgba(39, 40, 34, 0.94)",textPrimary:"#f8f8f2",buttonBg:"#f92672",buttonText:"#ffffff"},matrix:{accent:"#00ff66",accentHover:"#00cc52",bgCard:"rgba(0, 31, 16, 0.95)",textPrimary:"#00ff66",buttonBg:"#00ff66",buttonText:"#000f08"},sunset:{accent:"#ff8b94",accentHover:"#ffaaa5",bgCard:"rgba(43, 16, 47, 0.94)",textPrimary:"#ffd3b6",buttonBg:"#ff8b94",buttonText:"#1a0c1e"}};function x(){return M[m.theme]||M.dark}function Z(){let e=window.location.hostname;for(let t of Me)if(t.hostPatterns.some(r=>e.includes(r)))return t;return Ce}function T(e){return e.extractVideoId(window.location.href)}let u=Z(),o=null,y=null,h=[],L=new Set,N=new Set,m={...q},ee=-1/0,he=.5,F=!1,O=null,te=window.location.href,k=new Set,oe=0,w=!1,Y=!1;async function re(e,t={},r=3,n=200){for(let s=0;s<=r;s++)try{if(!chrome.runtime?.id)throw new Error("Extension context invalidated (extension reloaded)");return await new Promise((a,d)=>{chrome.runtime.sendMessage({type:e,...t},p=>{chrome.runtime.lastError?d(new Error(chrome.runtime.lastError.message)):a(p)})})}catch(i){if(s===r||i.message?.includes("context invalidated"))throw i;await new Promise(a=>setTimeout(a,Math.round(n*Math.pow(1.5,s))))}}async function Ie(){try{let e=await chrome.storage.local.get([R.PREFERENCES]);m={...q,...e[R.PREFERENCES]||{}}}catch(e){console.warn("[SkipLazier] Failed to load preferences from storage:",e)}}chrome.storage.onChanged.addListener((e,t)=>{t==="local"&&(e[R.PREFERENCES]&&(m={...q,...e[R.PREFERENCES].newValue||{}},H()),(e[R.AI_MAPS]||e[R.CUSTOM_MAPS])&&z())}),chrome.runtime.onMessage.addListener((e,t,r)=>{if(e?.type===I.PREFS_UPDATED&&e.preferences&&(m={...q,...e.preferences},H()),e?.type===I.EXTRACT_SUBTITLES)return(async()=>{try{let n=await Ue(),s=ze(n);r({success:n.length>0,subtitles:n,transcript:s,count:n.length})}catch(n){r({success:!1,subtitles:[],transcript:"",error:n.message})}})(),!0;if(e?.type===I.CAPTURE_FRAMES)return(async()=>{try{let n=await Be(e.interval||E.frameInterval,e.maxFrames||E.maxFrames);r(n)}catch(n){r({success:!1,frames:[],error:n.message})}})(),!0});let K=null,U=0;async function z(){if(!y){h=[],U=0;return}K&&(clearTimeout(K),K=null);try{let e=document.title;if(u.titleSelector){let n=document.querySelector(u.titleSelector);n&&(e=n.textContent)}if(!e||e.length<3||e==="Embedded Video"||e.includes("player")||e.includes("embed")){let n=document.querySelector('meta[property="og:title"]')?.content,s=document.querySelector("h1")?.textContent;e=n||s||e||window.location.hostname}u.titleSuffix&&(e=e.replace(u.titleSuffix,"")),e=(e||"").trim(),console.log(`[SkipLazier] Fetching skip map for ${u.id}:${y} ("${e}")`);let t=await re(I.GET_SKIP_MAP,{platform:u.id,videoId:y,title:e});U=0;let r=t?.skipMap||(t?.segments?t:null);r&&r.segments&&Array.isArray(r.segments)?(h=r.segments.slice().sort((n,s)=>n.startTime-s.startTime),console.log(`[SkipLazier] Loaded ${h.length} segment(s) for video ${y}`)):(h=[],console.log(`[SkipLazier] No skip map found for video ${y}`))}catch(e){h=[],U++,U<=3?(console.warn(`[SkipLazier] Failed to fetch skip map (attempt ${U}/3):`,e.message),K=setTimeout(()=>{y&&z()},1500)):console.error('[SkipLazier] Service worker is unreachable. If using Vivaldi/Brave/Chrome, ensure you loaded the extension from "dist/chrome/" (NOT the project root folder) in chrome://extensions.')}L.clear(),k.clear(),N.clear(),ee=-1/0,H()}function ne(){if(F)return;F=!0;function e(){if(!F||!o){F=!1;return}m.enabled&&W(),O=requestAnimationFrame(e)}O=requestAnimationFrame(e)}function ie(){F=!1,O!==null&&(cancelAnimationFrame(O),O=null)}function W(){if(!o||o.paused||o.seeking||Date.now()-oe<150)return;let e=o.currentTime,t=!1;for(let r=0;r<h.length;r++){let n=h[r];if(n.startTime>e+he)break;if(e>=n.startTime&&e<n.endTime){if(!m[n.category]||(m.muteJumpscares&&(n.category==="horror"||n.category==="gore")&&(t=!0),k.has(r)))continue;let s=L.has(r)||N.has(r);m.skipMode==="prompt"||s?Ne(n,r):ge(r,n);return}}if(m.muteJumpscares&&(t&&!w?(Y=o.muted,o.muted=!0,w=!0,console.log("[SkipLazier] Temporarily muted audio during horror/gore segment")):!t&&w&&(o.muted=Y,w=!1,console.log("[SkipLazier] Restored original audio mute state"))),A&&$!==null&&h[$]){let r=h[$];(e>=r.endTime||e<r.startTime-he)&&B()}}function ge(e,t){let r=t.startTime;console.log(`[SkipLazier] Skipping segment [${t.startTime}s - ${t.endTime}s] (${t.category}: ${t.label||"Filtered content"})`),oe=Date.now(),ee=t.endTime,k.add(e),L.delete(e),N.delete(e),B(),w&&(o.muted=Y,w=!1);let n=t.endTime;for(let i=0;i<h.length;i++){if(i===e||k.has(i))continue;let a=h[i];m[a.category]&&(L.has(i)||N.has(i)||n>=a.startTime-.5&&n<a.endTime&&(console.log(`[SkipLazier] Chaining skip into close segment [${a.startTime}s - ${a.endTime}s] (${a.category})`),k.add(i),n=a.endTime))}let s=Math.round(n-r);o.currentTime=n,Re(t,e,s,r),re(I.INCREMENT_USAGE,{duration:s,category:t.category}).catch(i=>{console.warn("[SkipLazier] Failed to send skip metrics:",i)})}function ae(){let e=document.createElement("div");return e.attachShadow({mode:"open"}),e}let _=null,X=null;function Re(e,t,r,n){if(m.showOverlayUI===!1)return;C();let s=G[e.category]||{icon:"\u23ED\uFE0F",label:e.category,color:"#888"},i=x(),a=ae();a.style.pointerEvents="none",a.shadowRoot.innerHTML=`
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
    `;let d=a.shadowRoot.querySelector(".ss-undo");d.textContent="Undo [U]",d.addEventListener("click",()=>{L.add(t),k.delete(t),o&&(o.currentTime=n),C()});let p=le();p?(getComputedStyle(p).position==="static"&&(p.style.position="relative"),p.appendChild(a)):(a.style.position="fixed",document.body.appendChild(a)),_=a,X=setTimeout(()=>{Le()},4e3)}function Le(){if(!_)return;let e=_.shadowRoot?.querySelector(".ss-toast");e?(e.classList.add("ss-fade-out"),setTimeout(()=>{C()},300)):C()}function C(){X&&(clearTimeout(X),X=null),_&&(_.remove(),_=null)}let A=null,$=null;function Ne(e,t){if(m.showOverlayUI===!1||A&&$===t)return;B(),$=t;let r=G[e.category]||{icon:"\u23ED\uFE0F",label:e.category,color:"#8C6CFF"},n=Math.round(e.endTime-e.startTime),i=L.has(t)||N.has(t)?"Revisited":"Upcoming",a=x(),d=ae();d.style.pointerEvents="none",d.shadowRoot.innerHTML=`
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
    `,d.shadowRoot.querySelector(".ss-prompt-btn").addEventListener("click",()=>{ge(t,e)});let f=le();f?(getComputedStyle(f).position==="static"&&(f.style.position="relative"),f.appendChild(d)):(d.style.position="fixed",document.body.appendChild(d)),A=d}function B(){A&&(A.remove(),A=null,$=null)}document.addEventListener("keydown",e=>{let t=document.activeElement?.tagName;if(!(t==="INPUT"||t==="TEXTAREA"||document.activeElement?.isContentEditable)){if((e.key==="u"||e.key==="U")&&_){let r=_.shadowRoot?.querySelector(".ss-undo");r&&(e.preventDefault(),r.click())}if((e.shiftKey&&(e.key==="s"||e.key==="S")||e.key==="]")&&A){let r=A.shadowRoot?.querySelector(".ss-prompt-btn");r&&(e.preventDefault(),r.click())}}});function be(e,t=document){let r=[];try{t.querySelectorAll&&(r=Array.from(t.querySelectorAll(e)));let n=t.querySelectorAll?t.querySelectorAll("*"):[];for(let s=0;s<n.length;s++)n[s].shadowRoot&&(r=r.concat(be(e,n[s].shadowRoot)))}catch{}return r}function se(){if(u.videoSelectors.length>0)for(let n of u.videoSelectors){let s=document.querySelector(n);if(s&&s.tagName==="VIDEO")return s}let e=be("video");if(e.length===0)return null;if(e.length===1)return e[0];let t=null,r=-1;return e.forEach(n=>{let i=(n.videoWidth||n.clientWidth||0)*(n.videoHeight||n.clientHeight||0);n.paused||(i+=1e9),(n.src||n.querySelector("source")||n.srcObject)&&(i+=1e6),i>r&&(r=i,t=n)}),t}function le(){if(!o)return null;if(u.containerSelectors.length>0)for(let e of u.containerSelectors){let t=o.closest(e)||document.querySelector(e);if(t)return t}return o.parentElement}function ye(){o&&(o.addEventListener("seeking",ve),o.addEventListener("seeked",Ee),o.addEventListener("play",Se),o.addEventListener("pause",xe),o.addEventListener("timeupdate",Te),o.addEventListener("ratechange",ke),o.addEventListener("loadedmetadata",J),o.addEventListener("durationchange",J),H())}function ce(){o&&(o.removeEventListener("seeking",ve),o.removeEventListener("seeked",Ee),o.removeEventListener("play",Se),o.removeEventListener("pause",xe),o.removeEventListener("timeupdate",Te),o.removeEventListener("ratechange",ke),o.removeEventListener("loadedmetadata",J),o.removeEventListener("durationchange",J),j())}function ve(){}function Ee(){if(o&&Date.now()-oe>600){let e=o.currentTime;for(let t of Array.from(k)){let r=h[t];r&&e<r.endTime-.5&&(k.delete(t),N.add(t))}ee=-1/0,W()}}function Se(){ne()}function xe(){}function Te(){m.enabled&&o&&!o.paused&&W()}function ke(){m.enabled&&W()}function J(){H()}let c=null;function $e(){return u.scrubberSelectors.length>0?document.querySelector(u.scrubberSelectors.join(", ")):null}function we(e){if(isNaN(e))return"00:00";let t=Math.floor(e/60),r=Math.floor(e%60);return`${String(t).padStart(2,"0")}:${String(r).padStart(2,"0")}`}function H(){if(m.showTimelineMarkers===!1||!o||!o.duration||h.length===0){j();return}let e=$e(),t=!1;if(e||(e=le(),t=!0),!e){j();return}(!c||!c.isConnected)&&(j(),c=ae(),getComputedStyle(e).position==="static"&&(e.style.position="relative"),e.appendChild(c)),c.style.position="absolute",c.style.pointerEvents="none",t?(c.style.bottom="0px",c.style.left="0px",c.style.right="0px",c.style.height="8px",c.style.top="auto",c.style.width="100%",c.style.zIndex="99999"):(c.style.top="0px",c.style.left="0px",c.style.right="0px",c.style.bottom="0px",c.style.width="100%",c.style.height="100%",c.style.zIndex="9999");let r=o.duration,n=x(),s=`
      <style>
        :host {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 9999;
          display: block;
        }

        .ss-markers-track {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
        }

        .ss-marker-item {
          position: absolute;
          top: 0;
          bottom: 0;
          height: 100%;
          min-height: 6px;
          pointer-events: auto;
          cursor: pointer;
          border-radius: 2px;
          opacity: 0.95;
          box-shadow: 0 0 6px rgba(0, 0, 0, 0.7);
          transition: transform 0.15s ease, opacity 0.15s ease, filter 0.15s ease;
        }

        .ss-marker-item:hover {
          opacity: 1;
          transform: scaleY(1.5);
          filter: brightness(1.3);
          box-shadow: 0 0 10px ${n.accent}, 0 0 4px #ffffff;
          z-index: 10000;
        }
      </style>
      <div class="ss-markers-track">
    `;h.forEach(i=>{if(!m[i.category])return;let a=G[i.category]||{icon:"\u23ED\uFE0F",label:i.category,color:"#8C6CFF"},d=Math.max(0,Math.min(100,i.startTime/r*100)),p=Math.max(0,Math.min(100,i.endTime/r*100)),f=Math.max(.5,p-d),S=`${a.icon} ${a.label} [${we(i.startTime)} - ${we(i.endTime)}] \u2014 ${i.label||"Filtered content"}`,g=a.color||n.accent;s+=`
        <div class="ss-marker-item"
             data-start-time="${i.startTime}"
             style="left: ${d}%; width: ${f}%; background: ${g}; border-left: 2px solid #ffffff; border-right: 2px solid #ffffff;"
             title="${l(S)}">
        </div>
      `}),s+="</div>",c.shadowRoot.innerHTML=s,c.shadowRoot.querySelectorAll(".ss-marker-item").forEach(i=>{i.addEventListener("click",a=>{a.stopPropagation(),a.preventDefault();let d=parseFloat(i.getAttribute("data-start-time"));!isNaN(d)&&o&&(o.currentTime=d)})})}function j(){c&&(c.remove(),c=null)}let D=null,de=!1;function De(){if(D)return;D=new MutationObserver(()=>{de||(de=!0,requestAnimationFrame(()=>{de=!1;let t=se();t&&t!==o&&_e(t)}))}),D.observe(document.documentElement,{childList:!0,subtree:!0});let e=se();e&&_e(e)}async function _e(e){o&&o!==e&&(ce(),ie(),C()),o=e,ye(),console.log("[SkipLazier] Attached to main video element");let t=T(u);t&&t!==y&&(y=t,await z()),ne(),re(I.CONTENT_READY,{platform:u.id,videoId:y}).catch(()=>{})}let Q=null;function Fe(){if(u.spaEvents&&u.spaEvents.length>0)for(let r of u.spaEvents)document.addEventListener(r,()=>{V()});window.addEventListener("popstate",()=>{V()});let e=history.pushState;history.pushState=function(){e.apply(this,arguments),V()};let t=history.replaceState;history.replaceState=function(){t.apply(this,arguments),V()},u.usePollNavigation&&(Q=setInterval(()=>{window.location.href!==te&&V()},1e3))}function Oe(){Q!==null&&(clearInterval(Q),Q=null)}async function V(){if(window.location.href===te)return;te=window.location.href;let e=T(u);if(e!==y)if(ie(),C(),B(),y=e,y){await z();let t=se();t&&(t!==o&&(ce(),o=t,ye()),ne())}else y=null,h=[],o=null}async function Ue(){let e=[];if(o&&o.textTracks)for(let p=0;p<o.textTracks.length;p++){let f=o.textTracks[p];if((f.kind==="subtitles"||f.kind==="captions")&&(f.mode==="disabled"&&(f.mode="hidden"),await new Promise(S=>setTimeout(S,500)),f.cues&&f.cues.length>0)){for(let S=0;S<f.cues.length;S++){let g=f.cues[S];e.push({start:Math.round(g.startTime*10)/10,end:Math.round(g.endTime*10)/10,text:g.text?.replace(/\n/g," ").trim()||""})}return console.log(`[SkipLazier] Extracted ${e.length} subtitle cues via TextTrack API`),e}}let t=u.id,r=[...me[t]||[],...me.generic],n=[],s=1e4,i=500,a=Date.now(),d=new Set;for(;Date.now()-a<s;){let p=o?.currentTime||0;for(let f of r)document.querySelectorAll(f).forEach(g=>{let v=g.textContent?.trim();v&&v.length>1&&!d.has(v)&&(d.add(v),n.push({start:Math.round(p*10)/10,end:Math.round((p+2)*10)/10,text:v}))});await new Promise(f=>setTimeout(f,i))}return n.length>0?console.log(`[SkipLazier] Extracted ${n.length} subtitle samples via DOM scraping`):console.log("[SkipLazier] No subtitles found via TextTrack or DOM methods"),n}function ze(e){return!e||e.length===0?"":e.map(t=>{let r=Math.floor(t.start/60),n=Math.floor(t.start%60);return`[${String(r).padStart(2,"0")}:${String(n).padStart(2,"0")}] ${t.text}`}).join(`
`)}async function Be(e=E.frameInterval,t=E.maxFrames){if(!o)return{success:!1,frames:[],error:"No active video element"};let r=o.duration;if(!r||isNaN(r)||r<=0)return{success:!1,frames:[],error:"Video duration unavailable"};let n=document.createElement("canvas");n.width=E.frameWidth,n.height=E.frameHeight;let s=n.getContext("2d",{willReadFrequently:!0}),i=[],a=!1,d=Math.min(t,Math.floor(r/e)),p=[];for(let g=0;g<d;g++)p.push(Math.min(g*e+2,r-1));let f=o.currentTime,S=o.paused;S||o.pause();try{for(let g of p){o.currentTime=g,await new Promise(v=>{let P=()=>{o.removeEventListener("seeked",P),v()};o.addEventListener("seeked",P),setTimeout(v,2e3)}),await new Promise(v=>setTimeout(v,100));try{s.drawImage(o,0,0,E.frameWidth,E.frameHeight);let P=s.getImageData(0,0,E.frameWidth,E.frameHeight).data,Pe=0,ue=Math.min(1e3,P.length/4),Ve=Math.floor(P.length/4/ue);for(let fe=0;fe<ue;fe++){let pe=fe*Ve*4;Pe+=(P[pe]+P[pe+1]+P[pe+2])/3}if(Pe/ue<E.blackFrameThreshold){console.warn("[SkipLazier] Black frame detected (possible DRM). Aborting frame capture."),a=!0;break}let Ge=n.toDataURL("image/jpeg",E.jpegQuality).replace(/^data:image\/jpeg;base64,/,"");i.push({time:Math.round(g),data:Ge})}catch(v){if(v.name==="SecurityError"){console.warn("[SkipLazier] Canvas tainted (CORS). Aborting frame capture."),a=!0;break}console.warn(`[SkipLazier] Frame capture error at ${g}s:`,v.message)}}}finally{if(o.currentTime=f,!S)try{o.play()}catch{}}return a&&i.length===0?{success:!1,frames:[],error:"DRM-protected content detected. Frame capture unavailable."}:(console.log(`[SkipLazier] Captured ${i.length} frames (DRM: ${a})`),{success:i.length>0,frames:i,error:a?"Partial capture \u2014 some frames blocked by DRM":void 0})}async function He(){console.log(`[SkipLazier] Content script initialized on adapter: ${u.id}`),await Ie(),De(),Fe();let e=T(u);e&&(y=e,console.log(`[SkipLazier] Detected initial video ID: ${e}`),await z())}function Ae(){ie(),C(),B(),j(),w&&o&&(o.muted=Y,w=!1),o&&(ce(),o=null),D&&(D.disconnect(),D=null),Oe(),console.log("[SkipLazier] Cleanup complete")}let je=setInterval(()=>{chrome.runtime?.id||(clearInterval(je),Ae(),console.warn("[SkipLazier] Extension context invalidated \u2014 cleaned up"))},5e3);window.addEventListener("pagehide",Ae),He()})();})();
