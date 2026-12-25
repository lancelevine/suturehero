// Per-frame update of the practice page (moved verbatim from src/main.ts's animation loop):
// steps the session, applies tracked instrument poses, cuts, guides, instruction text and renders.
import * as THREE from 'three';
import {devTestFlag} from '../input/testHooks';
import {trackingPerformance as perf} from '../diagnostics/TrackingPerformance';
import {viewInLab} from '../trackingLab/liveView';
import {SCENE_MM_PER_UNIT,formatMm} from '../setup/sceneScale';
import {setData,setDisabled,setHidden,setText} from '../ui/setText';
import {updateSandboxViewTools,updateTensionPanel} from '../ui/practicePanels';
import {MICRO_TARGETS,resolveMicroTarget} from '../environments/MicroTargets';
import {PRACTICE_SETUP} from '../setup/PracticeSetup';
import {updateKnotStateDisplay} from '../ui/knotStateDisplay';
import {exerciseProgress,exerciseReadout,exerciseTitle,graspStatusText,sandboxTitle} from '../ui/practiceMessages';
import {describeTail,tailLengthMm} from '../gameplay/tailLength';
import {TAPER_IN_SKIN_TEAR_FACTOR,PracticeSession} from '../gameplay/PracticeSession';
import {createStitchStageDisplay} from '../ui/stitchStageDisplay';
import {updateScissorsButtons} from '../ui/scissorsButtons';
import {rightToolName} from '../ui/toolNames';
import {updateSceneHeading} from '../ui/sceneHeading';
import {updateGuidedButtons} from '../ui/guidedButtons';
import {updateKnotControls} from '../ui/knotControls';
import {mountCutStitchButton} from '../ui/cutStitchButton';
import {hideWhenFinished} from './finishedCourseView';
import {guideVisibility,passGuideVisible} from './guideVisibility';
import {passSupportState} from '../ui/passSupport';
import {cachedQuery} from '../ui/cachedQuery';
import {updateSkinHandling} from '../ui/skinHandlingPanel';
import {RecentEvents} from '../ui/recentEvents';
import {ForcingNotice} from '../tissue/forcingNotice';
import {StitchEventWatcher} from '../gameplay/stitchEvents';
import {AimMarker,aimState} from './aimMarker';
import {vesselPassReadout} from '../gameplay/freeVesselBite';
import type {DemoControl} from '../ui/demoControl';
import {ReplayController} from './ReplayController';
import {TipMarkers} from './tipMarkers';
import {JawSensorReadings} from '../input/jawSensorReadings';
import {FreePassMarks} from './freePassMarks';
import {HeldInstrumentDisplay} from './heldInstrumentDisplay';
import {CameraPoseStore} from '../input/cameraPoseStore';
import type {TrackedInstrument as CameraInstrument} from '../input/trackingMessages';
import {EpidermalAlignmentGuide} from './EpidermalAlignmentGuide';
import {mountCrossSectionPanel} from '../ui/crossSectionPanel';
import {Scissors} from '../instruments/Scissors';
import {InstrumentControls} from '../input/InstrumentControls';
import {FragmentView} from './FragmentView';
import {ArteryTissue} from '../tissue/ArteryTissue';
import {FreeKnotView} from './FreeKnotView';
import {KnotView} from './KnotView';
import {GraspGuide} from './GraspGuide';
import {HandoffGuide} from './HandoffGuide';
import {PassGuide} from './PassGuide';
import {PlacementGuide} from './PlacementGuide';
import {createScene} from './createScene';
import {Instrument} from '../instruments/Instrument';
import {TissuePatch} from '../tissue/TissuePatch';
import {SutureModel} from '../suture/SutureModel';
import {NeedleGrasp} from '../suture/NeedleGrasp';
import {FpsCounter} from '../diagnostics/FrameRates';
import {InstructionNotes} from '../ui/instructionNotes';
import {mountVesselChecks} from '../ui/vesselChecks';
import {StrandBreaks,resolveSize} from '../gameplay/sutureStrength';
import {MistakeLog,mountReplayTimeline} from '../ui/replayTimeline';
import {MovingWound} from '../gameplay/movingWound';

/** State the frame loop shares with the rest of the page. */
export type PracticeFrameState={cutFeedback:string;dt:number};

