// Puente entre la app y Firebase.
// La app fue escrita para la base de Claude (window.claude.use("db"/"user"/"downloads")).
// Este archivo ofrece esa misma interfaz pero usando Firebase (Auth + Firestore),
// así el código de la app casi no cambia.
(function(){
  // ---- Configuración del proyecto Firebase (no es secreta: es pública por diseño) ----
  const FB_CONFIG = window.FB_CONFIG || null;

  const css = `
  #fbLogin{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:var(--bg,#f6f7f9);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:16px}
  #fbLogin .c{background:var(--card,#fff);color:inherit;max-width:380px;width:100%;border-radius:14px;box-shadow:0 4px 24px rgba(0,0,0,.08);padding:24px;display:flex;flex-direction:column;gap:12px}
  #fbLogin h1{font-size:20px;margin:0}#fbLogin p{margin:0;font-size:14px;opacity:.8}
  #fbLogin label{font-size:13px;font-weight:600}
  #fbLogin input{font:inherit;padding:10px 12px;border:1px solid #ccd;border-radius:8px;width:100%;box-sizing:border-box}
  #fbLogin button{font:inherit;padding:10px 12px;border-radius:8px;border:0;background:#1f4e79;color:#fff;font-weight:600;cursor:pointer}
  #fbLogin button.l{background:none;color:#1f4e79;padding:4px;font-weight:500}
  #fbLogin .e{color:#b00020;font-size:13px}#fbLogin .ok{color:#1b5e20;font-size:13px}`;

  let auth=null, fs=null, readyResolve, ready=new Promise(r=>readyResolve=r);
  let acceso={owners:[],admins:[]};

  function err(e){const c=(e&&e.code)||"";
    if(c.includes("invalid-credential")||c.includes("wrong-password")||c.includes("user-not-found"))return "Mail o contraseña incorrectos.";
    if(c.includes("email-already-in-use"))return "Ese mail ya tiene cuenta. Tocá “Ya tengo cuenta”.";
    if(c.includes("weak-password"))return "La contraseña tiene que tener al menos 6 caracteres.";
    if(c.includes("invalid-email"))return "Revisá el mail.";
    if(c.includes("too-many-requests"))return "Demasiados intentos. Esperá unos minutos.";
    return "No se pudo: "+(e&&e.message||e);}

  function pantalla(modo, msg){
    let d=document.getElementById("fbLogin");
    if(!d){const s=document.createElement("style");s.textContent=css;document.head.appendChild(s);d=document.createElement("div");d.id="fbLogin";document.body.appendChild(d)}
    const u=auth&&auth.currentUser;
    if(modo==="verificar"){
      d.innerHTML=`<div class="c"><h1>Confirmá tu mail</h1><p>Te mandamos un mail a <b>${u.email}</b>. Abrí el link que llega (mirá también en Spam) y después tocá “Ya lo confirmé”.</p>
      <div class="ok" id="m">${msg||""}</div><button id="b1">Ya lo confirmé</button><button class="l" id="b2">Reenviar el mail</button><button class="l" id="b3">Salir</button></div>`;
      d.querySelector("#b1").onclick=async()=>{await u.reload();if(auth.currentUser.emailVerified){await auth.currentUser.getIdToken(true);location.reload()}else d.querySelector("#m").textContent="Todavía no figura confirmado."};
      d.querySelector("#b2").onclick=async()=>{try{await u.sendEmailVerification();d.querySelector("#m").textContent="Listo, te lo mandamos de nuevo."}catch(e){d.querySelector("#m").textContent=err(e)}};
      d.querySelector("#b3").onclick=()=>auth.signOut().then(()=>location.reload());
      return;}
    const alta=modo==="alta";
    d.innerHTML=`<div class="c"><h1>Carga de horas</h1><p>${alta?"Creá tu cuenta con tu mail del estudio.":"Entrá con tu mail y contraseña."}</p>
      <label for="fm">Mail</label><input id="fm" type="email" autocomplete="email">
      <label for="fp">Contraseña</label><input id="fp" type="password" autocomplete="${alta?"new-password":"current-password"}">
      <label style="display:flex;align-items:center;gap:8px;font-weight:400;margin-top:10px"><input type="checkbox" id="fk" style="width:auto;margin:0" ${(()=>{try{return localStorage.getItem("fbNoMantener")?"":"checked"}catch(e){return "checked"}})()}> Mantener sesión iniciada</label>
      <div class="${msg&&msg.ok?"ok":"e"}" id="m">${msg?(msg.t||msg):""}</div>
      <button id="b1">${alta?"Crear cuenta":"Entrar"}</button>
      <button class="l" id="b2">${alta?"Ya tengo cuenta":"Es mi primera vez: crear cuenta"}</button>
      ${alta?"":`<button class="l" id="b3">Me olvidé la contraseña</button>`}</div>`;
    const m=d.querySelector("#m"),fm=d.querySelector("#fm"),fp=d.querySelector("#fp");
    const go=async()=>{m.className="e";m.textContent="";const em=fm.value.trim(),pw=fp.value;if(!em||!pw){m.textContent="Completá mail y contraseña.";return}
      const fk=d.querySelector("#fk");try{if(fk.checked)localStorage.removeItem("fbNoMantener");else localStorage.setItem("fbNoMantener","1")}catch(e){}
      try{await auth.setPersistence(fk.checked?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION)}catch(e){}
      try{if(alta){const r=await auth.createUserWithEmailAndPassword(em,pw);await r.user.sendEmailVerification()}else await auth.signInWithEmailAndPassword(em,pw)}catch(e){m.textContent=err(e)}};
    d.querySelector("#b1").onclick=go;fp.onkeydown=e=>{if(e.key==="Enter")go()};
    d.querySelector("#b2").onclick=()=>pantalla(alta?"entrar":"alta");
    const b3=d.querySelector("#b3");if(b3)b3.onclick=async()=>{const em=fm.value.trim();if(!em){m.textContent="Escribí tu mail arriba y tocá de nuevo.";return}
      try{await auth.sendPasswordResetEmail(em);m.className="ok";m.textContent="Te mandamos un mail para elegir una contraseña nueva."}catch(e){m.textContent=err(e)}};
  }

  function iniciar(){
    if(!FB_CONFIG||!window.firebase){readyResolve(false);return}
    firebase.initializeApp(FB_CONFIG);
    auth=firebase.auth();fs=firebase.firestore();
    let noMant=false;try{noMant=!!localStorage.getItem("fbNoMantener")}catch(e){}
    auth.setPersistence(noMant?firebase.auth.Auth.Persistence.SESSION:firebase.auth.Auth.Persistence.LOCAL).catch(()=>{});
    let primera=true;
    auth.onAuthStateChanged(async u=>{
      if(!u){pantalla("entrar");return}
      if(!u.emailVerified){pantalla("verificar");return}
      if(!primera){location.reload();return}primera=false;
      const d=document.getElementById("fbLogin");if(d)d.remove();
      try{const a=await fs.doc("config/acceso").get();if(a.exists)acceso=Object.assign({owners:[],admins:[]},a.data())}catch(e){}
      try{await fs.doc("perfiles/"+u.uid).set({email:u.email,visto:new Date().toISOString()},{merge:true})}catch(e){}
      readyResolve(true);
    });
  }

  const em=()=>(auth.currentUser.email||"").toLowerCase();
  const user={
    id:async()=>auth.currentUser.uid,
    email:async()=>auth.currentUser.email,
    isOwner:async()=>acceso.owners.map(x=>x.toLowerCase()).includes(em()),
    canEdit:async()=>acceso.owners.concat(acceso.admins).map(x=>x.toLowerCase()).includes(em()),
    profiles:async ids=>{const out={};await Promise.all(ids.map(async id=>{try{const s=await fs.doc("perfiles/"+id).get();if(s.exists)out[id]={name:s.data().email}}catch(e){}}));return out},
    salir:()=>auth.signOut().then(()=>location.reload())
  };

  // Descargas: guarda el archivo en la carpeta Descargas del navegador, como antes.
  const downloads={save:async({filename,data})=>{
    const blob=data instanceof Blob?data:new Blob([data]);const url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);}};

  window.claude={use:async n=>{
    if(n==="downloads")return downloads;
    const ok=await ready;if(!ok)return null;
    if(n==="db")return fs;
    if(n==="user")return user;
    return null;}};

  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",iniciar);else iniciar();
})();
