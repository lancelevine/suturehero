// Exam mode, case scenarios and the daily challenge: URL-driven practice modes
// with their buttons and instruction-line notes. Moved out of main.ts.
import {caseById,caseUrl,describeCase,nextCase} from '../gameplay/caseScenarios';
import {examReadout} from '../gameplay/examMode';
import {describeRubric,osatsRubric} from '../gameplay/osatsRubric';
import type {SkillReport} from '../gameplay/skillAnalysis';
import {challengeUrl,dailyChallenge,describeDaily,loadBest,saveBest,utcDay} from '../gameplay/dailyChallenge';
import type * as THREE from 'three';
import {mountTargetingDrill,type TargetingSession} from './targetingDrill';
import {mountKnotSpeedDrill,type KnotDrillSession} from './knotSpeedDrill';
import {mountModePicker} from './ModePicker';

export interface PracticeModeSession {
  clock:{secondsSoFar:number};
  freePass:{torn:readonly unknown[];passes:readonly TargetingSession['freePass']['passes'][number][]};
  environment:{id:string};
  course:{active:unknown;completed:readonly unknown[]};
}

export function mountPracticeModes(session:PracticeModeSession&TargetingSession&KnotDrillSession,skillReport:()=>unknown,scene?:THREE.Scene){
  const params=new URL(location.href).searchParams;
  const storage=(()=>{try{return localStorage;}catch{return null;}})();
  const tiedStitches=()=>session.course.active?0:session.course.completed.length;
  const onSkin=()=>session.environment.id==='skin';

  // Exam mode (gameplay/examMode.ts): timed, no hints, OSATS-style result.
  const exam=params.get('exercise')==='exam';
  let examFinished=false;
  const examButton=document.querySelector<HTMLButtonElement>('#exam-mode');
  if(examButton&&exam)examButton.textContent='Finish exam';
  examButton?.addEventListener('click',()=>{
    if(exam){examFinished=true;examButton.disabled=true;return;}
    const url=new URL(location.href);
    url.searchParams.set('exercise','exam');
    location.href=url.toString();
  });
  const examText=()=>{
    const report=skillReport() as SkillReport|null;
    const tears=session.freePass.torn.length;
    const attempted=session.freePass.passes.length+tears>0;
    const rubric=report&&attempted?describeRubric(osatsRubric(report,tears)):'';
    return examReadout(session.clock.secondsSoFar,examFinished,rubric);
  };

  // Case-based scenarios (gameplay/caseScenarios.ts): a patient story sets the site and goal.
  const activeCase=caseById(params.get('case'));
  document.querySelector('#case-scenario')?.addEventListener('click',()=>{location.href=caseUrl(nextCase(activeCase?.id??null,Math.random),location.href);});
  const caseNote=()=>activeCase&&onSkin()?describeCase(activeCase,tiedStitches())+' · ':'';

  // Daily challenge (gameplay/dailyChallenge.ts): same body site and stitch count for everyone each day.
  const daily=params.get('exercise')==='daily'?dailyChallenge(params.get('day')??utcDay(new Date())):null;
  document.querySelector('#daily-challenge')?.addEventListener('click',()=>{location.href=challengeUrl(dailyChallenge(utcDay(new Date())),location.href);});
  let dailyFinished:number|null=null;
  let dailyBest=daily?loadBest(storage,daily.day):null;
  const dailyNote=()=>{
    if(!daily||!onSkin())return '';
    const tied=tiedStitches();
    if(dailyFinished===null&&tied>=daily.stitches){
      dailyFinished=session.clock.secondsSoFar;
      saveBest(storage,daily.day,dailyFinished);
      dailyBest=loadBest(storage,daily.day);
    }
    return describeDaily(daily,tied,dailyBest,dailyFinished)+' · ';
  };

  // Mode picker (ui/ModePicker.ts): one place to choose every mode, drill and challenge.
  mountModePicker();

  // Needle targeting drill (gameplay/drills/needleTargeting.ts): ?exercise=targeting.
  const targeting=params.get('exercise')==='targeting'&&scene?mountTargetingDrill(scene,session):null;
  const targetingNote=()=>targeting&&onSkin()?targeting.note():'';

  // Knot speed round (gameplay/drills/knotSpeedRound.ts): ?exercise=knots.
  const knotRound=params.get('exercise')==='knots'?mountKnotSpeedDrill(session):null;
  const knotRoundNote=()=>knotRound&&onSkin()?knotRound.note():'';
  // One note for whichever drill is running, registered first on the instruction line.
  const drillNote=()=>targetingNote()||knotRoundNote();

  return {exam,examText,caseNote,dailyNote,drillNote};
}
