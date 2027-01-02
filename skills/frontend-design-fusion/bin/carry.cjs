#!/usr/bin/env node
// Create a local source handoff. Never writes over existing work, installs, starts or publishes.
'use strict'
const {path,fs}=require('./local.cjs')
const root=path.join(__dirname,'..')
const names={scene:'sceneTime',score:'scrollStory / scrollScore',retime:'OmegaRetime',passage:'OmegaPassage',ridge:'OmegaRidge',caption:'OmegaCaption',lanes:'OmegaLanes',rescue:'OmegaRescue',after:'OmegaAfter',blocking:'OmegaBlocking',cue:'OmegaCue',ledger:'OmegaLedger',director:'OmegaDirector',workbench:'OmegaWorkbench',dynamics:'OmegaDynamics',spatial:'OmegaSpatial',atelier:'OmegaAtelier',bloom:'OmegaBloom',session:'OmegaSession',trace:'OmegaTrace'}
const available={
  score:['scroll-score.js','scrollStory / scrollScore for reversible timelines'],
  scene:['scene-time.js','sceneTime for local decorative layers'],
  reading:['reading-progress.js','ES module exporting followReading'],
  retime:['retime.js','allocate time to visible travel without moving named poses'],
  passage:['passage.js','inspect the visibility and projected travel of identifiable parts'],
  ridge:['ridge.js','render two locally drawn masks in a single raking light field'], 
  lanes:['lanes.js','project a cast with stable order and clearance'],
  rescue:['rescue.js','standalone small draft validation, import and export'],
  caption:['caption.js','separate the changing label and committed destination'],
  after:['after.js','inline local feedback after the controls'],
  blocking:['blocking.js','staging, identity, projection and contact'],
  cue:['cue.js','coordinated retargetable tracks'],
  ledger:['ledger.js','durable drafts and explicit handoff snapshots'],
  director:['director.js','interruptible controls and pointer ownership (include dynamics first)'],
  workbench:['workbench.js','document switching, latest-version output, field comparison (include session)'],
  dynamics:['dynamics.js','C2 response, bounded fixed steps and two-link IK'],
  spatial:['spatial.js','camera, arc-length rail and silhouette overlap'],
  atelier:['atelier.js','optical type fitting and artwork evidence'],
  bloom:['bloom.js','3D projection, spring and folded lamp specimen'],
  session:['session.js','draft persistence, undo and revision snapshots'],
  trace:['trace.js','motion sampling and continuity diagnostics'],
  field:['field.js','real case differences • trade-offs • evidence binding'],
  matter:['matter.js','source graphics • optical framing • subject clearances'],
  takes:['takes.js','registered image states • drag • focus visibility'],
  settle:["settle.js","same subject • interruptible position and velocity • direct manipulation"],
  continuity:['continuity.js','single subject • prepare/commit • motion ownership • visible actions'],
  edition:['edition.js','catalog • undo • race protection • export'],
  folio:['folio.js','raster PDF • measured headings'],
  studio:['studio.py','Blender • geometry • lights • subject projections']
}
const [folder,...ids]=process.argv.slice(2)
if(!folder||folder==='--help'||folder==='--list'){
  console.log('node bin/carry.cjs NEW_DIRECTORY module [module ...]\n'+Object.entries(available).map(([k,[file,about]])=>'  '+k+'  '+file+'   '+about).join('\n'))
  process.exit(folder?0:2)
}
if(!ids.length||new Set(ids).size!==ids.length||ids.some(k=>!Object.hasOwn(available,k)))throw Error('Choose one or more distinct modules. Use --list for names.')
if(ids.includes('workbench')&&(!ids.includes('session')||ids.indexOf('session')>ids.indexOf('workbench')))throw Error('Include session before workbench')
if(ids.includes('director')&&(!ids.includes('dynamics')||ids.indexOf('dynamics')>ids.indexOf('director')))throw Error('Include dynamics before director')
const files=ids.map(k=>['kit',available[k][0]]).concat([['','NOTICE'],['','LICENSE']])
const contents=files.map(([base,file])=>{
  const from=path.join(root,base,file)
  if(!fs.lstatSync(from).isFile())throw Error('Expected a regular source: '+from)
  return [file, fs.readFileSync(from)]
})
const dest=path.resolve(folder)
if(fs.existsSync(dest))throw Error('Use a fresh directory. Existing work is preserved.')
fs.mkdirSync(path.dirname(dest),{recursive:true})
fs.mkdirSync(dest)
for(const [file,buf] of contents)fs.writeFileSync(path.join(dest,file),buf,{flag:'wx'})
console.log('Local sources: '+contents.map(f=>f[0]).join(', '))
for(const id of ids){
  if(id==='reading')console.log('ES module: import {followReading} from '+JSON.stringify('./'+path.basename(dest)+'/reading-progress.js'))
  else if(id==='studio')console.log('Use studio.py with an existing Blender background process. See notes/studio.md.')
  else console.log('<script defer src="'+path.basename(dest).replace(/[<>&"]/g,c=>'&#'+c.codePointAt(0)+';')+'/'+available[id][0]+'"></script>  '+(names[id]||'Fusion.'+id))
}
