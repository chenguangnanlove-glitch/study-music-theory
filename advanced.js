import {note,rng,shuffle,LETTERS,INTERVALS,interval} from './theory.js?v=advanced-15';
import {KEYS,naturalScale,pitchClass} from './curriculum.js?v=advanced-15';
import {triad,scaleFor,diatonicTriad,pitchedScore,rhythmScore,sequenceFor,PATTERNS} from './intermediate.js?v=advanced-15';

export const GROUPS=[
 {id:'a-connections',title:'调内三和弦连接',icon:'interval',skills:['a-function','a-progression','a-progression-ear']},
 {id:'a-sevenths',title:'七和弦',icon:'interval',skills:['a-seventh','a-seventh-build','a-seventh-inversion','a-seventh-ear']},
 {id:'a-resolution-group',title:'属七、导七与解决',icon:'interval',skills:['a-dominant','a-leading','a-resolution']},
 {id:'a-chromatic',title:'半音阶',icon:'keys',skills:['a-major-chromatic','a-minor-chromatic']},
 {id:'a-relations',title:'近关系调',icon:'keys',skills:['a-related','a-relative']},
 {id:'a-transposition',title:'移调',icon:'sound',skills:['a-transpose-note','a-transpose-melody']},
 {id:'a-notation',title:'简谱与五线谱互译',icon:'notation',skills:['a-staff-number','a-number-staff']},
 {id:'a-rhythm',title:'进阶节奏',icon:'notation',skills:['a-compound','a-rhythm-count','a-rhythm-ear']},
 {id:'a-language',title:'音乐术语',icon:'terms',skills:['a-terms','a-expressive']}
];
const TITLES=[
 ['a-function','和弦功能','认识主、下属与属功能'],['a-progression','识别和弦连接','在谱面中辨认调内三和弦级数'],['a-progression-ear','听辨和弦连接','跟随钢琴比较固定调性的和弦次序'],
 ['a-seventh','七和弦性质','区分五种常见七和弦'],['a-seventh-build','构成七和弦','按三度排列并核对变音记号'],['a-seventh-inversion','七和弦转位','认出七、五六、三四与二和弦'],['a-seventh-ear','七和弦听辨','固定根音比较五种七和弦的色彩'],
 ['a-dominant','属七和弦','在大调与和声小调中构成Ⅴ₇'],['a-leading','导七和弦','比较自然大调与和声小调的Ⅶ₇'],['a-resolution','不稳定音的解决','跟踪导音、七音与主和弦的关系'],
 ['a-major-chromatic','大调半音阶','按教材规则区分上、下行写法'],['a-minor-chromatic','小调半音阶','保留调式音级，插入变化音'],
 ['a-related','五个近关系调','由相同、相邻调号寻找近关系调'],['a-relative','关系大小调','同调号与同主音的区别'],
 ['a-transpose-note','音的移调','同时保持度数与半音距离'],['a-transpose-melody','旋律移调','整体移动，保留旋律关系'],
 ['a-staff-number','五线谱译成简谱','先定调，再认级数与八度'],['a-number-staff','简谱译成五线谱','把首调唱名落实到具体音高'],
 ['a-compound','以八分音符为单位','区分3/8、6/8与3/4的节拍组织'],['a-rhythm-count','复合节拍与时值','综合附点、三连音与休止'],['a-rhythm-ear','进阶听节奏选谱','在6/8拍中听出分组与起音'],
 ['a-terms','速度与变化术语','理解速度恢复、自由与渐变'],['a-expressive','表情与演奏提示','把音乐语言落实到演奏']
];
export const SKILLS=TITLES.map(([id,title,desc])=>({id,title,desc,level:'高级',group:GROUPS.find(g=>g.skills.includes(id)).id}));
export const SEVENTHS=[
 {name:'大大七和弦',symbol:'maj7',offsets:[0,4,7,11],thirds:'大三度＋小三度＋大三度'},
 {name:'大小七和弦',symbol:'7',offsets:[0,4,7,10],thirds:'大三度＋小三度＋小三度'},
 {name:'小小七和弦',symbol:'m7',offsets:[0,3,7,10],thirds:'小三度＋大三度＋小三度'},
 {name:'减小七和弦',symbol:'m7♭5',offsets:[0,3,6,10],thirds:'小三度＋小三度＋大三度'},
 {name:'减减七和弦',symbol:'dim7',offsets:[0,3,6,9],thirds:'小三度＋小三度＋小三度'}
];
export const INVERSIONS=['原位（七和弦）','第一转位（五六和弦）','第二转位（三四和弦）','第三转位（二和弦）'];
export function seventh(root,kind=0,inv=0){const spec=SEVENTHS[kind];const ns=spec.offsets.map((s,i)=>note(root.d+2*i,root.midi+s-note(root.d+2*i).midi));return [...ns.slice(inv),...ns.slice(0,inv).map(n=>note(n.d+7,n.acc))]}
export function seventhQuality(ns){const sorted=[...ns].sort((a,b)=>a.midi-b.midi);return SEVENTHS.find(s=>s.offsets.every((v,i)=>sorted[i]?.midi-sorted[0].midi===v))?.name}
export function functionalSeventh(k,minor=false,leading=false){const sc=scaleFor(k,minor?'harmonic':'major'),ext=sc.slice(0,7).concat(sc.slice(0,7).map(n=>note(n.d+7,n.acc)));const ns=[0,2,4,6].map(i=>ext[(leading?6:4)+i]);return ns.at(-1).midi>84?ns.map(n=>note(n.d-7,n.acc)):ns}
// Textbook spelling: major ascending lowers VII instead of raising VI;
// major descending raises IV instead of lowering V; minor lowers II instead of raising I.
export function chromaticScale(root,minor=false,direction='up'){
 const sc=naturalScale(root,minor),up=[];
 for(let i=0;i<7;i++){
  up.push(sc[i]);if(sc[i+1].midi-sc[i].midi!==2)continue;
  if(minor&&i===0)up.push(note(sc[1].d,sc[1].acc-1));
  else if(!minor&&direction==='up'&&i===5)up.push(note(sc[6].d,sc[6].acc-1));
  else if(!minor&&direction==='down'&&i!==3)up.push(note(sc[i+1].d,sc[i+1].acc-1));
  else up.push(note(sc[i].d,sc[i].acc+1));
 }
 up.push(sc[7]);return direction==='down'?up.reverse():up;
}
export function transposeNotes(ns,spec,dir=1){return ns.map(n=>interval(n,spec,dir)[1])}
export function relatedKeys(k,minor=false){return KEYS.filter(x=>Math.abs(x.count-k.count)<=1).flatMap(x=>[{key:x,minor:false},{key:x,minor:true}]).filter(x=>x.key.count!==k.count||x.minor!==minor)}
const keyName=(k,minor=false)=>(minor?k.minor:k.major)+(minor?'小调':'大调');
const names=ns=>ns.map(pitchClass).join('—');
const keyRoot=(k,minor)=>note(minor?k.md:k.d,minor?k.ma:k.acc);
const FUNCS=['主功能（T）','下属功能（S）','属功能（D）'];
export const PROGRESSIONS=[{degrees:[1,4,5,1],label:'Ⅰ—Ⅳ—Ⅴ—Ⅰ'},{degrees:[1,5,4,1],label:'Ⅰ—Ⅴ—Ⅳ—Ⅰ'},{degrees:[1,4,1,5],label:'Ⅰ—Ⅳ—Ⅰ—Ⅴ'},{degrees:[1,5,1,4],label:'Ⅰ—Ⅴ—Ⅰ—Ⅳ'}];
const chordSequence=chords=>chords.map((ns,i)=>({at:i*2,beats:1.7,notes:ns.map(n=>n.midi)}));
const ev=(ticks,rest=false,triplet=false)=>({ticks,rest,triplet});
export const COMPOUND_PATTERNS=[
 {name:'两大拍持续音',events:[ev(18),ev(18)]},
 {name:'六个八分音符',events:Array.from({length:6},()=>ev(6))},
 {name:'先长后短',events:[ev(12),ev(6),ev(12),ev(6)]},
 {name:'先短后长',events:[ev(6),ev(12),ev(6),ev(12)]},
 {name:'第一大拍休止',events:[ev(18,true),ev(6),ev(6),ev(6)]},
 {name:'含十六分音符',events:[ev(9),ev(3),ev(6),ev(9),ev(3),ev(6)]},
 {name:'中间休止',events:[ev(6),ev(6,true),ev(6),ev(12),ev(6)]}
];
export const TERMS=[['Rallentando','渐慢'],['Ritenuto','立即放慢'],['Rubato','速度自由、有伸缩地'],['Tempo primo','回到最初的速度'],['Meno mosso','稍慢些'],['Più mosso','稍快些'],['Accelerando','渐快'],['Stringendo','逐渐加紧'],['L’istesso tempo','保持相同速度'],['A tempo','回原速']];
export const EXPRESSIVE=[['Sostenuto','持续地、保持地'],['Sotto voce','压低声音、轻声地'],['Morendo','逐渐消逝'],['Smorzando','逐渐减弱并慢下来'],['Con fuoco','火热地'],['Giocoso','诙谐地、欢乐地'],['Pesante','沉重地'],['Dolente','悲痛地'],['Non troppo','不过分地'],['Sempre','始终、一直'],['Subito','突然地'],['Quasi','仿佛、近似']];
export function numberedValues(ns,k,minor=false){const sc=naturalScale(keyRoot(k,minor),minor);return ns.map(n=>{const relative=n.d-sc[0].d,degree=((relative%7)+7)%7,octave=Math.floor(relative/7),acc=n.acc-sc[degree].acc;return {degree:degree+1,octave,acc}})}
export function fromNumbered(values,k,minor=false){const sc=naturalScale(keyRoot(k,minor),minor);return values.map(v=>note(sc[v.degree-1].d+v.octave*7,sc[v.degree-1].acc+v.acc))}
export const numberedText=values=>values.map(v=>`${({[-2]:'𝄫',[-1]:'♭',[0]:'',[1]:'♯',[2]:'𝄪'})[v.acc]}${v.degree}${v.octave>0?'̇'.repeat(v.octave):'̣'.repeat(-v.octave)}`).join('  ');
const valueText=v=>Number.isInteger(v)?String(v):({.5:'1/2',1.5:'1又1/2',2.5:'2又1/2',3.5:'3又1/2',4.5:'4又1/2',.75:'3/4',2.25:'2又1/4'})[v]||String(v);
export function makeQuestion(skill,index=0,seed=Date.now(),difficulty='basic',soundMode='harmonic'){
 const r=rng(seed+index*8191+SKILLS.findIndex(s=>s.id===skill)*947),pick=a=>a[Math.floor(r()*a.length)],q={id:`${skill}-${seed}-${index}`,skill,level:'advanced',type:'concept',notes:[],options:[],mode:'up',seed};
 const choose=(correct,pool)=>{q.correct=correct;q.options=shuffle([correct,...shuffle([...new Set(pool)].filter(x=>x!==correct),r).slice(0,3)],r)};
 const k=pick(KEYS.filter(k=>Math.abs(k.count)<=(difficulty==='basic'?2:5))),minor=pick([false,true]),root=note(pick([28,29,30,31,32]),difficulty==='basic'?0:pick([-1,0,1]));
 if(['a-seventh','a-seventh-build','a-seventh-inversion','a-seventh-ear'].includes(skill)){
  const kind=pick([0,1,2,3,4]),inv=skill==='a-seventh-inversion'?pick([0,1,2,3]):0,candidate=skill==='a-seventh-ear'&&difficulty==='basic'?note(28):root;
  const base=SEVENTHS.some((_,i)=>seventh(candidate,i).some(n=>Math.abs(n.acc)>2))?note(candidate.d):candidate;
  q.kind=kind;q.inv=inv;q.root=base;q.notes=seventh(base,kind,inv);q.chord=true;q.mode=skill==='a-seventh-ear'&&soundMode==='up'?'up':'harmonic';
  if(skill==='a-seventh-build'){
   q.title=`选出以${pitchClass(base)}为根音的${SEVENTHS[kind].name}`;q.hideNotes=true;q.feature=pitchClass(base)+' · '+SEVENTHS[kind].name;q.optionScores={};
   q.options=shuffle([kind,...shuffle([0,1,2,3,4].filter(v=>v!==kind),r).slice(0,3)],r).map((v,i)=>{const label=String.fromCharCode(65+i);q.optionScores[label]=seventh(base,v);if(v===kind)q.correct=label;return label});
  }else if(skill==='a-seventh-inversion'){q.title=`这个${SEVENTHS[kind].name}处于什么位置？`;choose(INVERSIONS[inv],INVERSIONS)}
  else{q.type=skill==='a-seventh-ear'?'ear':'chord';q.title=skill==='a-seventh-ear'?'听一听，这是哪种七和弦？':'看谱判断七和弦的性质';choose(SEVENTHS[kind].name,SEVENTHS.map(s=>s.name))}
  q.detail=`先还原为根音、三音、五音、七音：${names(seventh(base,kind))}。${SEVENTHS[kind].name}由${SEVENTHS[kind].thirds}构成；根音到七音相距${SEVENTHS[kind].offsets[3]}个半音。${skill==='a-seventh-inversion'?`本题最低音为${['根音','三音','五音','七音'][inv]}，所以是${INVERSIONS[inv]}。`:kind===3?'减小七和弦也称半减七和弦。':kind===4?'减减七和弦也称减七和弦。':''}`;
 }else if(skill==='a-function'){
  const degree=pick([1,4,5]);q.notes=diatonicTriad(k,'major',degree);q.chord=true;q.mode='harmonic';q.title=`${keyName(k)}的第${['Ⅰ','','','Ⅳ','Ⅴ'][degree-1]}级三和弦属于哪种基本功能？`;choose(FUNCS[[1,4,5].indexOf(degree)],FUNCS);q.detail=`${keyName(k)}的Ⅰ级为主功能T，Ⅳ级为下属功能S，Ⅴ级为属功能D。本题构成音为${names(q.notes)}，对应${q.correct}。`;
 }else if(skill==='a-progression'||skill==='a-progression-ear'){
  const p=pick(PROGRESSIONS),key=skill==='a-progression-ear'&&difficulty==='basic'?KEYS[0]:k;q.scaleKey=key;q.chords=p.degrees.map(deg=>diatonicTriad(key,'major',deg));q.notes=q.chords.flat();q.sequence=chordSequence(q.chords);q.chordSequence=true;q.sequenceLabel='和弦';q.time=null;q.type=skill==='a-progression-ear'?'ear':'concept';
  q.title=`${keyName(key)}中，这组和弦依次是？`;choose(p.label,PROGRESSIONS.map(x=>x.label));q.detail=`先确定${keyName(key)}的主音${pitchClass(keyRoot(key,false))}，再辨认每个和弦的根音：${p.degrees.map(deg=>pitchClass(diatonicTriad(key,'major',deg)[0])).join('—')}，对应${p.label}。听辨先记住第一个主和弦，再比较Ⅳ、Ⅴ级的走向。`;
 }else if(skill==='a-dominant'||skill==='a-leading'){
  const leading=skill==='a-leading';q.scaleKey=k;q.minor=minor;q.notes=functionalSeventh(k,minor,leading);q.chord=true;q.mode='harmonic';q.title=`${keyName(k,minor)}${minor?'（和声小调）':'（自然大调）'}的${leading?'导七':'属七'}和弦是什么性质？`;choose(leading?(minor?'减减七和弦':'减小七和弦'):'大小七和弦',SEVENTHS.map(s=>s.name));q.detail=`在${minor?'和声小调':'自然大调'}的第${leading?'Ⅶ':'Ⅴ'}级上，按三度叠置得到${names(q.notes)}，性质是${q.correct}。${leading?'自然大调的导七为减小七，和声小调的导七为减减七。':'属七和弦包含导音，具有趋向主和弦的倾向。'}`;
 }else if(skill==='a-resolution'){
  const sc=scaleFor(k,minor?'harmonic':'major'),seventhTone=pick([true,false]),from=sc[seventhTone?3:6],to=seventhTone?sc[2]:note(sc[0].d+7,sc[0].acc);q.notes=[from,to];q.feature=keyName(k,minor)+(minor?' · 和声小调':'');q.hideNotes=true;q.title=`${q.feature}的属七和弦中，${seventhTone?'七音':'三音（导音）'}通常怎样解决？`;choose(seventhTone?'下行二度到主和弦三音':'上行二度到主音',['上行二度到主音','下行二度到主和弦三音','保持在属音','上行三度到属音']);q.detail=`${seventhTone?'属七的七音是第Ⅳ级':'属七的三音是第Ⅶ级导音'}${pitchClass(from)}，通常${seventhTone?'下行二度到第Ⅲ级':'上行半音到主音'}${pitchClass(to)}。这里练习的是最常见的解决方向；实际多声部写作还需结合声部位置与和弦配置。`;
 }else if(skill==='a-major-chromatic'||skill==='a-minor-chromatic'){
  const small=skill==='a-minor-chromatic',dir=pick(['up','down']),tonic=keyRoot(k,small),sc=chromaticScale(tonic,small,dir),idx=pick([1,3,6,8,10]),target=sc[idx];q.notes=sc;q.scaleKey=k;q.minor=small;q.direction=dir;q.chromatic=true;q.highlightIndex=idx;q.feature=keyName(k,small)+' · '+(dir==='up'?'上行':'下行');q.title=`${q.feature}半音阶，第${idx+1}个音应怎样写？`;q.maskIndex=idx;
  const pc=target.midi%12,enharmonics=LETTERS.flatMap((_,d)=>[-2,-1,0,1,2].map(acc=>note(28+d,acc))).filter(n=>((n.midi%12)+12)%12===pc).map(pitchClass);choose(pitchClass(target),[...enharmonics,...sc.map(pitchClass)]);q.detail=`按本教材的传统写法：${small?'以自然小调为基础，升高较低音插入半音，但Ⅰ—Ⅱ之间用降Ⅱ，不用升Ⅰ；上、下行保持相同音名。':dir==='up'?'上行通常升高较低音，但Ⅴ—Ⅶ之间保留Ⅵ并使用降Ⅶ，不用升Ⅵ。':'下行通常降低较高音，但Ⅳ—Ⅴ之间用升Ⅳ，不用降Ⅴ。'}本题完整音阶为${names(sc)}。第${idx+1}个音是${q.correct}；同音异名不能替代本题指定的写法。`;
 }else if(skill==='a-related'||skill==='a-relative'){
  q.hideNotes=true;q.feature=keyName(k,minor);const relatives=relatedKeys(k,minor),relative=relatives.find(x=>x.key.count===k.count);q.title=skill==='a-relative'?`${q.feature}的关系${minor?'大调':'小调'}是？`:`哪一个是${q.feature}的近关系调？`;
  const target=skill==='a-relative'?relative:pick(relatives),correct=keyName(target.key,target.minor),valid=new Set(relatives.map(x=>keyName(x.key,x.minor)));choose(correct,KEYS.flatMap(x=>[keyName(x),keyName(x,true)]).filter(n=>n===correct||!valid.has(n)&&n!==q.feature));q.detail=`这里按教材的关系大小调体系：与主调调号相同的关系大小调，以及调号相差一个升降号的两组关系大小调，共五个近关系调。${q.feature}对应：${relatives.map(x=>keyName(x.key,x.minor)).join('、')}。${skill==='a-relative'?'关系大小调共用调号；同主音大小调共用主音，这两个概念不同。':''}`;
 }else if(skill==='a-transpose-note'||skill==='a-transpose-melody'){
  const spec=pick(INTERVALS.filter(x=>['大二度','小三度','大三度','纯四度','纯五度'].includes(x.name))),dir=pick([1,-1]);q.transposeSpec=spec;q.direction=dir;
  const src=skill==='a-transpose-note'?[note(32,difficulty==='basic'?0:pick([-1,0,1]))]:[note(32),note(33),note(34),note(33),note(32)];q.sourceNotes=src;q.notes=transposeNotes(src,spec,dir);q.feature=(dir===1?'上移':'下移')+spec.name;q.title=skill==='a-transpose-note'?`${pitchClass(src[0])} ${q.feature}，应写作哪个音？`:`将原旋律${q.feature}，选择正确谱面`;
  if(skill==='a-transpose-note'){q.hideNotes=true;choose(pitchClass(q.notes[0]),LETTERS.flatMap((_,d)=>[-1,0,1].map(acc=>pitchClass(note(28+d,acc)))))}
  else{q.optionScores={};q.optionMelodic=true;const alternatives=[q.notes,transposeNotes(src,spec,-dir),transposeNotes(src,INTERVALS.find(x=>x.name==='小二度'),dir),src];q.options=shuffle(alternatives,r).map((ns,i)=>{const label=String.fromCharCode(65+i);q.optionScores[label]=ns;if(ns===q.notes)q.correct=label;return label})}
  q.detail=`${spec.name}同时要求相隔${spec.degree}个音名字母、${spec.semi}个半音。每个音都${dir===1?'上移':'下移'}相同距离，得到${names(q.notes)}；旋律内部的音程关系保持不变。升降号应按目标音名重新计算。`;
 }else if(skill==='a-staff-number'||skill==='a-number-staff'){
  const key=pick(KEYS.filter(x=>Math.abs(x.count)<=(difficulty==='basic'?2:4))),sc=naturalScale(keyRoot(key,false)),degrees=Array.from({length:4},()=>pick([0,1,2,3,4,5,6,7]));q.scaleKey=key;q.sourceNotes=degrees.map(i=>sc[i]);q.notes=q.sourceNotes;q.numbered=numberedValues(q.notes,key);q.feature='1 = '+pitchClass(sc[0]);q.title=skill==='a-staff-number'?'按所给调性，选择对应的简谱音高':'按所给调性，选择对应的五线谱音高';
  const alternatives=[q.numbered,q.numbered.map(v=>({...v,degree:v.degree%7+1})),q.numbered.map(v=>({...v,octave:v.octave+1})),q.numbered.map(v=>({...v,octave:v.octave-1}))];
  if(skill==='a-staff-number'){q.optionNumbers={};q.options=shuffle(alternatives,r).map((vs,i)=>{const label=String.fromCharCode(65+i);q.optionNumbers[label]=vs;if(vs===q.numbered)q.correct=label;return label})}
  else{q.hideNotes=true;q.optionScores={};q.optionMelodic=true;q.options=shuffle(alternatives,r).map((vs,i)=>{const label=String.fromCharCode(65+i);q.optionScores[label]=fromNumbered(vs,key);if(vs===q.numbered)q.correct=label;return label})}
  q.detail=`简谱采用首调记法：${q.feature}，没有八度点的1在本题表示${pitchClass(sc[0])}4。依次对应${names(q.notes)}。上方点表示高一个八度，下方点表示低一个八度。此专项先练音高与八度对应，节奏时值另在节奏模块练习。`;
 }else if(skill==='a-compound'){
  const item=pick([['6/8拍通常分成几大拍？','两大拍',['两大拍','三大拍','六大拍','四大拍'],'6/8拍以六个八分音符为小节总时值，通常3＋3分组；每大拍为附点四分音符。'],['6/8拍中，每大拍的时值通常是什么？','附点四分音符',['附点四分音符','四分音符','八分音符','二分音符'],'一大拍包含三个八分音符，合计一个附点四分音符。'],['3/4和6/8总时值相同，它们的节拍组织相同吗？','不同',['不同','相同'],'3/4通常是三个四分音符拍；6/8通常是两个附点四分音符大拍。总时值相同不表示重音分组相同。'],['3/8拍每小节包含几个八分音符单位？','3个',['2个','3个','4个','6个'],'分母8指定八分音符单位，分子3指定每小节三个单位。']]);q.title=item[0];choose(item[1],item[2]);q.detail=item[3];
 }else if(skill==='a-rhythm-count'){
  const compound=pick([true,false]),p=pick(compound?COMPOUND_PATTERNS:PATTERNS),cut=p.events.some(e=>e.triplet)?pick([3,p.events.length]):pick(Array.from({length:p.events.length},(_,i)=>i+1)),events=p.events.slice(0,cut);q.rhythm=events;q.notes=[note(28)];q.sequence=sequenceFor(events);q.time=cut===p.events.length?(compound?[6,8]:[4,4]):null;q.totalTicks=events.reduce((s,e)=>s+e.ticks,0);const eighth=pick([true,false]),v=q.totalTicks/(eighth?6:12);q.title=`以${eighth?'八分':'四分'}音符为一个时值单位，这段共几个单位？`;choose(valueText(v)+'个',[.5,1,1.5,2,2.5,3,3.5,4,4.5,6,8].map(n=>valueText(n)+'个'));q.detail=`总时值相当于${valueText(q.totalTicks/12)}个四分音符，也就是${valueText(q.totalTicks/6)}个八分音符。本题以${eighth?'八分':'四分'}音符为单位，所以答案是${valueText(v)}个。休止符计入时值，三连音按三等分计算；这与6/8拍的两大拍感受需要区分。`;
 }else if(skill==='a-rhythm-ear'){
  const p=pick(COMPOUND_PATTERNS);q.rhythm=p.events;q.notes=[note(28)];q.sequence=sequenceFor(p.events);q.time=[6,8];q.type='ear';q.rhythmEar=true;q.optionRhythms={};q.title='按6/8拍听节奏，选择对应谱面';q.options=shuffle([p,...shuffle(COMPOUND_PATTERNS.filter(x=>x!==p),r).slice(0,3)],r).map((x,i)=>{const label=String.fromCharCode(65+i);q.optionRhythms[label]=x.events;if(x===p)q.correct=label;return label});q.detail=`正确谱面是“${p.name}”。每小节六个八分音符时值，按3＋3分成两大拍。播放速度以四分音符为计时单位；跟随等间隔八分音符，听清起音与休止。`;
 }else{
  const items=skill==='a-terms'?TERMS:EXPRESSIVE,a=pick(items);q.title='这个术语在演奏中表示什么？';q.feature=a[0];choose(a[1],items.map(x=>x[1]));q.detail=`${a[0]}表示“${a[1]}”。${skill==='a-terms'?'注意区分渐进变化、立即变化与恢复原速；具体演奏应结合上下文。':'把术语放入乐句理解，音色、力度、时值与呼吸共同表达音乐性格。'}`;
 }
 return q;
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function numberScore(values,key,caption='简谱音高'){
 return `<div class="number-score" role="img" aria-label="${esc(caption+'，'+numberedText(values))}"><span class="number-key">${esc(key)}</span><div class="number-notes">${values.map(v=>`<span class="number-note"><span class="number-dots top">${v.octave>0?'•'.repeat(v.octave):''}</span><span>${({[-2]:'𝄫',[-1]:'♭',[0]:'',[1]:'♯',[2]:'𝄪'})[v.acc]}${v.degree}</span><span class="number-dots bottom">${v.octave<0?'•'.repeat(-v.octave):''}</span></span>`).join('')}</div></div>`;
}
function chordStrip(chords,labels=[]){return `<div class="chord-strip">${chords.map((ns,i)=>`<div class="chord-strip-item rhythm-event" data-event-index="${i}">${pitchedScore(ns,{harmonic:true,title:'第'+(i+1)+'个和弦'})}<span>${labels[i]||'第'+(i+1)+'个'}</span></div>`).join('')}</div>`}
export function notation(q,{reveal=false}={}){
 if(q.chords)return chordStrip(q.chords,reveal?q.options.find(x=>x===q.correct)?.split('—'):[]);
 if(q.rhythm)return rhythmScore(q.rhythm,{time:q.time,label:reveal});
 if(q.numbered&&q.skill==='a-number-staff')return numberScore(q.numbered,q.feature);
 if(q.sourceNotes)return `<div class="score-key">${esc(q.feature||'原旋律')}</div>${pitchedScore(reveal?q.notes:q.sourceNotes,{label:reveal})}`;
 if(q.hideNotes&&!reveal)return `<div class="concept-panel">${esc(q.feature||'')}</div>`;
 if(q.chromatic){const ns=q.notes.map((n,i)=>({...n,masked:!reveal&&i===q.maskIndex}));return `<div class="score-key">${esc(q.feature)}</div>${chromaticScore(ns)}`}
 if(q.notes.length)return pitchedScore(q.notes,{harmonic:q.chord,label:reveal});
 return q.feature?`<div class="concept-panel term-panel">${esc(q.feature)}</div>`:'';
}
function chromaticScore(ns){
 // Render the answer slot as a real missing note, not a pitch-revealing accidental.
 const rendered=pitchedScore(ns,{label:false});let i=0;return rendered.replace(/<g class="score-note"[\s\S]*?<\/g>/g,s=>ns[i++]?.masked?s.replace(/<text[\s\S]*?<\/text>/g,'').replace(/<line[^>]*\/>/g,'').replace('</g>','<text x="'+(90+(i-1)*(Math.max(360,ns.length*53+95)-120)/(ns.length-1))+'" y="143" text-anchor="middle" font-size="26" fill="#285da8">?</text></g>'):s);
}
export function optionMarkup(q,text){
 if(q.optionNumbers?.[text])return `<span class="option-letter">${text}</span>${numberScore(q.optionNumbers[text],q.feature)}`;
 if(q.optionScores?.[text])return `<span class="option-letter">${text}</span>${pitchedScore(q.optionScores[text],{harmonic:!q.optionMelodic,title:'选项'+text})}`;
 if(q.optionRhythms?.[text])return `<span class="option-letter">${text}</span>${rhythmScore(q.optionRhythms[text],{time:q.time})}`;
 return text;
}
const table=rows=>`<div class="learning-table">${rows.map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>`;
const card=(title,body)=>`<section class="card"><h3>${title}</h3>${body}</section>`;
const demo=(ns,text,mode='up')=>`<button class="secondary" data-act="demo" data-notes="${ns.map(n=>n.midi).join(',')}" data-mode="${mode}">▶ ${text}</button>`;
const seqDemo=(seq,text)=>`<button class="secondary" data-act="demo" data-notes="${[...new Set(seq.flatMap(e=>e.notes))].join(',')}" data-sequence="${encodeURIComponent(JSON.stringify(seq))}">▶ ${text}</button>`;
const chordCard=(title,ns)=>card(title,pitchedScore(ns,{harmonic:true,label:true})+`<div class="demo-actions">${demo(ns,'同时听','harmonic')}${demo(ns,'逐音听')}</div>`);
export function lesson(id){
 if(['a-function','a-progression','a-progression-ear'].includes(id))return `<p class="lesson-text">先在确定的调性中认出<strong>Ⅰ、Ⅳ、Ⅴ级</strong>，再把和弦听成有方向的连接。主功能提供归属感，属功能常趋向主功能。</p>${table([['Ⅰ · T · 主功能','以主音为根音，常作为开始或结束的落点'],['Ⅳ · S · 下属功能','常从主功能向外展开'],['Ⅴ · D · 属功能','包含导音，常引向主和弦']])}${PROGRESSIONS.slice(0,2).map(p=>{const chords=p.degrees.map(d=>diatonicTriad(KEYS[0],'major',d));return card('C大调 · '+p.label,chordStrip(chords,p.label.split('—'))+seqDemo(chordSequence(chords),'听这组连接'))}).join('')}${card('先认根音，再听功能','<p>C大调Ⅰ级为C—E—G，Ⅳ级为F—A—C，Ⅴ级为G—B—D。和弦转位会改变最低音；不能仅凭最低音判断和弦根音。先练根音位置清楚的三和弦，再扩展到其他配置。</p>')}`;
 if(['a-seventh','a-seventh-build','a-seventh-ear','a-seventh-inversion'].includes(id))return `<p class="lesson-text">七和弦由<strong>根音、三音、五音、七音</strong>按三度叠置构成。名称的前部分说明三和弦性质，后部分说明根音到七音的性质。</p>${table(SEVENTHS.map(s=>[s.name,s.thirds+'；根音到七音'+s.offsets[3]+'个半音']))}${id==='a-seventh-inversion'?[0,1,2,3].map(i=>chordCard(INVERSIONS[i],seventh(note(28),1,i))).join(''):SEVENTHS.map((s,i)=>chordCard('C · '+s.name,seventh(note(28),i))).join('')}${card('辨认顺序','<p>先按字母把和弦还原成三度叠置，判断根音；再核对三、五、七音的半音距离。减小七又叫半减七，减减七又叫减七。转位改变最低音，不改变和弦性质。听辨先比较同一根音，答后用逐音播放检查。</p>')}`;
 if(['a-dominant','a-leading','a-resolution'].includes(id)){
  const major=KEYS[0],minor=KEYS[0],V=functionalSeventh(major),I=diatonicTriad(major,'major',1);return `<p class="lesson-text">属七在<strong>Ⅴ级</strong>上构成，导七在<strong>Ⅶ级</strong>上构成。这里比较自然大调与和声小调；小调的导音要按和声小调升高。</p>${table([['自然大调Ⅴ₇','大小七和弦'],['和声小调Ⅴ₇','大小七和弦'],['自然大调Ⅶ₇','减小七和弦'],['和声小调Ⅶ₇','减减七和弦']])}${chordCard('C大调属七：G—B—D—F',V)}${chordCard('C大调导七：B—D—F—A',functionalSeventh(major,false,true))}${chordCard('a和声小调导七：升G—B—D—F',functionalSeventh(minor,true,true))}${card('解决到主和弦',table([['属七的三音（导音）','通常上行二度到主音：C大调中B到C'],['属七的七音','通常下行二度到主和弦三音：C大调中F到E'],['属七根音与五音','教材原位解决中，根音上行四度到主音；五音下行二度到主音'],['完整属七原位解决','按上述声部进行，落到省略五音、重复根音的主和弦'],['导七的一般解决','导音趋向主音，七音下行；教材常解决到重复三音的主和弦']])+demo([note(34),note(35)],'听导音到主音')+demo([note(31),note(30)],'听七音下行解决'))}${card('听和声的归属感',chordStrip([V,I],['Ⅴ₇','Ⅰ'])+seqDemo(chordSequence([V,I]),'听属七到主和弦'))}`;
 }
 if(['a-major-chromatic','a-minor-chromatic'].includes(id)){
  const small=id==='a-minor-chromatic',root=note(small?33:28);return `<p class="lesson-text">半音阶在一个八度内依次经过<strong>十二个半音</strong>。声音相同的音可能有不同写法，本专项采用所提供教材的传统调式半音阶写法。</p>${table(small?[['基础','保留自然小调七个音级'],['插入变化音','通常升高较低的音'],['Ⅰ—Ⅱ之间的例外','用降Ⅱ，不用升Ⅰ'],['上下行','使用同样的音名，方向相反']]:[['基础','保留自然大调七个音级'],['上行','一般升高较低的音；用降Ⅶ，不用升Ⅵ'],['下行','一般降低较高的音；用升Ⅳ，不用降Ⅴ']])}${['up','down'].map(dir=>{const ns=chromaticScale(root,small,dir);return card((small?'a小调':'C大调')+'半音阶 · '+(dir==='up'?'上行':'下行'),pitchedScore(ns,{label:true})+demo(ns,'听半音阶'))}).join('')}${card('先守住基本音级','<p>每相邻两音相距一个半音。练习时先写出原调音阶，再插入变化音；不仅检查音高，还要检查字母拼写。临时升降号可以取消前面的变化，谱面中的还原号同样需要看清。</p>')}`;
 }
 if(['a-related','a-relative'].includes(id))return `<p class="lesson-text">本教材的近关系调包括<strong>调号相同的关系大小调</strong>，以及调号多、少一个升降号的两组关系大小调。每个主调通常对应五个近关系调。</p>${table([['C大调的关系小调','a小调：共用无升降号调号'],['多一个升号的一组','G大调、e小调'],['多一个降号的一组','F大调、d小调'],['同主音大小调','C大调与c小调主音相同，但调号不同；不是关系大小调']])}${card('从调号而非音名猜测','<p>先确定主调调号，再向升号或降号方向各走一步，最后给这三个调号分别配上大小调，去掉主调本身。中文旧教材有时把关系大小调称为“平行调”，此处统一用“关系大小调”避免混淆。</p>')}${card('以a小调再想一次','<p>a小调的五个近关系调是C大调、G大调、e小调、F大调、d小调。判断关系时采用自然大小调的调号，和声小调临时升高Ⅶ级不会改变调号。</p>')}`;
 if(['a-transpose-note','a-transpose-melody'].includes(id)){
  const ns=[note(28),note(30),note(32),note(30)],spec=INTERVALS.find(s=>s.name==='大二度'),moved=transposeNotes(ns,spec);return `<p class="lesson-text">移调是将整段音乐放到另一个音高位置。<strong>节奏与各音之间的相对关系保持不变</strong>，同时正确处理调号和临时变音。</p>${table([['先数度数','原音与目标音之间，按字母包含首尾计数'],['再数半音','大二度2、小三度3、大三度4、纯四度5、纯五度7'],['整体移动','每个音用相同方向、相同度数与半音距离'],['检查记号','重新计算目标音名所需的升降号，不能照搬原来的临时记号']])}${card('原旋律 · C—E—G—E',pitchedScore(ns,{label:true})+demo(ns,'听原旋律'))}${card('上移大二度 · D—升F—A—升F',pitchedScore(moved,{label:true})+demo(moved,'听移调后'))}${card('保持写法也保持声音','<p>E上移大二度是升F，不能写成降G：二者声音相同，但E到G按字母是三度。先确定字母位置，再用半音数调整升降号。</p>')}`;
 }
 if(['a-staff-number','a-number-staff'].includes(id)){
  const k=KEYS.find(k=>k.major==='G'),ns=[note(32),note(33),note(34),note(35),note(39)],values=numberedValues(ns,k);return `<p class="lesson-text">简谱采用<strong>首调唱名</strong>：“1＝G”表示以G为do。先确定调，再把五线谱的实际音高对应成级数；八度点必须一并保留。</p>${card('同一段音高，两种写法',pitchedScore(ns,{label:true})+numberScore(values,'1 = G')+demo(ns,'听对应音高'))}${table([['无点数字','本专项以所给主音在第四组为基准，例如1＝G时无点1为G4'],['上方一个点','比无点数字高一个八度'],['下方一个点','比无点数字低一个八度'],['变音','与调内该级比较，简谱中用临时升降号标出'],['本轮练习重点','先练音高与八度对应；节奏时值在节奏模块单独练习']])}${card('注意高音1','<p>G大调依次为G—A—B—C—D—E—升F—G。到下一个G时，简谱写上方一点的1；不能漏点，也不能把升F误当成需要另外加升号的4。</p>')}`;
 }
 if(['a-compound','a-rhythm-count','a-rhythm-ear'].includes(id))return `<p class="lesson-text">3/4与6/8可以有相同的小节总时值，但<strong>分组与重音不同</strong>。把每个音符的时值算清，再用大拍组织整段节奏。</p>${table([['3/8','每小节3个八分音符单位'],['6/8','每小节6个八分音符，通常3＋3分为两大拍'],['一个6/8大拍','一个附点四分音符，包含三个八分音符'],['三连音','三个音占两个同类音符时间；不是任何三个音都叫三连音'],['播放速度','BPM以四分音符为计时单位，播放前有两拍预备']])}${COMPOUND_PATTERNS.map(p=>card(p.name,rhythmScore(p.events,{time:[6,8]})+seqDemo(sequenceFor(p.events),'听这段节奏'))).join('')}${card('留意休止与延续','<p>休止时继续数拍，附点增加原时值的一半。切分强调弱位起音延续跨过更强的位置；不要只凭有附点或长音就判定切分。</p>')}`;
 return `<p class="lesson-text">读到术语时，把它转化成<strong>可以听到的演奏变化</strong>。先区分速度、力度与表情，再结合乐句处理。</p>${table(id==='a-terms'?TERMS:EXPRESSIVE)}${card('放回乐句中理解','<p>Rubato不表示随意失去节拍，而是有呼吸地伸缩；A tempo要求回到原速。Non troppo通常修饰前面的速度或表情，表示“不过分”；Sempre说明该要求持续有效。</p>')}`;
}
