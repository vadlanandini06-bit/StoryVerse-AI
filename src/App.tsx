import { useEffect, useRef, useState } from "react";
import {
  Sparkles, BookOpen, Plus, Download, Copy, Save, ArrowLeft,
  Film, Globe, Library, Home, Check, LoaderCircle, Languages,
  Heart, Clapperboard, Trash2, Play, Image as ImageIcon
} from "lucide-react";

type Scene = {
  sceneNumber: number;
  title: string;
  description: string;
  dialogue: string;
  imagePrompt: string;
  imageData?: string;
};
type StoryVersion = {
  language: string;
  title: string;
  story: string;
  scenes: Scene[];
};
type SavedStory = {
  id: string;
  genre: string;
  savedAt: string;
  versions: StoryVersion[];
};
type Page = "home" | "create" | "result" | "library";

const LANGUAGES = ["English","Telugu","Hindi","Tamil","Kannada","Malayalam","Bengali","Marathi","Spanish","French","German","Japanese","Chinese","Arabic"];
const GENRES = ["Fantasy","Adventure","Romance","Friendship","Mystery","Thriller","Science Fiction","Horror","Family","Motivational","Fairy Tale","Comedy"];

const css = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700;800&display=swap');
*{box-sizing:border-box} body{margin:0;background:#fffaf7;font-family:'DM Sans',sans-serif;color:#493d54}
button,input,textarea,select{font:inherit}button{cursor:pointer}
.app{min-height:100vh;background:linear-gradient(135deg,#fffaf7,#fbf7ff 55%,#fff5f1)}
nav{height:74px;padding:0 5%;display:flex;align-items:center;justify-content:space-between;background:#ffffffed;border-bottom:1px solid #f0e8f2;position:sticky;top:0;z-index:5;backdrop-filter:blur(12px)}
.brand{border:0;background:none;color:#755a98;font-weight:800;font-size:21px;display:flex;align-items:center;gap:10px}
.brand-icon{width:39px;height:39px;border-radius:14px;background:linear-gradient(135deg,#a78bce,#e7a6ad);color:white;display:grid;place-items:center}
.navlinks{display:flex;gap:7px}.navbtn{border:0;background:transparent;color:#786b80;padding:10px 13px;border-radius:11px;font-weight:700;display:flex;align-items:center;gap:7px}.navbtn.active,.navbtn:hover{background:#f2eafa;color:#8063a5}
main{max-width:1100px;margin:auto;padding:48px 22px 75px}.hero{text-align:center;padding:45px 0 55px}.pill{display:inline-flex;gap:8px;align-items:center;background:#f1eafa;color:#8667a9;border:1px solid #e9ddf2;padding:9px 16px;border-radius:30px;font-size:12px;font-weight:800}
.hero h1{font:800 clamp(40px,7vw,70px)/1.12 'Playfair Display',serif;color:#51415e;max-width:850px;margin:22px auto 16px}.hero h1 span{color:#a17fbd}.hero p{color:#817587;font-size:16px;line-height:1.8;max-width:650px;margin:0 auto 25px}
.primary{border:0;border-radius:13px;background:linear-gradient(110deg,#9274b7,#c18cac);color:white;padding:13px 21px;font-weight:800;box-shadow:0 8px 20px #a887bd40;display:inline-flex;gap:9px;align-items:center;justify-content:center}.primary:disabled{opacity:.6;cursor:wait}
.secondary{border:1px solid #e8ddec;background:white;color:#80669b;border-radius:11px;padding:10px 14px;font-weight:700;display:inline-flex;gap:8px;align-items:center}
.features{display:grid;grid-template-columns:repeat(3,1fr);gap:17px}.feature,.form,.paper,.empty,.saved{background:white;border:1px solid #efe6f1;border-radius:20px;padding:23px;box-shadow:0 10px 30px #9b82a20c}
.feature-icon{width:44px;height:44px;border-radius:14px;background:#f3eafa;color:#9779b2;display:grid;place-items:center;margin-bottom:14px}.feature h3{margin:0 0 8px}.feature p,.sub{color:#887d8e;font-size:13px;line-height:1.7}
.heading{margin-bottom:27px}.kicker{color:#a181bb;font-size:11px;font-weight:800;letter-spacing:1.7px}.heading h1{font:700 40px 'Playfair Display',serif;color:#574663;margin:9px 0}.heading p{color:#887b8d}
.form{max-width:850px;margin:auto;padding:28px}.field{margin-bottom:21px}.field label,.label{display:block;color:#65546f;font-weight:800;font-size:14px;margin-bottom:9px}
.input,.select,.textarea{width:100%;border:1px solid #e9deeb;border-radius:11px;background:#fffdfd;color:#574b60;padding:13px 14px;outline:none}.input:focus,.select:focus,.textarea:focus{border-color:#b69acb;box-shadow:0 0 0 3px #f2eafa}.textarea{min-height:130px;resize:vertical;line-height:1.7}
.mode-row,.actions{display:flex;gap:9px;flex-wrap:wrap}.mode{border:1px solid #e9deed;color:#806d8a;background:white;border-radius:11px;padding:10px 14px;font-weight:700}.mode.selected{background:#f1eafa;border-color:#c8b2d9;color:#795b9a}
.langgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.lang{display:flex;gap:7px;align-items:center;border:1px solid #eee5f0;border-radius:9px;padding:9px;font-size:13px}.lang input{accent-color:#997ab8}
.help{color:#9a8e9e;font-size:12px;margin-top:7px}.error{background:#fff0f1;color:#b64d63;padding:12px;border-radius:10px;margin:14px 0;font-size:13px}
.paper{margin:22px 0;padding:27px}.paper-top{display:flex;justify-content:space-between;color:#a080b8;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px}.paper h2{font:700 31px 'Playfair Display',serif;color:#594766;margin:17px 0}.story{white-space:pre-wrap;color:#6e6274;line-height:2;font-size:15px}
.scenes{margin-top:29px;padding-top:22px;border-top:1px solid #f0e9f1}.scenes h3{font:700 24px 'Playfair Display',serif;color:#80649f}.scene{border:1px solid #eee5f1;border-radius:15px;padding:18px;margin:14px 0;background:#fffdfd}.scene h4{font:700 20px 'Playfair Display',serif;margin:8px 0;color:#5b4b66}.scene p{color:#786d7e;font-size:14px;line-height:1.8}.scene img{width:100%;max-height:430px;object-fit:cover;border-radius:12px;margin-top:10px;background:#f3edf6}.prompt{margin-top:12px;background:#f2eafa;border-radius:11px;padding:12px;color:#80669b;font-size:12px;line-height:1.7}
.notice{border:1px dashed #d9c8e4;border-radius:13px;padding:14px;background:#fbf7ff;color:#796a83;font-size:13px;line-height:1.7;margin:16px 0}
.saved{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0}.saved h3{margin:0 0 6px}.saved p{margin:0;color:#93869a;font-size:12px}.empty{text-align:center;padding:50px 15px;color:#8c7c94}
.video-controls{background:#fbf7ff;border:1px solid #eadff0;border-radius:15px;padding:18px;margin:20px 0}.audio-controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:16px 0}.audio-controls label{display:flex;align-items:center;gap:8px;font-weight:700}.voice-select{min-width:150px}.video-preview{width:100%;max-height:360px;object-fit:contain;background:#29232f;border-radius:12px;margin:10px 0}
footer{text-align:center;color:#a194a6;font-size:12px;padding:23px}
@media(max-width:700px){nav{padding:0 12px}.navbtn{padding:9px;font-size:12px}.navbtn span{display:none}main{padding:30px 14px 50px}.features{grid-template-columns:1fr}.form,.paper{padding:18px}.langgrid{grid-template-columns:repeat(2,1fr)}.heading h1{font-size:33px}.saved{align-items:flex-start;flex-direction:column}}
`;

const wait = (ms:number) => new Promise(resolve => setTimeout(resolve,ms));

export default function App() {
  const [page,setPage] = useState<Page>("home");
  const [genre,setGenre] = useState("Fantasy");
  const [titleIdea,setTitleIdea] = useState("");
  const [idea,setIdea] = useState("");
  const [length,setLength] = useState("Medium");
  const [languageMode,setLanguageMode] = useState<"single"|"multiple">("single");
  const [singleLanguage,setSingleLanguage] = useState("English");
  const [selectedLanguages,setSelectedLanguages] = useState<string[]>(["English"]);
  const [versions,setVersions] = useState<StoryVersion[]>([]);
  const [busy,setBusy] = useState(false);
  const [progress,setProgress] = useState("");
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [saved,setSaved] = useState<SavedStory[]>([]);
  const [videoUrl,setVideoUrl] = useState("");
  const [voiceGender,setVoiceGender] = useState<"female"|"male">("female");
  const [speaking,setSpeaking] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement|null>(null);

  useEffect(() => {
    try { const raw=localStorage.getItem("storyverse-saved"); if(raw) setSaved(JSON.parse(raw)); } catch { setSaved([]); }
  },[]);

  function toggleLanguage(lang:string) {
    setSelectedLanguages(old => old.includes(lang) ? old.filter(x=>x!==lang) : [...old,lang]);
  }
  function openCreate(){setError("");setNotice("");setPage("create");}
  async function generate() {
    if(!idea.trim()){setError("Please enter your story idea.");return;}
    if(languageMode==="multiple" && selectedLanguages.length===0){setError("Select at least one language.");return;}
    setBusy(true);setError("");setNotice("");setVideoUrl("");setProgress("Writing your story...");
    try {
      const res=await fetch("/api/generate-story",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idea:idea.trim(),genre,length,languageMode,singleLanguage,selectedLanguages,titleIdea:titleIdea.trim()})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error||"Story generation failed.");
      if(!Array.isArray(data.storyVersions)||!data.storyVersions.length) throw new Error("Gemini returned no story versions.");
      const withScenes:StoryVersion[]=data.storyVersions.map((v:StoryVersion)=>({...v,scenes:(v.scenes||[]).map(s=>({...s}))}));
      setVersions(withScenes);setPage("result");
      const total=withScenes.reduce((n,v)=>n+v.scenes.length,0);
      let completed=0;
      for(let vi=0;vi<withScenes.length;vi++){
        for(let si=0;si<withScenes[vi].scenes.length;si++){
          const scene=withScenes[vi].scenes[si];
          setProgress(`Creating illustration ${completed+1} of ${total}...`);
          try{
            const imgRes=await fetch("/api/generate-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({imagePrompt:scene.imagePrompt,characterGuide:data.characters||"",genre,sceneTitle:scene.title,sceneDescription:scene.description})});
            const imgData=await imgRes.json();
            if(!imgRes.ok) throw new Error(imgData.error||"Image generation failed.");
            withScenes[vi].scenes[si]={...scene,imageData:`data:${imgData.mimeType||"image/png"};base64,${imgData.imageBase64}`};
            setVersions([...withScenes]);
          }catch(imageError){
            console.error(imageError);
            withScenes[vi].scenes[si]={...scene};
            setVersions([...withScenes]);
          }
          completed++;
        }
      }
      setProgress("");
      const missing=withScenes.reduce((n,v)=>n+v.scenes.filter(s=>!s.imageData).length,0);
      setNotice(missing ? `${total-missing} of ${total} illustrations generated. Some images could not be generated; check your API quota or model access.` : `All ${total} scene illustrations are ready!`);
    }catch(e){
      setError(e instanceof Error?e.message:"Unexpected error.");
      setProgress("");
    }finally{setBusy(false);setProgress("");}
  }

  function stopListening(){
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function listenToStory(v:StoryVersion){
    if (!("speechSynthesis" in window)) {
      setNotice("Audio playback is not supported in this browser. Please use the latest Chrome or Edge.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${v.title}. ${v.story}`);
    const langMap:Record<string,string> = {English:"en",Telugu:"te",Hindi:"hi",Tamil:"ta",Kannada:"kn",Malayalam:"ml",Bengali:"bn",Marathi:"mr",Spanish:"es",French:"fr",German:"de",Japanese:"ja",Chinese:"zh",Arabic:"ar"};
    const prefix = langMap[v.language] || "en";
    const voices = window.speechSynthesis.getVoices();
    const matching = voices.filter(voice => voice.lang.toLowerCase().startsWith(prefix));
    const genderMatch = matching.find(voice => voice.name.toLowerCase().includes(voiceGender));
    utterance.voice = genderMatch || matching[0] || null;
    utterance.lang = matching[0]?.lang || prefix;
    utterance.rate = 0.95;
    utterance.pitch = voiceGender === "female" ? 1.08 : 0.88;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => { setSpeaking(false); setNotice("Your browser could not play this voice. Try another voice or check your browser's speech settings."); };
    window.speechSynthesis.speak(utterance);
  }

  function saveStory(){
    if(!versions.length)return;
    const item:SavedStory={id:String(Date.now()),genre,savedAt:new Date().toLocaleString(),versions};
    const updated=[item,...saved];setSaved(updated);localStorage.setItem("storyverse-saved",JSON.stringify(updated));setNotice("Story saved in your library.");
  }
  function openSaved(item:SavedStory){setGenre(item.genre);setVersions(item.versions);setVideoUrl("");setPage("result");}
  function deleteSaved(id:string){const updated=saved.filter(s=>s.id!==id);setSaved(updated);localStorage.setItem("storyverse-saved",JSON.stringify(updated));}
  async function copyStory(v:StoryVersion){
    try{await navigator.clipboard.writeText(`${v.title}\n\n${v.story}`);setNotice("Story copied.");}catch{setNotice("Clipboard access was blocked by your browser.");}
  }
  function downloadStory(v:StoryVersion){
    const text=`${v.title}\n\n${v.story}\n\n${v.scenes.map(s=>`Scene ${s.sceneNumber}: ${s.title}\n${s.description}\nDialogue: ${s.dialogue}`).join("\n\n")}`;
    const a=document.createElement("a");const u=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));a.href=u;a.download=`StoryVerse-${v.language}.txt`;a.click();URL.revokeObjectURL(u);
  }

  async function exportVideo(v:StoryVersion){
    const scenes=v.scenes.filter(s=>s.imageData);
    if(!scenes.length){setNotice("There are no generated scene images to put in the video yet.");return;}
    const canvas=canvasRef.current;if(!canvas){setNotice("Video canvas is not ready.");return;}
    const ctx=canvas.getContext("2d");if(!ctx){setNotice("Your browser does not support canvas video.");return;}
    if(!("captureStream" in canvas)||!("MediaRecorder" in window)){setNotice("Video export is not supported in this browser. Try the latest Chrome or Edge.");return;}
    setBusy(true);setProgress("Preparing your slideshow video...");
    canvas.width=1280;canvas.height=720;
    const stream=canvas.captureStream(30);
    const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t))||"";
    let recorder:MediaRecorder;
    try{recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);}catch{setBusy(false);setProgress("");setNotice("This browser could not start video recording.");return;}
    const chunks:BlobPart[]=[];
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    const stopped=new Promise<void>(resolve=>{recorder.onstop=()=>resolve();});
    const drawText=(text:string,y:number,font:string,color:string)=>{ctx.font=font;ctx.textAlign="center";ctx.fillStyle=color;ctx.shadowColor="#0009";ctx.shadowBlur=5;ctx.fillText(text,640,y,1160);ctx.shadowBlur=0;};
    async function loadImage(src:string){return await new Promise<HTMLImageElement>((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});}
    function frameBackground(){ctx!.fillStyle="#201b29";ctx!.fillRect(0,0,1280,720);}
    recorder.start(250);
    try{
      for(let i=0;i<scenes.length;i++){
        setProgress(`Building video: scene ${i+1} of ${scenes.length}...`);
        const s=scenes[i];const img=await loadImage(s.imageData!);
        for(let f=0;f<18;f++){
          frameBackground();const scale=Math.max(1280/img.width,650/img.height);const w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(1280-w)/2,(650-h)/2,w,h);
          ctx.fillStyle="#211b2dcc";ctx.fillRect(0,650,1280,70);
          drawText(s.title||`Scene ${i+1}`,687,"bold 28px DM Sans","#ffffff");
          await wait(55);
        }
        // Hold each scene for roughly 3 seconds.
        for(let f=0;f<45;f++){
          frameBackground();const scale=Math.max(1280/img.width,650/img.height);const w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(1280-w)/2,(650-h)/2,w,h);
          ctx.fillStyle="#211b2dcc";ctx.fillRect(0,650,1280,70);
          drawText(s.title||`Scene ${i+1}`,687,"bold 28px DM Sans","#ffffff");
          await wait(55);
        }
      }
      recorder.stop();await stopped;
      const blob=new Blob(chunks,{type:recorder.mimeType||"video/webm"});
      const url=URL.createObjectURL(blob);setVideoUrl(url);setNotice("Your slideshow video is ready. Use Download video below.");
    }catch(e){try{recorder.stop();}catch{}setNotice("Could not create the video. Try again in Chrome or Edge.");}
    finally{stream.getTracks().forEach(t=>t.stop());setBusy(false);setProgress("");}
  }

  return <div className="app"><style>{css}</style>
    <nav>
      <button className="brand" onClick={()=>setPage("home")}><span className="brand-icon"><BookOpen size={21}/></span>StoryVerse <span style={{color:"#bd91b5"}}>AI</span></button>
      <div className="navlinks">
        <button className={`navbtn ${page==="home"?"active":""}`} onClick={()=>setPage("home")}><Home size={16}/><span>Home</span></button>
        <button className={`navbtn ${page==="create"?"active":""}`} onClick={openCreate}><Plus size={16}/><span>Create</span></button>
        <button className={`navbtn ${page==="library"?"active":""}`} onClick={()=>setPage("library")}><Library size={16}/><span>Library</span></button>
      </div>
    </nav>

    {page==="home"&&<main>
      <section className="hero"><div className="pill"><Sparkles size={14}/> YOUR PERSONAL AI STORY STUDIO</div><h1>Every great story begins with <span>you.</span></h1><p>Turn your imagination into illustrated stories and downloadable slideshow videos. Choose your genre and language, then let AI bring your ideas to life.</p><button className="primary" onClick={openCreate}><Sparkles size={17}/> Create my story</button></section>
      <div className="features">
        <div className="feature"><div className="feature-icon"><BookOpen/></div><h3>AI Story Writer</h3><p>Create complete stories with characters, scenes and dialogue.</p></div>
        <div className="feature"><div className="feature-icon"><Globe/></div><h3>Multiple Languages</h3><p>Generate one version or separate versions in your selected languages.</p></div>
        <div className="feature"><div className="feature-icon"><Film/></div><h3>Illustrated Slideshow</h3><p>Generate scene pictures and export them as a downloadable video.</p></div>
      </div>
    </main>}

    {page==="create"&&<main>
      <div className="heading"><div className="kicker">YOUR CREATIVE SPACE</div><h1>Create a new story ✨</h1><p>Describe your idea and choose how you want your story created.</p></div>
      <section className="form">
        <div className="field"><label>01. Story genre</label><select className="select" value={genre} onChange={e=>setGenre(e.target.value)}>{GENRES.map(g=><option key={g}>{g}</option>)}</select></div>
        <div className="field"><label>02. Story title (optional)</label><input className="input" value={titleIdea} onChange={e=>setTitleIdea(e.target.value)} placeholder="Example: The Secret Garden"/></div>
        <div className="field"><label>03. Describe your story idea</label><textarea className="textarea" value={idea} onChange={e=>setIdea(e.target.value)} placeholder="Describe the characters, setting, important events and the ending you want..."/><div className="help">Tip: Mention character appearance, clothing and personality for more consistent illustrations.</div></div>
        <div className="field"><label>04. Story length</label><select className="select" value={length} onChange={e=>setLength(e.target.value)}><option>Short</option><option>Medium</option><option>Long</option></select></div>
        <hr style={{border:0,borderTop:"1px solid #f0e9f1",margin:"25px 0"}}/>
        <div className="field"><label>05. Story language</label><div className="mode-row"><button className={`mode ${languageMode==="single"?"selected":""}`} onClick={()=>setLanguageMode("single")}><Languages size={15} style={{verticalAlign:"middle"}}/> Single language</button><button className={`mode ${languageMode==="multiple"?"selected":""}`} onClick={()=>setLanguageMode("multiple")}><Globe size={15} style={{verticalAlign:"middle"}}/> Multiple languages</button></div>
          {languageMode==="single"?<select className="select" value={singleLanguage} onChange={e=>setSingleLanguage(e.target.value)}>{LANGUAGES.map(l=><option key={l}>{l}</option>)}</select>:<><div className="langgrid">{LANGUAGES.map(l=><label className="lang" key={l}><input type="checkbox" checked={selectedLanguages.includes(l)} onChange={()=>toggleLanguage(l)}/>{l}</label>)}</div><div className="help">{selectedLanguages.length} language(s) selected</div></>}
        </div>
        {error&&<div className="error">{error}</div>}
        <div className="actions"><button className="primary" disabled={busy} onClick={generate}>{busy?<><LoaderCircle size={17}/> Working...</>:<><Sparkles size={17}/> Generate story + pictures</>}</button><button className="secondary" onClick={()=>setPage("home")}><ArrowLeft size={15}/> Back</button></div>
        {progress&&<div className="notice">{progress}</div>}
        <div className="help">Image generation uses your Gemini API access and may be subject to usage limits.</div>
      </section>
    </main>}

    {page==="result"&&<main>
      <div className="heading"><div className="kicker">YOUR ILLUSTRATED STORY</div><h1>Your imagination, in pictures. <Heart size={24} color="#c18cac" style={{verticalAlign:"middle"}}/></h1><p>Read your story, view each scene and make a slideshow video.</p></div>
      {notice&&<div className="notice">{notice}</div>}
      {versions.map((v,idx)=><article className="paper" key={`${v.language}-${idx}`}>
        <div className="paper-top"><span>{genre} · {v.language}</span><Sparkles size={18}/></div><h2>{v.title}</h2><div className="audio-controls">
          <label>Voice:
            <select className="select voice-select" value={voiceGender} onChange={e=>setVoiceGender(e.target.value as "female"|"male")}>
              <option value="female">Female voice</option><option value="male">Male voice</option>
            </select>
          </label>
          <button className="secondary" onClick={()=>listenToStory(v)}><Play size={15}/> Listen to story</button>
          <button className="secondary" onClick={stopListening} disabled={!speaking}>Stop audio</button>
        </div>
        <div className="story">{v.story}</div>
        <div className="actions" style={{marginTop:20}}><button className="secondary" onClick={()=>copyStory(v)}><Copy size={15}/> Copy</button><button className="secondary" onClick={()=>downloadStory(v)}><Download size={15}/> Download story</button></div>
        <div className="scenes"><h3><Clapperboard size={21} style={{verticalAlign:"middle"}}/> Story scenes & illustrations</h3>
          {v.scenes.map(s=><div className="scene" key={s.sceneNumber}><div className="kicker">SCENE {s.sceneNumber}</div><h4>{s.title}</h4><p>{s.description}</p><p><strong>Dialogue:</strong> {s.dialogue}</p>{s.imageData?<img src={s.imageData} alt={`Illustration for ${s.title}`}/>:<div className="notice"><ImageIcon size={16} style={{verticalAlign:"middle"}}/> Illustration not available for this scene. Check image model access or API quota.</div>}<div className="prompt"><strong>Image prompt</strong>{s.imagePrompt}</div></div>)}
        </div>
        <div className="video-controls"><strong><Film size={18} style={{verticalAlign:"middle"}}/> Make slideshow video — {v.language}</strong><p className="sub">Creates a video from this language version's generated scene pictures. Each scene is shown for a few seconds.</p><button className="primary" disabled={busy} onClick={()=>exportVideo(v)}>{busy?<><LoaderCircle size={16}/> Creating video...</>:<><Play size={16}/> Create slideshow video</>}</button>{progress&&busy&&<p className="sub">{progress}</p>}{videoUrl&&<><video className="video-preview" src={videoUrl} controls/><a className="primary" href={videoUrl} download={`StoryVerse-${v.language}-slideshow.webm`} style={{textDecoration:"none"}}><Download size={16}/> Download video (.webm)</a></>}</div>
      </article>)}
      <div className="actions"><button className="primary" onClick={saveStory}><Save size={16}/> Save to library</button><button className="secondary" onClick={openCreate}><Plus size={16}/> Create another</button><button className="secondary" onClick={()=>setPage("home")}><Home size={15}/> Home</button></div>
      <canvas ref={canvasRef} style={{display:"none"}}/>
      <div className="notice">Video export happens in your browser. It does not call a paid video-generation API. The exported format is WebM; MP4 availability depends on browser support.</div>
    </main>}

    {page==="library"&&<main>
      <div className="heading"><div className="kicker">YOUR PERSONAL COLLECTION</div><h1>My Story Library <Library size={25} style={{verticalAlign:"middle"}}/></h1><p>Saved stories are stored in this browser on this device.</p></div>
      {saved.length===0?<div className="empty"><BookOpen size={38} color="#b69acb"/><h3>Your library is waiting for its first story.</h3><p>Create a story and save it here.</p><button className="primary" onClick={openCreate}><Plus size={16}/> Create a story</button></div>:saved.map(s=><div className="saved" key={s.id}><div><h3>{s.versions[0]?.title||"Untitled story"}</h3><p>{s.genre} · {s.versions.length} language version(s) · {s.savedAt}</p></div><div className="actions"><button className="secondary" onClick={()=>openSaved(s)}><BookOpen size={15}/> Open</button><button className="secondary" onClick={()=>deleteSaved(s.id)}><Trash2 size={15}/> Delete</button></div></div>)}
    </main>}
    <footer>Made with imagination and StoryVerse AI ✨</footer>
  </div>;
}