export type PracticeFrameDeps={
  applyCameraPose:(name:CameraInstrument,object:THREE.Object3D)=>void;
  artery:ArteryTissue;
  cameraPerformance:HTMLElement;
  cameraPoses:CameraPoseStore;
  canUseScissors:()=>boolean;
  coursePanel:{update:()=>void};
  cutStitch:ReturnType<typeof mountCutStitchButton>;
  cutTails:number[];
  edgeMarker:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>;
  epidermalGuide:EpidermalAlignmentGuide;
  exam:boolean;
  examText:()=>string;
  fragmentsView:FragmentView;
  frameQuery:ReturnType<typeof cachedQuery>;
  freeView:FreeKnotView;
  freshNeedleButton:HTMLButtonElement;
  ghostReplay:{update:()=>void};
  grasp:NeedleGrasp;
  graspGuide:GraspGuide;
  guide:PlacementGuide;
  handoffGuide:HandoffGuide;
  heldDisplay:HeldInstrumentDisplay;
  input:InstrumentControls;
  instructionNotes:InstructionNotes;
  jawReadings:JawSensorReadings;
  knotView:KnotView;
  leftHanded:boolean;
  microSelect:HTMLSelectElement;
  mistakeLog:MistakeLog;
  movingWound:MovingWound;
  needle:SutureModel;
  noteMistakes:(now:number)=>void;
  passGuide:PassGuide;
  passMarks:FreePassMarks;
  playCues:()=>void;
  recentEvents:RecentEvents;
  replay:ReplayController;
  replayTimeline:ReturnType<typeof mountReplayTimeline>;
  sampleSkill:()=>void;
  saveVesselButton:HTMLButtonElement;
  scissors:Scissors;
  session:PracticeSession;
  showMoreFeedback:(items:readonly string[])=>void;
  showNeedleGuide:HTMLInputElement;
  simulatorFps:FpsCounter;
  skinOverlays:{update:()=>void};
  strandBreaks:StrandBreaks;
  sutureSize:ReturnType<typeof resolveSize>;
  takeSnapshot:()=>void;
  tipMarkers:TipMarkers;
  tissue:TissuePatch;
  tools:Instrument[];
  updateCrossSection:ReturnType<typeof mountCrossSectionPanel>;
  updateStitchStage:ReturnType<typeof createStitchStageDisplay>;
  vesselChecks:ReturnType<typeof mountVesselChecks>;
  view:ReturnType<typeof createScene>;
  /** Values main.ts reassigns; read through getters each frame. */
  readonly cameraEnabled:boolean;
  readonly demo:DemoControl|null;
  readonly trackingLoopFps:number;
  readonly clipAfterRender:()=>void;
  frameState:PracticeFrameState;
};

