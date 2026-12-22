export default `
:host{all:initial;color-scheme:light dark;--surface:#fff;--fg:#242429;--line:#e6e6eb;--soft:#f5f5f7;--accent:#0877c7;--muted:#666674}
@media(prefers-color-scheme:dark){:host(:not([data-theme=light])){--surface:#2c2c2c;--fg:#fafafa;--soft:#383838;--line:#444;--accent:#77c5ff;--muted:#b6b6c0}}
:host([data-theme=dark]){color-scheme:dark;--surface:#2c2c2c;--fg:#fafafa;--soft:#383838;--line:#444;--accent:#77c5ff;--muted:#b6b6c0}
:host([data-theme=light]){color-scheme:light;--surface:#fff;--fg:#242429;--line:#e6e6eb;--soft:#f5f5f7;--accent:#0877c7;--muted:#666674}
*{box-sizing:border-box}
aside{position:fixed;top:16px;right:16px;width:min(308px,100vw);background:var(--surface);color:var(--fg);font:12px/1.4 system-ui;border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 42px #0002,0 2px 8px #0001;overflow:hidden;max-height:calc(100dvh - 32px);display:flex;flex-direction:column}
aside.docked{top:0;right:0;left:auto!important;height:100dvh;max-height:100dvh;border-radius:0;border-top:0;border-right:0;border-bottom:0;box-shadow:-4px 0 24px #0002}
main{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
header,nav,.row,section,summary,footer{padding:5px 10px;display:flex;align-items:center;gap:5px}
header{cursor:move;touch-action:none;user-select:none;font-weight:650;padding-block:9px;gap:3px}
header span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header span,label{flex:1;min-width:0}
nav,details,footer{border-top:1px solid var(--line)}
button,input,select,textarea{font:inherit;background:var(--soft);color:inherit;border:1px solid transparent;border-radius:6px;min-width:0;padding:4px 6px}
button,summary,select{cursor:pointer}
button:hover,input:hover,select:hover{border-color:var(--muted)}
button:disabled{opacity:.45}
.active{background:#0878c9;color:white}
summary{font-weight:620;padding-block:10px}
summary:before{content:'›';color:var(--muted)}
details[open]>summary:before{transform:rotate(90deg)}
.row{padding-block:3px}
label{color:var(--muted);font-size:11px;overflow-wrap:anywhere}
.changed label,.changed button:last-child{color:var(--accent);font-weight:650}
input{width:127px;font-variant-numeric:tabular-nums}
input:invalid,[aria-invalid=true]{outline:1px solid #ed5252}
input[type=color]{width:26px;padding:1px}
input[type=range]{width:94px;accent-color:var(--accent);height:18px}
select{max-width:100%}
.fill{flex:1;width:0}
code,p,article{display:block;margin:6px 11px;overflow-wrap:anywhere}
code{font:11px/1.45 ui-monospace,monospace;color:var(--muted)}
article{padding:8px;background:var(--soft);border-radius:7px}
footer{flex-wrap:wrap}
.box{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:6px 10px;padding:6px;border:1px dashed var(--muted);border-radius:8px}
.box input{width:100%}
.box input:first-child{grid-area:1/2}
.box input:nth-child(2){grid-area:2/3}
.box input:nth-child(3){grid-area:3/2}
.box input:nth-child(4){grid-area:2/1}
.box span{grid-area:2/2;text-align:center;color:var(--muted)}
i{position:fixed;pointer-events:none;outline:2px solid #0b99ff}
i.hover{background:#499bff22;outline-color:#2895ff}
header span{pointer-events:none}
header button,nav button:not(.active),.row button{background:transparent}
nav{justify-content:space-between}
main{scrollbar-width:none}
main>p{font-weight:600;margin:10px 14px 2px}
main>code{margin:3px 14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main>section{display:inline-flex;padding:4px 2px 10px 12px;width:47%}
main>section+section{width:52%;padding:4px 10px 10px 0}
main>section button,main>section select{font-size:11px;padding:4px}
details[open]{padding-bottom:11px}
summary{padding:13px 15px;font-size:13px;justify-content:space-between;font-weight:550;color:var(--muted)}
summary:before{display:none}
summary:after{content:'+';font-size:19px;line-height:16px;font-weight:350}
details[open]>summary{color:var(--fg)}
details[open]>summary:after{content:'−';color:var(--muted)}
.more{border:0;padding:0!important}
.more>summary{font-size:11px;padding:4px 15px 0;color:var(--muted);font-weight:400}
.more>summary:after{content:'⌄';font-size:12px}
.pair,.paint,.modes,.swatches{margin:0 15px 8px}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;align-items:center}
.seg{display:flex;gap:1px;background:var(--surface);border-radius:6px;overflow:hidden}
.seg button{flex:1;display:grid;place-items:center;border-radius:0;height:30px;color:var(--fg)}
.seg button.active{background:var(--surface);border:1px solid var(--muted);border-radius:6px}
.seg button:hover{background:var(--line)}
.modes{background:var(--soft)}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linejoin:round;stroke-linecap:round}
.compact{position:relative;background:var(--soft);height:30px;border-radius:6px;gap:4px;padding:0 6px;min-width:0}
.compact:focus-within{outline:1px solid #0b99ff}
.compact label{flex:none;font-size:0;white-space:nowrap}
.compact label:before{content:attr(data-short);font-size:13px;padding:0 3px}
.compact input:not([type=color]){flex:1;width:0!important;font-size:13px;padding:0;border:0}
.compact input::-webkit-calendar-picker-indicator{display:none!important}
.compact select{position:absolute;right:0;width:18px;opacity:0}
.compact:hover select,.compact select:focus{opacity:1}
.compact button{display:none;padding:0;width:17px}
.compact.changed button,.compact:focus-within button{display:block}
.compact.changed select{right:22px}
.pair>.row:not(.compact){display:none}
.pair>.compact:focus-within+.row:not(.compact),.pair>.row:not(.compact):focus-within{display:flex;grid-column:1/-1;grid-row:2;padding:0}
.pair>.compact:has(+.row+.compact){grid-column:1;grid-row:1}.pair>.compact+.row+.compact{grid-column:2;grid-row:1}
.clip{display:flex;align-items:center;gap:8px;color:var(--fg);font-size:13px;margin:10px 15px 6px}
.clip input{width:15px;height:15px;margin:0;accent-color:#0b99ff}
.matrix{display:grid;grid-template-columns:repeat(3,1fr);background:var(--soft);border-radius:6px;padding:3px}
.matrix button{display:grid;place-items:center;padding:4px}
.matrix button:before{content:'';width:5px;height:5px;border-radius:1px;background:currentColor}
.paint .compact{height:33px}
.paint input[type=color]{width:24px;height:28px;padding:0;border:0;cursor:pointer}
.paint input[type=number]{flex:0 0 50px!important;border-left:1px solid var(--line)!important;text-align:right}
.paint span{color:var(--muted)}
.swatches{display:flex;gap:8px;flex-wrap:wrap}
.swatches button{width:23px;height:23px;border:1px solid var(--line)}
i[data-size]:after{content:attr(data-size);position:absolute;left:50%;top:calc(100% + 6px);transform:translateX(-50%);background:#0788df;color:white;font:11px system-ui;padding:2px 5px;border-radius:4px;white-space:nowrap}
[hidden]{display:none!important}
svg{pointer-events:none;stroke-width:1.85;vertical-align:middle}
header span,header button,button.tool{display:flex;align-items:center;gap:5px}
header svg,.tool svg{width:16px;height:16px}
button.tool{padding:4px}
.compact button.tool{display:none}
.compact.changed:hover button.tool,.compact.changed:focus-within button.tool{display:flex;padding:0}
.compact label:has(svg):before{display:none}
.compact label svg{margin:0 2px}
.compact>.sizing,.compact:hover>.sizing,.compact>.sizing:focus{right:2px;width:19px;height:100%;opacity:0;cursor:pointer}
.compact:has(.sizing) select:not(.sizing){right:22px}
.compact:has(.sizing).changed:is(:hover,:focus-within) select:not(.sizing){right:40px}
.compact>.sizing+svg{width:14px}
details{position:relative}
.action{position:absolute;right:36px;top:8px;padding:4px;background:transparent}
.layer-actions{position:absolute;right:36px;top:8px;display:flex;gap:2px}
.layer-actions button{padding:4px;background:transparent}
.layer-actions button.active,.action.active,.seg:not(.modes) .active,.matrix button.active{background:color-mix(in srgb,#399aff 20%,var(--surface));color:light-dark(#0074cb,#76caff);border-color:transparent}
.auto{align-items:stretch}
.modes{display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}
.matrix{grid-template-rows:repeat(3,1fr);height:96px;padding:4px}
.matrix button{width:100%;height:100%;padding:0;border:0;background:none;color:var(--muted)}
.matrix button:hover:not(.active){color:var(--fg)}
.matrix button:before{width:3px;height:3px;border-radius:50%;opacity:.7}
.matrix button:hover:not(.active):before{opacity:1}
.matrix button.active{background:none}
.matrix button.active:before{content:none}
.matrix svg{width:16px;height:16px;fill:currentColor;stroke:none}
.gaps{display:grid;gap:4px;min-width:0;grid-template-columns:minmax(0,1fr);align-content:start;min-height:96px}
.gaps>.row:not(.compact){display:none}
.gaps button{font-size:11px;height:28px}
.pads-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 30px;gap:6px;margin:0 15px 8px;align-items:center}
.pads-row>button{height:30px;width:30px;padding:0;display:grid;place-items:center}
.pads-row>button.active{background:color-mix(in srgb,#399aff 20%,var(--surface));color:light-dark(#0074cb,#76caff)}
.single{margin:0 15px 8px}
.fill-mode{margin:0 15px 8px;background:var(--soft)}
.fill-mode button{font-size:11px;height:26px}
.grad-row{display:flex;align-items:center;gap:6px;margin:0 15px 8px}
.grad-row input:not([type=color]){flex:1;width:0;height:30px}
.grad-row input[type=color]{width:30px;height:30px;padding:2px;cursor:pointer}
.guides,.spacing-overlay{position:fixed;inset:0;pointer-events:none}
.guide-target{position:fixed;outline:1px dashed #f24822}
.guide-line{position:fixed;background:#f24822}
.guide-line span{position:absolute;background:#f24822;color:#fff;font:600 10px/1.2 system-ui;padding:2px 4px;border-radius:3px;white-space:nowrap}
.guide-line span.h{left:50%;top:-18px;transform:translateX(-50%)}
.guide-line span.v{left:6px;top:50%;transform:translateY(-50%)}
.pad-box{position:fixed;background:repeating-linear-gradient(-45deg,#ff4f9a33 0 4px,#ff4f9a14 4px 8px);outline:1px solid #ff4f9a66}
.gap-box{position:fixed;background:repeating-linear-gradient(-45deg,#0b99ff33 0 4px,#0b99ff14 4px 8px);outline:1px solid #0b99ff66}
`;
