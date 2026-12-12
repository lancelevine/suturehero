// Skin <-> microsurgery switch (moved from src/main.ts): swaps the visible tissue, scene camera,
// clamp, vessel tools and the page wording, and records the choice in the URL.
import type {EnvironmentId} from '../environments/PracticeEnvironment';
import {MICRO_TARGETS,microProfile,resolveMicroTarget} from '../environments/MicroTargets';
import {environmentTexts} from './practiceMessages';
import {startingTwist} from '../gameplay/nerveAlignment';
import type {AclandClamp} from '../scene/AclandClamp';
import type {ArteryTissue} from '../tissue/ArteryTissue';
import type {TissuePatch} from '../tissue/TissuePatch';
import type {Scissors} from '../instruments/Scissors';
import type {InstrumentControls} from '../input/InstrumentControls';
import type {PracticeSession} from '../gameplay/PracticeSession';
import type {createScene} from '../scene/createScene';
import type {mountVesselAnastomosis} from './vesselAnastomosis';
import type {mountVesselEndTools} from './vesselEndTools';
import type {mountVesselChecks} from './vesselChecks';
import type {PracticeFrameState} from '../scene/practiceFrameLoop';

export type EnvironmentSwitchDeps={
  input:InstrumentControls;
  scissors:Scissors;
  frameState:PracticeFrameState;
  session:PracticeSession;
  microSelect:HTMLSelectElement;
  artery:ArteryTissue;
  tissue:TissuePatch;
  view:ReturnType<typeof createScene>;
  aclandClamp:AclandClamp;
  endTools:ReturnType<typeof mountVesselEndTools>;
  anastomosis:ReturnType<typeof mountVesselAnastomosis>;
  vesselChecks:ReturnType<typeof mountVesselChecks>;
  closeUpButton:HTMLButtonElement;
  setCloseUp:(on:boolean)=>void;
};

/** Reads the page's original wording now, and returns the switch function. */
export function createEnvironmentSwitch({input,scissors,frameState,session,microSelect,artery,tissue,view,aclandClamp,endTools,anastomosis,vesselChecks,closeUpButton,setCloseUp}:EnvironmentSwitchDeps):(id:EnvironmentId)=>void{
  const originalLesson=document.querySelector('.lesson p')!.textContent!;
  const originalEversion=document.querySelector('#eversion-note')!.textContent!;
  const originalFree=document.querySelector('#free-note')!.textContent!;
  return (id:EnvironmentId)=>{
    input.scissorsActive=false;scissors.reset();frameState.cutFeedback='';session.setEnvironment(id,resolveMicroTarget(microSelect.value));artery.setTarget(resolveMicroTarget(microSelect.value));const micro=id==='microsurgery';scissors.setStyle(micro?'westcott':'mayo');scissors.minimumHeight=micro?-.65:.04;
    tissue.root.visible=!micro;artery.root.visible=micro;view.setMicrosurgery(micro);
    // Environment wording (src/ui/practiceMessages.ts environmentTexts).
    const texts=environmentTexts(micro,microSelect.value,MICRO_TARGETS[resolveMicroTarget(microSelect.value)].label,{lesson:originalLesson,eversion:originalEversion,free:originalFree});
    const button=document.querySelector('#switch-environment')!;button.textContent=texts.switchButton;button.setAttribute('aria-pressed',String(micro));
    document.querySelector('#viewport')!.setAttribute('data-environment',id);
    (document.querySelector('#micro-target-field') as HTMLElement).hidden=!micro;
    (document.querySelector('#clamp-field') as HTMLElement).hidden=!micro;
    (document.querySelector('#landmark-exercise') as HTMLElement).hidden=micro;
    (document.querySelector('#unequal-exercise') as HTMLElement).hidden=micro;
    (document.querySelector('#endurance-exercise') as HTMLElement).hidden=micro;
    const planToggle=document.querySelector<HTMLElement>('.plan-toggle');if(planToggle)planToggle.hidden=micro;
    aclandClamp.update(microProfile(resolveMicroTarget(microSelect.value)),micro&&microSelect.value!=='nerve');
    // Nerve repair: a fresh random fascicle twist on the right end each time (src/gameplay/nerveAlignment.ts).
    endTools.reset(micro,microSelect.value==='nerve',startingTwist());
    anastomosis.reset(micro);vesselChecks.reset();
    (document.querySelector('#stay-field') as HTMLElement).hidden=!micro;
    anastomosis.updateStays(micro);
    (document.querySelector('#skin-type-field') as HTMLElement).hidden=micro;
    document.querySelector('.scene-heading h2')!.textContent=texts.heading;
    const tag=document.querySelector('.scene-tag')!;tag.textContent=texts.tag;tag.setAttribute('title',texts.tagTitle);
    document.querySelector('.scene-label')!.innerHTML=`<i></i> LIVE VIEW <span>•</span> ${texts.sceneLabel}`;
    document.querySelector('.steps>div:first-child span')!.innerHTML=`${texts.firstStep}<small>Position forceps · Z grasp · E lift</small>`;
    document.querySelector('.lesson p')!.textContent=texts.lesson;
    document.querySelector('#eversion-note')!.textContent=texts.eversion;
    document.querySelector('#free-note')!.textContent=texts.free;
    const url=new URL(location.href);url.searchParams.set('environment',id);url.searchParams.set('target',microSelect.value);history.replaceState(null,'',url);
    setCloseUp(micro);closeUpButton.setAttribute('aria-pressed',String(micro));closeUpButton.textContent=micro?'Wide view':'Close-up view';
    if(micro)view.microCloseUp();else view.resetCamera();
  };
}
