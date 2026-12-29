// Makes docs/demo.html (the live bunny on the website) from the real widget, so both always look the same.
// Run `npm run site` after changing src/index.html.
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
let s = fs.readFileSync(path.join(root, "src/index.html"), "utf8");
const before = `<style>.tip,.cdemo,.demo,.app,.bang,.hint{display:none!important}body.char{place-items:end center!important}body:not(.char){place-items:start center}.w{padding-top:0}</style>
<script>window.fetch=()=>new Promise(()=>{}); try{localStorage.removeItem("nwc-last");localStorage.removeItem("nwc-mode")}catch(e){} // samples only: the website never asks for weather</script>
</head>`;
const after = `<script>
{ // talk to the page around it: it picks the sample weather, we report the view and the text
  const say=()=>parent!==self&&parent.postMessage({bunny:1,view:curModeName(),text:document.getElementById("bubEn").textContent,now:document.body.dataset.s},"*");
  const curModeName=()=>{const c=document.body.classList;return c.contains("pure")?"pure":c.contains("char")?"char":"card"};
  addEventListener("message",e=>{ if(e.source!==parent||!e.data) return; const {sample,view}=e.data;
    if([0,1,2,3,4].includes(sample)) demo(sample); if(["char","pure","card"].includes(view)) setMode(view); say(); });
  new MutationObserver(say).observe(document.body,{attributes:true,attributeFilter:["class","data-s"]});
  demo(1); say();
}
</script>
</body>`;
for (const [tag, add] of [["</head>", before], ["</body>", after]]) {
  if (s.split(tag).length !== 2) throw new Error("expected one " + tag);
  s = s.replace(tag, () => add);
}
s = s.replace(/<script type="application\/json" id="claude-artifacts-manifest">.*?<\/script>\n/, "");
fs.writeFileSync(path.join(root, "docs/demo.html"), s);
console.log("docs/demo.html written");
