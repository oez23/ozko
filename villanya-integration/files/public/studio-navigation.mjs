import {mainLinks,moreLinks,footerLinks,canonicalPath} from '/navigation-model.mjs';
import {startLiveUpdates} from '/studio-live.mjs';
const main=document.querySelector('main');
if(main){
 const el=(tag,text,parent)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;parent?.append(node);return node;};
 const css=el('link');css.rel='stylesheet';css.href='/studio-navigation.css';document.head.append(css);
 let shell=document.querySelector('.studio-shell'),aside,workspace;
 if(shell){shell.classList.add('studio-layout');aside=shell.querySelector('.sidebar');workspace=shell.querySelector('.workspace');}
 else{shell=el('div');shell.className='studio-layout';const header=document.querySelector('body > header');document.body.insertBefore(shell,header||main);aside=el('aside',undefined,shell);workspace=el('div',undefined,shell);workspace.className='studio-tool-workspace';if(header)workspace.append(header);workspace.append(main);}
 aside.classList.add('studio-navigation');aside.replaceChildren();const brand=el('a','VILLANYA',aside);brand.href='/media-studio';brand.className='studio-nav-brand';el('span','Studio',brand);const toggle=el('button','Menü',aside);toggle.id='navToggle';toggle.type='button';toggle.setAttribute('aria-controls','mainNav');toggle.setAttribute('aria-expanded','false');const nav=el('nav',undefined,aside);nav.id='mainNav';nav.setAttribute('aria-label','Hauptnavigation');
 const current=canonicalPath(location.pathname);function links(list,parent){for(const [href,label]of list){const a=el('a',label,parent);a.href=href;a.className='studio-nav-link';if(current===href)a.setAttribute('aria-current','page');}}
 const groups=[
  ['Immobilien',['/estate-workbench','/sales-workspace','/media-studio','/library','/property-radar','/capture','/estate-hub','/property-catalog','/eids']],
  ['Fotos und Videos',['/creative-studio','/media-room','/photo-editor','/listing-video','/image-to-video','/walkthrough','/drone-shots','/visualization','/video-editor']],
  ['Vermarktung',['/social-studio','/portal-center','/expose','/presenter','/marketing','/automation']]
 ];for(const [label,paths] of groups){
  const group=el('div',undefined,nav);group.className='studio-nav-group';
  el('span',label,group).className='studio-nav-group-title';
  links(paths.map(path=>mainLinks.find(([href])=>href===path)).filter(Boolean),group);
 }const details=el('details',undefined,nav);el('summary','Weitere Werkzeuge',details);links(moreLinks,details);if(moreLinks.some(([href])=>href===current))details.open=true;const foot=el('div',undefined,nav);foot.className='studio-nav-footer';el('small','Lokale Bearbeitung',foot);links(footerLinks,foot);
 toggle.onclick=()=>{const opened=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(opened));};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')&&!document.querySelector('#studioGuideBubble:not([hidden])')){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.focus();}});
 nav.addEventListener('click',e=>{const a=e.target.closest('a');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(new URL(a.href).pathname===location.pathname||['/','/media-studio'].includes(new URL(a.href).pathname)&&['/','/media-studio'].includes(location.pathname)){e.preventDefault();main.scrollIntoView({block:'start'});nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');}});
 // Move existing nodes instead of cloning: form state and event handlers survive.
 for(const group of [main,workspace.querySelector('header')].filter(Boolean))for(const a of [...group.querySelectorAll('a')])if(a.getAttribute('href')==='/'||a.getAttribute('href')==='/media-studio'){const parent=a.parentElement;a.remove();if(parent.tagName==='P'&&!parent.textContent.trim())parent.remove();}
 for(const n of main.querySelectorAll('nav')){if(n.querySelector('button')||n.id==='mainNav')continue;const anchors=[...n.querySelectorAll('a')];n.replaceChildren();anchors.forEach((a,i)=>{if(i)n.append(' · ');n.append(a);});if(!anchors.length)n.remove();}
 startLiveUpdates(workspace);
}

