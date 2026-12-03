// Preserve legacy primary records and keep one resumable run per level.
export function createProgress(initial={}){
 const db={attempts:[],wrong:[],sessions:[],completedLessons:[],active:null,settings:{volume:.75,duration:.9,bpm:80},...initial};
 db.settings={volume:.75,duration:.9,bpm:80,...initial.settings};
 db.level=['primary','intermediate','advanced'].includes(db.level)?db.level:'primary';
 const legacyActive=db.active;
 db.activeByLevel={primary:legacyActive||null,intermediate:null,advanced:null,...db.activeByLevel};
 delete db.active;
 Object.defineProperty(db,'active',{get(){return db.activeByLevel[db.level]||null},set(v){db.activeByLevel[db.level]=v},enumerable:false});
 return db;
}