export function createPracticeFrame(d:PracticeFrameDeps):(time:number)=>void{
  let lastTime=performance.now();
  // Forcing message waits out brief tracking spikes (src/tissue/forcingNotice.ts).
  const forcingNotice=new ForcingNotice();
  // Stitch steps for tracking recordings (src/gameplay/stitchEvents.ts).
  const stitchEvents=new StitchEventWatcher();
  // Ring on the skin below a held needle tip (src/scene/aimMarker.ts).
  const aimMarker=new AimMarker();
  d.view.scene.add(aimMarker.root);
  return (time:number)=>{
    const {applyCameraPose,artery,cameraPerformance,cameraPoses,canUseScissors,coursePanel,cutStitch,cutTails,edgeMarker,epidermalGuide,exam,examText,fragmentsView,frameQuery,freeView,freshNeedleButton,ghostReplay,grasp,graspGuide,guide,handoffGuide,heldDisplay,input,instructionNotes,jawReadings,knotView,leftHanded,microSelect,mistakeLog,movingWound,needle,noteMistakes,passGuide,passMarks,playCues,recentEvents,replay,replayTimeline,sampleSkill,saveVesselButton,scissors,session,showMoreFeedback,showNeedleGuide,simulatorFps,skinOverlays,strandBreaks,sutureSize,takeSnapshot,tipMarkers,tissue,tools,updateCrossSection,updateStitchStage,vesselChecks,view,frameState}=d;
if(!view.renderingAvailable||devTestFlag('__pausePracticeScene')||(document.body.classList.contains('tracking-lab-active')&&!viewInLab())){lastTime=time;return;}const frameStarted=performance.now();perf.sample('Simulator frame interval',Math.max(0,time-lastTime));const dt=Math.min((time-lastTime)/1000,.05);frameState.dt=dt;heldDisplay.restore();if(!replay.step(dt)){if(d.demo?.running){/* The demo's knot physics is tuned at 1/60 s steps (src/demo/freeKnotDemo.test.ts): slice longer frames. */const slices=Math.max(1,Math.ceil(dt*60-1e-6));for(let i=0;i<slices;i++){d.demo.step(dt/slices);session.update(dt/slices);}}else session.update(dt);if(session.sandbox||session.freeKnot.active)replay.record(time/1000);} lastTime=time;
    if(d.cameraEnabled){
     const fps=simulatorFps.tick(time);
     if(fps!==null)cameraPerformance.textContent='Simulator '+fps+' FPS · Tracking loop '+d.trackingLoopFps+' FPS';
    }
    jawReadings.apply('forceps',tools[0],time);jawReadings.apply('needleDriver',tools[1],time);
    if(d.cameraEnabled){movingWound.update(session.clock.secondsSoFar,view.camera,view.controls.target);
     applyCameraPose('forceps',tools[0].root);
     applyCameraPose('needleDriver',tools[1].root);
    }
    // Measured stereo tips: grasp reach in real millimetres (NeedleGrasp.setMetricReach).
    passMarks.update(session.sandbox?[...session.freePass.passes,...session.freePass.torn,...(session.freePass.current?[session.freePass.current]:[])]:[],session.sandbox?session.freePass.rents:[]);
    // Sandbox: while the needle is in the skin, draw its holder (camera- or keyboard-driven) gripping it (src/scene/heldInstrumentDisplay.ts).
    if(session.sandbox&&session.freePass.inTissue&&grasp.holder)heldDisplay.lockToNeedle(grasp.holder.root,()=>{needle.root.updateWorldMatrix(true,false);grasp.placeHeldNeedle(needle.root.matrixWorld.clone());});
    else heldDisplay.glideBack(dt);
    // Measured-tip dots in the scene (src/scene/tipMarkers.ts); hidden in Production mode.
    {const shared=d.cameraEnabled?[cameraPoses.get('forceps'),cameraPoses.get('needleDriver')].find(p=>p?.shared&&p.unitsPerMm&&performance.now()-p.seenAt<=350):undefined;grasp.setMetricReach(shared?.unitsPerMm??null);const fresh=(name:CameraInstrument)=>{const p=cameraPoses.get(name);return !!p?.shared&&performance.now()-p.seenAt<=350;};tipMarkers.update(shared?.unitsPerMm??null,!document.body.classList.contains('production-active'),root=>root===tools[0].root?fresh('forceps'):fresh('needleDriver'));}
    if(!canUseScissors())input.scissorsActive=false;
    scissors.root.visible=input.scissorsActive;scissors.update(input.sampleScissors(),dt);
    jawReadings.apply('scissors',scissors,time);
    if(d.cameraEnabled)applyCameraPose('scissors',scissors.root);
    updateScissorsButtons(frameQuery,canUseScissors(),input.scissorsActive);setDisabled(saveVesselButton,!session.canSaveVesselStitch);
    const cut=scissors.findCut(input.scissorsActive?(session.freeKnot.active?session.freeKnot.strands:[session.knotSlack.short,session.knotSlack.long]):[]);
    if(cut){
      if(session.freeKnot.active){const free=session.freeKnot,tail=tailLengthMm(cut.coordinate,free.minimumCut(cut.strand),cut.strand.restLength,SCENE_MM_PER_UNIT);const done=free.cut(cut.strand,cut.coordinate);if(done)cutTails.push(tail);frameState.cutFeedback=free.cutMessage+(done?' · '+describeTail(tail):'');}
      else frameState.cutFeedback=session.knotSlack.cut(cut.strand,cut.coordinate)?'Suture cut · Knot retained':'Leave a free tail outside the knot';
    }
    playCues();noteMistakes(time/1000);replayTimeline.update(replay.replaying,replay.progress,mistakeLog.within(replay.window));
    // Suture breaking strength: a pull held past this size's breaking point snaps the strand.
    if(strandBreaks.update(session.freeKnot,dt,sutureSize)){frameState.cutFeedback=`Suture snapped (${sutureSize.label}) · pulled too hard`;mistakeLog.add(time/1000,'suture snapped');}
    fragmentsView.update(session.freeKnot.active?session.freeKnot.fragments:session.knotSlack.fragments);
    setText(frameQuery('#right-tool-name'),rightToolName(input.scissorsActive,session.environment.id==='microsurgery',leftHanded)); if(session.environment.id==='skin'){tissue.setTargets(session.pass.entry,session.pass.exit);{const tip=session.sandbox&&!session.freePass.inTissue&&grasp.holder?.kind==='needle-driver'?needle.getTipPose().position:null;tissue.setTent(tip?{x:tip.x,y:tip.y,z:tip.z+session.course.siteZ}:null);}tissue.update(session.wound,session.eversion,session.course.tissueSites,session.course.siteZ,session.tissueField);}else artery.update(session.wound,session.eversion);
    updateCrossSection(session.environment.id==='skin',()=>[session.tissueField,session.course.siteZ,session.pass,session.eversion,session.freePass.passes.at(-1)??null]);
    epidermalGuide.show(session.environment.id==='skin'&&session.pass.phase==='passing'&&session.oppositeEdgeRequired,()=>({...session.epidermalAlignment,aligned:session.oppositeEdgeReady}));
    setHidden((frameQuery('#guided-technique-field') as HTMLElement),session.freeKnot.active);
    const knot=session.knot;
    updateKnotStateDisplay(frameQuery('#knot-state') as HTMLElement,session.freeKnot);
    setDisabled((frameQuery('#begin-free-knot') as HTMLButtonElement),!session.canBeginKnot);
    const course=session.course;
    coursePanel.update();
    updateStitchStage(frameQuery,session.stitchAssessment,session.freeKnot.active&&session.freeKnot.sequence?.locked?[`Release hold: ${Math.round(session.freeReleaseProgress*100)}%`]:[]);
    // Strand tension meters and cue (src/ui/practicePanels.ts).
    skinOverlays.update();
    sampleSkill();
    updateTensionPanel(frameQuery,session.freeKnot.active?session.freeKnot:null);
    const edge=session.eversion;
    const tractionAlert=updateSkinHandling(session,grasp.holder?.kind,frameQuery,edgeMarker);
    setHidden((frameQuery('#eversion-note') as HTMLElement),!session.preparingEdge && session.pass.phase!=='passing');
    updateKnotControls(frameQuery,{canKnotAction:session.canKnotAction,label:{loadTestActive:session.loadTest.active,releaseCheckState:session.releaseCheck.state,knotPhase:knot.phase,technique:knot.sequence?.technique,throws:knot.throws},guidedKnot:knot.active,freeKnot:session.freeKnot.active,positioningSkin:session.positioningSkin});
    needle.root.updateWorldMatrix(true,false);
    knotView.update(knot,tools,session.wound.deformPoint(session.pass.entry),session.wound.deformPoint(session.pass.exit),needle.points[0].clone().applyMatrix4(needle.root.matrixWorld),session.knotSlack,session.pass.halfWidth);
    const exercise=session.placement; const pose=needle.getTipPose(); guide.update(pose.position,exercise);
    const title=frameQuery('#exercise-title')!;
    const pass=session.pass; passGuide.update(pass); passGuide.root.visible=passGuideVisible(passGuide.root.visible,{canPlanBites:session.canPlanBites,sandbox:session.sandbox,needleGuideOn:showNeedleGuide.checked,tying:knot.active||session.freeKnot.active});
    updateSandboxViewTools(frameQuery,{replaying:replay.replaying,replayAvailable:replay.available,replayProgress:replay.progress,sandbox:session.sandbox,
     undoable:session.freePass.inTissue||session.freePass.passes.length>0||session.freePass.torn.length>0});
    updateSceneHeading(frameQuery,session.environment.id==='microsurgery'?MICRO_TARGETS[resolveMicroTarget(microSelect.value)].label:null,session.sandbox);
    updateGuidedButtons(frameQuery,{sandbox:session.sandbox,preparingEdge:session.preparingEdge,positioningSkin:session.positioningSkin,oppositeEdgeNext:pass.phase==='passing'&&session.oppositeEdgeRequired,canBeginPass:session.canBeginPass,canPositionForceps:session.canPositionForceps});
    const pull=session.pull;
    const selectedLocal=session.selectedGripPoint;
    graspGuide.update(grasp,selectedLocal,session.canPositionForceps); const shownGuides=guideVisibility({sandbox:session.sandbox,guidedKnot:knot.active,freeKnot:session.freeKnot.active,edgeHeld:edge.held,positioningSkin:session.positioningSkin,preparingEdge:session.preparingEdge,passPhase:pass.phase}); graspGuide.root.visible=shownGuides.grasp;
    const selectedWorld=selectedLocal.clone().applyMatrix4(needle.root.matrixWorld);
    handoffGuide.update(selectedWorld,!edge.held && pass.phase==='complete' && pull.phase==='waiting',grasp.candidate?.kind==='forceps' || !!grasp.receiver);
    guide.root.visible=shownGuides.placement;
    freeView.update(session.freeKnot);
    hideWhenFinished(course.finished,needle.root,[freeView.root,knotView.root,passGuide.root,guide.root,graspGuide.root,handoffGuide.root,edgeMarker]);
    // Sandbox (PracticeSession.sandbox): free play until a guided exercise starts.
    const freePass=session.freePass,inSkin=freePass.current;
    stitchEvents.update({holder:grasp.holder?.id??null,inTissue:freePass.inTissue,passes:freePass.passes.length,tears:freePass.torn.length,rejection:freePass.rejection},performance.now());
    {const tipPose=needle.getTipPose();aimMarker.update(aimState(tipPose.position,tipPose.tangent,session.environment.id==='skin'?freePass.skinBelow(tipPose.position):null,grasp.holder?.kind==='needle-driver'&&!freePass.inTissue),tipPose.position);}
    // A pass that just tore out (forced off the curve): say so for a few seconds.
    const {tornMessageUntil,cutMessageUntil}=recentEvents.update(freePass.torn.length,session.cutThroughs,performance.now());
    // Trainee instructions (src/ui/practiceMessages.ts).
    const sandboxMessage=sandboxTitle({now:performance.now(),cutMessageUntil,tornMessageUntil,rejection:freePass.rejection,inSkin,forcingWarning:forcingNotice.update(freePass.forcingWarning,dt),vesselPass:!!vesselPassReadout(session.environment),threadGripIds:[...session.threadGrasp.grips.keys()],holder:grasp.holder,heldPoint:grasp.heldPoint,candidate:grasp.candidate});
    const message=exerciseTitle({sandbox:session.sandbox,sandboxTitle:sandboxMessage,edge,tractionAlert,preparingEdge:session.preparingEdge,passPhase:pass.phase,pullPhase:pull.phase,oppositeEdgeRequired:session.oppositeEdgeRequired,oppositeEdgeInstruction:session.oppositeEdgeInstruction,tailsTrimmed:session.knotSlack.trimmed,trimmedTails:session.knotSlack.trimmedTails.size,stitchComplete:session.stitchAssessment.complete,freeKnotActive:session.freeKnot.active,knot,forcepsOpenness:tools[0].openness,loadTest:session.loadTest,releaseInstruction:session.releaseCheck.instruction,holderKind:grasp.holder?.kind??null,candidateKind:grasp.candidate?.kind??null,hasReceiver:!!grasp.receiver});
    if(title.textContent!==message) title.textContent=message;
    setData((frameQuery('#exercise-title') as HTMLElement),'passSupport',passSupportState(pass.phase==='passing',session.oppositeEdgeRequired,session.oppositeEdgeReady));
    {const free=session.freeKnot,outcome=session.sandboxStitchOutcome;
     vesselChecks.update(dt);
     freshNeedleButton.hidden=!session.sandbox||session.environment.id!=='skin';cutStitch.update({sandboxSkin:session.sandbox&&session.environment.id==='skin',courseActive:session.course.active,completed:session.course.completed.length});
     ghostReplay.update();
     const composedNotes=instructionNotes.compose();showMoreFeedback(composedNotes.more);
     setText(frameQuery('#exercise-readout'),exam?examText():composedNotes.line+exerciseReadout({sandbox:session.sandbox,edge,tractionAlert,preparingEdge:session.preparingEdge,oppositeEdgeRequired:session.oppositeEdgeRequired,oppositeEdgeInstruction:session.oppositeEdgeInstruction,
      freePasses:freePass.passes,describeLastPass:vesselPassReadout(session.environment),skin:{label:PRACTICE_SETUP.skin.label,tearDegrees:Math.round(PRACTICE_SETUP.skin.tear.degrees*(PRACTICE_SETUP.needle.tip==='taper'?TAPER_IN_SKIN_TEAR_FACTOR:1)),tearText:formatMm(PRACTICE_SETUP.skin.tear.units*(PRACTICE_SETUP.needle.tip==='taper'?TAPER_IN_SKIN_TEAR_FACTOR:1)),tearing:session.tearing},pass,wound:session.wound,
      freeKnot:free.active?{forcepsHolding:free.grips.has('left')?free.gripLabel('left'):null,driverHolding:free.grips.has('right')?free.gripLabel('right'):null,winding:free.winding,driverOnTissue:free.driverOnTissue,instruction:session.assistedTieInstruction??free.instruction,handlingHint:free.handlingHint,reachLimited:free.reachLimited,tightness:free.retainedThrow.active?free.retainedThrow.tightness:null,outcome:outcome?{security:outcome.knot.security,notes:outcome.knot.notes,edgeNotes:outcome.edges.notes}:null}:null,
      knot:knot.active?{throws:knot.throws,targetThrows:knot.targetThrows,threadState:knot.threadState,phase:knot.phase,slack:session.knotSlack.enabled?{state:session.knotSlack.state,friction:session.knotSlack.material.friction.state}:null,loadTest:session.loadTest.active?{load:session.loadTest.load,slip:session.loadTest.slip}:null,releaseState:session.releaseCheck.state}:null,
      pull,threadGuideState:needle.threadGuide.state,scissorsActive:input.scissorsActive,cutFeedback:frameState.cutFeedback}));}
    {const progress=exerciseProgress({sandbox:session.sandbox,preparingEdge:session.preparingEdge,edgeLift:edge.lift,freeKnotActive:session.freeKnot.active,loadTest:session.loadTest,releaseCheck:session.releaseCheck,knot,pull,pass});
    {const bar=frameQuery('#placement-progress') as HTMLProgressElement;if(bar.value!==progress.value)bar.value=progress.value;}setText(frameQuery('#progress-label'),progress.label);
    // Sandbox progress is on the HUD stat card; the bar would only repeat "Sandbox".
    const holdProgress=frameQuery('.hold-progress') as HTMLElement|null;if(holdProgress&&holdProgress.hidden!==session.sandbox)holdProgress.hidden=session.sandbox;}
    const status=frameQuery('#grasp-status')!; const statusText=graspStatusText({tractionAlert,edge,passPhase:pass.phase,oppositeEdgeRequired:session.oppositeEdgeRequired,oppositeEdgeInstruction:session.oppositeEdgeInstruction,preparingEdge:session.preparingEdge,freeKnotActive:session.freeKnot.active,loadTestActive:session.loadTest.active,driverOpenness:tools[1].openness,knot,releaseCheck:session.releaseCheck,graspStatus:grasp.status}); if(status.textContent!==statusText) status.textContent=statusText; if(session.environment.id==='microsurgery')for(const selector of ['#exercise-title','#exercise-readout','#grasp-status','#position-forceps']){
      const element=frameQuery(selector)!;setText(element,element.textContent!.replaceAll('Skin edge','Vessel edge').replaceAll('skin edge','vessel edge').replaceAll('Dermal purchase','Wall purchase'));
    } view.controls.update(); perf.measure('Simulator render submission',()=>view.renderer.render(view.scene,view.camera));d.clipAfterRender();takeSnapshot(); tools.forEach(tool=>{const meter=frameQuery(`#${tool.id}-jaw`) as HTMLMeterElement,opening=tool.id==='right'&&input.scissorsActive?scissors.openness:tool.openness;if(meter.value!==opening)meter.value=opening;});perf.sample('Simulator CPU frame',performance.now()-frameStarted);

  };
}
